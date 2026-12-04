CREATE TABLE `mobile_attendance` (
	`id` text PRIMARY KEY NOT NULL,
	`appointment_id` text NOT NULL,
	`student_id` text NOT NULL,
	`status` text DEFAULT 'geplant' NOT NULL,
	`student_signature` text DEFAULT '' NOT NULL,
	`instructor_signature` text DEFAULT '' NOT NULL,
	`snapshot` text DEFAULT '{}' NOT NULL,
	`signed_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_mobile_attendance_pair` ON `mobile_attendance` (`appointment_id`,`student_id`);--> statement-breakpoint
CREATE INDEX `idx_mobile_attendance_student` ON `mobile_attendance` (`student_id`);