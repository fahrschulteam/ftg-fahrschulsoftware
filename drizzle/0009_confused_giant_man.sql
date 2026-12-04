CREATE TABLE `staff_activities` (
	`id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`start_time` text DEFAULT '' NOT NULL,
	`end_time` text DEFAULT '' NOT NULL,
	`branch` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'geplant' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_staff_activities_staff_dates` ON `staff_activities` (`staff_id`,`start_date`,`end_date`);--> statement-breakpoint
CREATE INDEX `idx_staff_activities_type` ON `staff_activities` (`type`);