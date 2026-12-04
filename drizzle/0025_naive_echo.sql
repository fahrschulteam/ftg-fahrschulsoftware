CREATE TABLE `student_instructors` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_student_instructors_unique` ON `student_instructors` (`student_id`,`staff_id`);--> statement-breakpoint
CREATE INDEX `idx_student_instructors_staff` ON `student_instructors` (`staff_id`,`student_id`);--> statement-breakpoint
CREATE INDEX `idx_student_instructors_student` ON `student_instructors` (`student_id`);