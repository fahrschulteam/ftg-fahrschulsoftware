CREATE INDEX `idx_invoices_status` ON `invoices` (`status`);--> statement-breakpoint
CREATE INDEX `idx_invoices_student` ON `invoices` (`student_id`);--> statement-breakpoint
CREATE INDEX `idx_registrations_status` ON `registrations` (`status`);--> statement-breakpoint
CREATE INDEX `idx_registrations_created` ON `registrations` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_students_email` ON `students` (`email`);--> statement-breakpoint
CREATE INDEX `idx_students_name_birth` ON `students` (`last_name`,`birth_date`);--> statement-breakpoint
CREATE INDEX `idx_students_updated` ON `students` (`updated_at`);