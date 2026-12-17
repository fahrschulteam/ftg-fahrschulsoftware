// Theorieunterricht in der Fahrlehrer-App löschen. Ohne eingetragene Teilnehmer geht das sofort;
// mit Teilnehmern nur mit Begründung – dann werden auch die Anrechnungen bei den Schülern entfernt
// (Ausbildungsnachweis, Klassen-Zuordnung, QR-Anwesenheit). Ein Protokoll mit Schnappschuss bleibt.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
type Row = Record<string, unknown>;
export async function deleteTheoryLesson(appointmentId: string, reason: string, actor: string, db: D1 = rawDb()) {
  const a = await db.prepare("SELECT * FROM appointments WHERE id = ?").bind(appointmentId).first<Row>();
  if (!a) return { error: "Unterricht nicht gefunden.", status: 404 };
  if (a.type !== "theorie" && !(a.type === "kurs" && a.course_part !== "praxis")) return { error: "Nur Theorieunterricht kann hier gelöscht werden.", status: 400 };
  const like = `${appointmentId}:%`;
  const attendance = (await db.prepare("SELECT id, student_id, status, signed_at FROM mobile_attendance WHERE appointment_id = ?").bind(appointmentId).all<Row>()).results || [];
  const events = (await db.prepare("SELECT id, student_id, appointment_id, kind FROM student_events WHERE appointment_id = ? OR appointment_id LIKE ?").bind(appointmentId, like).all<Row>()).results || [];
  const billed = await db.prepare("SELECT id FROM service_entries WHERE (appointment_id = ? OR appointment_id LIKE ?) AND (status <> 'offen' OR invoice_id IS NOT NULL) LIMIT 1").bind(appointmentId, like).first();
  if (billed) return { error: "Für diesen Unterricht ist bereits etwas berechnet. Bitte das Büro um eine Korrektur.", status: 409 };
  const participants = attendance.filter((r) => r.status !== "geplant" || r.signed_at).length + events.length;
  const why = reason.trim();
  if (participants && why.length < 10) return { error: "Es sind schon Teilnehmer eingetragen. Bitte eine Begründung mit mindestens 10 Zeichen angeben.", status: 400 };
  const students = [...new Set([...attendance, ...events].map((r) => String(r.student_id || "")).filter(Boolean))];
  const now = new Date().toISOString();
  const batch = [
    db.prepare("INSERT INTO signed_lesson_deletions (id, appointment_id, student_id, appointment_date, instructor, reason, snapshot, deleted_by, deleted_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), appointmentId, students.join(","), String(a.appointment_date || ""), String(a.instructor || ""), (why || "Theorieunterricht ohne Teilnehmer gelöscht").slice(0, 500), JSON.stringify({ appointment: a, attendance, events }), actor, now),
    // Anrechnung der Klasse je Teilnahme (students.data.eventClasses["attendance:<Termin>:<Schüler>"]) entfernen
    ...students.map((sid) => db.prepare("UPDATE students SET data = json_remove(data, ?), updated_at = ? WHERE id = ? AND json_valid(data)").bind(`$.eventClasses."attendance:${appointmentId}:${sid}"`, now, sid)),
    db.prepare("DELETE FROM service_entries WHERE (appointment_id = ? OR appointment_id LIKE ?) AND status = 'offen' AND invoice_id IS NULL").bind(appointmentId, like),
    db.prepare("DELETE FROM student_events WHERE appointment_id = ? OR appointment_id LIKE ?").bind(appointmentId, like),
    db.prepare("DELETE FROM mobile_attendance WHERE appointment_id = ?").bind(appointmentId),
    db.prepare("DELETE FROM lesson_qr_tokens WHERE appointment_id = ?").bind(appointmentId),
    db.prepare("DELETE FROM lesson_qr_sessions WHERE appointment_id = ?").bind(appointmentId),
    db.prepare("DELETE FROM appointments WHERE id = ?").bind(appointmentId),
  ];
  await db.batch(batch);
  return { ok: true, participants: students.length };
}
