CREATE TABLE `bot_invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`student_id` text,
	`lesson_id` text,
	`chat_id` text NOT NULL,
	`amount` integer NOT NULL,
	`title` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`charge_id` text,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bot_invoice_lesson` ON `bot_invoices` (`owner`,`lesson_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `bot_invoice_charge` ON `bot_invoices` (`charge_id`);--> statement-breakpoint
CREATE TABLE `bot_polling` (
	`id` text PRIMARY KEY NOT NULL,
	`offset` integer DEFAULT 0 NOT NULL,
	`lease` integer DEFAULT 0 NOT NULL
);
