CREATE TABLE `communication_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`channel` text DEFAULT 'email' NOT NULL,
	`direction` text DEFAULT 'ausgehend' NOT NULL,
	`recipient` text DEFAULT '' NOT NULL,
	`subject` text DEFAULT '' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'entwurf' NOT NULL,
	`related_contract_id` text DEFAULT '' NOT NULL,
	`sent_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_communication_student_created` ON `communication_messages` (`student_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_communication_status_created` ON `communication_messages` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `student_contracts` (
	`id` text PRIMARY KEY NOT NULL,
	`contract_no` text NOT NULL,
	`student_id` text NOT NULL,
	`contract_type` text DEFAULT 'Ausbildungsvertrag' NOT NULL,
	`status` text DEFAULT 'entwurf' NOT NULL,
	`license_class` text DEFAULT 'B' NOT NULL,
	`valid_from` text DEFAULT '' NOT NULL,
	`valid_until` text DEFAULT '' NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`sent_at` text DEFAULT '' NOT NULL,
	`signed_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `student_contracts_contract_no_unique` ON `student_contracts` (`contract_no`);--> statement-breakpoint
CREATE INDEX `idx_student_contracts_student_created` ON `student_contracts` (`student_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_student_contracts_status` ON `student_contracts` (`status`);