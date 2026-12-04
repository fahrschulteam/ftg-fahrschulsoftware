CREATE TABLE `legacy_invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`invoice_no` text NOT NULL,
	`issue_date` text DEFAULT '' NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`open_cents` integer DEFAULT 0 NOT NULL,
	`paid` integer DEFAULT false NOT NULL,
	`cancelled` integer DEFAULT false NOT NULL,
	`cancellation_reason` text DEFAULT '' NOT NULL,
	`correction_no` text DEFAULT '' NOT NULL,
	`correction_date` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_legacy_invoices_student` ON `legacy_invoices` (`student_id`);--> statement-breakpoint
CREATE INDEX `idx_legacy_invoices_number` ON `legacy_invoices` (`invoice_no`);--> statement-breakpoint
CREATE TABLE `legacy_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`booking_date` text DEFAULT '' NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`description` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_legacy_payments_student` ON `legacy_payments` (`student_id`);--> statement-breakpoint
CREATE TABLE `legacy_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`kind` text NOT NULL,
	`source_key` text NOT NULL,
	`linked_id` text DEFAULT '' NOT NULL,
	`payload` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_legacy_kind_source` ON `legacy_snapshots` (`kind`,`source_key`);--> statement-breakpoint
CREATE INDEX `idx_legacy_linked` ON `legacy_snapshots` (`kind`,`linked_id`);--> statement-breakpoint
CREATE INDEX `idx_legacy_run` ON `legacy_snapshots` (`run_id`);--> statement-breakpoint
CREATE TABLE `legacy_trainings` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`source_student_id` text NOT NULL,
	`license_class` text NOT NULL,
	`training_type` text DEFAULT '' NOT NULL,
	`key_number` text DEFAULT '' NOT NULL,
	`tax_rate` text DEFAULT '' NOT NULL,
	`application_type` text DEFAULT '' NOT NULL,
	`has_photo` integer DEFAULT false NOT NULL,
	`has_first_aid` integer DEFAULT false NOT NULL,
	`has_immediate_aid` integer DEFAULT false NOT NULL,
	`blocked` integer DEFAULT false NOT NULL,
	`start_date` text DEFAULT '' NOT NULL,
	`end_date` text DEFAULT '' NOT NULL,
	`contract_date` text DEFAULT '' NOT NULL,
	`invoice_recipient` text DEFAULT '' NOT NULL,
	`price_list_name` text DEFAULT '' NOT NULL,
	`base_price` text DEFAULT '{}' NOT NULL,
	`training_progress` text DEFAULT '{}' NOT NULL,
	`billing_progress` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_legacy_trainings_student` ON `legacy_trainings` (`student_id`);--> statement-breakpoint
CREATE INDEX `idx_legacy_trainings_source` ON `legacy_trainings` (`source_student_id`);--> statement-breakpoint
CREATE TABLE `legacy_vehicle_prices` (
	`id` text PRIMARY KEY NOT NULL,
	`training_id` text NOT NULL,
	`student_id` text NOT NULL,
	`vehicle_source_id` text DEFAULT '' NOT NULL,
	`license_class` text DEFAULT '' NOT NULL,
	`prices` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_legacy_vehicle_prices_training` ON `legacy_vehicle_prices` (`training_id`);--> statement-breakpoint
CREATE INDEX `idx_legacy_vehicle_prices_student` ON `legacy_vehicle_prices` (`student_id`);