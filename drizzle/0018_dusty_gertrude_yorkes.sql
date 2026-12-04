ALTER TABLE `appointments` ADD `license_class` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `theory_kind` text DEFAULT 'grundstoff' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `course_part` text DEFAULT 'theorie' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `exam_kind` text DEFAULT 'praktisch' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `exam_result` text DEFAULT 'ausstehend' NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_members` ADD `daily_target_minutes` integer DEFAULT 450 NOT NULL;