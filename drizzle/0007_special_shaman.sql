CREATE TABLE `staff_members` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_no` text NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`role` text DEFAULT 'Fahrlehrer' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`branches` text DEFAULT '[]' NOT NULL,
	`license_classes` text DEFAULT '[]' NOT NULL,
	`qualifications` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'aktiv' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staff_members_employee_no_unique` ON `staff_members` (`employee_no`);--> statement-breakpoint
CREATE INDEX `idx_staff_name` ON `staff_members` (`last_name`,`first_name`);--> statement-breakpoint
CREATE INDEX `idx_staff_status` ON `staff_members` (`status`);--> statement-breakpoint
CREATE TABLE `vehicles` (
	`id` text PRIMARY KEY NOT NULL,
	`plate` text NOT NULL,
	`brand` text DEFAULT '' NOT NULL,
	`model` text DEFAULT '' NOT NULL,
	`vehicle_type` text DEFAULT 'Pkw' NOT NULL,
	`license_classes` text DEFAULT '[]' NOT NULL,
	`transmission` text DEFAULT 'Schaltung' NOT NULL,
	`branch` text DEFAULT 'Darme · Hauptstelle' NOT NULL,
	`status` text DEFAULT 'aktiv' NOT NULL,
	`odometer` integer DEFAULT 0 NOT NULL,
	`next_hu` text DEFAULT '' NOT NULL,
	`next_sp` text DEFAULT '' NOT NULL,
	`next_maintenance` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicles_plate_unique` ON `vehicles` (`plate`);--> statement-breakpoint
CREATE INDEX `idx_vehicles_status` ON `vehicles` (`status`);--> statement-breakpoint
CREATE INDEX `idx_vehicles_branch` ON `vehicles` (`branch`);--> statement-breakpoint
CREATE INDEX `idx_vehicles_hu` ON `vehicles` (`next_hu`);--> statement-breakpoint
CREATE INDEX `idx_vehicles_sp` ON `vehicles` (`next_sp`);