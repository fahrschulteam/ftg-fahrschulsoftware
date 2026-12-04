CREATE TABLE `acceptance_tests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`test_id` text NOT NULL,
	`status` text DEFAULT 'nicht_gestartet' NOT NULL,
	`owner` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acceptance_tests_test_id_unique` ON `acceptance_tests` (`test_id`);