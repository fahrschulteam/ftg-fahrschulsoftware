CREATE TABLE `bank_import_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`file_name` text DEFAULT '' NOT NULL,
	`record_count` integer DEFAULT 0 NOT NULL,
	`imported_count` integer DEFAULT 0 NOT NULL,
	`duplicate_count` integer DEFAULT 0 NOT NULL,
	`matched_count` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'abgeschlossen' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_bank_import_runs_created` ON `bank_import_runs` (`created_at`);--> statement-breakpoint
CREATE TABLE `installment_agreements` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`total_cents` integer NOT NULL,
	`deposit_cents` integer DEFAULT 0 NOT NULL,
	`rate_cents` integer NOT NULL,
	`first_due_date` text NOT NULL,
	`monthly_day` integer NOT NULL,
	`rate_count` integer NOT NULL,
	`status` text DEFAULT 'aktiv' NOT NULL,
	`paused_until` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_installment_agreements_student` ON `installment_agreements` (`student_id`);--> statement-breakpoint
CREATE INDEX `idx_installment_agreements_invoice` ON `installment_agreements` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `idx_installment_agreements_status` ON `installment_agreements` (`status`);--> statement-breakpoint
CREATE TABLE `installment_schedule` (
	`id` text PRIMARY KEY NOT NULL,
	`agreement_id` text NOT NULL,
	`sequence_no` integer NOT NULL,
	`due_date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`paid_cents` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'offen' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_installment_schedule_agreement` ON `installment_schedule` (`agreement_id`);--> statement-breakpoint
CREATE INDEX `idx_installment_schedule_due_status` ON `installment_schedule` (`due_date`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_installment_schedule_sequence` ON `installment_schedule` (`agreement_id`,`sequence_no`);--> statement-breakpoint
CREATE TABLE `payment_allocations` (
	`id` text PRIMARY KEY NOT NULL,
	`bank_entry_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_payment_allocations_bank` ON `payment_allocations` (`bank_entry_id`);--> statement-breakpoint
CREATE INDEX `idx_payment_allocations_invoice` ON `payment_allocations` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `reminder_events` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`agreement_id` text DEFAULT '' NOT NULL,
	`installment_id` text DEFAULT '' NOT NULL,
	`stage` text DEFAULT 'zahlungserinnerung' NOT NULL,
	`status` text DEFAULT 'entwurf' NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`due_date` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_reminder_events_status` ON `reminder_events` (`status`);--> statement-breakpoint
CREATE INDEX `idx_reminder_events_invoice` ON `reminder_events` (`invoice_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_reminder_events_target_stage` ON `reminder_events` (`invoice_id`,`installment_id`,`stage`);--> statement-breakpoint
ALTER TABLE `bank_entries` ADD `import_run_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bank_entries` ADD `fingerprint` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bank_entries` ADD `match_note` text DEFAULT '' NOT NULL;
