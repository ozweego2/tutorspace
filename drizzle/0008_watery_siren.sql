CREATE TABLE `demo_chats` (
	`id` text PRIMARY KEY NOT NULL,
	`chat` text NOT NULL,
	`name` text NOT NULL,
	`confirmed` integer DEFAULT 0 NOT NULL,
	`last_send` integer DEFAULT 0 NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `demo_dispatches` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`created` integer NOT NULL
);
