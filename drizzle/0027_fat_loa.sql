CREATE TABLE `exam_plan_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`student_id` text NOT NULL,
	`license_class` text DEFAULT 'B' NOT NULL,
	`position` integer DEFAULT 1 NOT NULL,
	`start_time` text DEFAULT '' NOT NULL,
	`duration_minutes` integer DEFAULT 0 NOT NULL,
	`instructor` text DEFAULT '' NOT NULL,
	`vehicle` text DEFAULT '' NOT NULL,
	`start_odometer` integer DEFAULT 0 NOT NULL,
	`end_odometer` integer DEFAULT 0 NOT NULL,
	`exam_result` text DEFAULT 'ausstehend' NOT NULL,
	`appointment_id` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_exam_candidates_plan_position` ON `exam_plan_candidates` (`plan_id`,`position`);--> statement-breakpoint
CREATE INDEX `idx_exam_candidates_student` ON `exam_plan_candidates` (`student_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_exam_candidates_plan_student` ON `exam_plan_candidates` (`plan_id`,`student_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_exam_candidates_appointment` ON `exam_plan_candidates` (`appointment_id`);--> statement-breakpoint
CREATE TABLE `exam_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`exam_type` text DEFAULT 'theoretisch' NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`exam_date` text NOT NULL,
	`start_time` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`capacity` integer DEFAULT 1 NOT NULL,
	`license_class` text DEFAULT 'alle' NOT NULL,
	`status` text DEFAULT 'entwurf' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_exam_plans_date_type` ON `exam_plans` (`exam_date`,`exam_type`);--> statement-breakpoint
CREATE INDEX `idx_exam_plans_status` ON `exam_plans` (`status`);