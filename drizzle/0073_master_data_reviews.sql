CREATE TABLE `master_data_review_events` (
	`id` text PRIMARY KEY NOT NULL,
	`review_id` text NOT NULL,
	`revision` integer NOT NULL,
	`request_hash` text NOT NULL,
	`before_state` text NOT NULL,
	`after_state` text NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_master_review_event_revision` ON `master_data_review_events` (`review_id`,`revision`);--> statement-breakpoint
CREATE TABLE `master_data_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`domain` text NOT NULL,
	`ftg_id` text NOT NULL,
	`remote_id` text NOT NULL,
	`state` text NOT NULL,
	`ftg_hash` text NOT NULL,
	`remote_hash` text NOT NULL,
	`source_hash` text NOT NULL,
	`source_captured_at` text NOT NULL,
	`revision` integer NOT NULL,
	`reason` text NOT NULL,
	`actor` text NOT NULL,
	`updated_at` text NOT NULL,
	`mutation_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_master_confirmed_ftg` ON `master_data_reviews` (`domain`,`ftg_id`) WHERE "master_data_reviews"."state" = 'confirmed';--> statement-breakpoint
CREATE UNIQUE INDEX `idx_master_confirmed_remote` ON `master_data_reviews` (`domain`,`remote_id`) WHERE "master_data_reviews"."state" = 'confirmed';