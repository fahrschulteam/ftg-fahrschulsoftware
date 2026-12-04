CREATE TABLE `logbook_checkpoints` (
	`id` text PRIMARY KEY NOT NULL,
	`day_id` text NOT NULL,
	`type` text NOT NULL,
	`odometer` integer NOT NULL,
	`location` text NOT NULL,
	`recorded_at` text NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_logbook_checkpoints_day` ON `logbook_checkpoints` (`day_id`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `logbook_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`driver` text NOT NULL,
	`before` text NOT NULL,
	`after` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_logbook_corrections_trip` ON `logbook_corrections` (`trip_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `logbook_days` (
	`id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`driver` text NOT NULL,
	`vehicle` text NOT NULL,
	`trip_date` text NOT NULL,
	`start_odometer` integer NOT NULL,
	`end_odometer` integer,
	`start_location` text NOT NULL,
	`end_location` text DEFAULT '' NOT NULL,
	`opened_at` text NOT NULL,
	`closed_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_logbook_day_staff_vehicle_date` ON `logbook_days` (`staff_id`,`vehicle`,`trip_date`);--> statement-breakpoint
CREATE INDEX `idx_logbook_days_vehicle_date` ON `logbook_days` (`vehicle`,`trip_date`);--> statement-breakpoint
ALTER TABLE `vehicle_trips` ADD `staff_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `vehicle_trips` ADD `start_location` text DEFAULT '' NOT NULL;