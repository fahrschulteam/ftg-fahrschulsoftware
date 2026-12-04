CREATE TABLE `installment_deferrals` (
	`id` text PRIMARY KEY NOT NULL,
	`agreement_id` text NOT NULL,
	`rate_id` text NOT NULL,
	`revision` integer NOT NULL,
	`old_due_date` text NOT NULL,
	`new_due_date` text NOT NULL,
	`reason` text NOT NULL,
	`agreed_on` text NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_installment_deferral_revision` ON `installment_deferrals` (`rate_id`,`revision`);--> statement-breakpoint
CREATE INDEX `idx_installment_deferral_agreement` ON `installment_deferrals` (`agreement_id`);--> statement-breakpoint
ALTER TABLE `installment_schedule` ADD `original_due_date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_schedule` ADD `revision` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TRIGGER installment_deferrals_no_update BEFORE UPDATE ON installment_deferrals BEGIN SELECT RAISE(ABORT,'Terminänderungen bleiben unveränderlich dokumentiert.'); END;
--> statement-breakpoint
CREATE TRIGGER installment_deferrals_no_delete BEFORE DELETE ON installment_deferrals BEGIN SELECT RAISE(ABORT,'Terminänderungen bleiben unveränderlich dokumentiert.'); END;
