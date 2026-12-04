CREATE TABLE `bank_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`booking_date` text NOT NULL,
	`value_date` text DEFAULT '' NOT NULL,
	`amount_cents` integer NOT NULL,
	`counterparty` text DEFAULT '' NOT NULL,
	`purpose` text DEFAULT '' NOT NULL,
	`iban` text DEFAULT '' NOT NULL,
	`bank_reference` text DEFAULT '' NOT NULL,
	`invoice_id` text,
	`status` text DEFAULT 'offen' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_bank_entries_date` ON `bank_entries` (`booking_date`);--> statement-breakpoint
CREATE INDEX `idx_bank_entries_status` ON `bank_entries` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bank_entries_invoice` ON `bank_entries` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `cash_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`entry_no` integer NOT NULL,
	`entry_date` text NOT NULL,
	`kind` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`tax_rate` integer DEFAULT 19 NOT NULL,
	`account` text DEFAULT '' NOT NULL,
	`contra_account` text DEFAULT '' NOT NULL,
	`receipt_no` text DEFAULT '' NOT NULL,
	`description` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'offen' NOT NULL,
	`locked_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cash_entries_entry_no_unique` ON `cash_entries` (`entry_no`);--> statement-breakpoint
CREATE INDEX `idx_cash_entries_date` ON `cash_entries` (`entry_date`);--> statement-breakpoint
CREATE INDEX `idx_cash_entries_status` ON `cash_entries` (`status`);