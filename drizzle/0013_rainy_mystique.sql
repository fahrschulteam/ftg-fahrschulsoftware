CREATE TABLE `vehicle_trips` (
	`id` text PRIMARY KEY NOT NULL,
	`appointment_id` text,
	`vehicle` text NOT NULL,
	`driver` text DEFAULT '' NOT NULL,
	`trip_date` text NOT NULL,
	`start_time` text DEFAULT '' NOT NULL,
	`end_time` text DEFAULT '' NOT NULL,
	`start_odometer` integer NOT NULL,
	`end_odometer` integer NOT NULL,
	`category` text DEFAULT 'lehrfahrt' NOT NULL,
	`purpose` text DEFAULT 'Lehrfahrt' NOT NULL,
	`destination` text DEFAULT '' NOT NULL,
	`source` text DEFAULT 'manuell' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`locked_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_vehicle_trips_appointment` ON `vehicle_trips` (`appointment_id`);--> statement-breakpoint
CREATE INDEX `idx_vehicle_trips_vehicle_date` ON `vehicle_trips` (`vehicle`,`trip_date`);--> statement-breakpoint
CREATE INDEX `idx_vehicle_trips_date` ON `vehicle_trips` (`trip_date`);--> statement-breakpoint
INSERT INTO `vehicle_trips` (`id`, `appointment_id`, `vehicle`, `driver`, `trip_date`, `start_time`, `end_time`, `start_odometer`, `end_odometer`, `category`, `purpose`, `destination`, `source`, `note`, `locked_at`, `created_at`)
SELECT lower(hex(randomblob(16))), `id`, `vehicle`, `instructor`, `appointment_date`, `start_time`, `end_time`, `start_odometer`, `end_odometer`, 'lehrfahrt', 'Lehrfahrt', '', 'Fahrstunde',
  CASE `lesson_kind` WHEN 'ueberland' THEN 'Überlandfahrt' WHEN 'autobahn' THEN 'Autobahnfahrt' WHEN 'dunkelheit' THEN 'Nachtfahrt' WHEN 'pruefungsfahrt' THEN 'Prüfungsfahrt' ELSE 'Übungsfahrt' END,
  CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM `appointments`
WHERE `type` = 'fahrstunde' AND `status` = 'durchgeführt' AND `vehicle` <> '' AND `start_odometer` > 0 AND `end_odometer` >= `start_odometer`;
