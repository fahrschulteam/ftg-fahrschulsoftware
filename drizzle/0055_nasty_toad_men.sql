CREATE TABLE `mobile_sync_receipts` (
	`key` text PRIMARY KEY NOT NULL,
	`device_id` text NOT NULL,
	`request_id` text NOT NULL,
	`fingerprint` text NOT NULL,
	`state` text NOT NULL,
	`status` integer DEFAULT 202 NOT NULL,
	`result` text DEFAULT '{}' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_mobile_sync_device` ON `mobile_sync_receipts` (`device_id`,`created_at`);