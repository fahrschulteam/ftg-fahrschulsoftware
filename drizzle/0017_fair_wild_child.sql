CREATE TABLE `price_catalog` (
	`id` text PRIMARY KEY NOT NULL,
	`profile` text NOT NULL,
	`category` text NOT NULL,
	`description` text NOT NULL,
	`gross_amount_cents` integer DEFAULT 0 NOT NULL,
	`tax_rate` integer DEFAULT 19 NOT NULL,
	`source` text DEFAULT 'FTG Preisliste' NOT NULL,
	`effective_from` text DEFAULT '2025-01-01' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_price_profile_category` ON `price_catalog` (`profile`,`category`);--> statement-breakpoint
CREATE INDEX `idx_price_active` ON `price_catalog` (`active`);