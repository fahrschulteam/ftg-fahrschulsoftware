CREATE TABLE `diagram_grants` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`granted_by` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`staff_id`) REFERENCES `staff_members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_diagram_grants_student_staff` ON `diagram_grants` (`student_id`,`staff_id`);