// Unterschriebene Fahrstunde in der Fahrlehrer-App löschen – nur mit Begründung und nur, solange sie noch
// nicht berechnet ist. Ausbildungsnachweis, Abrechnungsposition, Unterschrift und Beifahrten werden entfernt;
// ein Protokoll mit Schnappschuss bleibt erhalten.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export async function deleteSignedLesson(appointmentId: string, reason: string, actor: string, db: D1 = rawDb()) {
  const why = reason.trim();
  if (why.length < 10) return { error: "Bitte eine Begründung mit mindestens 10 Zeichen angeben.", status: 400 };
  const a = await db.prepare("SELECT * FROM appointments WHERE id = ?").bind(appointmentId).first<Record<string, unknown>>();
  if (!a) return { error: "Fahrstunde nicht gefunden.", status: 404 };
  if (a.type !== "fahrstunde") return { error: "Nur Fahrstunden können so gelöscht werden.", status: 400 };
  const attendance = await db.prepare("SELECT id, student_id, status, signed_at, snapshot FROM mobile_attendance WHERE appointment_id = ?").bind(appointmentId).all<Record<string, unknown>>();
  const signed = (attendance.results || []).some((r) => r.signed_at);
  if (a.status !== "durchgeführt" && !signed) return { error: "Diese Fahrstunde ist nicht unterschrieben – bitte normal löschen.", status: 400 };
  const service = await db.prepare("SELECT * FROM service_entries WHERE appointment_id = ?").bind(appointmentId).first<Record<string, unknown>>();
  if (service && (service.status !== "offen" || service.invoice_id)) return { error: "Die Fahrstunde ist bereits berechnet. Bitte das Büro um eine Rechnungskorrektur.", status: 409 };
  const trip = await db.prepare("SELECT id FROM vehicle_trips WHERE appointment_id = ? LIMIT 1").bind(appointmentId).first();
  if (trip) return { error: "Die Fahrstunde steht fest im Fahrtenbuch. Bitte das Büro um eine Fahrtenbuch-Korrektur.", status: 409 };
  const rides = await db.prepare("SELECT id, student_id, signed_at FROM ride_alongs WHERE appointment_id = ?").bind(appointmentId).all<Record<string, unknown>>().catch(() => ({ results: [] as Record<string, unknown>[] }));
  const snapshot = JSON.stringify({ appointment: a, attendance: (attendance.results || []).map(({ snapshot: _s, ...r }) => r), service, rideAlongs: rides.results || [] });
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("INSERT INTO signed_lesson_deletions (id, appointment_id, student_id, appointment_date, instructor, reason, snapshot, deleted_by, deleted_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), appointmentId, String(a.student_id || ""), String(a.appointment_date || ""), String(a.instructor || ""), why.slice(0, 500), snapshot, actor, now),
    db.prepare("DELETE FROM service_entries WHERE appointment_id = ? AND status = 'offen' AND invoice_id IS NULL").bind(appointmentId),
    db.prepare("DELETE FROM student_events WHERE appointment_id = ?").bind(appointmentId),
    db.prepare("DELETE FROM mobile_attendance WHERE appointment_id = ?").bind(appointmentId),
    db.prepare("DELETE FROM ride_alongs WHERE appointment_id = ?").bind(appointmentId),
    db.prepare("DELETE FROM appointments WHERE id = ?").bind(appointmentId),
  ]);
  return { ok: true };
}
