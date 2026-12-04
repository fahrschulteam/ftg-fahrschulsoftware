CREATE TABLE `requirement_checks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`requirement_id` text NOT NULL,
	`status` text DEFAULT 'offen' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `requirement_checks_requirement_id_unique` ON `requirement_checks` (`requirement_id`);