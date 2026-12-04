CREATE TABLE `level_rewards` (
	`guild_id` text NOT NULL,
	`level` integer NOT NULL,
	`role_id` text NOT NULL,
	PRIMARY KEY(`guild_id`, `level`)
);
--> statement-breakpoint
CREATE TABLE `levels` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`last_xp_at` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `levels_guild_xp_idx` ON `levels` (`guild_id`,`xp`);--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `welcome_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `welcome_message` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `leave_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `leave_message` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `auto_role_ids` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `leveling_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `level_up_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `level_up_message` text;