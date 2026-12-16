-- Gesperrte Büro-Zugänge (Einstellungen → Büro-Zugänge → „Sperren“).
-- Gilt auch für Hauptzugänge aus FTG_ADMIN_EMAILS. Eine Sperre lässt sich jederzeit wieder aufheben;
-- das Passwort bleibt dabei erhalten, angemeldete Geräte werden beim Sperren abgemeldet.
CREATE TABLE IF NOT EXISTS office_blocks (
  email TEXT PRIMARY KEY NOT NULL,
  blocked_by TEXT NOT NULL DEFAULT '',
  blocked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
