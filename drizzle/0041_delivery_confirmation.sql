ALTER TABLE communication_messages ADD COLUMN provider_message_id text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE communication_messages ADD COLUMN delivered_at text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE communication_messages ADD COLUMN delivery_checked_at text NOT NULL DEFAULT '';
