import {validateExamList,examFailure} from '@/lib/exam-booking';
import {syncTrainingCompletion} from '@/lib/training-completion';
import { and, eq, gt, lt, ne, or } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { appointments, examPlanCandidates, examPlans, serviceEntries, studentEvents, students } from "../../../../../db/schema";
import { resolvePrice } from "../../../../../lib/pricing";

function addMinutes(time: string, minutes: number) { if (!time) return ""; const [hours, mins] = time.split(":").map(Number); const total = hours * 60 + mins + minutes; return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`; }

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: planId } = await params; const db = getDb(); const [plan] = await db.select().from(examPlans).where(eq(examPlans.id, planId)).limit(1); if (!plan) return Response.json({ error: "Prüfungsplanung wurde nicht gefunden." }, { status: 404 });
    const candidates = await db.select().from(examPlanCandidates).where(eq(examPlanCandidates.planId, planId)); if (!candidates.length) return Response.json({ error: "Bitte zuerst Prüfungskandidaten zuordnen." }, { status: 400 });
    const pending = candidates.filter((candidate) => !candidate.appointmentId); if (!pending.length) return Response.json({ error: "Alle Prüfungstermine wurden bereits übernommen." }, { status: 409 });
    if (plan.examType === "praktisch") {
      validateExamList(plan,candidates);
      const incomplete = pending.find((candidate) => !candidate.startTime || !candidate.durationMinutes || !candidate.instructor);
      if (incomplete) return Response.json({ error: "Bei praktischen Prüfungen sind je Kandidat Zeit und Fahrlehrer erforderlich." }, { status: 400 });
      const invalidKm = pending.find((candidate) => candidate.endOdometer && candidate.endOdometer < candidate.startOdometer); if (invalidKm) return Response.json({ error: "Mindestens ein Endkilometerstand liegt unter dem Anfangsstand." }, { status: 400 });
      for (let leftIndex = 0; leftIndex < pending.length; leftIndex += 1) {
        const left = pending[leftIndex]; const leftEnd = addMinutes(left.startTime, left.durationMinutes);
        for (let rightIndex = leftIndex + 1; rightIndex < pending.length; rightIndex += 1) {
          const right = pending[rightIndex]; const rightEnd = addMinutes(right.startTime, right.durationMinutes); const overlaps = left.startTime < rightEnd && right.startTime < leftEnd;
          if (overlaps && (left.instructor === right.instructor || left.vehicle === right.vehicle)) {
            const resource = left.instructor === right.instructor ? `Fahrlehrer ${left.instructor}` : `Fahrzeug ${left.vehicle}`;
            return Response.json({ error: `${resource} ist innerhalb dieser Prüfungsplanung zeitgleich mehrfach eingetragen.` }, { status: 409 });
          }
        }
      }
      for (const candidate of pending) {
        const endTime = addMinutes(candidate.startTime, candidate.durationMinutes);
        const conflict = await db.select({ instructor: appointments.instructor, vehicle: appointments.vehicle, startTime: appointments.startTime, endTime: appointments.endTime }).from(appointments).where(and(eq(appointments.appointmentDate, plan.examDate), ne(appointments.status, "abgesagt"), lt(appointments.startTime, endTime), gt(appointments.endTime, candidate.startTime), or(eq(appointments.instructor, candidate.instructor), candidate.vehicle ? eq(appointments.vehicle, candidate.vehicle) : undefined))).limit(1);
        if (conflict[0]) { const resource = conflict[0].instructor === candidate.instructor ? `Fahrlehrer ${candidate.instructor}` : `Fahrzeug ${candidate.vehicle}`; return Response.json({ error: `${resource} ist von ${conflict[0].startTime} bis ${conflict[0].endTime} bereits eingeplant.` }, { status: 409 }); }
      }
    }
    const studentRows = await db.select({ id: students.id, licenseClass: students.licenseClass }).from(students); const classByStudent = new Map(studentRows.map((student) => [student.id, student.licenseClass])); let created = 0;
    const writes:any[]=[];
    for (const candidate of pending) {
      const appointmentId = "exam-"+candidate.id; const now = new Date().toISOString(); const theory = plan.examType === "theoretisch"; const endTime = theory ? "" : addMinutes(candidate.startTime, candidate.durationMinutes); const category = theory ? "theoriepruefung" : "praxispruefung"; const description = theory ? "Vorstellung Theorieprüfung" : "Vorstellung praktische Prüfung"; const price = await resolvePrice(candidate.licenseClass || classByStudent.get(candidate.studentId) || "B", category, candidate.studentId);
      writes.push(db.insert(appointments).values({ id: appointmentId, type: "pruefung", title: plan.title, studentId: candidate.studentId, appointmentDate: plan.examDate, startTime: theory ? "" : candidate.startTime, endTime, instructor: theory ? "" : candidate.instructor, vehicle: theory ? "" : candidate.vehicle, branch: plan.location || "Darme · Hauptstelle", status: "geplant", lessonKind: "uebungsfahrt", licenseClass: candidate.licenseClass, theoryKind: "grundstoff", coursePart: "theorie", examKind: plan.examType, examResult: candidate.examResult, startOdometer: theory ? 0 : candidate.startOdometer, endOdometer: theory ? 0 : candidate.endOdometer, note: `Aus Prüfungsplanung: ${plan.title}`, createdAt: now, updatedAt: now }));
      writes.push(db.insert(studentEvents).values({ id: "exam-result-"+candidate.id, studentId: candidate.studentId, appointmentId, kind: theory ? "pruefung_theorie" : "pruefung_praxis", eventDate: plan.examDate, quantity: 1, durationMinutes: theory ? 0 : candidate.durationMinutes, topic: theory ? "Theorieprüfung" : "Praktische Prüfung", instructor: theory ? "" : candidate.instructor, vehicle: theory ? "" : candidate.vehicle, result: candidate.examResult === "nicht_bestanden" ? "nicht bestanden" : candidate.examResult === "ausstehend" ? "" : candidate.examResult, startOdometer: theory ? 0 : candidate.startOdometer, endOdometer: theory ? 0 : candidate.endOdometer, note: plan.note }).onConflictDoUpdate({target:studentEvents.id,set:{appointmentId}}));
      const feeId='exam-fee-'+candidate.id;const [fee]=await db.select().from(serviceEntries).where(eq(serviceEntries.id,feeId));
      if(fee)writes.push(db.update(serviceEntries).set({appointmentId,updatedAt:now}).where(eq(serviceEntries.id,feeId)));
      else writes.push(db.insert(serviceEntries).values({id:feeId,studentId:candidate.studentId,appointmentId,kind:category,description,serviceDate:new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}),quantity:1,unitPriceCents:price.unitPriceCents,taxRate:price.taxRate,status:'offen',invoiceId:null,source:'Prüfungsplanung',note:price.note,createdAt:now,updatedAt:now}));
      writes.push(db.update(examPlanCandidates).set({ appointmentId, updatedAt: now }).where(eq(examPlanCandidates.id, candidate.id))); created += 1;
    }
    writes.push(db.update(examPlans).set({ status: "geplant", updatedAt: new Date().toISOString() }).where(eq(examPlans.id, planId)));
    await db.batch(writes as [any,...any[]]);
    for(const studentId of new Set(candidates.map(c=>c.studentId))) await syncTrainingCompletion(studentId);
    return Response.json({ ok: true, created });
  } catch (error) { console.error("exam plan finalize failed", error); return examFailure(error); }
}
