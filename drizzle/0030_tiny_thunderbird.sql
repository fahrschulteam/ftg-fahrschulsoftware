CREATE TABLE `mobile_device_pairings` (
	`id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`code_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mobile_device_pairings_code_hash_unique` ON `mobile_device_pairings` (`code_hash`);--> statement-breakpoint
CREATE INDEX `idx_mobile_pairings_staff` ON `mobile_device_pairings` (`staff_id`);--> statement-breakpoint
CREATE INDEX `idx_mobile_pairings_expiry` ON `mobile_device_pairings` (`expires_at`);--> statement-breakpoint
CREATE TABLE `mobile_devices` (
	`id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`name` text DEFAULT 'Mobilgerät' NOT NULL,
	`device_type` text DEFAULT 'Unbekannt' NOT NULL,
	`user_agent` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`last_seen_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mobile_devices_token_hash_unique` ON `mobile_devices` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_mobile_devices_staff` ON `mobile_devices` (`staff_id`);--> statement-breakpoint
CREATE INDEX `idx_mobile_devices_last_seen` ON `mobile_devices` (`last_seen_at`);