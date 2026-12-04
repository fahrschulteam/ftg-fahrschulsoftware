CREATE TABLE `student_events` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`kind` text NOT NULL,
	`event_date` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`duration_minutes` integer DEFAULT 0 NOT NULL,
	`topic` text DEFAULT '' NOT NULL,
	`instructor` text DEFAULT '' NOT NULL,
	`vehicle` text DEFAULT '' NOT NULL,
	`result` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_student_events_student_date` ON `student_events` (`student_id`,`event_date`);--> statement-breakpoint
CREATE INDEX `idx_student_events_kind` ON `student_events` (`kind`);