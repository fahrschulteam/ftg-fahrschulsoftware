ALTER TABLE `price_catalog` ADD `quantity_unit` text DEFAULT 'anzahl' NOT NULL;--> statement-breakpoint
ALTER TABLE `price_catalog` ADD `reference_quantity` integer DEFAULT 1 NOT NULL;