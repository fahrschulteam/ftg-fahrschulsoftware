import {syncTrainingCompletion} from '@/lib/training-completion';
import { legacyEvents } from "@/lib/legacy-events";
import {studentClasses} from '@/lib/class-training';
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { appointments, examPlanCandidates, serviceEntries, studentEvents, students, legacySnapshots, legacyTrainings } from "../../../../../db/schema";
import { odometers, isTimedLesson, practicalKinds, serviceCategory, serviceQuantity } from "../../../../../lib/student-record";
import { resolvePrice } from "../../../../../lib/pricing";

const kinds = new Set([...practicalKinds, "theorie_grundstoff", "theorie_zusatzstoff", "uebungsfahrt", "ueberland", "autobahn", "dunkelheit", "pruefungsfahrt", "pruefung_theorie", "pruefung_praxis", "unterlage", "beratung", "notiz"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const db = getDb();
    const [rows, studentRows, historical] = await Promise.all([
      db.select({ event: studentEvents, startTime: appointments.startTime, licenseClass: appointments.licenseClass }).from(studentEvents).leftJoin(appointments, eq(studentEvents.appointmentId, appointments.id)).where(eq(studentEvents.studentId, id)).orderBy(desc(studentEvents.eventDate), desc(studentEvents.createdAt)),
      db.select().from(students).where(eq(students.id,id)).limit(1),
      db.select().from(legacyTrainings).where(eq(legacyTrainings.studentId,id)),
    ]);
    const data=JSON.parse(studentRows[0]?.data||"{}");
    const names: { instructors: Record<string,string>; vehicles: Record<string,string> } = { instructors: {}, vehicles: {} };
    if (historical.length) {
      const snapshots=await getDb().select({ kind:legacySnapshots.kind,sourceKey:legacySnapshots.sourceKey,payload:legacySnapshots.payload }).from(legacySnapshots).where(sql`${legacySnapshots.kind} IN ('staff', 'vehicle')`);
      for (const snapshot of snapshots) {
        const record=JSON.parse(snapshot.payload) as Record<string,unknown>;
        if (snapshot.kind==='staff') names.instructors[snapshot.sourceKey]=[record.Vorname,record.Name].filter(Boolean).join(' ').trim();
        if (snapshot.kind==='vehicle') names.vehicles[snapshot.sourceKey]=[record.Kennzeichen,record.Bezeichnung].filter(Boolean).join(' · ').trim();
      }
    }
    return Response.json({ events: [...rows.map((row) => ({ ...row.event, licenseClass: data.eventClasses?.[row.event.id] || row.licenseClass || "", startTime: row.startTime ?? "" })), ...legacyEvents(historical,names)] });
  } catch { return Response.json({ events: [], unavailable: true }); }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: studentId } = await params; const payload = await request.json() as Record<string, unknown>;
    const kind = clean(payload.kind, 60); const eventDate = clean(payload.eventDate, 10); const appointmentId = clean(payload.appointmentId, 80) || null;
    if (!kinds.has(kind) || !eventDate) return Response.json({ error: "Art und Datum sind erforderlich." }, { status: 400 });
    const theoryExam = kind === "pruefung_theorie";
    const vehicle = theoryExam ? "" : clean(payload.vehicle, 120);
    let distance; try { distance = odometers(payload, vehicle); } catch (error) { return Response.json({ error: (error as Error).message }, { status: 400 }); }
    const { startOdometer, endOdometer } = distance;
    const durationMinutes = theoryExam ? 0 : Number(payload.durationMinutes ?? 0);
    const quantity = serviceQuantity({kind, durationMinutes, quantity: Number(payload.quantity ?? 1)});
    if ((isTimedLesson(kind) ? durationMinutes <= 0 : !Number.isInteger(quantity)) || !Number.isFinite(quantity) || quantity <= 0 || quantity > 32 || !Number.isInteger(durationMinutes) || durationMinutes < 0 || durationMinutes > 1440) return Response.json({ error: "Bitte gültige Einheiten und Dauer eintragen." }, { status: 400 });
    const db = getDb(); const student = await db.select({ id: students.id, licenseClass: students.licenseClass, data:students.data }).from(students).where(eq(students.id, studentId)).limit(1);
    if (!student.length) return Response.json({ error: "Fahrschüler nicht gefunden." }, { status: 404 });
    if (appointmentId) { const existing = await db.select({ id: studentEvents.id }).from(studentEvents).where(eq(studentEvents.appointmentId, appointmentId)).limit(1); if (existing.length) return Response.json({ error: "Diese Fahrstunde wurde bereits dokumentiert." }, { status: 409 }); }
    if (appointmentId) {
      const [appointment] = await db.select().from(appointments).where(and(eq(appointments.id, appointmentId), eq(appointments.studentId, studentId)));
      if (!appointment) return Response.json({ error: "Termin gehört nicht zu diesem Fahrschüler." }, { status: 400 });
    }
    const classes=studentClasses({licenseClass:student[0].licenseClass,data:JSON.parse(student[0].data)});
    const selectedClass=clean(payload.licenseClass,20)||(classes.length===1?classes[0]:'');
    if(!classes.includes(selectedClass)&&!(selectedClass==='gemeinsam'&&kind==='theorie_grundstoff'))return Response.json({error:'Bitte eine zugehörige Fahrerlaubnisklasse wählen.'},{status:400});
    const id = crypto.randomUUID(); const now = new Date().toISOString();
    const insertEvent = db.insert(studentEvents).values({ id, studentId, appointmentId, kind, eventDate, quantity, durationMinutes,
      topic: clean(payload.topic), instructor: theoryExam ? "" : clean(payload.instructor, 120), vehicle, result: clean(payload.result, 80), startOdometer, endOdometer, note: clean(payload.note, 2000) });
    const classUpdate=db.update(students).set({data:sql`json_set(${students.data}, ${"$.eventClasses."+id}, ${selectedClass})`}).where(eq(students.id,studentId));
    const category = serviceCategory(kind);
    if (category) {
      const price = await resolvePrice(selectedClass, category, studentId, eventDate, vehicle);
      const description = kind === "pruefung_theorie" ? "Vorstellung Theorieprüfung" : kind === "pruefung_praxis" ? "Vorstellung praktische Prüfung" : kind.replaceAll("_", " ");
      await db.batch([insertEvent, classUpdate, db.insert(serviceEntries).values({ id: crypto.randomUUID(), studentId, appointmentId: appointmentId || id, kind: category === "theoriepruefung" || category === "praxispruefung" ? category : kind, description, serviceDate: eventDate, quantity: serviceQuantity({ kind, quantity, durationMinutes }), unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, status: "offen", source: kind.startsWith("pruefung_") ? "Prüfungstermin" : "Fahrstunde", note: price.note, createdAt: now, updatedAt: now }).onConflictDoNothing()]);
    } else await db.batch([insertEvent,classUpdate]);
    if (appointmentId) await db.update(appointments).set({ status: "durchgeführt", updatedAt: now }).where(and(eq(appointments.id, appointmentId), eq(appointments.studentId, studentId)));
    await syncTrainingCompletion(studentId);
    return Response.json({ ok: true, id }, { status: 201 });
  } catch { return Response.json({ error: "Eintrag konnte nicht gespeichert werden." }, { status: 500 }); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: studentId } = await params; const url = new URL(request.url); const eventId = url.searchParams.get("eventId") ?? "";
    if (!eventId) return Response.json({ error: "Eintrag fehlt." }, { status: 400 });
    const db = getDb(); const [event] = await db.select().from(studentEvents).where(and(eq(studentEvents.id, eventId), eq(studentEvents.studentId, studentId)));
    if (!event) return Response.json({ error: "Eintrag nicht gefunden." }, { status: 404 });
    if (event.appointmentId) return Response.json({ error: "Bitte diesen Eintrag im zugehörigen Termin bearbeiten." }, { status: 409 });
    const [service] = await db.select().from(serviceEntries).where(and(eq(serviceEntries.appointmentId, eventId), eq(serviceEntries.studentId, studentId)));
    if (service && (service.status !== "offen" || service.invoiceId)) return Response.json({ error: "Abgerechnete Einträge können nicht gelöscht werden. Bitte zuerst die Rechnung korrigieren." }, { status: 409 });
    await db.batch([db.delete(serviceEntries).where(and(eq(serviceEntries.appointmentId, eventId), eq(serviceEntries.studentId, studentId))), db.delete(studentEvents).where(and(eq(studentEvents.id, eventId), eq(studentEvents.studentId, studentId)))]);
    await syncTrainingCompletion(studentId);
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Eintrag konnte nicht gelöscht werden." }, { status: 500 }); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: studentId } = await params; const payload = await request.json() as Record<string, unknown>; const result = clean(payload.result, 80);
    if (!["", "bestanden", "nicht bestanden"].includes(result)) return Response.json({ error: "Ungültiges Ergebnis." }, { status: 400 });
    const db = getDb(); const [event] = await db.select().from(studentEvents).where(and(eq(studentEvents.id, clean(payload.eventId, 80)), eq(studentEvents.studentId, studentId)));
    if (!event || !["pruefung_theorie", "pruefung_praxis"].includes(event.kind)) return Response.json({ error: "Prüfung nicht gefunden." }, { status: 404 });
    const update = db.update(studentEvents).set({ result }).where(eq(studentEvents.id, event.id));
    if (event.appointmentId) { const examResult = result === "nicht bestanden" ? "nicht_bestanden" : result || "ausstehend"; await db.batch([update, db.update(appointments).set({ examResult, updatedAt: new Date().toISOString() }).where(and(eq(appointments.id, event.appointmentId), eq(appointments.studentId, studentId))), db.update(examPlanCandidates).set({ examResult, updatedAt: new Date().toISOString() }).where(and(eq(examPlanCandidates.appointmentId, event.appointmentId), eq(examPlanCandidates.studentId, studentId)))]); }
    else await update;
    await syncTrainingCompletion(studentId);
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Ergebnis konnte nicht gespeichert werden." }, { status: 500 }); }
}
