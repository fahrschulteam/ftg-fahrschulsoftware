CREATE TABLE `receipt_scan_archives` (
	`id` text PRIMARY KEY NOT NULL,
	`receipt_id` text NOT NULL,
	`policy_id` text NOT NULL,
	`object_key` text NOT NULL,
	`sha256` text NOT NULL,
	`data` text NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_scan_archive_receipt` ON `receipt_scan_archives` (`receipt_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `receipt_scan_policies` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`enabled` integer DEFAULT 0 NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL
);
