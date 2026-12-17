-- Beifahrten in Bildungsmaßnahmen (AZAV): Teilnehmer fährt bei einer Fahrstunde eines anderen Schülers als Beifahrer mit.
CREATE TABLE IF NOT EXISTS ride_alongs (
  id TEXT PRIMARY KEY NOT NULL,
  appointment_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  signature TEXT NOT NULL DEFAULT '',
  signed_at TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (appointment_id, student_id)
);
CREATE INDEX IF NOT EXISTS ride_alongs_student ON ride_alongs (student_id);
CREATE INDEX IF NOT EXISTS ride_alongs_appointment ON ride_alongs (appointment_id);
