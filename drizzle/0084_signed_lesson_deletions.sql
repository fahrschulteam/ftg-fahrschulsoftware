-- Protokoll gelöschter, bereits unterschriebener Fahrstunden (Löschen in der Fahrlehrer-App nur mit Begründung
-- und nur, solange die Fahrstunde noch nicht berechnet ist). Der Schnappschuss hält Termin, Teilnahme und
-- Abrechnungsposition zum Zeitpunkt des Löschens fest.
CREATE TABLE IF NOT EXISTS signed_lesson_deletions (
  id TEXT PRIMARY KEY NOT NULL,
  appointment_id TEXT NOT NULL,
  student_id TEXT NOT NULL DEFAULT '',
  appointment_date TEXT NOT NULL DEFAULT '',
  instructor TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  snapshot TEXT NOT NULL DEFAULT '{}',
  deleted_by TEXT NOT NULL DEFAULT '',
  deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS signed_lesson_deletions_student ON signed_lesson_deletions (student_id);
