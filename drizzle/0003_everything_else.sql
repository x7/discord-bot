CREATE TABLE `action_cooldowns` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`action` text NOT NULL,
	`at` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`, `action`)
);
--> statement-breakpoint
CREATE TABLE `appeals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`text` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `appeals_guild_user_idx` ON `appeals` (`guild_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `auto_delete` (
	`channel_id` text PRIMARY KEY NOT NULL,
	`guild_id` text NOT NULL,
	`seconds` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `birthdays` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`month` integer NOT NULL,
	`day` integer NOT NULL,
	`last_year` integer,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `birthdays_date_idx` ON `birthdays` (`month`,`day`);--> statement-breakpoint
CREATE TABLE `blacklist` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`reason` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `booster_roles` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role_id` text NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `cases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`moderator_id` text NOT NULL,
	`action` text NOT NULL,
	`reason` text,
	`created_at` integer NOT NULL,
	`expires_at` integer,
	`resolved` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `cases_guild_user_idx` ON `cases` (`guild_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `cases_expiry_idx` ON `cases` (`resolved`,`expires_at`);--> statement-breakpoint
CREATE TABLE `channel_activity` (
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`day` integer NOT NULL,
	`messages` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`guild_id`, `channel_id`, `day`)
);
--> statement-breakpoint
CREATE INDEX `channel_activity_guild_day_idx` ON `channel_activity` (`guild_id`,`day`);--> statement-breakpoint
CREATE TABLE `channel_games` (
	`channel_id` text PRIMARY KEY NOT NULL,
	`guild_id` text NOT NULL,
	`kind` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`best` integer DEFAULT 0 NOT NULL,
	`last_user_id` text,
	`last_word` text
);
--> statement-breakpoint
CREATE TABLE `command_usage` (
	`name` text PRIMARY KEY NOT NULL,
	`uses` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `feeds` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`kind` text NOT NULL,
	`target` text NOT NULL,
	`last_seen` text,
	`role_id` text
);
--> statement-breakpoint
CREATE INDEX `feeds_guild_idx` ON `feeds` (`guild_id`);--> statement-breakpoint
CREATE TABLE `inventory` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`qty` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`, `item_id`)
);
--> statement-breakpoint
CREATE TABLE `invite_joins` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`inviter_id` text,
	`code` text,
	`joined_at` integer NOT NULL,
	`left` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `invite_joins_inviter_idx` ON `invite_joins` (`guild_id`,`inviter_id`);--> statement-breakpoint
CREATE TABLE `lockdown_channels` (
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`previous` text NOT NULL,
	PRIMARY KEY(`guild_id`, `channel_id`)
);
--> statement-breakpoint
CREATE TABLE `lotteries` (
	`guild_id` text PRIMARY KEY NOT NULL,
	`channel_id` text NOT NULL,
	`pot` integer DEFAULT 0 NOT NULL,
	`draw_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `lottery_tickets` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`count` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `marriages` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`partner_id` text NOT NULL,
	`since` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `mod_notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`author_id` text NOT NULL,
	`text` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mod_notes_guild_user_idx` ON `mod_notes` (`guild_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `pets` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`fed_at` integer NOT NULL,
	`played_at` integer NOT NULL,
	`adopted_at` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `punishments` (
	`guild_id` text NOT NULL,
	`warns` integer NOT NULL,
	`action` text NOT NULL,
	`minutes` integer,
	PRIMARY KEY(`guild_id`, `warns`)
);
--> statement-breakpoint
CREATE TABLE `reaction_roles` (
	`message_id` text NOT NULL,
	`emoji` text NOT NULL,
	`guild_id` text NOT NULL,
	`role_id` text NOT NULL,
	PRIMARY KEY(`message_id`, `emoji`)
);
--> statement-breakpoint
CREATE TABLE `saved_roles` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role_ids` text DEFAULT '[]' NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `scheduled_messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`content` text NOT NULL,
	`next_at` integer NOT NULL,
	`interval_ms` integer,
	`created_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `scheduled_next_idx` ON `scheduled_messages` (`next_at`);--> statement-breakpoint
CREATE TABLE `stats_channels` (
	`channel_id` text PRIMARY KEY NOT NULL,
	`guild_id` text NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `temp_channels` (
	`channel_id` text PRIMARY KEY NOT NULL,
	`guild_id` text NOT NULL,
	`owner_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `todos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`text` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `todos_user_idx` ON `todos` (`user_id`);--> statement-breakpoint
CREATE TABLE `trivia_stats` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`correct` integer DEFAULT 0 NOT NULL,
	`wrong` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `xp_daily` (
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`day` integer NOT NULL,
	`xp` integer NOT NULL,
	PRIMARY KEY(`guild_id`, `user_id`, `day`)
);
--> statement-breakpoint
CREATE INDEX `xp_daily_guild_day_idx` ON `xp_daily` (`guild_id`,`day`);--> statement-breakpoint
CREATE TABLE `xp_multipliers` (
	`guild_id` text NOT NULL,
	`role_id` text NOT NULL,
	`multiplier` real NOT NULL,
	PRIMARY KEY(`guild_id`, `role_id`)
);
--> statement-breakpoint
ALTER TABLE `afk` ADD `pings` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `balances` ADD `bank` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `balances` ADD `streak` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `action_cooldowns` (`guild_id`, `user_id`, `action`, `at`) SELECT `guild_id`, `user_id`, 'daily', `last_daily` FROM `balances` WHERE `last_daily` IS NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `action_cooldowns` (`guild_id`, `user_id`, `action`, `at`) SELECT `guild_id`, `user_id`, 'work', `last_work` FROM `balances` WHERE `last_work` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `balances` DROP COLUMN `last_daily`;--> statement-breakpoint
ALTER TABLE `balances` DROP COLUMN `last_work`;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_caps` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_repeat` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_zalgo` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_phishing` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_duplicates` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_emojis` integer;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_exempt_channels` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `automod_exempt_roles` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `anti_raid_joins` integer;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `anti_raid_seconds` integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `anti_raid_action` text DEFAULT 'timeout' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `min_account_age_days` integer;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `account_age_action` text DEFAULT 'flag' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `verified_role_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `modmail_category_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `appeals_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `clean_nicknames` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `sticky_roles` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `temp_voice_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `auto_publish_channels` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `auto_thread_channels` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `birthday_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `birthday_role_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `booster_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `booster_message` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `booster_roles` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `invite_log_channel_id` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `welcome_image` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `welcome_dm` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `prefix` text;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `level_up_dm` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `stack_rewards` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `voice_xp` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `no_xp_channels` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `no_xp_roles` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `double_xp_until` integer;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `currency_name` text DEFAULT 'coins' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `currency_emoji` text DEFAULT '🪙' NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` ADD `disabled_commands` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `punishments` (`guild_id`, `warns`, `action`, `minutes`) SELECT `guild_id`, `warn_threshold` * `n`.`step`, 'timeout', `warn_timeout_minutes` FROM `guild_settings`, (SELECT 1 AS `step` UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5) AS `n` WHERE `warn_threshold` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `guild_settings` DROP COLUMN `warn_threshold`;--> statement-breakpoint
ALTER TABLE `guild_settings` DROP COLUMN `warn_timeout_minutes`;--> statement-breakpoint
ALTER TABLE `tickets` ADD `kind` text DEFAULT 'ticket' NOT NULL;