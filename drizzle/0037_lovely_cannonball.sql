CREATE TABLE `datev_cash_items` (
	`cash_id` text PRIMARY KEY NOT NULL,
	`package_id` text NOT NULL,
	FOREIGN KEY (`package_id`) REFERENCES `datev_cash_packages`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_datev_cash_package` ON `datev_cash_items` (`package_id`);--> statement-breakpoint
CREATE TABLE `datev_cash_packages` (
	`id` text PRIMARY KEY NOT NULL,
	`package_no` text NOT NULL,
	`period_from` text NOT NULL,
	`period_to` text NOT NULL,
	`cash_name` text NOT NULL,
	`expected_count` integer NOT NULL,
	`verified` integer DEFAULT 0 NOT NULL,
	`total_cents` integer NOT NULL,
	`status` text DEFAULT 'prepared' NOT NULL,
	`object_key` text NOT NULL,
	`sha256` text NOT NULL,
	`snapshot` text NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`confirmed_at` text DEFAULT '' NOT NULL,
	`confirmed_by` text DEFAULT '' NOT NULL,
	`confirmation` text DEFAULT '' NOT NULL,
	CONSTRAINT "datev_cash_package_verified" CHECK("datev_cash_packages"."verified" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `datev_cash_packages_package_no_unique` ON `datev_cash_packages` (`package_no`);