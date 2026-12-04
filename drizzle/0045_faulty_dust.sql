CREATE TABLE `legacy_metrics` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_key` text NOT NULL,
	`month` text DEFAULT '' NOT NULL,
	`branch` text DEFAULT '' NOT NULL,
	`license_class` text DEFAULT '' NOT NULL,
	`staff_source_id` text DEFAULT '' NOT NULL,
	`vehicle_source_id` text DEFAULT '' NOT NULL,
	`metric` text NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`minutes` integer DEFAULT 0 NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`open_cents` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_legacy_metrics_month` ON `legacy_metrics` (`month`,`metric`);--> statement-breakpoint
CREATE INDEX `idx_legacy_metrics_source` ON `legacy_metrics` (`source_kind`,`source_key`);--> statement-breakpoint
CREATE INDEX `idx_legacy_metrics_dimensions` ON `legacy_metrics` (`staff_source_id`,`vehicle_source_id`,`license_class`);