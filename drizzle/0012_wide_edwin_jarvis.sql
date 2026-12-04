ALTER TABLE `appointments` ADD `lesson_kind` text DEFAULT 'uebungsfahrt' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `start_odometer` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `end_odometer` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `student_events` ADD `appointment_id` text;--> statement-breakpoint
ALTER TABLE `student_events` ADD `start_odometer` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `student_events` ADD `end_odometer` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_student_events_appointment` ON `student_events` (`appointment_id`);