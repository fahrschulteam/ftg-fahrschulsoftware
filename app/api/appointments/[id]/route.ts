import { instructorLogbook } from '@/lib/logbook-policy';
import {syncTrainingCompletion} from '@/lib/training-completion';
import {completeCalendarAppointment} from "@/lib/calendar-completion";
import {calendarConflict} from "@/lib/calendar-conflict";
import { serviceCategory, serviceQuantity } from "../../../../lib/student-record";
import { hasRecordedAttendance } from "../../../../lib/mobile-lock";
import { and, eq, gt, gte, lt, lte, ne, or } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appSettings, appointments, mobileAttendance, serviceEntries, staffActivities, staffMembers, studentEvents, students, vehicleTrips, vehicles } from "../../../../db/schema";
import { resolvePrice } from "../../../../lib/pricing";
import { contractStart } from "../../../../lib/price-change";

const types = new Set(["fahrstunde", "theorie", "pruefung", "beratung", "kurs", "sonstiges"]);
const statuses = new Set(["geplant", "bestätigt", "durchgeführt", "abgesagt", "nicht_erschienen"]);
const lessonKinds = new Set(["b197_schaltung", "b197_test", "uebungsfahrt", "grundfahraufgabe", "ueberland", "autobahn", "dunkelheit", "unterweisung", "pruefungsfahrt", "testfahrt", "perfektionsfahrt"]);
const theoryKinds = new Set(["grundstoff", "spezialstoff"]);
const courseParts = new Set(["theorie", "praxis"]);
const examKinds = new Set(["theoretisch", "praktisch"]);
const examResults = new Set(["ausstehend", "bestanden", "nicht_bestanden"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const expected=request.headers.get("x-ftg-expected-version"); if(expected){const [base]=await getDb().select({updatedAt:appointments.updatedAt}).from(appointments).where(eq(appointments.id,id));if(base?.updatedAt!==expected)return Response.json({error:"Der Termin wurde inzwischen geändert. Bitte mit dem Büro vergleichen."},{status:409});} if (await hasRecordedAttendance(id)) return Response.json({ error: "Dokumentierte oder unterschriebene Teilnahmen sperren diesen Termin. Eine Korrektur muss separat erfasst werden." }, { status: 409 }); const payload = await request.json() as Record<string, unknown>; const status = clean(payload.status, 30);
    const fullUpdate = "appointmentDate" in payload || "startTime" in payload || "endTime" in payload || "type" in payload;
    if (!fullUpdate) {
      if (!statuses.has(status)) return Response.json({ error: "Ungültiger Terminstatus." }, { status: 400 });
      const db = getDb();
      const current = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
      const { enabled: logbookEnabled } = await instructorLogbook(current[0]?.instructor || "");
      if (!current[0]) return Response.json({ error: "Termin nicht gefunden." }, { status: 404 });
      if(status==="durchgeführt"&&["fahrstunde","sonstiges"].includes(current[0].type)){if(current[0].status===status)return Response.json({ok:true});return Response.json({error:"Bitte den Termin öffnen und die Durchführung mit allen Angaben bestätigen."},{status:400});}
      if(current[0].status==="durchgeführt"&&["fahrstunde","sonstiges"].includes(current[0].type))return Response.json({error:"Dieser Termin ist abgeschlossen. Eine Korrektur muss separat erfasst werden."},{status:409});
      const collision=await calendarConflict({...current[0],status});if(collision)return Response.json({error:collision},{status:409});
      if(status==="durchgeführt"&&["theorie","kurs"].includes(current[0].type))return Response.json({error:"Bitte zuerst die Teilnehmer des Unterrichts bestätigen."},{status:409});
      const lockedTrip = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(eq(vehicleTrips.appointmentId, id)).limit(1);
      if (lockedTrip[0] && status !== "durchgeführt") return Response.json({ error: "Diese Fahrstunde ist bereits im Fahrtenbuch festgeschrieben und kann nicht zurückgesetzt werden." }, { status: 409 });
      if (logbookEnabled && status === "durchgeführt" && current[0].type === "fahrstunde" && current[0].vehicle && (!current[0].startOdometer || !current[0].endOdometer)) return Response.json({ error: "Bitte die Fahrstunde öffnen und Start- sowie Endkilometer eintragen, bevor sie abgeschlossen wird." }, { status: 400 });
      const changed=await db.update(appointments).set({ status, updatedAt: new Date().toISOString() }).where(and(eq(appointments.id, id),expected?eq(appointments.updatedAt,expected):undefined)).run();if(expected&&!changed.meta.changes)return Response.json({error:"Der Termin wurde inzwischen geändert."},{status:409});
      const rows = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
      if (rows[0]) await syncAppointmentData(rows[0]);
    if(rows[0]?.studentId) await syncTrainingCompletion(rows[0].studentId);
      return Response.json({ ok: true });
    }
    const type = clean(payload.type, 40); const appointmentDate = clean(payload.appointmentDate, 10); const examKind = clean(payload.examKind, 40) || "praktisch"; const theoryExam = type === "pruefung" && examKind === "theoretisch"; const startTime = theoryExam ? "" : clean(payload.startTime, 5); const endTime = theoryExam ? "" : clean(payload.endTime, 5);
    if (!types.has(type) || !appointmentDate || (!theoryExam && (!startTime || !endTime || endTime <= startTime)) || !statuses.has(status)) return Response.json({ error: theoryExam ? "Terminart, Datum und Status sind erforderlich." : "Terminart, Datum, Status sowie eine gültige Start- und Endzeit sind erforderlich." }, { status: 400 });
    if(type==="fahrstunde"&&payload.pickupType==="anderer"&&!clean(payload.pickupAddress,300))return Response.json({error:"Bitte den vereinbarten Abholort eintragen."},{status:400});
    const instructor = theoryExam ? "" : clean(payload.instructor, 120); const vehicle = theoryExam || type === "theorie" ? "" : clean(payload.vehicle, 120); const studentId = clean(payload.studentId, 80) || null; const db = getDb(); const logbookEnabled = (await instructorLogbook(instructor)).enabled; const resourceConditions = [];
    if(["theorie","kurs"].includes(type)&&status==="durchgeführt")return Response.json({error:"Bitte die Teilnehmer bestätigen, um den Unterricht abzuschließen."},{status:409});
    if (type === "pruefung" && !studentId) return Response.json({ error: "Für einen Prüfungstermin muss ein Fahrschüler ausgewählt werden." }, { status: 400 });
    const currentAppointment = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (!currentAppointment[0]) return Response.json({ error: "Termin nicht gefunden." }, { status: 404 });
    const billed=await db.select({id:serviceEntries.id}).from(serviceEntries).where(and(eq(serviceEntries.appointmentId,id),ne(serviceEntries.status,"offen"))).limit(1);
    if(billed[0]||(["fahrstunde","sonstiges"].includes(currentAppointment[0].type)&&currentAppointment[0].status==="durchgeführt"))return Response.json({error:"Der Termin ist bereits abgeschlossen. Eine Korrektur muss separat erfasst werden."},{status:409});
    const lockedTrip = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(eq(vehicleTrips.appointmentId, id)).limit(1);
    if (lockedTrip[0]) return Response.json({ error: "Diese Fahrstunde ist bereits im Fahrtenbuch festgeschrieben. Korrekturen werden später als eigener Nachtrag erfasst." }, { status: 409 });
    const lessonKind = clean(payload.lessonKind, 40) || "uebungsfahrt"; const licenseClass = clean(payload.licenseClass, 20); const theoryKind = clean(payload.theoryKind, 40) || "grundstoff"; const coursePart = clean(payload.coursePart, 40) || "theorie"; const examResult = clean(payload.examResult, 40) || "ausstehend"; const startOdometer = logbookEnabled && vehicle ? Math.max(0, Number(payload.startOdometer) || 0) : 0; const endOdometer = logbookEnabled && vehicle ? Math.max(0, Number(payload.endOdometer) || 0) : 0;
    if(type==="fahrstunde"&&(!studentId||!licenseClass))return Response.json({error:"Bitte Fahrschüler und Fahrerlaubnisklasse auswählen."},{status:400});
    if (type === "fahrstunde" && status === "durchgeführt" && studentId) {
      const [signedStudent] = await db.select({data:students.data}).from(students).where(eq(students.id,studentId)).limit(1);
      const signed = signedStudent && contractStart(JSON.parse(signedStudent.data || "{}"));
      if (!signed || signed > appointmentDate) return Response.json({error:"Ausbildungsvertrag fehlt: Unterschriftsdatum vor der Fahrstunde im Büro erfassen."},{status:409});
    }
    if(["theorie","sonstiges"].includes(type)&&!clean(payload.title,180))return Response.json({error:"Bitte Thema bzw. Tätigkeit angeben."},{status:400});
    if (type === "fahrstunde" && !lessonKinds.has(lessonKind)) return Response.json({ error: "Bitte eine gültige Fahrstundenart auswählen." }, { status: 400 });
    if (type === "theorie" && !theoryKinds.has(theoryKind)) return Response.json({ error: "Bitte Grundstoff oder Spezialstoff auswählen." }, { status: 400 });
    if (type === "kurs" && !courseParts.has(coursePart)) return Response.json({ error: "Bitte Theorie oder Praxis auswählen." }, { status: 400 });
    if (type === "pruefung" && (!examKinds.has(examKind) || !examResults.has(examResult))) return Response.json({ error: "Bitte Prüfungsart und Ergebnis vollständig auswählen." }, { status: 400 });
    if (vehicle && endOdometer && endOdometer < startOdometer) return Response.json({ error: "Der Kilometerstand am Ende darf nicht kleiner sein als zu Beginn." }, { status: 400 });
    if (logbookEnabled && ["fahrstunde","sonstiges"].includes(type) && status === "durchgeführt" && vehicle && (payload.startOdometer === "" || payload.startOdometer == null || payload.endOdometer === "" || payload.endOdometer == null || !Number.isFinite(Number(payload.startOdometer)) || !Number.isFinite(Number(payload.endOdometer)) || Number(payload.startOdometer)<0 || Number(payload.endOdometer)<0 || endOdometer < startOdometer)) return Response.json({ error: "Bei einer durchgeführten Fahrstunde sind Start- und Endkilometer erforderlich." }, { status: 400 });
    if (["fahrstunde","sonstiges"].includes(type) && vehicle && startOdometer) {
      const selectedVehicle = await db.select({ odometer: vehicles.odometer }).from(vehicles).where(eq(vehicles.plate, vehicle)).limit(1);
      const ownCompletedTripEstablishedCurrentOdometer = currentAppointment[0].vehicle === vehicle && currentAppointment[0].endOdometer === selectedVehicle[0]?.odometer;
      if (selectedVehicle[0] && startOdometer < selectedVehicle[0].odometer && !ownCompletedTripEstablishedCurrentOdometer) return Response.json({ error: `Der Startkilometerstand darf nicht unter dem zuletzt erfassten Fahrzeugstand von ${selectedVehicle[0].odometer.toLocaleString("de-DE")} km liegen.` }, { status: 400 });
      if (ownCompletedTripEstablishedCurrentOdometer && endOdometer && endOdometer < selectedVehicle[0].odometer) return Response.json({ error: "Der bereits fortgeschriebene Fahrzeugstand darf nicht nachträglich reduziert werden." }, { status: 400 });
    }
    const collision=await calendarConflict({id,appointmentDate,startTime,endTime,instructor,vehicle,studentId,status});if(collision)return Response.json({error:collision},{status:409});
    if (instructor) resourceConditions.push(eq(appointments.instructor, instructor));
    if (vehicle) resourceConditions.push(eq(appointments.vehicle, vehicle));
    if (resourceConditions.length) {
      const conflict = await db.select({ id: appointments.id, instructor: appointments.instructor, vehicle: appointments.vehicle, startTime: appointments.startTime, endTime: appointments.endTime }).from(appointments).where(and(ne(appointments.id, id), eq(appointments.appointmentDate, appointmentDate), ne(appointments.status, "abgesagt"), lt(appointments.startTime, endTime), gt(appointments.endTime, startTime), or(...resourceConditions))).limit(1);
      if (conflict.length) { const reason = instructor && conflict[0].instructor === instructor ? `Fahrlehrer ${instructor}` : `Fahrzeug ${vehicle}`; return Response.json({ error: `${reason} ist von ${conflict[0].startTime} bis ${conflict[0].endTime} bereits eingeplant.` }, { status: 409 }); }
    }
    if (instructor) {
      const people = await db.select({ id: staffMembers.id, firstName: staffMembers.firstName, lastName: staffMembers.lastName }).from(staffMembers); const person = people.find((item) => `${item.firstName} ${item.lastName}` === instructor);
      if (person) { const blocked = await db.select().from(staffActivities).where(and(eq(staffActivities.staffId, person.id), lte(staffActivities.startDate, appointmentDate), gte(staffActivities.endDate, appointmentDate), ne(staffActivities.status, "abgesagt"))); const conflict = blocked.find((item) => !item.startTime || !item.endTime || (item.startTime < endTime && item.endTime > startTime)); if (conflict) return Response.json({ error: `${instructor} ist an diesem Tag durch „${conflict.title}“ blockiert.` }, { status: 409 }); }
    }
    const values={ type, title: clean(payload.title, 180), pickupType: ["zuhause","schule","arbeit","anderer"].includes(String(payload.pickupType))?String(payload.pickupType):currentAppointment[0].pickupType, pickupAddress: payload.pickupAddress===undefined?currentAppointment[0].pickupAddress:clean(payload.pickupAddress,300), studentId, appointmentDate, startTime, endTime, instructor, vehicle, branch: clean(payload.branch, 120) || "Darme · Hauptstelle", status, lessonKind, licenseClass, theoryKind, coursePart, examKind, examResult, startOdometer, endOdometer, note: clean(payload.note, 2000), updatedAt: new Date().toISOString() };
    if(status==="durchgeführt"&&["fahrstunde","sonstiges"].includes(type)){await completeCalendarAppointment({...currentAppointment[0],...values},expected||currentAppointment[0].updatedAt);return Response.json({ok:true});}
    const changed=await db.update(appointments).set(values).where(and(eq(appointments.id,id),expected?eq(appointments.updatedAt,expected):undefined)).run();if(expected&&!changed.meta.changes)return Response.json({error:"Der Termin wurde inzwischen geändert."},{status:409});
    const rows = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (rows[0]) await syncAppointmentData(rows[0]);
    if(studentId) await syncTrainingCompletion(studentId);
    if(currentAppointment[0].studentId && currentAppointment[0].studentId!==studentId) await syncTrainingCompletion(currentAppointment[0].studentId);
    return Response.json({ ok: true });
  } catch (error) { if(error instanceof Error && error.message.startsWith("Fahrtenbuch:"))return Response.json({error:error.message},{status:409}); if(String(error).includes("logbook_conflict"))return Response.json({error:"Das Fahrtenbuch hat sich inzwischen geändert. Bitte aktualisieren."},{status:409}); if(String(error).includes("calendar_collision"))return Response.json({error:"Kollision: Schüler, Fahrlehrer oder Fahrzeug ist zeitgleich eingeplant."},{status:409}); console.error("appointment update failed", error); return Response.json({ error: "Termin konnte nicht geändert werden." }, { status: 500 }); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const { id } = await params; if (await hasRecordedAttendance(id)) return Response.json({ error: "Dokumentierte Teilnahmen dürfen nicht gelöscht werden." }, { status: 409 }); const db = getDb(); const lockedTrip = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(eq(vehicleTrips.appointmentId, id)).limit(1); if (lockedTrip[0]) return Response.json({ error: "Die Fahrstunde ist bereits im Fahrtenbuch festgeschrieben und kann nicht gelöscht werden." }, { status: 409 }); const service = await db.select().from(serviceEntries).where(eq(serviceEntries.appointmentId, id)).limit(1); if (service[0] && service[0].status !== "offen") return Response.json({ error: "Der Termin ist bereits abgerechnet und kann deshalb nicht gelöscht werden." }, { status: 409 }); await db.delete(studentEvents).where(eq(studentEvents.appointmentId, id)); if (service[0]) await db.delete(serviceEntries).where(eq(serviceEntries.id, service[0].id)); await db.delete(mobileAttendance).where(eq(mobileAttendance.appointmentId, id)); await db.delete(appointments).where(eq(appointments.id, id)); return Response.json({ ok: true }); }
  catch { return Response.json({ error: "Termin konnte nicht gelöscht werden." }, { status: 500 }); }
}

async function syncAppointmentData(appointment: typeof appointments.$inferSelect) {
  const db = getDb();
  const logbookEnabled = (await instructorLogbook(appointment.instructor)).enabled;
  const existing = await db.select({ id: studentEvents.id }).from(studentEvents).where(eq(studentEvents.appointmentId, appointment.id)).limit(1);
  const existingService = await db.select().from(serviceEntries).where(eq(serviceEntries.appointmentId, appointment.id)).limit(1);
    if (appointment.type === "pruefung" && appointment.studentId) {
    const durationMinutes = appointment.examKind === "theoretisch" ? 0 : minutesBetween(appointment.startTime, appointment.endTime);
    const eventValues = { studentId: appointment.studentId, appointmentId: appointment.id, kind: appointment.examKind === "theoretisch" ? "pruefung_theorie" : "pruefung_praxis", eventDate: appointment.appointmentDate, quantity: 1, durationMinutes, topic: appointment.examKind === "theoretisch" ? "Theorieprüfung" : "Praktische Prüfung", instructor: appointment.examKind === "theoretisch" ? "" : appointment.instructor, vehicle: appointment.examKind === "theoretisch" ? "" : appointment.vehicle, result: appointment.examResult === "nicht_bestanden" ? "nicht bestanden" : appointment.examResult === "ausstehend" ? "" : appointment.examResult, startOdometer: appointment.examKind === "theoretisch" ? 0 : appointment.startOdometer, endOdometer: appointment.examKind === "theoretisch" ? 0 : appointment.endOdometer, note: appointment.note };
    if (existing[0]) await db.update(studentEvents).set(eventValues).where(eq(studentEvents.id, existing[0].id)); else await db.insert(studentEvents).values({ id: crypto.randomUUID(), ...eventValues });
    const student = await db.select({ licenseClass: students.licenseClass }).from(students).where(eq(students.id, appointment.studentId)).limit(1); const category = appointment.examKind === "theoretisch" ? "theoriepruefung" : "praxispruefung"; const description = appointment.examKind === "theoretisch" ? "Vorstellung Theorieprüfung" : "Vorstellung praktische Prüfung"; const price = await resolvePrice(appointment.licenseClass || student[0]?.licenseClass || "", category, appointment.studentId, appointment.appointmentDate, appointment.vehicle);
    if (existingService[0] && existingService[0].status === "offen") await db.update(serviceEntries).set({ studentId: appointment.studentId, kind: category, description, serviceDate: appointment.appointmentDate, quantity: 1, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, source: "Prüfungstermin", note: price.note, updatedAt: new Date().toISOString() }).where(eq(serviceEntries.id, existingService[0].id));
    else if (!existingService[0]) { const now = new Date().toISOString(); await db.insert(serviceEntries).values({ id: crypto.randomUUID(), studentId: appointment.studentId, appointmentId: appointment.id, kind: category, description, serviceDate: appointment.appointmentDate, quantity: 1, unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, status: "offen", invoiceId: null, source: "Prüfungstermin", note: price.note, createdAt: now, updatedAt: now }); }
    if (logbookEnabled && appointment.examKind === "praktisch" && appointment.vehicle && appointment.startOdometer > 0 && appointment.endOdometer >= appointment.startOdometer) {
      const loggedTrip = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(eq(vehicleTrips.appointmentId, appointment.id)).limit(1); const now = new Date().toISOString();
      if (!loggedTrip[0]) await db.insert(vehicleTrips).values({ id: crypto.randomUUID(), appointmentId: appointment.id, vehicle: appointment.vehicle, driver: appointment.instructor, tripDate: appointment.appointmentDate, startTime: appointment.startTime, endTime: appointment.endTime, startOdometer: appointment.startOdometer, endOdometer: appointment.endOdometer, category: "dienstfahrt", purpose: "Praktische Prüfung", destination: "", source: "Prüfungstermin", note: "Praktische Prüfung", lockedAt: now, createdAt: now });
      if (appointment.endOdometer > 0) await db.update(vehicles).set({ odometer: appointment.endOdometer, updatedAt: now }).where(and(eq(vehicles.plate, appointment.vehicle), lt(vehicles.odometer, appointment.endOdometer)));
    }
    return;
  }
  if (appointment.type !== "fahrstunde" || appointment.status !== "durchgeführt" || !appointment.studentId) {
    if (existing[0]) await db.delete(studentEvents).where(eq(studentEvents.id, existing[0].id));
    if (existingService[0]?.status === "offen") await db.delete(serviceEntries).where(eq(serviceEntries.id, existingService[0].id));
    return;
  }
  const durationMinutes = minutesBetween(appointment.startTime, appointment.endTime);
  const student = await db.select({ licenseClass: students.licenseClass }).from(students).where(eq(students.id, appointment.studentId)).limit(1);
  const priceCategory = serviceCategory(appointment.lessonKind) || "uebungsfahrt";
  const price = await resolvePrice(appointment.licenseClass || student[0]?.licenseClass || "", priceCategory, appointment.studentId, appointment.appointmentDate, appointment.vehicle);
  const values = { studentId: appointment.studentId, appointmentId: appointment.id, kind: lessonKinds.has(appointment.lessonKind) ? appointment.lessonKind : "uebungsfahrt", eventDate: appointment.appointmentDate, quantity: durationMinutes / 45, durationMinutes, topic: lessonKindLabel(appointment.lessonKind), instructor: appointment.instructor, vehicle: appointment.vehicle, result: "", startOdometer: appointment.startOdometer, endOdometer: appointment.endOdometer, note: appointment.note };
  if (existing[0]) await db.update(studentEvents).set(values).where(eq(studentEvents.id, existing[0].id));
  else await db.insert(studentEvents).values({ id: crypto.randomUUID(), ...values });
  const serviceDescription = `${lessonKindLabel(appointment.lessonKind)} · ${durationMinutes} Minuten`;
  if (existingService[0] && existingService[0].status === "offen") await db.update(serviceEntries).set({ studentId: appointment.studentId, kind: appointment.lessonKind, description: serviceDescription, serviceDate: appointment.appointmentDate, quantity: serviceQuantity(values), unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, source: "Fahrstunde", note: price.note, updatedAt: new Date().toISOString() }).where(eq(serviceEntries.id, existingService[0].id));
  else if (!existingService[0]) { const now = new Date().toISOString(); await db.insert(serviceEntries).values({ id: crypto.randomUUID(), studentId: appointment.studentId, appointmentId: appointment.id, kind: appointment.lessonKind, description: serviceDescription, serviceDate: appointment.appointmentDate, quantity: serviceQuantity(values), unitPriceCents: price.unitPriceCents, taxRate: price.taxRate, status: "offen", invoiceId: null, source: "Fahrstunde", note: price.note, createdAt: now, updatedAt: now }); }
  const loggedTrip = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(eq(vehicleTrips.appointmentId, appointment.id)).limit(1);
  if (logbookEnabled && !loggedTrip[0] && appointment.vehicle && appointment.startOdometer > 0 && appointment.endOdometer >= appointment.startOdometer) {
    const now = new Date().toISOString();
    await db.insert(vehicleTrips).values({ id: crypto.randomUUID(), appointmentId: appointment.id, vehicle: appointment.vehicle, driver: appointment.instructor, tripDate: appointment.appointmentDate, startTime: appointment.startTime, endTime: appointment.endTime, startOdometer: appointment.startOdometer, endOdometer: appointment.endOdometer, category: "lehrfahrt", purpose: "Lehrfahrt", destination: "", source: "Fahrstunde", note: lessonKindLabel(appointment.lessonKind), lockedAt: now, createdAt: now });
  }
  if (logbookEnabled && appointment.vehicle && appointment.endOdometer > 0) await db.update(vehicles).set({ odometer: appointment.endOdometer, updatedAt: new Date().toISOString() }).where(and(eq(vehicles.plate, appointment.vehicle), lt(vehicles.odometer, appointment.endOdometer)));
}

async function isLogbookEnabled(db: ReturnType<typeof getDb>) {
  const rows = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, "logbook_enabled")).limit(1);
  return rows[0]?.value !== "false";
}

function minutesBetween(start: string, end: string) { const [startHour, startMinute] = start.split(":").map(Number); const [endHour, endMinute] = end.split(":").map(Number); return Math.max(0, endHour * 60 + endMinute - startHour * 60 - startMinute); }
function lessonKindLabel(kind: string) { return ({ b197_schaltung: "B197 · Schaltstunde", b197_test: "B197 · Kompetenzfeststellung", uebungsfahrt: "Übungsfahrt", grundfahraufgabe: "Grundfahraufgaben", ueberland: "Überlandfahrt", autobahn: "Autobahnfahrt", dunkelheit: "Nachtfahrt", unterweisung: "Unterweisung", pruefungsfahrt: "Prüfungsfahrt", testfahrt: "Testfahrt", perfektionsfahrt: "Perfektionsfahrt" } as Record<string, string>)[kind] ?? "Übungsfahrt"; }
