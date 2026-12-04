CREATE TABLE `invoice_requests` (
	`student_id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`status` text DEFAULT 'offen' NOT NULL,
	`balance_cents` integer NOT NULL,
	`requested_at` text NOT NULL,
	`resolved_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_invoice_requests_status` ON `invoice_requests` (`status`);