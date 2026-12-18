CREATE TABLE `schedule_activities` (
	`item_id` integer NOT NULL,
	`activity_id` integer NOT NULL,
	PRIMARY KEY(`item_id`, `activity_id`),
	FOREIGN KEY (`item_id`) REFERENCES `schedule_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `schedule_activities_activity_id` ON `schedule_activities` (`activity_id`);--> statement-breakpoint
CREATE TABLE `schedule_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`time` text,
	`repeat` text DEFAULT 'never' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `schedule_people` (
	`item_id` integer NOT NULL,
	`person_id` integer NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`item_id`, `person_id`),
	FOREIGN KEY (`item_id`) REFERENCES `schedule_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `schedule_people_person_id` ON `schedule_people` (`person_id`);--> statement-breakpoint
CREATE TABLE `schedule_places` (
	`item_id` integer NOT NULL,
	`place_id` integer NOT NULL,
	PRIMARY KEY(`item_id`, `place_id`),
	FOREIGN KEY (`item_id`) REFERENCES `schedule_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `schedule_places_place_id` ON `schedule_places` (`place_id`);