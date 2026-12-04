CREATE TABLE `lesson_qr_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`appointment_id` text NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_lesson_qr_appointment` ON `lesson_qr_tokens` (`appointment_id`);