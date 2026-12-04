ALTER TABLE `invoices` ADD `document_type` text DEFAULT 'rechnung' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoices` ADD `related_invoice_id` text DEFAULT '' NOT NULL;