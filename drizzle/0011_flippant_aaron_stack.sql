ALTER TABLE `activity_templates` ADD `is_paid` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_templates` ADD `requires_proof` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_templates` ADD `is_private` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_activities` ADD `is_paid` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_activities` ADD `requires_proof` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_activities` ADD `is_private` integer DEFAULT false NOT NULL;