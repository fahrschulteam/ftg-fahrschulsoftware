ALTER TABLE price_catalog ADD COLUMN sale_enabled integer NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE price_catalog SET sale_enabled = active;
