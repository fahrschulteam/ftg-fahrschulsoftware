CREATE TABLE `training_diagram_counters` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`profile` text NOT NULL,
	`item_key` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "diagram_count_valid" CHECK("training_diagram_counters"."count" BETWEEN 0 AND 9999)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_diagram_counter_student_profile_item` ON `training_diagram_counters` (`student_id`,`profile`,`item_key`);--> statement-breakpoint
CREATE TABLE `training_diagram_events` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`profile` text NOT NULL,
	`item_key` text NOT NULL,
	`action` text NOT NULL,
	`delta` integer DEFAULT 0 NOT NULL,
	`before_value` text NOT NULL,
	`after_value` text NOT NULL,
	`actor` text NOT NULL,
	`staff_id` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_diagram_events_student_created` ON `training_diagram_events` (`student_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `training_diagram_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`profile` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_diagram_notes_student_profile` ON `training_diagram_notes` (`student_id`,`profile`);