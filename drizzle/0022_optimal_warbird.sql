CREATE TABLE `datev_export_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`export_type` text NOT NULL,
	`period_from` text NOT NULL,
	`period_to` text NOT NULL,
	`record_count` integer DEFAULT 0 NOT NULL,
	`file_name` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'completed' NOT NULL,
	`settings_snapshot` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_datev_export_runs_created` ON `datev_export_runs` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_datev_export_runs_type` ON `datev_export_runs` (`export_type`);--> statement-breakpoint
ALTER TABLE `bank_entries` ADD `datev_status` text DEFAULT 'nicht_exportiert' NOT NULL;--> statement-breakpoint
ALTER TABLE `bank_entries` ADD `datev_export_run_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `cash_entries` ADD `datev_status` text DEFAULT 'nicht_exportiert' NOT NULL;--> statement-breakpoint
ALTER TABLE `cash_entries` ADD `datev_export_run_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoices` ADD `datev_export_run_id` text DEFAULT '' NOT NULL;