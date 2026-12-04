CREATE TABLE `installment_agreement_invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`agreement_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_installment_agreement_invoice_unique` ON `installment_agreement_invoices` (`agreement_id`,`invoice_id`);--> statement-breakpoint
CREATE INDEX `idx_installment_agreement_invoices_agreement` ON `installment_agreement_invoices` (`agreement_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `idx_installment_agreement_invoices_invoice` ON `installment_agreement_invoices` (`invoice_id`);