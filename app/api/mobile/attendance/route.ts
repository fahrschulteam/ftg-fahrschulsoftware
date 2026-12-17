import { POST as completeLessonAttendance } from "../../appointments/[id]/attendance/route";
import { calendarConflict } from '@/lib/calendar-conflict';
import { instructorLogbook } from '@/lib/logbook-policy';
import {completeCalendarAppointment} from '@/lib/calendar-completion';
import { and, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appointments, mobileAttendance, serviceEntries, staffActivities, staffMembers, studentEvents, students, vehicles } from "../../../../db/schema";
import { serviceCategory } from "../../../../lib/student-record";
import { resolvePrice } from "../../../../lib/pricing";
import { contractStart } from "../../../../lib/price-change";
import { studentClasses } from "../../../../lib/class-training";
import { rawDb } from "@/db";
const clean = (v: unknown) => typeof v === "string" ? v.trim().slice(0, 120) : "";
const signature = (v: unknown) => typeof v === "string" && v.length > 100 && v.length < 200000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v);

export async function GET(request: Request) {
  try { const url = new URL(request.url); const appointmentId = url.searchParams.get("appointmentId"), studentId = url.searchParams.get("studentId");
    if (!appointmentId && !studentId) return Response.json({ error: "Termin oder Schüler fehlt." }, { status: 400 });
    const rows = await getDb().select().from(mobileAttendance).where(appointmentId ? eq(mobileAttendance.appointmentId, appointmentId) : eq(mobileAttendance.studentId, studentId!));
    return Response.json({ attendance: rows });
  } catch { return Response.json({ error: "Teilnahmen nicht verfügbar." }, { status: 500 }); }
}
export async function PUT(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>; const appointmentId = clean(body.appointmentId); const ids = [...new Set((Array.isArray(body.studentIds) ? body.studentIds : []).map(clean).filter(Boolean))];
    if (ids.length > 100) return Response.json({ error: "Maximal 100 Teilnehmer pro Termin." }, { status: 400 });
    const db = getDb(); const [appointment] = await db.select().from(appointments).where(eq(appointments.id, appointmentId));
    if (!appointment) return Response.json({ error: "Termin nicht gefunden." }, { status: 404 });
    if (appointment.type === "theorie" && ids.length) return completeLessonAttendance(new Request(request.url, { method: "POST", headers: request.headers, body: JSON.stringify({ studentIds: ids }) }), { params: Promise.resolve({ id: appointmentId }) });
    const previous = await db.select().from(mobileAttendance).where(eq(mobileAttendance.appointmentId, appointmentId));
    if (previous.some((r) => r.status !== "geplant" || r.signedAt) || appointment.status === "durchgeführt") return Response.json({ error: "Dokumentierte Teilnahmen können nicht neu zugeordnet werden." }, { status: 409 });
    if (["fahrstunde", "pruefung"].includes(appointment.type) && (ids.length !== 1 || ids[0] !== appointment.studentId)) return Response.json({ error: "Der Teilnehmer muss dem Schüler des Einzeltermins entsprechen." }, { status: 400 });
    const found = ids.length ? await db.select({ id: students.id }).from(students).where(and(inArray(students.id, ids), ne(students.status, "archiviert"))) : [];
    if (found.length !== ids.length) return Response.json({ error: "Teilnehmer nicht gefunden oder archiviert." }, { status: 400 });
    await db.batch([db.delete(mobileAttendance).where(eq(mobileAttendance.appointmentId, appointmentId)), ...ids.map((studentId) => db.insert(mobileAttendance).values({ id: `${appointmentId}:${studentId}`, appointmentId, studentId }))]);
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Teilnehmer konnten nicht gespeichert werden." }, { status: 500 }); }
}
export async function POST(request: Request) { return recordAttendance(request); }
export async function recordAttendance(request: Request, capturedAt?: string, expectedVersion?:string) {
  try {
    const body = await request.json() as Record<string, unknown>; const appointmentId = clean(body.appointmentId), studentId = clean(body.studentId); const db = getDb();
    const [appointment] = await db.select().from(appointments).where(eq(appointments.id, appointmentId));
    const [student] = await db.select().from(students).where(eq(students.id, studentId));
    if(expectedVersion&&appointment?.updatedAt!==expectedVersion)return Response.json({error:'Der Termin wurde inzwischen geändert. Bitte mit dem Büro vergleichen.'},{status:409});
    if (!appointment || !student) return Response.json({ error: "Termin oder Schüler nicht gefunden." }, { status: 404 });
    if (appointment.type === "fahrstunde" && body.action !== "absent" && !contractStart(JSON.parse(student.data || "{}"))) return Response.json({ error: "Ausbildungsvertrag fehlt: Bitte das Unterschriftsdatum im Büro erfassen, bevor mit dem Fahren begonnen wird." }, { status: 409 });
    let [row] = await db.select().from(mobileAttendance).where(and(eq(mobileAttendance.appointmentId, appointmentId), eq(mobileAttendance.studentId, studentId)));
    if (!row && appointment.studentId === studentId) { await db.insert(mobileAttendance).values({ id: `${appointmentId}:${studentId}`, appointmentId, studentId }).onConflictDoNothing(); [row] = await db.select().from(mobileAttendance).where(and(eq(mobileAttendance.appointmentId, appointmentId), eq(mobileAttendance.studentId, studentId))); }
    if (!row) return Response.json({ error: "Schüler ist diesem Termin nicht zugeordnet." }, { status: 409 });
    if (row.signedAt) return Response.json({ error: "Diese Teilnahme ist bereits unterschrieben und gesperrt." }, { status: 409 });
    if (body.action === "sign") {
      if(appointment.type==='fahrstunde'&&appointment.status!=='durchgeführt'){
        if(!signature(body.studentSignature))return Response.json({error:'Die Unterschrift des Fahrschülers wird benötigt.'},{status:400});
        if(!['geplant','bestätigt'].includes(appointment.status)||row.status!=='geplant')return Response.json({error:'Dieser Termin kann nicht unterschrieben werden.'},{status:409});
        const { enabled: logbookEnabled } = await instructorLogbook(appointment.instructor);
        const start=logbookEnabled?Number(body.startOdometer):0,end=logbookEnabled?Number(body.endOdometer):0;
        if(logbookEnabled&&appointment.vehicle&&([body.startOdometer,body.endOdometer].some(v=>v==null||v==='')||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start))return Response.json({error:'Bitte gültige Start- und Endkilometer eintragen.'},{status:400});
        const startTime=logbookEnabled&&body.startTime!==undefined?clean(body.startTime):appointment.startTime,endTime=logbookEnabled&&body.endTime!==undefined?clean(body.endTime):appointment.endTime;
        if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)||endTime<=startTime) return Response.json({error:'Bitte gültige tatsächliche Fahrtzeiten angeben.'},{status:400});
        const completed={...appointment,startTime,endTime,status:'durchgeführt',startOdometer:appointment.vehicle?start:0,endOdometer:appointment.vehicle?end:0};
        if(logbookEnabled&&appointment.vehicle){const [vehicle]=await db.select().from(vehicles).where(eq(vehicles.plate,appointment.vehicle));if(vehicle&&start<vehicle.odometer)return Response.json({error:`Startkilometer liegen unter dem Fahrzeugstand von ${vehicle.odometer} km.`},{status:409});}
        const collision=await calendarConflict(completed);if(collision)return Response.json({error:collision},{status:409});
        const snapshot=JSON.stringify({appointment:completed,student:{id:student.id,studentNo:student.studentNo,firstName:student.firstName,lastName:student.lastName},attendance:{id:row.id,status:'durchgeführt'}});
        await completeCalendarAppointment(completed,expectedVersion||appointment.updatedAt,{attendanceId:row.id,studentSignature:String(body.studentSignature),snapshot,signedAt:capturedAt});
        return Response.json({ok:true});
      }
      if (row.status !== "durchgeführt" && appointment.status !== "durchgeführt") return Response.json({ error: "Bitte die Leistung zuerst als durchgeführt dokumentieren." }, { status: 409 });
      if (!signature(body.studentSignature)) return Response.json({ error: "Die Unterschrift des Fahrschülers wird benötigt." }, { status: 400 });
      if (appointment.type !== "fahrstunde" && !signature(body.instructorSignature)) return Response.json({ error: "Die Unterschrift des Fahrlehrers wird benötigt." }, { status: 400 });
      await db.update(mobileAttendance).set({ status: "durchgeführt", studentSignature: String(body.studentSignature), instructorSignature: appointment.type === "fahrstunde" ? "" : String(body.instructorSignature), signedAt: capturedAt || new Date().toISOString(), snapshot: JSON.stringify({ appointment, student: { id: student.id, studentNo: student.studentNo, firstName: student.firstName, lastName: student.lastName }, attendance: { id: row.id, status: "durchgeführt" } }) }).where(eq(mobileAttendance.id, row.id));
      return Response.json({ ok: true });
    }
    if (row.status !== "geplant") return Response.json({ error: "Die Teilnahme wurde bereits dokumentiert." }, { status: 409 });
    if (appointment.status === "abgesagt") return Response.json({ error: "Abgesagte Termine können nicht durchgeführt werden." }, { status: 409 });
    if (body.action === "absent") {
      if (appointment.status === "durchgeführt") return Response.json({ error: "Ein durchgeführter Termin kann nicht als versäumt erfasst werden." }, { status: 409 });
      const durationMinutes = Math.max(45, (() => { const [startHour, startMinute] = appointment.startTime.split(":").map(Number), [endHour, endMinute] = appointment.endTime.split(":").map(Number); return endHour * 60 + endMinute - startHour * 60 - startMinute; })());
      const priceCategory = serviceCategory(appointment.lessonKind) || "uebungsfahrt";
      const price = appointment.type === "fahrstunde" ? await resolvePrice(student.licenseClass || appointment.licenseClass, priceCategory, studentId, appointment.appointmentDate, appointment.vehicle) : null;
      const now = new Date().toISOString();
      await db.batch([db.update(mobileAttendance).set({ status: "versäumt" }).where(eq(mobileAttendance.id, row.id)), ...(price ? [db.insert(serviceEntries).values({ id: crypto.randomUUID(), studentId, appointmentId: `missed:${row.id}`, kind: "ausfall", description: `Fehlstunde · ${durationMinutes} Minuten`, serviceDate: appointment.appointmentDate, quantity: durationMinutes / 45, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, source: "Fahrlehrer-App", note: `Automatisch nach Preisliste berechnet. ${price.note}`, createdAt: now, updatedAt: now }).onConflictDoNothing()] : []), ...(appointment.studentId === studentId ? [db.update(appointments).set({ status: "nicht_erschienen", updatedAt: now }).where(eq(appointments.id, appointmentId))] : [])]);
      if (appointment.studentId === studentId) { const people = await db.select().from(staffMembers); const person = people.find((p) => `${p.firstName} ${p.lastName}` === appointment.instructor); if (person) await db.insert(staffActivities).values({ id: `missed:${appointmentId}`, staffId: person.id, type: "sonstiges", title: "Ausfall eines Fahrtermins", startDate: appointment.appointmentDate, endDate: appointment.appointmentDate, startTime: appointment.startTime, endTime: appointment.endTime, branch: appointment.branch, status: "durchgeführt", note: "Versäumter Schülertermin", isPaid: true }).onConflictDoNothing(); }
      return Response.json({ ok: true });
    }
    if (body.action !== "complete") return Response.json({ error: "Ungültige Aktion." }, { status: 400 });
    if (["fahrstunde", "pruefung"].includes(appointment.type)) {
      if (appointment.status !== "durchgeführt") return Response.json({ error: "Bitte die Fahrstunde zuerst abschließen." }, { status: 409 });
      await db.update(mobileAttendance).set({ status: "durchgeführt" }).where(eq(mobileAttendance.id, row.id));
    } else {
      const minutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
      const durationMinutes = Math.max(0, minutes(appointment.endTime) - minutes(appointment.startTime));
      const kind = appointment.type === "theorie" ? appointment.theoryKind === "spezialstoff" ? "theorie_zusatzstoff" : "theorie_grundstoff" : appointment.coursePart === "praxis" ? "gruppenfahrt" : "kurs";
      // Klassenzuordnung: Grundstoff gilt für alle Klassen („gemeinsam“), Zusatzstoff für die gewählte Klasse des Schülers.
      const eventId = crypto.randomUUID();
      let eventClass = "";
      if (kind === "theorie_grundstoff") eventClass = "gemeinsam";
      else if (kind === "theorie_zusatzstoff") { const own = studentClasses({ licenseClass: student.licenseClass, data: JSON.parse(student.data || "{}") }); const chosen = appointment.licenseClass.split(/[,;/]/).map((c) => c.trim()).filter(Boolean); eventClass = chosen.find((c) => own.includes(c)) || (own.length === 1 ? own[0] : chosen[0] || ""); }
      const classStatement = eventClass ? [rawDb().prepare("UPDATE students SET data=json_set(CASE WHEN json_valid(data) THEN data ELSE '{}' END,'$.eventClasses.'||json_quote(?),?),updated_at=? WHERE id=?").bind(eventId, eventClass, new Date().toISOString(), studentId)] : [];
      await db.batch([db.insert(studentEvents).values({ id: eventId, studentId, appointmentId: row.id, kind, eventDate: appointment.appointmentDate, quantity: kind === "gruppenfahrt" ? durationMinutes / 45 : Math.max(1, Math.round(durationMinutes / (appointment.type === "theorie" ? 90 : 45))), durationMinutes, topic: appointment.title, instructor: appointment.instructor, vehicle: appointment.vehicle, startOdometer: appointment.startOdometer, endOdometer: appointment.endOdometer, note: appointment.note }).onConflictDoNothing(), db.update(mobileAttendance).set({ status: "durchgeführt" }).where(eq(mobileAttendance.id, row.id))]);
      for (const statement of classStatement) await statement.run();
      const remaining = await db.select().from(mobileAttendance).where(and(eq(mobileAttendance.appointmentId, appointmentId), eq(mobileAttendance.status, "geplant")));
      if (!remaining.length) await db.update(appointments).set({ status: "durchgeführt", updatedAt: new Date().toISOString() }).where(eq(appointments.id, appointmentId));
    }
    return Response.json({ ok: true });
  } catch (error) { if(error instanceof Error && error.message.startsWith("Fahrtenbuch:"))return Response.json({error:error.message},{status:409}); if(String(error).includes("logbook_conflict"))return Response.json({error:"Das Fahrtenbuch hat sich inzwischen geändert. Bitte aktualisieren und erneut prüfen."},{status:409}); console.error("mobile attendance", error); return Response.json({ error: "Teilnahme konnte nicht gespeichert werden." }, { status: 500 }); }
}
