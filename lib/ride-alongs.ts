// Beifahrten in Bildungsmaßnahmen: Teilnehmer einer AZAV-Maßnahme fahren bei Fahrstunden anderer
// Schüler als Beifahrer mit. Jede Beifahrt hängt an genau einer Fahrstunde und wird vom Beifahrer unterschrieben.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export type RideAlong = { id: string; appointmentId: string; studentId: string; studentName: string; studentNo: string; signedAt: string; hasSignature: boolean; createdBy: string; createdAt: string };
export type RideAlongEntry = RideAlong & { appointmentDate: string; startTime: string; endTime: string; status: string; instructor: string; vehicle: string; licenseClass: string; driverName: string; counted: boolean; signature?: string };

const SETTING_KEY = "ride_alongs_enabled";
const NOT_COUNTED = new Set(["abgesagt", "nicht_erschienen"]);
const minute = (value: string) => /^\d{2}:\d{2}$/.test(value) ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : NaN;
export const rideAlongMinutes = (start: string, end: string) => Math.max(0, minute(end) - minute(start)) || 0;

export async function rideAlongsEnabled(db: D1 = rawDb()) {
  try { const row = await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(SETTING_KEY).first<{ value: string }>(); return row?.value !== "false"; } catch { return true; }
}
export async function setRideAlongsEnabled(enabled: boolean, db: D1 = rawDb()) {
  await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(SETTING_KEY, enabled ? "true" : "false", new Date().toISOString()).run();
}

/** Soll-Anzahl je Schüler aus der Schülerakte (0 = keine Beifahrten vorgesehen). */
export function rideAlongTarget(data: Record<string, unknown>) {
  const n = Number(String(data.rideAlongTarget ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.min(999, Math.round(n)) : 0;
}
export const inMeasure = (data: Record<string, unknown>) => Boolean(String(data.azavMeasureId || "").trim()) || rideAlongTarget(data) > 0;

const SELECT = `SELECT r.id, r.appointment_id AS appointmentId, r.student_id AS studentId, s.first_name || ' ' || s.last_name AS studentName, s.student_no AS studentNo,
  r.signed_at AS signedAt, (r.signature <> '') AS hasSignature, r.created_by AS createdBy, r.created_at AS createdAt,
  a.appointment_date AS appointmentDate, a.start_time AS startTime, a.end_time AS endTime, a.status, a.instructor, a.vehicle, a.license_class AS licenseClass,
  COALESCE(d.first_name || ' ' || d.last_name, '') AS driverName
  FROM ride_alongs r JOIN appointments a ON a.id = r.appointment_id JOIN students s ON s.id = r.student_id LEFT JOIN students d ON d.id = a.student_id`;
const shape = (row: Record<string, unknown>): RideAlongEntry => ({ ...(row as unknown as RideAlongEntry), hasSignature: Boolean(row.hasSignature), counted: Boolean(row.signedAt) && !NOT_COUNTED.has(String(row.status)) });

export async function rideAlongsForAppointment(appointmentId: string, db: D1 = rawDb()) {
  const rows = await db.prepare(`${SELECT} WHERE r.appointment_id = ? ORDER BY s.last_name, s.first_name`).bind(appointmentId).all<Record<string, unknown>>();
  return (rows.results || []).map(shape);
}
export async function rideAlongsForStudent(studentId: string, withSignatures = false, db: D1 = rawDb()) {
  const rows = await db.prepare(`${SELECT.replace("SELECT r.id,", withSignatures ? "SELECT r.signature, r.id," : "SELECT r.id,")} WHERE r.student_id = ? ORDER BY a.appointment_date, a.start_time`).bind(studentId).all<Record<string, unknown>>();
  const student = await db.prepare("SELECT data FROM students WHERE id = ?").bind(studentId).first<{ data: string }>();
  let data: Record<string, unknown> = {}; try { data = JSON.parse(student?.data || "{}"); } catch { data = {}; }
  const entries = (rows.results || []).map(shape);
  const done = entries.filter((e) => e.counted);
  return { target: rideAlongTarget(data), done: done.length, minutes: done.reduce((sum, e) => sum + rideAlongMinutes(e.startTime, e.endTime), 0), measureTitle: String(data.azavMeasureTitle || ""), measureId: String(data.azavMeasureId || ""), voucherNo: String(data.voucherNo || ""), entries };
}

/** Teilnehmer, die als Beifahrer infrage kommen (Bildungsmaßnahme oder Soll hinterlegt). */
export async function rideAlongCandidates(query: string, db: D1 = rawDb()) {
  const parts = query.trim().split(/\s+/).filter(Boolean).slice(0, 4);
  if (!parts.length || query.trim().length < 2) return [];
  const where = parts.map(() => "(first_name LIKE ? OR last_name LIKE ? OR student_no LIKE ?)").join(" AND ");
  const rows = await db.prepare(`SELECT id, first_name AS firstName, last_name AS lastName, student_no AS studentNo, data FROM students WHERE status <> 'archiviert' AND ${where} ORDER BY last_name, first_name LIMIT 60`).bind(...parts.flatMap((p) => [`%${p}%`, `%${p}%`, `%${p}%`])).all<{ id: string; firstName: string; lastName: string; studentNo: string; data: string }>();
  const out: Array<{ id: string; firstName: string; lastName: string; studentNo: string; measureTitle: string; target: number }> = [];
  for (const row of rows.results || []) { let data: Record<string, unknown> = {}; try { data = JSON.parse(row.data || "{}"); } catch { data = {}; } if (inMeasure(data)) out.push({ id: row.id, firstName: row.firstName, lastName: row.lastName, studentNo: row.studentNo, measureTitle: String(data.azavMeasureTitle || ""), target: rideAlongTarget(data) }); }
  return out.slice(0, 20);
}

export async function addRideAlong(appointmentId: string, studentId: string, actor: string, db: D1 = rawDb()) {
  const appointment = await db.prepare("SELECT id, type, student_id AS studentId, appointment_date AS date, start_time AS startTime, end_time AS endTime, status FROM appointments WHERE id = ?").bind(appointmentId).first<{ id: string; type: string; studentId: string | null; date: string; startTime: string; endTime: string; status: string }>();
  if (!appointment) return { error: "Fahrstunde nicht gefunden.", status: 404 };
  if (appointment.type !== "fahrstunde") return { error: "Beifahrer können nur bei Fahrstunden eingetragen werden.", status: 400 };
  if (NOT_COUNTED.has(appointment.status)) return { error: "Bei abgesagten Fahrstunden kann kein Beifahrer eingetragen werden.", status: 409 };
  if (appointment.studentId === studentId) return { error: "Der Fahrschüler am Steuer kann nicht zugleich Beifahrer sein.", status: 400 };
  const student = await db.prepare("SELECT id, status, data, first_name || ' ' || last_name AS name FROM students WHERE id = ?").bind(studentId).first<{ id: string; status: string; data: string; name: string }>();
  if (!student || student.status === "archiviert") return { error: "Teilnehmer nicht gefunden.", status: 404 };
  let data: Record<string, unknown> = {}; try { data = JSON.parse(student.data || "{}"); } catch { data = {}; }
  if (!inMeasure(data)) return { error: `${student.name} ist keiner Bildungsmaßnahme zugeordnet. Bitte in der Schülerakte die Maßnahme bzw. das Soll „Beifahrten“ eintragen.`, status: 409 };
  // Überschneidung: eigene Fahrstunde/Termin oder andere Beifahrt zur selben Zeit
  const clash = await db.prepare(`SELECT a.start_time AS startTime, a.end_time AS endTime FROM appointments a WHERE a.appointment_date = ? AND a.id <> ? AND a.status NOT IN ('abgesagt','nicht_erschienen') AND a.start_time < ? AND a.end_time > ?
      AND (a.student_id = ? OR a.id IN (SELECT appointment_id FROM ride_alongs WHERE student_id = ?)) LIMIT 1`).bind(appointment.date, appointment.id, appointment.endTime, appointment.startTime, studentId, studentId).first<{ startTime: string; endTime: string }>();
  if (clash) return { error: `${student.name} ist zu dieser Zeit schon eingeplant (${clash.startTime}–${clash.endTime} Uhr).`, status: 409 };
  try {
    await db.prepare("INSERT INTO ride_alongs (id, appointment_id, student_id, created_by, created_at) VALUES (?, ?, ?, ?, ?)").bind(crypto.randomUUID(), appointmentId, studentId, actor.slice(0, 160), new Date().toISOString()).run();
  } catch { return { error: `${student.name} ist bei dieser Fahrstunde bereits als Beifahrer eingetragen.`, status: 409 }; }
  return { ok: true };
}

export async function removeRideAlong(id: string, db: D1 = rawDb()) {
  const row = await db.prepare("SELECT signed_at AS signedAt FROM ride_alongs WHERE id = ?").bind(id).first<{ signedAt: string }>();
  if (!row) return { error: "Beifahrt nicht gefunden.", status: 404 };
  if (row.signedAt) return { error: "Die Beifahrt ist bereits unterschrieben und kann nicht mehr entfernt werden.", status: 409 };
  await db.prepare("DELETE FROM ride_alongs WHERE id = ? AND signed_at = ''").bind(id).run();
  return { ok: true };
}

export async function signRideAlong(id: string, signature: string, db: D1 = rawDb()) {
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length > 200000) return { error: "Bitte gültig unterschreiben.", status: 400 };
  const row = await db.prepare("SELECT r.signed_at AS signedAt, a.appointment_date AS date, a.status FROM ride_alongs r JOIN appointments a ON a.id = r.appointment_id WHERE r.id = ?").bind(id).first<{ signedAt: string; date: string; status: string }>();
  if (!row) return { error: "Beifahrt nicht gefunden.", status: 404 };
  if (row.signedAt) return { error: "Diese Beifahrt ist bereits unterschrieben.", status: 409 };
  if (NOT_COUNTED.has(row.status)) return { error: "Die Fahrstunde wurde abgesagt – keine Unterschrift möglich.", status: 409 };
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  if (row.date > today) return { error: "Die Beifahrt kann erst am Tag der Fahrstunde bestätigt werden.", status: 409 };
  await db.prepare("UPDATE ride_alongs SET signature = ?, signed_at = ? WHERE id = ? AND signed_at = ''").bind(signature, new Date().toISOString(), id).run();
  return { ok: true };
}

export async function rideAlongAppointment(id: string, db: D1 = rawDb()) {
  return (await db.prepare("SELECT appointment_id AS appointmentId FROM ride_alongs WHERE id = ?").bind(id).first<{ appointmentId: string }>())?.appointmentId || "";
}
