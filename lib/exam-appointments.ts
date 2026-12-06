// Gemeinsame Bausteine, um geplante Prüfungen als Kalendertermine anzulegen und zu prüfen.
import { and, eq, gt, lt, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import { appointments, examPlanCandidates, examPlans, serviceEntries, studentEvents } from "@/db/schema";
import { resolvePrice } from "@/lib/pricing";

type Plan = typeof examPlans.$inferSelect;
type Candidate = typeof examPlanCandidates.$inferSelect;

export function addMinutes(time: string, minutes: number) { if (!time) return ""; const [hours, mins] = time.split(":").map(Number); const total = hours * 60 + mins + minutes; return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`; }

/** Liefert eine verständliche Meldung, wenn Fahrlehrer oder Fahrzeug zu dieser Zeit schon verplant sind. */
export async function examConflict(date: string, start: string, end: string, instructor: string, vehicle: string, ownAppointmentId?: string | null) {
  const db = getDb();
  const rows = await db.select({ id: appointments.id, instructor: appointments.instructor, vehicle: appointments.vehicle, startTime: appointments.startTime, endTime: appointments.endTime }).from(appointments)
    .where(and(eq(appointments.appointmentDate, date), ne(appointments.status, "abgesagt"), lt(appointments.startTime, end), gt(appointments.endTime, start), or(eq(appointments.instructor, instructor), vehicle ? eq(appointments.vehicle, vehicle) : undefined)));
  const hit = rows.find((r) => r.id !== ownAppointmentId);
  if (!hit) return null;
  const resource = hit.instructor === instructor ? `Fahrlehrer ${instructor}` : `Fahrzeug ${vehicle}`;
  return `${resource} ist am ${new Date(date + "T12:00:00").toLocaleDateString("de-DE")} von ${hit.startTime} bis ${hit.endTime} bereits eingeplant.`;
}

/** Schreibvorgänge, die einen Prüfungskandidaten als Kalendertermin anlegen (Entgelt wird verknüpft, nicht doppelt angelegt). */
export async function examAppointmentWrites(plan: Plan, candidate: Candidate, fallbackClass: string) {
  const db = getDb();
  const appointmentId = "exam-" + candidate.id; const now = new Date().toISOString(); const theory = plan.examType === "theoretisch";
  const endTime = theory ? "" : addMinutes(candidate.startTime, candidate.durationMinutes);
  const category = theory ? "theoriepruefung" : "praxispruefung"; const description = theory ? "Vorstellung Theorieprüfung" : "Vorstellung praktische Prüfung";
  const writes: any[] = [];
  writes.push(db.insert(appointments).values({ id: appointmentId, type: "pruefung", title: plan.title, studentId: candidate.studentId, appointmentDate: plan.examDate, startTime: theory ? "" : candidate.startTime, endTime, instructor: theory ? "" : candidate.instructor, vehicle: theory ? "" : candidate.vehicle, branch: plan.location || "Darme · Hauptstelle", status: "geplant", lessonKind: "uebungsfahrt", licenseClass: candidate.licenseClass, theoryKind: "grundstoff", coursePart: "theorie", examKind: plan.examType, examResult: candidate.examResult, startOdometer: theory ? 0 : candidate.startOdometer, endOdometer: theory ? 0 : candidate.endOdometer, note: `Aus Prüfungsplanung: ${plan.title}`, createdAt: now, updatedAt: now }));
  writes.push(db.insert(studentEvents).values({ id: "exam-result-" + candidate.id, studentId: candidate.studentId, appointmentId, kind: theory ? "pruefung_theorie" : "pruefung_praxis", eventDate: plan.examDate, quantity: 1, durationMinutes: theory ? 0 : candidate.durationMinutes, topic: theory ? "Theorieprüfung" : "Praktische Prüfung", instructor: theory ? "" : candidate.instructor, vehicle: theory ? "" : candidate.vehicle, result: candidate.examResult === "nicht_bestanden" ? "nicht bestanden" : candidate.examResult === "ausstehend" ? "" : candidate.examResult, startOdometer: theory ? 0 : candidate.startOdometer, endOdometer: theory ? 0 : candidate.endOdometer, note: plan.note }).onConflictDoUpdate({ target: studentEvents.id, set: { appointmentId } }));
  const feeId = "exam-fee-" + candidate.id; const [fee] = await db.select().from(serviceEntries).where(eq(serviceEntries.id, feeId));
  if (fee) writes.push(db.update(serviceEntries).set({ appointmentId, updatedAt: now }).where(eq(serviceEntries.id, feeId)));
  else { const price = await resolvePrice(candidate.licenseClass || fallbackClass || "B", category, candidate.studentId); writes.push(db.insert(serviceEntries).values({ id: feeId, studentId: candidate.studentId, appointmentId, kind: category, description, serviceDate: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }), quantity: 1, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, status: "offen", invoiceId: null, source: "Prüfungsplanung", note: price.note, createdAt: now, updatedAt: now })); }
  writes.push(db.update(examPlanCandidates).set({ appointmentId, updatedAt: now }).where(eq(examPlanCandidates.id, candidate.id)));
  return writes;
}

/** Trägt alle praktischen Prüfungen mit Fahrlehrer, die noch nicht im Kalender stehen, zeitgenau ein. Gibt Konflikte zurück. */
export async function syncPracticalAppointments(planId: string) {
  const db = getDb();
  const [plan] = await db.select().from(examPlans).where(eq(examPlans.id, planId));
  if (!plan || plan.examType !== "praktisch") return { created: 0, conflicts: [] as string[] };
  const pending = (await db.select().from(examPlanCandidates).where(eq(examPlanCandidates.planId, planId))).filter((c) => !c.appointmentId && c.instructor && c.startTime && c.durationMinutes);
  const conflicts: string[] = []; let created = 0;
  for (const candidate of pending) {
    const conflict = await examConflict(plan.examDate, candidate.startTime, addMinutes(candidate.startTime, candidate.durationMinutes), candidate.instructor, candidate.vehicle);
    if (conflict) { conflicts.push(conflict); continue; }
    await db.batch([...(await examAppointmentWrites(plan, candidate, candidate.licenseClass)), db.update(examPlans).set({ status: plan.status === "abgeschlossen" ? "abgeschlossen" : "geplant", updatedAt: new Date().toISOString() }).where(eq(examPlans.id, planId))] as unknown as [any, ...any[]]);
    created++;
  }
  return { created, conflicts };
}
