-- Verbindung der Mitarbeiter mit der Fahrschulverwaltung (führend für Neuanlage, Name, E-Mail, Telefon, Rolle).
-- Klassen, Monatsstunden, Standorte und Geräte bleiben in der Schülerverwaltung.
CREATE TABLE IF NOT EXISTS staff_links (
  staff_id TEXT PRIMARY KEY NOT NULL,
  verwaltung_id TEXT NOT NULL UNIQUE,
  linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
