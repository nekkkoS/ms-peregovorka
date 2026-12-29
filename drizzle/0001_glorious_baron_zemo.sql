CREATE TABLE `strokes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token` text NOT NULL,
	`path` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `strokes_token_unique` ON `strokes` (`token`);--> statement-breakpoint
ALTER TABLE `players` ADD `roast` integer DEFAULT 0 NOT NULL;