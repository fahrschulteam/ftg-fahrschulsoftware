-- Push-Benachrichtigungen der Fahrlehrer-App (Web Push). Je Gerät ein Abo.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY NOT NULL,
  staff_id TEXT NOT NULL,
  device_id TEXT NOT NULL DEFAULT '',
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_ok_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_staff ON push_subscriptions(staff_id);
