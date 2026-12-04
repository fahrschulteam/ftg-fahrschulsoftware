CREATE TABLE `dunning_cases` (
	`invoice_id` text PRIMARY KEY NOT NULL,
	`hold_until` text DEFAULT '' NOT NULL,
	`hold_reason` text DEFAULT '' NOT NULL,
	`disputed` integer DEFAULT false NOT NULL,
	`checked_on` text DEFAULT '' NOT NULL,
	`checked_token` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dunning_letters` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`stage` text NOT NULL,
	`deadline` text NOT NULL,
	`snapshot` text NOT NULL,
	`status` text DEFAULT 'prepared' NOT NULL,
	`recipient_email` text DEFAULT '' NOT NULL,
	`sent_on` text DEFAULT '' NOT NULL,
	`delivery_note` text DEFAULT '' NOT NULL,
	`provider_message_id` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_dunning_letters_invoice` ON `dunning_letters` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `idx_dunning_letters_status` ON `dunning_letters` (`status`);