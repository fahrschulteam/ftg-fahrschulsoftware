ALTER TABLE `vehicles` ADD `fleet_since` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `planned_fleet_end` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_vehicles_fleet_end` ON `vehicles` (`planned_fleet_end`);