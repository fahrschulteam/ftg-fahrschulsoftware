ALTER TABLE `receipt_submissions` ADD `source_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `receipt_submissions` ADD `source_mime` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `receipt_submissions` ADD `source_sha` text DEFAULT '' NOT NULL;