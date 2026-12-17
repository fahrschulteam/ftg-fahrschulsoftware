-- Fahrzeugkalender (Umzug aus der alten Verwaltungs-App):
-- Fahrzeugbuchungen ohne eigene Fahrstunde (z. B. Anhänger, Prüfungen, Simulator),
-- Sperrzeiten (Werkstatt, TÜV), Tankbuch und Fahrzeug-Dokumente.
-- Fahrstunden mit Fahrzeug belegen das Fahrzeug weiterhin über die Tabelle appointments.
CREATE TABLE IF NOT EXISTS vehicle_bookings (
  id TEXT PRIMARY KEY NOT NULL,
  vehicle_id TEXT NOT NULL,
  staff_id TEXT NOT NULL DEFAULT '',
  staff_name TEXT NOT NULL DEFAULT '',
  booking_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  license_class TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  is_exam INTEGER NOT NULL DEFAULT 0,
  legacy_id TEXT UNIQUE,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS vehicle_bookings_day ON vehicle_bookings (vehicle_id, booking_date);
CREATE INDEX IF NOT EXISTS vehicle_bookings_date ON vehicle_bookings (booking_date);

CREATE TABLE IF NOT EXISTS vehicle_blocks (
  id TEXT PRIMARY KEY NOT NULL,
  vehicle_id TEXT NOT NULL,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  legacy_id TEXT UNIQUE,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS vehicle_blocks_range ON vehicle_blocks (vehicle_id, from_date, to_date);

CREATE TABLE IF NOT EXISTS vehicle_fuel (
  id TEXT PRIMARY KEY NOT NULL,
  vehicle_id TEXT NOT NULL,
  liters REAL NOT NULL,
  staff_name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  fueled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  legacy_id TEXT UNIQUE,
  created_by TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS vehicle_fuel_vehicle ON vehicle_fuel (vehicle_id, fueled_at);

CREATE TABLE IF NOT EXISTS vehicle_documents (
  id TEXT PRIMARY KEY NOT NULL,
  vehicle_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'sonstiges',
  file_name TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT NOT NULL DEFAULT '',
  uploaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS vehicle_documents_vehicle ON vehicle_documents (vehicle_id);
