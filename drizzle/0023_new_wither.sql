CREATE TABLE `accounting_transfers` (
	`id` text PRIMARY KEY NOT NULL,
	`booking_date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`from_account` text NOT NULL,
	`to_account` text NOT NULL,
	`receipt_no` text DEFAULT '' NOT NULL,
	`description` text DEFAULT 'Umbuchung' NOT NULL,
	`datev_status` text DEFAULT 'nicht_exportiert' NOT NULL,
	`datev_export_run_id` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_accounting_transfers_date` ON `accounting_transfers` (`booking_date`);--> statement-breakpoint
CREATE INDEX `idx_accounting_transfers_datev` ON `accounting_transfers` (`datev_status`);