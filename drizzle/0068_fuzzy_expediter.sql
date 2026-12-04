CREATE TABLE `receipt_access` (
	`staff_id` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `receipt_devices` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `receipt_pairings` (
	`code_hash` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `receipt_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`receipt_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`submitted_by` text NOT NULL,
	`filename` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_receipt_submission_staff` ON `receipt_submissions` (`receipt_id`,`staff_id`);--> statement-breakpoint
CREATE INDEX `idx_receipt_submission_staff_date` ON `receipt_submissions` (`staff_id`,`created_at`);