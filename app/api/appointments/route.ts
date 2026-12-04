import { instructorLogbook } from '@/lib/logbook-policy';
import {syncTrainingCompletion} from '@/lib/training-completion';
import {calendarConflict} from "@/lib/calendar-conflict";
import { and, asc, eq, gte, inArray, lte, lt, gt, ne, or } from "drizzle-orm";
import { getDb } from "../../../db";
import { appSettings, appointments, mobileAttendance, serviceEntries, staffActivities, staffMembers, studentEvents, students, vehicles } from "../../../db/schema";
import { resolvePrice } from "../../../lib/pricing";

const types = new Set(["fahrstunde", "theorie", "pruefung", "beratung", "kurs", "sonstiges"]);
const lessonKinds = new Set(["b197_schaltung", "b197_test", "uebungsfahrt", "grundfahraufgabe", "ueberland", "autobahn", "dunkelheit", "unterweisung", "pruefungsfahrt", "testfahrt", "perfektionsfahrt"]);
const theoryKinds = new Set(["grundstoff", "spezialstoff"]);
const courseParts = new Set(["theorie", "praxis"]);
const examKinds = new Set(["theoretisch", "praktisch"]);
const examResults = new Set(["ausstehend", "bestanden", "nicht_bestanden"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(request: Request) {
  try {
    const url = new URL(request.url); const from = url.searchParams.get("from") ?? ""; const to = url.searchParams.get("to") ?? "";
    const db = getDb();
    const studentId=url.searchParams.get("studentId")||"";
    const filters=[...(from&&to?[gte(appointments.appointmentDate,from),lte(appointments.appointmentDate,to)]:[]),...(studentId?[eq(appointments.studentId,studentId)]:[])];
    const rows=await db.select().from(appointments).where(and(...filters)).orderBy(asc(appointments.appointmentDate),asc(appointments.startTime));
    const attendance: Array<{ appointmentId: string; studentId: string; status: string; signedAt: string }> = [];
    for (let index = 0; index < rows.length; index += 500) attendance.push(...await db.select({ appointmentId: mobileAttendance.appointmentId, studentId: mobileAttendance.studentId, status: mobileAttendance.status, signedAt: mobileAttendance.signedAt }).from(mobileAttendance).where(inArray(mobileAttendance.appointmentId, rows.slice(index, index + 500).map(row => row.id))));
    const attendanceByAppointment = new Map(attendance.map(entry => [`${entry.appointmentId}:${entry.studentId}`, entry]));
    const enriched = rows.map(row => {
      if (row.type !== "fahrstunde") return { ...row, signatureStatus: "not_required" as const, signedAt: "" };
      const record = row.studentId ? attendanceByAppointment.get(`${row.id}:${row.studentId}`) : undefined;
      const notRequired = ["abgesagt", "nicht_erschienen"].includes(row.status) || record?.status === "versäumt";
      return { ...row, signatureStatus: record?.signedAt ? "signed" as const : notRequired ? "not_required" as const : "missing" as const, signedAt: record?.signedAt || "" };
    });
    return Response.json({ appointments: enriched });
  } catch { return Response.json({ appointments: [], unavailable: true }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>; const type = clean(payload.type, 40); const appointmentDate = clean(payload.appointmentDate, 10); const examKind = clean(payload.examKind, 40) || "praktisch"; const theoryExam = type === "pruefung" && examKind === "theoretisch"; const startTime = theoryExam ? "" : clean(payload.startTime, 5); const endTime = theoryExam ? "" : clean(payload.endTime, 5);
    if (!types.has(type) || !appointmentDate || (!theoryExam && (!startTime || !endTime || endTime <= startTime))) return Response.json({ error: theoryExam ? "Terminart und Datum sind erforderlich." : "Terminart, Datum sowie eine gültige Start- und Endzeit sind erforderlich." }, { status: 400 });
    if(type==="fahrstunde"&&payload.pickupType==="anderer"&&!clean(payload.pickupAddress,300))return Response.json({error:"Bitte den vereinbarten Abholort eintragen."},{status:400});
    const instructor = theoryExam ? "" : clean(payload.instructor, 120); const vehicle = theoryExam || type === "theorie" ? "" : clean(payload.vehicle, 120); const studentId = clean(payload.studentId, 80) || null; const db = getDb();
    if (type === "pruefung" && !studentId) return Response.json({ error: "Für einen Prüfungstermin muss ein Fahrschüler ausgewählt werden." }, { status: 400 });
    const { enabled: logbookEnabled } = await instructorLogbook(instructor);
    const lessonKind = clean(payload.lessonKind, 40) || "uebungsfahrt"; const licenseClass = clean(payload.licenseClass, 20); const theoryKind = clean(payload.theoryKind, 40) || "grundstoff"; const coursePart = clean(payload.coursePart, 40) || "theorie"; const examResult = clean(payload.examResult, 40) || "ausstehend"; const startOdometer = logbookEnabled && vehicle ? Math.max(0, Number(payload.startOdometer) || 0) : 0; const endOdometer = logbookEnabled && vehicle ? Math.max(0, Number(payload.endOdometer) || 0) : 0;
    if(type==="fahrstunde"&&(!studentId||!licenseClass))return Response.json({error:"Bitte Fahrschüler und Fahrerlaubnisklasse auswählen."},{status:400});
    if(["theorie","sonstiges"].includes(type)&&!clean(payload.title,180))return Response.json({error:"Bitte Thema bzw. Tätigkeit angeben."},{status:400});
    if (type === "fahrstunde" && !lessonKinds.has(lessonKind)) return Response.json({ error: "Bitte eine gültige Fahrstundenart auswählen." }, { status: 400 });
    if (type === "theorie" && !theoryKinds.has(theoryKind)) return Response.json({ error: "Bitte Grundstoff oder Spezialstoff auswählen." }, { status: 400 });
    if (type === "kurs" && !courseParts.has(coursePart)) return Response.json({ error: "Bitte Theorie oder Praxis auswählen." }, { status: 400 });
    if (type === "pruefung" && (!examKinds.has(examKind) || !examResults.has(examResult))) return Response.json({ error: "Bitte Prüfungsart und Ergebnis vollständig auswählen." }, { status: 400 });
    if (vehicle && endOdometer && endOdometer < startOdometer) return Response.json({ error: "Der Kilometerstand am Ende darf nicht kleiner sein als zu Beginn." }, { status: 400 });
    if (vehicle && startOdometer) {
      const selectedVehicle = await db.select({ odometer: vehicles.odometer }).from(vehicles).where(eq(vehicles.plate, vehicle)).limit(1);
      if (selectedVehicle[0] && startOdometer < selectedVehicle[0].odometer) return Response.json({ error: `Der Startkilometerstand darf nicht unter dem zuletzt erfassten Fahrzeugstand von ${selectedVehicle[0].odometer.toLocaleString("de-DE")} km liegen.` }, { status: 400 });
    }
    const collision=await calendarConflict({appointmentDate,startTime,endTime,instructor,vehicle,studentId});
    if(collision)return Response.json({error:collision},{status:409});
    const resourceConditions = [];
    if (instructor) resourceConditions.push(eq(appointments.instructor, instructor));
    if (vehicle) resourceConditions.push(eq(appointments.vehicle, vehicle));
    if (resourceConditions.length) {
      const conflict = await db.select({ id: appointments.id, instructor: appointments.instructor, vehicle: appointments.vehicle, startTime: appointments.startTime, endTime: appointments.endTime }).from(appointments)
        .where(and(eq(appointments.appointmentDate, appointmentDate), ne(appointments.status, "abgesagt"), lt(appointments.startTime, endTime), gt(appointments.endTime, startTime), or(...resourceConditions))).limit(1);
      if (conflict.length) {
        const reason = instructor && conflict[0].instructor === instructor ? `Fahrlehrer ${instructor}` : `Fahrzeug ${vehicle}`;
        return Response.json({ error: `${reason} ist von ${conflict[0].startTime} bis ${conflict[0].endTime} bereits eingeplant.`, conflict: conflict[0] }, { status: 409 });
      }
    }
    if (instructor) {
      const people = await db.select({ id: staffMembers.id, firstName: staffMembers.firstName, lastName: staffMembers.lastName }).from(staffMembers);
      const person = people.find((item) => `${item.firstName} ${item.lastName}` === instructor);
      if (person) {
        const blocked = await db.select().from(staffActivities).where(and(eq(staffActivities.staffId, person.id), lte(staffActivities.startDate, appointmentDate), gte(staffActivities.endDate, appointmentDate), ne(staffActivities.status, "abgesagt")));
        const conflict = blocked.find((item) => !item.startTime || !item.endTime || (item.startTime < endTime && item.endTime > startTime));
        if (conflict) return Response.json({ error: `${instructor} ist an diesem Tag durch „${conflict.title || activityTypeLabel(conflict.type)}“ blockiert.` }, { status: 409 });
      }
    }
    const id = crypto.randomUUID(); const now = new Date().toISOString();
    await db.insert(appointments).values({ id, type, title: clean(payload.title, 180), pickupType: ["zuhause","schule","arbeit","anderer"].includes(String(payload.pickupType))?String(payload.pickupType):"zuhause", pickupAddress: clean(payload.pickupAddress,300), studentId, appointmentDate, startTime, endTime, instructor, vehicle, branch: clean(payload.branch, 120) || "Darme · Hauptstelle", status: "geplant", lessonKind, licenseClass, theoryKind, coursePart, examKind, examResult, startOdometer, endOdometer, note: clean(payload.note, 2000), createdAt: now, updatedAt: now });
    if (type === "pruefung" && studentId) await createExamService({ id, studentId, appointmentDate, examKind, examResult, licenseClass, startTime, endTime, instructor, vehicle, startOdometer, endOdometer, note: clean(payload.note, 2000) });
    if(studentId) await syncTrainingCompletion(studentId);
    return Response.json({ ok: true, id }, { status: 201 });
  } catch(error) { return Response.json({ error: String(error).includes("calendar_collision")?"Kollision: Schüler, Fahrlehrer oder Fahrzeug ist bereits zeitgleich eingeplant. Bitte Kalender aktualisieren.":"Termin konnte nicht gespeichert werden." }, { status: String(error).includes("calendar_collision")?409:500 }); }
}

async function createExamService(appointment: { id: string; studentId: string; appointmentDate: string; examKind: string; examResult: string; licenseClass: string; startTime: string; endTime: string; instructor: string; vehicle: string; startOdometer: number; endOdometer: number; note: string }) {
  const db = getDb(); const student = await db.select({ licenseClass: students.licenseClass }).from(students).where(eq(students.id, appointment.studentId)).limit(1);
  const category = appointment.examKind === "theoretisch" ? "theoriepruefung" : "praxispruefung"; const description = appointment.examKind === "theoretisch" ? "Vorstellung Theorieprüfung" : "Vorstellung praktische Prüfung"; const price = await resolvePrice(appointment.licenseClass || student[0]?.licenseClass || "", category, appointment.studentId, appointment.appointmentDate, appointment.vehicle); const now = new Date().toISOString();
  const durationMinutes = appointment.examKind === "theoretisch" ? 0 : minutesBetween(appointment.startTime, appointment.endTime);
  await db.insert(studentEvents).values({ id: crypto.randomUUID(), studentId: appointment.studentId, appointmentId: appointment.id, kind: appointment.examKind === "theoretisch" ? "pruefung_theorie" : "pruefung_praxis", eventDate: appointment.appointmentDate, quantity: 1, durationMinutes, topic: appointment.examKind === "theoretisch" ? "Theorieprüfung" : "Praktische Prüfung", instructor: appointment.examKind === "theoretisch" ? "" : appointment.instructor, vehicle: appointment.examKind === "theoretisch" ? "" : appointment.vehicle, result: appointment.examResult === "nicht_bestanden" ? "nicht bestanden" : appointment.examResult === "ausstehend" ? "" : appointment.examResult, startOdometer: appointment.examKind === "theoretisch" ? 0 : appointment.startOdometer, endOdometer: appointment.examKind === "theoretisch" ? 0 : appointment.endOdometer, note: appointment.note }).onConflictDoNothing();
  await db.insert(serviceEntries).values({ id: crypto.randomUUID(), studentId: appointment.studentId, appointmentId: appointment.id, kind: category, description, serviceDate: appointment.appointmentDate, quantity: 1, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, status: "offen", invoiceId: null, source: "Prüfungstermin", note: price.note, createdAt: now, updatedAt: now }).onConflictDoNothing();
}

function minutesBetween(start: string, end: string) { const [startHour, startMinute] = start.split(":").map(Number); const [endHour, endMinute] = end.split(":").map(Number); return Math.max(0, endHour * 60 + endMinute - startHour * 60 - startMinute); }

function activityTypeLabel(type: string) { return ({ urlaub: "Urlaub", krankheit: "Krankheit", fortbildung: "Fortbildung", bkf_modul: "BKF-Modul", bgq: "Beschleunigte Grundqualifikation", gabelstapler: "Gabelstaplerkurs", ladungskran: "Ladekrankurs", adr_basis: "ADR Basiskurs", adr_tank: "ADR Aufbaukurs Tank", adr_fortbildung: "ADR-Fortbildung", theorieunterricht: "Theorieunterricht", pruefung: "Prüfung", buero: "Bürotätigkeit", fahrzeugpflege: "Fahrzeugpflege", vor_nachbereitung: "Vor- und Nachbereitung", sonstiges: "Sonstige Tätigkeit" } as Record<string, string>)[type] ?? type; }
