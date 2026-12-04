DROP INDEX `idx_price_profile_category`;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_price_profile_category_effective` ON `price_catalog` (`profile`,`category`,`effective_from`);--> statement-breakpoint
CREATE INDEX `idx_price_effective` ON `price_catalog` (`effective_from`);