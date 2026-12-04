CREATE TABLE `service_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`appointment_id` text,
	`kind` text NOT NULL,
	`description` text NOT NULL,
	`service_date` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`unit_price_cents` integer DEFAULT 0 NOT NULL,
	`tax_rate` integer DEFAULT 19 NOT NULL,
	`status` text DEFAULT 'offen' NOT NULL,
	`invoice_id` text,
	`source` text DEFAULT 'manuell' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_service_entries_student_status` ON `service_entries` (`student_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_service_entries_invoice` ON `service_entries` (`invoice_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_service_entries_appointment` ON `service_entries` (`appointment_id`);