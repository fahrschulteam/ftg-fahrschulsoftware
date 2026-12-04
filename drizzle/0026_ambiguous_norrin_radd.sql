ALTER TABLE `staff_activities` ADD `vehicle` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_activities` ADD `start_odometer` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_activities` ADD `end_odometer` integer DEFAULT 0 NOT NULL;