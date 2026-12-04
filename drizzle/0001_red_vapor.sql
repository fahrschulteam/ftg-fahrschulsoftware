CREATE TABLE `requirement_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`requirement_id` text NOT NULL,
	`object_key` text NOT NULL,
	`file_name` text NOT NULL,
	`content_type` text DEFAULT 'application/octet-stream' NOT NULL,
	`size` integer NOT NULL,
	`uploaded_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `requirement_documents_object_key_unique` ON `requirement_documents` (`object_key`);--> statement-breakpoint
ALTER TABLE `requirement_checks` ADD `owner` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `requirement_checks` ADD `due_date` text DEFAULT '' NOT NULL;