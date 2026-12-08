-- Büro-Zugänge, die in der App (Einstellungen → Büro-Zugänge) vergeben werden.
-- Die Adressen aus FTG_ADMIN_EMAILS bleiben feste Hauptzugänge und stehen nicht in dieser Tabelle.
CREATE TABLE IF NOT EXISTS office_users (
  email TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
