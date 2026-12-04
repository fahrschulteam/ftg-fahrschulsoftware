CREATE TABLE `installment_receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`agreement_id` text NOT NULL,
	`payment_date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`reference` text NOT NULL,
	`reversed_at` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_installment_receipts_agreement_date` ON `installment_receipts` (`agreement_id`,`payment_date`);--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `phase` text DEFAULT 'waehrend' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `basis` text DEFAULT 'rechnung' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `reference` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `recipient_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `recipient_address` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `reminder_email` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `reminder_phone` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `reminders_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `signed_on` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `installment_agreements` ADD `payment_checked_through` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE TRIGGER installment_invoice_single_active BEFORE INSERT ON installment_agreement_invoices
WHEN EXISTS (SELECT 1 FROM installment_agreement_invoices l JOIN installment_agreements a ON a.id=l.agreement_id WHERE l.invoice_id=NEW.invoice_id AND l.agreement_id<>NEW.agreement_id AND a.status<>'beendet')
 OR EXISTS (SELECT 1 FROM installment_agreements a WHERE a.invoice_id=NEW.invoice_id AND a.id<>NEW.agreement_id AND a.status<>'beendet')
BEGIN SELECT RAISE(ABORT,'invoice already has an installment agreement'); END;
