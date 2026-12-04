CREATE TABLE `datev_booking_packages` (
	`id` text PRIMARY KEY NOT NULL,
	`package_no` text NOT NULL,
	`period_from` text NOT NULL,
	`period_to` text NOT NULL,
	`export_types` text DEFAULT '[]' NOT NULL,
	`expected_count` integer DEFAULT 0 NOT NULL,
	`record_count` integer DEFAULT 0 NOT NULL,
	`document_count` integer DEFAULT 0 NOT NULL,
	`total_cents` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'prepared' NOT NULL,
	`object_key` text NOT NULL,
	`sha256` text NOT NULL,
	`settings_snapshot` text DEFAULT '{}' NOT NULL,
	`verified` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`created_by` text DEFAULT 'Büro' NOT NULL,
	`confirmed_at` text DEFAULT '' NOT NULL,
	`confirmed_by` text DEFAULT '' NOT NULL,
	`confirmation` text DEFAULT '' NOT NULL,
	CONSTRAINT "datev_booking_package_verified" CHECK("datev_booking_packages"."verified" >= -1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `datev_booking_packages_package_no_unique` ON `datev_booking_packages` (`package_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `datev_booking_packages_object_key_unique` ON `datev_booking_packages` (`object_key`);--> statement-breakpoint
CREATE INDEX `idx_datev_booking_packages_created` ON `datev_booking_packages` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_datev_booking_packages_status` ON `datev_booking_packages` (`status`);--> statement-breakpoint
CREATE TABLE `datev_booking_items` (
	`id` text PRIMARY KEY NOT NULL,
	`package_id` text NOT NULL,
	`source_type` text NOT NULL,
	`source_id` text NOT NULL,
	FOREIGN KEY (`package_id`) REFERENCES `datev_booking_packages`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_datev_booking_items_package` ON `datev_booking_items` (`package_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_datev_booking_items_source` ON `datev_booking_items` (`source_type`,`source_id`);
