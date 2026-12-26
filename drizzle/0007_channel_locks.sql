CREATE TABLE `channel_locks` (
	`channel_id` text PRIMARY KEY NOT NULL,
	`guild_id` text NOT NULL,
	`send_messages` text NOT NULL,
	`send_in_threads` text NOT NULL,
	`create_threads` text NOT NULL
);
