CREATE TABLE `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sender` text NOT NULL,
	`target` text,
	`name` text NOT NULL,
	`payload` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `event_target` ON `events` (`target`,`id`);--> statement-breakpoint
CREATE INDEX `event_age` ON `events` (`created`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`name` text NOT NULL,
	`avatar` integer NOT NULL,
	`x` integer NOT NULL,
	`z` integer NOT NULL,
	`yaw` integer NOT NULL,
	`seat` integer NOT NULL,
	`mic` integer NOT NULL,
	`seen` integer NOT NULL
);
