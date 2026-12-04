CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`student_id` text,
	`appointment_date` text NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`instructor` text DEFAULT '' NOT NULL,
	`vehicle` text DEFAULT '' NOT NULL,
	`branch` text DEFAULT 'Darme · Hauptstelle' NOT NULL,
	`status` text DEFAULT 'geplant' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_appointments_date_time` ON `appointments` (`appointment_date`,`start_time`);--> statement-breakpoint
CREATE INDEX `idx_appointments_instructor_date` ON `appointments` (`instructor`,`appointment_date`);--> statement-breakpoint
CREATE INDEX `idx_appointments_vehicle_date` ON `appointments` (`vehicle`,`appointment_date`);--> statement-breakpoint
CREATE INDEX `idx_appointments_student` ON `appointments` (`student_id`);