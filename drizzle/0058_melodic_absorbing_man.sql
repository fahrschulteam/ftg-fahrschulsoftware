CREATE TABLE `datev_pdf_items` (
	`invoice_id` text PRIMARY KEY NOT NULL,
	`package_id` text NOT NULL,
	`invoice_no` text NOT NULL,
	`gross_cents` integer NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`package_id`) REFERENCES `datev_pdf_packages`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_datev_pdf_items_package` ON `datev_pdf_items` (`package_id`);--> statement-breakpoint
CREATE TABLE `datev_pdf_packages` (
	`id` text PRIMARY KEY NOT NULL,
	`package_no` text NOT NULL,
	`period_from` text NOT NULL,
	`period_to` text NOT NULL,
	`object_key` text NOT NULL,
	`sha256` text NOT NULL,
	`invoice_count` integer NOT NULL,
	`total_cents` integer NOT NULL,
	`status` text DEFAULT 'exported' NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`confirmed_at` text DEFAULT '' NOT NULL,
	`confirmation` text DEFAULT '' NOT NULL,
	`confirmed_by` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `datev_pdf_packages_package_no_unique` ON `datev_pdf_packages` (`package_no`);