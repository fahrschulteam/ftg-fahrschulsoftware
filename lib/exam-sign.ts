// Praktische Prüfung in der Fahrlehrer-App: Ergebnis eintragen und vom Schüler unterschreiben lassen.
// Vorher wird geprüft, ob alle Fahrstunden des Schülers bis zum Prüfungstag unterschrieben sind –
// fehlende werden aufgelistet, damit sie nachgeholt werden können.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export type MissingLesson = { id: string; date: string; startTime: string; endTime: string; instructor: string; lessonKind: string; own: boolean };
const SIGNATURE = /^data:image\/png;base64,[A-Za-z0-9+/=]{20,}$/;

export async function missingLessonSignatures(studentId: string, upTo: string, instructor: string, db: D1 = rawDb()): Promise<MissingLesson[]> {
  const rows = await db.prepare(`SELECT a.id, a.appointment_date AS date, a.start_time AS startTime, a.end_time AS endTime, a.instructor, a.lesson_kind AS lessonKind
    FROM appointments a WHERE a.type = 'fahrstunde' AND a.student_id = ? AND a.appointment_date <= ?
      AND a.status NOT IN ('abgesagt', 'nicht_erschienen', 'durchgeführt')
      AND NOT EXISTS (SELECT 1 FROM mobile_attendance m WHERE m.appointment_id = a.id AND (m.signed_at <> '' OR m.status = 'versäumt'))
    ORDER BY a.appointment_date, a.start_time`).bind(studentId, upTo).all<Omit<MissingLesson, "own">>();
  return (rows.results || []).map((r) => ({ ...r, own: r.instructor === instructor }));
}

export async function signExam(payload: { appointmentId: string; result: string; studentSignature: string }, instructor: string, db: D1 = rawDb()) {
  const a = await db.prepare("SELECT * FROM appointments WHERE id = ?").bind(payload.appointmentId).first<Record<string, string>>();
  if (!a || a.type !== "pruefung" || a.exam_kind !== "praktisch") return { error: "Nur praktische Prüfungen können hier unterschrieben werden.", status: 400 };
  if (!a.student_id) return { error: "Der Prüfung ist kein Fahrschüler zugeordnet.", status: 400 };
  if (!["bestanden", "nicht_bestanden"].includes(payload.result)) return { error: "Bitte das Ergebnis wählen: bestanden oder nicht bestanden.", status: 400 };
  if (!SIGNATURE.test(payload.studentSignature)) return { error: "Die Unterschrift des Fahrschülers fehlt.", status: 400 };
  const signed = await db.prepare("SELECT signed_at FROM mobile_attendance WHERE appointment_id = ? AND student_id = ?").bind(a.id, a.student_id).first<{ signed_at: string }>();
  if (signed?.signed_at) return { error: "Diese Prüfung ist bereits unterschrieben.", status: 409 };
  const now = new Date().toISOString();
  const snapshot = JSON.stringify({ appointment: { id: a.id, date: a.appointment_date, start: a.start_time, end: a.end_time, vehicle: a.vehicle, instructor: a.instructor, licenseClass: a.license_class }, result: payload.result, signedBy: instructor });
  const label = payload.result === "nicht_bestanden" ? "nicht bestanden" : "bestanden";
  await db.batch([
    db.prepare("UPDATE appointments SET exam_result = ?, status = 'durchgeführt', updated_at = ? WHERE id = ?").bind(payload.result, now, a.id),
    db.prepare(`INSERT INTO mobile_attendance (id, appointment_id, student_id, status, student_signature, instructor_signature, snapshot, signed_at) VALUES (?, ?, ?, 'durchgeführt', ?, '', ?, ?)
      ON CONFLICT(appointment_id, student_id) DO UPDATE SET status = 'durchgeführt', student_signature = excluded.student_signature, snapshot = excluded.snapshot, signed_at = excluded.signed_at`)
      .bind(`${a.id}:${a.student_id}`, a.id, a.student_id, payload.studentSignature, snapshot, now),
    db.prepare("UPDATE student_events SET result = ? WHERE appointment_id = ?").bind(label, a.id),
    db.prepare(`INSERT INTO student_events (id, student_id, appointment_id, kind, event_date, quantity, duration_minutes, topic, instructor, vehicle, result)
      SELECT ?, ?, ?, 'pruefung_praxis', ?, 1, 0, 'Praktische Prüfung', ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM student_events WHERE appointment_id = ?)`)
      .bind(crypto.randomUUID(), a.student_id, a.id, a.appointment_date, a.instructor, a.vehicle || "", label, a.id),
  ]);
  return { ok: true };
}
