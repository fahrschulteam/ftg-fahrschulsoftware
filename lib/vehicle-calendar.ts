// Fahrzeugkalender: Wer hat welches Fahrzeug wann?
// Belegt wird ein Fahrzeug durch
//   1. Fahrstunden/Termine mit Fahrzeug (Tabelle appointments, Feld vehicle = Kennzeichen),
//   2. Fahrzeugbuchungen ohne eigenen Termin (vehicle_bookings, z. B. Anhänger, Prüfung, Simulator),
//   3. Sperrzeiten (vehicle_blocks, z. B. Werkstatt, TÜV) – ganze Tage.
// Doppelbelegungen werden gesperrt. Ausnahme: Eine Buchung eines Fahrlehrers blockiert seine eigenen
// Fahrstunden mit demselben Fahrzeug nicht (er reserviert das Fahrzeug ja gerade für sich).
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export type CalendarVehicle = { id: string; plate: string; name: string; vehicleType: string; group: string; licenseClasses: string[]; transmission: string; status: string };
export type VehicleBooking = { id: string; vehicleId: string; staffId: string; staffName: string; bookingDate: string; startTime: string; endTime: string; licenseClass: string; note: string; isExam: boolean; createdBy: string };
export type VehicleBlock = { id: string; vehicleId: string; fromDate: string; toDate: string; reason: string; note: string; createdBy: string };
export type VehicleLesson = { id: string; vehicleId: string; date: string; startTime: string; endTime: string; instructor: string; type: string; status: string; licenseClass: string };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
const clean = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const de = (day: string) => day.split("-").reverse().join(".");
const parseClasses = (v: unknown) => { try { const a = JSON.parse(String(v || "[]")); return Array.isArray(a) ? a.map(String).filter(Boolean) : []; } catch { return []; } };

// GROSSGESCHRIEBENE Markennamen lesbar machen (AUDI → Audi, SKODA ENYAQ → Skoda Enyaq); Typenbezeichnungen mit Ziffern bleiben.
const tidy = (text: string) => text.replace(/\s+/g, " ").trim().replace(/\b([A-ZÄÖÜ]{4,})\b/g, (w) => w.charAt(0) + w.slice(1).toLowerCase());
export const vehicleName = (v: { brand?: string; model?: string; plate?: string }) => {
  let name = tidy([v.brand, v.model].map((s) => String(s || "").trim()).filter(Boolean).join(" "));
  // Degener-Import: Klasse steht vorn („BE Anhänger“, „A BMW 1200 GS“) → „Anhänger (BE)“
  const lead = name.match(/^(AM|A1|A2|A|B96|BE|B|C1E|C1|CE|C|D1E|D1|DE|D|T|L)\s+(.+)$/);
  if (lead) name = `${lead[2]} (${lead[1]})`;
  return name || String(v.plate || "Fahrzeug");
};

import { VEHICLE_GROUPS, vehicleGroup } from "./vehicle-calendar-groups";
export { VEHICLE_GROUPS, vehicleGroup };

export async function calendarVehicles(includeInactive = false, db: D1 = rawDb()): Promise<CalendarVehicle[]> {
  const rows = await db.prepare(`SELECT id, plate, brand, model, vehicle_type, license_classes, transmission, status FROM vehicles ${includeInactive ? "" : "WHERE status <> 'inaktiv'"} ORDER BY vehicle_type, plate`).all<Record<string, string>>();
  const order = (g: string) => VEHICLE_GROUPS.indexOf(g as (typeof VEHICLE_GROUPS)[number]);
  return (rows.results || []).map((r) => { const licenseClasses = parseClasses(r.license_classes); return { id: r.id, plate: r.plate, name: vehicleName(r), vehicleType: r.vehicle_type, group: vehicleGroup(r.vehicle_type || "", licenseClasses), licenseClasses, transmission: r.transmission, status: r.status }; })
    .sort((a, b) => order(a.group) - order(b.group) || a.name.localeCompare(b.name, "de") || a.plate.localeCompare(b.plate, "de"));
}

/** Alles, was im Zeitraum Fahrzeuge belegt. */
export async function vehicleCalendar(from: string, to: string, db: D1 = rawDb()) {
  if (!DAY.test(from) || !DAY.test(to)) throw new Error("Zeitraum ungültig.");
  const [vehicles, bookings, blocks, lessons] = await Promise.all([
    calendarVehicles(false, db),
    db.prepare(`SELECT id, vehicle_id AS vehicleId, staff_id AS staffId, staff_name AS staffName, booking_date AS bookingDate, start_time AS startTime, end_time AS endTime, license_class AS licenseClass, note, is_exam AS isExam, created_by AS createdBy FROM vehicle_bookings WHERE booking_date BETWEEN ? AND ? ORDER BY booking_date, start_time`).bind(from, to).all<Record<string, unknown>>(),
    db.prepare(`SELECT id, vehicle_id AS vehicleId, from_date AS fromDate, to_date AS toDate, reason, note, created_by AS createdBy FROM vehicle_blocks WHERE from_date <= ? AND to_date >= ? ORDER BY from_date`).bind(to, from).all<VehicleBlock>(),
    db.prepare(`SELECT a.id, v.id AS vehicleId, a.appointment_date AS date, a.start_time AS startTime, a.end_time AS endTime, a.instructor, a.type, a.status, a.license_class AS licenseClass
      FROM appointments a JOIN vehicles v ON v.plate = a.vehicle WHERE a.vehicle <> '' AND a.appointment_date BETWEEN ? AND ? AND a.status NOT IN ('abgesagt', 'nicht_erschienen') ORDER BY a.appointment_date, a.start_time`).bind(from, to).all<VehicleLesson>(),
  ]);
  return {
    vehicles,
    bookings: (bookings.results || []).map((b) => ({ ...(b as unknown as VehicleBooking), isExam: Boolean(b.isExam), note: String(b.note || "") })),
    blocks: blocks.results || [],
    lessons: lessons.results || [],
    usage: await vehicleUsage(from, db),
  };
}

const shiftDay = (iso: string, days: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
/** Wie stark jedes Fahrzeug genutzt wird (Buchungen + Fahrstunden/Prüfungen, 8 Wochen zurück bis 4 Wochen voraus).
 *  Damit stehen im Fahrzeugkalender die meistgenutzten Fahrzeuge je Kategorie vorn – stabil, ohne tägliches Springen. */
export async function vehicleUsage(around: string, db: D1 = rawDb()): Promise<Record<string, number>> {
  const from = shiftDay(around, -56), to = shiftDay(around, 28);
  try {
    const [b, l] = await Promise.all([
      db.prepare("SELECT vehicle_id AS id, COUNT(*) AS n FROM vehicle_bookings WHERE booking_date BETWEEN ? AND ? GROUP BY vehicle_id").bind(from, to).all<{ id: string; n: number }>(),
      db.prepare("SELECT v.id AS id, COUNT(*) AS n FROM appointments a JOIN vehicles v ON v.plate = a.vehicle WHERE a.vehicle <> '' AND a.appointment_date BETWEEN ? AND ? AND a.status NOT IN ('abgesagt', 'nicht_erschienen') GROUP BY v.id").bind(from, to).all<{ id: string; n: number }>(),
    ]);
    const usage: Record<string, number> = {};
    for (const r of [...(b.results || []), ...(l.results || [])]) usage[r.id] = (usage[r.id] || 0) + Number(r.n || 0);
    return usage;
  } catch { return {}; }
}

/** Prüft, ob ein Fahrzeug im Zeitfenster frei ist. Liefert eine Fehlermeldung oder "" (frei). */
export async function vehicleConflict(opts: { vehicleId: string; date: string; startTime: string; endTime: string; staffName?: string; ignoreBookingId?: string; ignoreAppointmentId?: string }, db: D1 = rawDb()) {
  const { vehicleId, date, startTime, endTime } = opts, staff = opts.staffName || "";
  const vehicle = await db.prepare("SELECT plate, brand, model FROM vehicles WHERE id = ?").bind(vehicleId).first<{ plate: string; brand: string; model: string }>();
  if (!vehicle) return "Fahrzeug nicht gefunden.";
  const label = `${vehicleName(vehicle)} (${vehicle.plate})`;
  const block = await db.prepare("SELECT from_date, to_date, reason FROM vehicle_blocks WHERE vehicle_id = ? AND from_date <= ? AND to_date >= ? LIMIT 1").bind(vehicleId, date, date).first<{ from_date: string; to_date: string; reason: string }>();
  if (block) return `${label} ist gesperrt${block.reason ? ` (${block.reason})` : ""}: ${de(block.from_date)}${block.to_date !== block.from_date ? ` bis ${de(block.to_date)}` : ""}.`;
  const booking = await db.prepare("SELECT staff_name, start_time, end_time FROM vehicle_bookings WHERE vehicle_id = ? AND booking_date = ? AND id <> ? AND start_time < ? AND end_time > ? AND (? = '' OR staff_name <> ?) LIMIT 1")
    .bind(vehicleId, date, opts.ignoreBookingId || "", endTime, startTime, opts.ignoreBookingId !== undefined ? "" : staff, staff).first<{ staff_name: string; start_time: string; end_time: string }>();
  if (booking) return `${label} ist am ${de(date)} von ${booking.start_time} bis ${booking.end_time} Uhr bereits von ${booking.staff_name || "einem Kollegen"} gebucht.`;
  return "";
}

/** Für Fahrzeugbuchungen: zusätzlich Fahrstunden anderer Fahrlehrer mit diesem Fahrzeug prüfen. */
async function lessonConflict(vehicleId: string, date: string, startTime: string, endTime: string, staffName: string, db: D1) {
  const row = await db.prepare(`SELECT a.instructor, a.start_time, a.end_time, v.plate, v.brand, v.model FROM appointments a JOIN vehicles v ON v.plate = a.vehicle
    WHERE v.id = ? AND a.appointment_date = ? AND a.status NOT IN ('abgesagt', 'nicht_erschienen') AND a.start_time < ? AND a.end_time > ? AND a.instructor <> ? LIMIT 1`)
    .bind(vehicleId, date, endTime, startTime, staffName).first<{ instructor: string; start_time: string; end_time: string; plate: string; brand: string; model: string }>();
  return row ? `${vehicleName(row)} (${row.plate}) ist am ${de(date)} von ${row.start_time} bis ${row.end_time} Uhr für eine Fahrstunde von ${row.instructor} eingeplant.` : "";
}

export function readBooking(payload: Record<string, unknown>) {
  const b = {
    vehicleId: clean(payload.vehicleId, 120), bookingDate: clean(payload.bookingDate, 10), startTime: clean(payload.startTime, 5), endTime: clean(payload.endTime, 5),
    licenseClass: clean(payload.licenseClass, 20), note: clean(payload.note, 500), isExam: Boolean(payload.isExam),
  };
  if (!b.vehicleId) return { error: "Bitte ein Fahrzeug wählen." };
  if (!DAY.test(b.bookingDate)) return { error: "Bitte ein gültiges Datum angeben." };
  if (!TIME.test(b.startTime) || !TIME.test(b.endTime) || b.endTime <= b.startTime) return { error: "Bitte gültige Uhrzeiten angeben (Ende nach Beginn)." };
  return { booking: b };
}

export async function saveBooking(payload: Record<string, unknown>, staff: { id: string; name: string }, actor: string, id = "", db: D1 = rawDb()) {
  const read = readBooking(payload);
  if (!read.booking) return { error: read.error, status: 400 };
  const b = read.booking;
  if (id) {
    const own = await db.prepare("SELECT staff_name FROM vehicle_bookings WHERE id = ?").bind(id).first<{ staff_name: string }>();
    if (!own) return { error: "Buchung nicht gefunden.", status: 404 };
  }
  const conflict = await vehicleConflict({ vehicleId: b.vehicleId, date: b.bookingDate, startTime: b.startTime, endTime: b.endTime, ignoreBookingId: id || "" }, db)
    || await lessonConflict(b.vehicleId, b.bookingDate, b.startTime, b.endTime, staff.name, db);
  if (conflict) return { error: conflict, status: 409 };
  const now = new Date().toISOString();
  if (id) {
    await db.prepare("UPDATE vehicle_bookings SET vehicle_id=?, staff_id=?, staff_name=?, booking_date=?, start_time=?, end_time=?, license_class=?, note=?, is_exam=?, updated_at=? WHERE id=?")
      .bind(b.vehicleId, staff.id, staff.name, b.bookingDate, b.startTime, b.endTime, b.licenseClass, b.note, b.isExam ? 1 : 0, now, id).run();
    return { ok: true, id };
  }
  const newId = crypto.randomUUID();
  await db.prepare("INSERT INTO vehicle_bookings (id, vehicle_id, staff_id, staff_name, booking_date, start_time, end_time, license_class, note, is_exam, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(newId, b.vehicleId, staff.id, staff.name, b.bookingDate, b.startTime, b.endTime, b.licenseClass, b.note, b.isExam ? 1 : 0, actor, now, now).run();
  return { ok: true, id: newId };
}

export async function bookingOwner(id: string, db: D1 = rawDb()) {
  return db.prepare("SELECT staff_id AS staffId, staff_name AS staffName FROM vehicle_bookings WHERE id = ?").bind(id).first<{ staffId: string; staffName: string }>();
}
export async function deleteBooking(id: string, db: D1 = rawDb()) { await db.prepare("DELETE FROM vehicle_bookings WHERE id = ?").bind(id).run(); }

export async function saveBlock(payload: Record<string, unknown>, actor: string, db: D1 = rawDb()) {
  const vehicleId = clean(payload.vehicleId, 120), fromDate = clean(payload.fromDate, 10), toDate = clean(payload.toDate, 10) || clean(payload.fromDate, 10);
  const reason = clean(payload.reason, 120), note = clean(payload.note, 500);
  if (!vehicleId || !DAY.test(fromDate) || !DAY.test(toDate) || toDate < fromDate) return { error: "Bitte Fahrzeug und gültigen Zeitraum angeben.", status: 400 };
  const vehicle = await db.prepare("SELECT plate FROM vehicles WHERE id = ?").bind(vehicleId).first<{ plate: string }>();
  if (!vehicle) return { error: "Fahrzeug nicht gefunden.", status: 404 };
  const lesson = await db.prepare("SELECT appointment_date, start_time, instructor FROM appointments WHERE vehicle = ? AND appointment_date BETWEEN ? AND ? AND status NOT IN ('abgesagt','nicht_erschienen') ORDER BY appointment_date LIMIT 1").bind(vehicle.plate, fromDate, toDate).first<{ appointment_date: string; start_time: string; instructor: string }>();
  if (lesson) return { error: `In diesem Zeitraum ist das Fahrzeug bereits eingeplant: ${de(lesson.appointment_date)} ${lesson.start_time} Uhr (${lesson.instructor}). Bitte den Termin zuerst verlegen.`, status: 409 };
  const booking = await db.prepare("SELECT booking_date, start_time, staff_name FROM vehicle_bookings WHERE vehicle_id = ? AND booking_date BETWEEN ? AND ? ORDER BY booking_date LIMIT 1").bind(vehicleId, fromDate, toDate).first<{ booking_date: string; start_time: string; staff_name: string }>();
  if (booking) return { error: `In diesem Zeitraum ist das Fahrzeug gebucht: ${de(booking.booking_date)} ${booking.start_time} Uhr (${booking.staff_name}). Bitte die Buchung zuerst verlegen.`, status: 409 };
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO vehicle_blocks (id, vehicle_id, from_date, to_date, reason, note, created_by) VALUES (?,?,?,?,?,?,?)").bind(id, vehicleId, fromDate, toDate, reason, note, actor).run();
  return { ok: true, id };
}
export async function deleteBlock(id: string, db: D1 = rawDb()) { await db.prepare("DELETE FROM vehicle_blocks WHERE id = ?").bind(id).run(); }

export async function fuelEntries(vehicleId: string, db: D1 = rawDb()) {
  const rows = await db.prepare("SELECT id, vehicle_id AS vehicleId, liters, staff_name AS staffName, note, fueled_at AS fueledAt FROM vehicle_fuel WHERE vehicle_id = ? ORDER BY fueled_at DESC LIMIT 200").bind(vehicleId).all<Record<string, unknown>>();
  return rows.results || [];
}
export async function addFuel(payload: Record<string, unknown>, staffName: string, actor: string, db: D1 = rawDb()) {
  const vehicleId = clean(payload.vehicleId, 120), liters = Number(String(payload.liters ?? "").replace(",", ".")), note = clean(payload.note, 300);
  if (!vehicleId || !Number.isFinite(liters) || liters <= 0 || liters > 1500) return { error: "Bitte Fahrzeug und getankte Liter angeben.", status: 400 };
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO vehicle_fuel (id, vehicle_id, liters, staff_name, note, fueled_at, created_by) VALUES (?,?,?,?,?,?,?)").bind(id, vehicleId, Math.round(liters * 100) / 100, staffName, note, new Date().toISOString(), actor).run();
  return { ok: true, id };
}

export async function vehicleDocuments(vehicleId: string, db: D1 = rawDb()) {
  const rows = await db.prepare("SELECT id, vehicle_id AS vehicleId, kind, file_name AS fileName, content_type AS contentType, size, uploaded_at AS uploadedAt FROM vehicle_documents WHERE vehicle_id = ? ORDER BY uploaded_at DESC").bind(vehicleId).all<Record<string, unknown>>();
  return rows.results || [];
}
