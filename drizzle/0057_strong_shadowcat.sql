CREATE TABLE `lesson_qr_sessions` (
	`appointment_id` text PRIMARY KEY NOT NULL,
	`first_scanned_at` text DEFAULT '' NOT NULL,
	`expires_at` text DEFAULT '' NOT NULL
);
