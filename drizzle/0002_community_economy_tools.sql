CREATE TABLE `afk` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`reason` text,
	`since` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `balances` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`coins` integer DEFAULT 0 NOT NULL,
	`last_daily` integer,
	`last_work` integer,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `balances_guild_coins_idx` ON `balances` (`guild_id`,`coins`);--> statement-breakpoint
CREATE TABLE `giveaway_entries` (
	`giveaway_id` integer NOT NULL,
	`user_id` text NOT NULL,
	PRIMARY KEY(`giveaway_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `giveaways` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`message_id` text,
	`host_id` text NOT NULL,
	`prize` text NOT NULL,
	`winners` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`ended` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `giveaways_ends_idx` ON `giveaways` (`ended`,`ends_at`);--> statement-breakpoint
CREATE TABLE `reminders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`guild_id` text,
	`channel_id` text NOT NULL,
	`text` text NOT NULL,
	`due_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `reminders_due_idx` ON `reminders` (`due_at`);--> statement-breakpoint
CREATE TABLE `shop_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`role_id` text NOT NULL,
	`price` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `starboard` (
	`message_id` text PRIMARY KEY NOT NULL,
	`guild_id` text NOT NULL,
	`starboard_message_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `suggestion_votes` (
	`suggestion_id` integer NOT NULL,
	`user_id` text NOT NULL,
	`vote` integer NOT NULL,
	PRIMARY KEY(`suggestion_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `suggestions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`message_id` text,
	`user_id` text NOT NULL,
	`text` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`staff_note` text
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`guild_id` text NOT NULL,
	`name` text NOT NULL,
	`content` text NOT NULL,
	`created_by` text NOT NULL,
	`uses` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`guild_id`, `name`)
);
--> statement-breakpoint
CREATE TABLE `tickets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`user_id` text NOT NULL,
	`opened_at` integer NOT NULL,
	`closed_at` integer
);
--> statement-breakpoint
CREATE INDEX `tickets_guild_user_idx` ON `tickets` (`guild_id`,`user_id`);--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `server_log_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_invites` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_spam` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_mentions` integer;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_words` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_action` text DEFAULT 'delete' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `ticket_category_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `ticket_staff_role_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `suggestion_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `starboard_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `starboard_threshold` integer DEFAULT 3 NOT NULL;