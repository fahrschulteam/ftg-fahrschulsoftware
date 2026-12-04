import { eventClass } from "@/lib/class-training";
import {sellCatalogueService} from "@/lib/service-sale";
import { or, and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { serviceEntries, studentEvents, students, appointments } from "../../../../../db/schema";
import { isTimedLesson, serviceCategory, serviceQuantity } from "../../../../../lib/student-record";
import { resolvePrice } from "../../../../../lib/pricing";
import { auditActor, writeAuditLog } from "@/lib/audit-log";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const { entries, events } = await ensureServices(id);
    return Response.json({ services: entries.map((entry) => { const event = events.find((e) => (e.appointmentId || e.id) === entry.appointmentId); return { ...entry, durationMinutes: event?.durationMinutes ?? 0, instructor: event?.instructor ?? "", vehicle: event?.vehicle ?? "", startOdometer: event?.startOdometer ?? 0, endOdometer: event?.endOdometer ?? 0 }; }) });
  } catch { return Response.json({ error: "Leistungen konnten nicht geladen werden." }, { status: 500 }); }
}

async function ensureServices(studentId: string) {
  const db = getDb();
  const [student, existing, lessonRows] = await Promise.all([
    db.select().from(students).where(eq(students.id, studentId)).limit(1),
    db.select().from(serviceEntries).where(eq(serviceEntries.studentId, studentId)).orderBy(desc(serviceEntries.serviceDate), desc(serviceEntries.createdAt)),
    db.select({ event: studentEvents, licenseClass: appointments.licenseClass }).from(studentEvents).leftJoin(appointments, eq(studentEvents.appointmentId, appointments.id)).where(eq(studentEvents.studentId, studentId)),
  ]);
  const lessons = lessonRows.map(row => ({ ...row.event, licenseClass: row.licenseClass || "" }));
  if (!student[0]) return { entries: existing, events: lessons };
  const now = new Date().toISOString(); let changed = false;
  // Reuse prices only within this request, preserving service-date price history.
  const prices = new Map<string, ReturnType<typeof resolvePrice>>();
  const profile = { licenseClass: student[0].licenseClass, data: JSON.parse(student[0].data || "{}") };
  const priceFor = (category: string, date: string, event?: typeof lessons[number]) => {
    const licenseClass = event ? eventClass(event, profile) : student[0].licenseClass;
    if (!licenseClass) throw new Error("Fahrerlaubnisklasse der Leistung fehlt. Bitte die Klasse im Ausbildungseintrag ergänzen.");
    const key = JSON.stringify([category, date, licenseClass, event?.vehicle]);
    let price = prices.get(key);
    if (!price) { price = resolvePrice(licenseClass, category, studentId, date, event?.vehicle); prices.set(key, price); }
    return price;
  };
  const existingAppointments = new Set(existing.map((entry) => entry.appointmentId).filter(Boolean));
  const lessonKinds = ["uebungsfahrt", "grundfahraufgabe", "ueberland", "autobahn", "dunkelheit", "unterweisung", "pruefungsfahrt", "testfahrt", "perfektionsfahrt"];
  const regularKinds = ["uebungsfahrt", "grundfahraufgabe", "unterweisung", "testfahrt", "perfektionsfahrt"];
  const missingLessons = lessons.filter((event) => serviceCategory(event.kind) && !existingAppointments.has(event.appointmentId || event.id));
  for (const event of missingLessons) {
    const category = serviceCategory(event.kind)!; const price = await priceFor(category, event.eventDate, event);
    changed = true;
    await db.insert(serviceEntries).values({ id: crypto.randomUUID(), studentId, appointmentId: event.appointmentId || event.id, kind: event.kind.startsWith("pruefung_") ? category : event.kind, description: event.kind === "pruefung_theorie" ? "Vorstellung Theorieprüfung" : event.kind === "pruefung_praxis" ? "Vorstellung praktische Prüfung" : lessonLabel(event.kind), serviceDate: event.eventDate, quantity: serviceQuantity(event), unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, status: "offen", source: event.kind.startsWith("pruefung_") ? "Prüfungstermin" : "Fahrstunde", note: price.note, createdAt: now, updatedAt: now }).onConflictDoNothing();
  }
  const unpriced = existing.filter((entry) => entry.status === "offen" && entry.unitPriceCents <= 0);
  for (const entry of unpriced) { const category = serviceCategory(entry.kind) || entry.kind; const price = await priceFor(category, entry.serviceDate, lessons.find(event => (event.appointmentId || event.id) === entry.appointmentId)); if (price.unitPriceCents > 0) { changed = true; await db.update(serviceEntries).set({ unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, note: price.note, updatedAt: now }).where(and(eq(serviceEntries.id, entry.id), eq(serviceEntries.status, "offen"), isNull(serviceEntries.invoiceId))); } }
  // Repair only open, automatically generated examination drives. Invoices stay immutable.
  for (const entry of existing.filter(entry => entry.kind === "pruefungsfahrt" && entry.status === "offen" && !entry.invoiceId && ["Fahrstunde", "Prüfungstermin"].includes(entry.source))) {
    const event = lessons.find(event => (event.appointmentId || event.id) === entry.appointmentId);
    if (!event) continue;
    const price = await priceFor("praxispruefung", entry.serviceDate, event);
    if (price.unitPriceCents <= 0 || (entry.quantity === 1 && entry.unitPriceCents === price.unitPriceCents && entry.taxRate === price.taxRate)) continue;
    changed = true;
    const repaired = await db.update(serviceEntries).set({ quantity: 1, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, note: price.note, updatedAt: now }).where(and(eq(serviceEntries.id, entry.id), eq(serviceEntries.status, "offen"), isNull(serviceEntries.invoiceId))).returning({ id: serviceEntries.id });
    if (repaired.length) await writeAuditLog({ entityType: "service", entityId: entry.id, action: "geändert", summary: "Preiszuordnung der offenen Prüfungsfahrt korrigiert.", actor: "System", details: { studentId, reason: "Prüfungsfahrt wurde bisher als Übungsfahrt statt als praktische Prüfung bepreist", before: { quantity: entry.quantity, unitPriceCents: entry.unitPriceCents, taxRate: entry.taxRate }, after: { quantity: 1, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate } } });
  }
  const openLearningMaterials = existing.filter((entry) => entry.status === "offen" && entry.kind === "lernmaterial");
  for (const entry of openLearningMaterials) { const price = await priceFor("lernmaterial", entry.serviceDate); if (entry.unitPriceCents === price.unitPriceCents && entry.taxRate === 7 && entry.note === price.note) continue; changed = true; await db.update(serviceEntries).set({ unitPriceCents: price.unitPriceCents, taxRate: 7, note: price.note, updatedAt: now }).where(and(eq(serviceEntries.id, entry.id), eq(serviceEntries.status, "offen"), isNull(serviceEntries.invoiceId))); }
  const entries = changed ? await db.select().from(serviceEntries).where(eq(serviceEntries.studentId, studentId)).orderBy(desc(serviceEntries.serviceDate), desc(serviceEntries.createdAt)) : existing;
  return { entries, events: lessons };
}

function lessonLabel(kind: string) { return ({ b197_schaltung: "B197 · Schaltstunde", b197_test: "B197 · Kompetenzfeststellung", uebungsfahrt: "Übungsfahrt", grundfahraufgabe: "Grundfahraufgaben", ueberland: "Überlandfahrt", autobahn: "Autobahnfahrt", dunkelheit: "Nachtfahrt", unterweisung: "Unterweisung", pruefungsfahrt: "Prüfungsfahrt", testfahrt: "Testfahrt", perfektionsfahrt: "Perfektionsfahrt" } as Record<string, string>)[kind] ?? "Fahrstunde"; }

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: studentId } = await params; const payload = await request.json() as Record<string, unknown>; const description = clean(payload.description, 250);
    if(payload.catalogPriceId)return await sellCatalogueService(studentId,payload,auditActor(request));
    if (!description) return Response.json({ error: "Leistungsbezeichnung fehlt." }, { status: 400 });
    const now = new Date().toISOString(); const id = crypto.randomUUID();
    await getDb().insert(serviceEntries).values({ id, studentId, appointmentId: null, kind: clean(payload.kind, 80) || "sonstige_leistung", description, serviceDate: clean(payload.serviceDate, 10) || now.slice(0, 10), quantity: Math.max(1, Math.round(Number(payload.quantity) || 1)), unitPriceCents: Math.max(0, Number(payload.unitPriceCents) || 0), taxRate: [0, 7, 19].includes(Number(payload.taxRate)) ? Number(payload.taxRate) : 19, status: "offen", invoiceId: null, source: clean(payload.source, 100) || "manuell", note: clean(payload.note, 1000), createdAt: now, updatedAt: now });
    const [added] = await getDb().select().from(serviceEntries).where(eq(serviceEntries.id,id)).limit(1);
    await writeAuditLog({ entityType: "service", entityId: id, action: "angelegt", summary: `Leistung „${description}“ wurde angelegt.`, actor:auditActor(request),details: { studentId, reason:"Manuelle Erfassung", before:null, after:added } });
    return Response.json({ ok: true, id }, { status: 201 });
  } catch { return Response.json({ error: "Leistung konnte nicht angelegt werden." }, { status: 500 }); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: studentId } = await params; const payload = await request.json() as Record<string, unknown>; const id = clean(payload.id, 80);
    if (!id) return Response.json({ error: "Leistung fehlt." }, { status: 400 });
    const reason=clean(payload.reason,500); if(reason.length<3)return Response.json({error:"Bitte einen Korrekturgrund angeben."},{status:400});
    const existing = await getDb().select().from(serviceEntries).where(and(eq(serviceEntries.id, id), eq(serviceEntries.studentId, studentId))).limit(1);
    if (!existing[0]) return Response.json({ error: "Leistung wurde nicht gefunden." }, { status: 404 });
    if (existing[0].status !== "offen" || existing[0].invoiceId) return Response.json({ error: "Bereits abgerechnete Leistungen können nicht geändert werden." }, { status: 409 });
    const description = clean(payload.description, 250) || existing[0].description;
    const serviceDate = clean(payload.serviceDate, 10) || existing[0].serviceDate;
    let quantity = Number(payload.quantity ?? existing[0].quantity);
    const link = existing[0].appointmentId;
    if (link && isTimedLesson(existing[0].kind)) {
      const [event] = await getDb().select().from(studentEvents).where(and(eq(studentEvents.studentId, studentId), or(eq(studentEvents.appointmentId, link), eq(studentEvents.id, link)))).limit(1);
      if (event?.durationMinutes) quantity = serviceQuantity(event);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate) || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100) return Response.json({ error: "Bitte Datum und Menge prüfen." }, { status: 400 });
    const changed = await getDb().update(serviceEntries).set({ description, serviceDate, quantity, unitPriceCents: Math.max(0, Number(payload.unitPriceCents) || 0), taxRate: [0, 7, 19].includes(Number(payload.taxRate)) ? Number(payload.taxRate) : existing[0].taxRate, updatedAt: new Date().toISOString() }).where(and(eq(serviceEntries.id, id), eq(serviceEntries.status, "offen"), isNull(serviceEntries.invoiceId))).returning({ id: serviceEntries.id });
    if (!changed.length) return Response.json({ error: "Die Leistung wurde inzwischen abgerechnet. Bitte die Übersicht aktualisieren." }, { status: 409 });
    const [after] = await getDb().select().from(serviceEntries).where(eq(serviceEntries.id,id)).limit(1);
    await writeAuditLog({ entityType: "service", entityId: id, action: "geändert", summary: `Leistung „${description}“ wurde geändert.`, actor:auditActor(request), details: { studentId,reason,before:existing[0],after } });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Leistung konnte nicht gespeichert werden." }, { status: 500 }); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: studentId } = await params; const payload = await request.json() as Record<string, unknown>; const id = clean(payload.id, 80);
    if (!id) return Response.json({ error: "Leistung fehlt." }, { status: 400 });
    const reason=clean(payload.reason,500); if(reason.length<3)return Response.json({error:"Bitte einen Löschgrund angeben."},{status:400});
    const db = getDb(); const [entry] = await db.select().from(serviceEntries).where(and(eq(serviceEntries.id, id), eq(serviceEntries.studentId, studentId)));
    if (!entry) return Response.json({ error: "Leistung wurde nicht gefunden." }, { status: 404 });
    if (entry.status !== "offen" || entry.invoiceId) return Response.json({ error: "Diese Leistung gehört zu einer Rechnung. Bitte zuerst die Rechnung mit Stornogrund stornieren." }, { status: 409 });
    if (entry.appointmentId) {
      const [event] = await db.select().from(studentEvents).where(and(eq(studentEvents.id, entry.appointmentId), eq(studentEvents.studentId, studentId)));
      if (!event || event.appointmentId) return Response.json({ error: "Diese Leistung stammt aus einem Termin. Bitte den zugehörigen Termin bearbeiten oder stornieren." }, { status: 409 });
      await db.batch([db.delete(serviceEntries).where(eq(serviceEntries.id, entry.id)), db.delete(studentEvents).where(eq(studentEvents.id, event.id))]);
    } else await db.delete(serviceEntries).where(eq(serviceEntries.id, entry.id));
    await writeAuditLog({ entityType: "service", entityId: entry.id, action: "gelöscht", summary: `Leistung „${entry.description}“ wurde gelöscht.`, actor:auditActor(request),details: { studentId,reason,before:entry,after:null } });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Leistung konnte nicht gelöscht werden." }, { status: 500 }); }
}
