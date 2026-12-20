ALTER TABLE `entries` ADD `event_id` integer REFERENCES schedule_items(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `entries_event_id` ON `entries` (`event_id`);