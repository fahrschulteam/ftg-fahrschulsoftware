CREATE TABLE `import_run_items` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`row_number` integer DEFAULT 0 NOT NULL,
	`source_key` text DEFAULT '' NOT NULL,
	`record_type` text DEFAULT 'student' NOT NULL,
	`record_id` text,
	`status` text NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_import_run_items_run` ON `import_run_items` (`run_id`);--> statement-breakpoint
CREATE INDEX `idx_import_run_items_record` ON `import_run_items` (`record_id`);--> statement-breakpoint
CREATE TABLE `import_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text DEFAULT 'students' NOT NULL,
	`source` text DEFAULT 'DEGENER' NOT NULL,
	`file_name` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'completed' NOT NULL,
	`total_rows` integer DEFAULT 0 NOT NULL,
	`created_count` integer DEFAULT 0 NOT NULL,
	`duplicate_count` integer DEFAULT 0 NOT NULL,
	`invalid_count` integer DEFAULT 0 NOT NULL,
	`rolled_back_count` integer DEFAULT 0 NOT NULL,
	`summary` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`completed_at` text DEFAULT '' NOT NULL,
	`rolled_back_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_import_runs_created` ON `import_runs` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_import_runs_status` ON `import_runs` (`status`);