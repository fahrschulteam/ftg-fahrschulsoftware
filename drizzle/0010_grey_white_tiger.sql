CREATE TABLE `activity_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`default_start_time` text DEFAULT '' NOT NULL,
	`default_end_time` text DEFAULT '' NOT NULL,
	`all_day` integer DEFAULT false NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_activity_templates_active_sort` ON `activity_templates` (`active`,`sort_order`);