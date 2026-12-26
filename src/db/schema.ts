import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const ids = (name: string) => text(name, { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`);

const flag = (name: string, on = false) => integer(name, { mode: "boolean" }).notNull().default(on);

const time = (name: string) => integer(name, { mode: "timestamp_ms" });

export const guildSettings = sqliteTable("guild_settings", {
    guildId: text("guild_id").primaryKey(),
    modLogChannelId: text("mod_log_channel_id"),
    welcomeChannelId: text("welcome_channel_id"),
    welcomeMessage: text("welcome_message"),
    leaveChannelId: text("leave_channel_id"),
    leaveMessage: text("leave_message"),
    autoRoleIds: ids("auto_role_ids"),
    levelingEnabled: flag("leveling_enabled", true),
    levelUpChannelId: text("level_up_channel_id"),
    levelUpMessage: text("level_up_message"),
    serverLogChannelId: text("server_log_channel_id"),
    automodInvites: flag("automod_invites"),
    automodSpam: flag("automod_spam"),
    automodMentions: integer("automod_mentions"),
    automodWords: ids("automod_words"),
    automodAction: text("automod_action").$type<"delete" | "warn" | "timeout">().notNull().default("delete"),
    ticketCategoryId: text("ticket_category_id"),
    ticketStaffRoleId: text("ticket_staff_role_id"),
    suggestionChannelId: text("suggestion_channel_id"),
    starboardChannelId: text("starboard_channel_id"),
    starboardThreshold: integer("starboard_threshold").notNull().default(3),
    automodCaps: flag("automod_caps"),
    automodRepeat: flag("automod_repeat"),
    automodZalgo: flag("automod_zalgo"),
    automodPhishing: flag("automod_phishing"),
    automodDuplicates: flag("automod_duplicates"),
    automodEmojis: integer("automod_emojis"),
    automodExemptChannels: ids("automod_exempt_channels"),
    automodExemptRoles: ids("automod_exempt_roles"),
    antiRaidJoins: integer("anti_raid_joins"),
    antiRaidSeconds: integer("anti_raid_seconds").notNull().default(10),
    antiRaidAction: text("anti_raid_action").$type<"lockdown" | "timeout" | "kick">().notNull().default("timeout"),
    minAccountAgeDays: integer("min_account_age_days"),
    accountAgeAction: text("account_age_action").$type<"flag" | "timeout" | "kick">().notNull().default("flag"),
    verifiedRoleId: text("verified_role_id"),
    modmailCategoryId: text("modmail_category_id"),
    appealsChannelId: text("appeals_channel_id"),
    cleanNicknames: flag("clean_nicknames"),
    stickyRoles: flag("sticky_roles"),
    tempVoiceChannelId: text("temp_voice_channel_id"),
    autoPublishChannels: ids("auto_publish_channels"),
    autoThreadChannels: ids("auto_thread_channels"),
    birthdayChannelId: text("birthday_channel_id"),
    birthdayRoleId: text("birthday_role_id"),
    boosterChannelId: text("booster_channel_id"),
    boosterMessage: text("booster_message"),
    boosterRoles: flag("booster_roles"),
    inviteLogChannelId: text("invite_log_channel_id"),
    welcomeImage: flag("welcome_image"),
    welcomeDm: text("welcome_dm"),
    prefix: text("prefix"),
    levelUpDm: flag("level_up_dm"),
    stackRewards: flag("stack_rewards", true),
    voiceXp: flag("voice_xp"),
    noXpChannels: ids("no_xp_channels"),
    noXpRoles: ids("no_xp_roles"),
    doubleXpUntil: time("double_xp_until"),
    currencyName: text("currency_name").notNull().default("coins"),
    currencyEmoji: text("currency_emoji").notNull().default("🪙"),
    disabledCommands: ids("disabled_commands")
});

export const warnings = sqliteTable("warnings", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    moderatorId: text("moderator_id").notNull(),
    reason: text("reason").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull()
}, table => [index("warnings_guild_user_idx").on(table.guildId, table.userId)]);

export const levels = sqliteTable("levels", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    xp: integer("xp").notNull().default(0),
    lastXpAt: integer("last_xp_at", { mode: "timestamp_ms" }).notNull()
}, table => [
    primaryKey({ columns: [table.guildId, table.userId] }),
    index("levels_guild_xp_idx").on(table.guildId, table.xp)
]);

export const levelRewards = sqliteTable("level_rewards", {
    guildId: text("guild_id").notNull(),
    level: integer("level").notNull(),
    roleId: text("role_id").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.level] })]);

export const reminders = sqliteTable("reminders", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    guildId: text("guild_id"),
    channelId: text("channel_id").notNull(),
    text: text("text").notNull(),
    dueAt: integer("due_at", { mode: "timestamp_ms" }).notNull()
}, table => [index("reminders_due_idx").on(table.dueAt)]);

export const tickets = sqliteTable("tickets", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    userId: text("user_id").notNull(),
    kind: text("kind").$type<"ticket" | "modmail">().notNull().default("ticket"),
    openedAt: integer("opened_at", { mode: "timestamp_ms" }).notNull(),
    closedAt: integer("closed_at", { mode: "timestamp_ms" })
}, table => [index("tickets_guild_user_idx").on(table.guildId, table.userId)]);

export const giveaways = sqliteTable("giveaways", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    messageId: text("message_id"),
    hostId: text("host_id").notNull(),
    prize: text("prize").notNull(),
    winners: integer("winners").notNull(),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
    ended: integer("ended", { mode: "boolean" }).notNull().default(false)
}, table => [index("giveaways_ends_idx").on(table.ended, table.endsAt)]);

export const giveawayEntries = sqliteTable("giveaway_entries", {
    giveawayId: integer("giveaway_id").notNull(),
    userId: text("user_id").notNull()
}, table => [primaryKey({ columns: [table.giveawayId, table.userId] })]);

export const suggestions = sqliteTable("suggestions", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    messageId: text("message_id"),
    userId: text("user_id").notNull(),
    text: text("text").notNull(),
    status: text("status").$type<"pending" | "approved" | "denied">().notNull().default("pending"),
    staffNote: text("staff_note")
});

export const suggestionVotes = sqliteTable("suggestion_votes", {
    suggestionId: integer("suggestion_id").notNull(),
    userId: text("user_id").notNull(),
    vote: integer("vote").notNull()
}, table => [primaryKey({ columns: [table.suggestionId, table.userId] })]);

export const starboard = sqliteTable("starboard", {
    messageId: text("message_id").primaryKey(),
    guildId: text("guild_id").notNull(),
    starboardMessageId: text("starboard_message_id").notNull()
});

export const afk = sqliteTable("afk", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    reason: text("reason"),
    since: integer("since", { mode: "timestamp_ms" }).notNull(),
    pings: text("pings", { mode: "json" }).$type<{ userId: string; url: string; at: number }[]>().notNull().default(sql`'[]'`)
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const tags = sqliteTable("tags", {
    guildId: text("guild_id").notNull(),
    name: text("name").notNull(),
    content: text("content").notNull(),
    createdBy: text("created_by").notNull(),
    uses: integer("uses").notNull().default(0)
}, table => [primaryKey({ columns: [table.guildId, table.name] })]);

export const balances = sqliteTable("balances", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    coins: integer("coins").notNull().default(0),
    bank: integer("bank").notNull().default(0),
    streak: integer("streak").notNull().default(0)
}, table => [
    primaryKey({ columns: [table.guildId, table.userId] }),
    index("balances_guild_coins_idx").on(table.guildId, table.coins)
]);

export const shopItems = sqliteTable("shop_items", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    roleId: text("role_id").notNull(),
    price: integer("price").notNull()
});

export const actionCooldowns = sqliteTable("action_cooldowns", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    action: text("action").notNull(),
    at: time("at").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.userId, table.action] })]);

export const cases = sqliteTable("cases", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    moderatorId: text("moderator_id").notNull(),
    action: text("action").notNull(),
    reason: text("reason"),
    createdAt: time("created_at").notNull(),
    expiresAt: time("expires_at"),
    resolved: flag("resolved")
}, table => [
    index("cases_guild_user_idx").on(table.guildId, table.userId),
    index("cases_expiry_idx").on(table.resolved, table.expiresAt)
]);

export const punishments = sqliteTable("punishments", {
    guildId: text("guild_id").notNull(),
    warns: integer("warns").notNull(),
    action: text("action").$type<"timeout" | "kick" | "ban">().notNull(),
    minutes: integer("minutes")
}, table => [primaryKey({ columns: [table.guildId, table.warns] })]);

export const modNotes = sqliteTable("mod_notes", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    authorId: text("author_id").notNull(),
    text: text("text").notNull(),
    createdAt: time("created_at").notNull()
}, table => [index("mod_notes_guild_user_idx").on(table.guildId, table.userId)]);

export const appeals = sqliteTable("appeals", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    text: text("text").notNull(),
    status: text("status").$type<"pending" | "accepted" | "denied">().notNull().default("pending"),
    createdAt: time("created_at").notNull()
}, table => [index("appeals_guild_user_idx").on(table.guildId, table.userId)]);

export const lockdownChannels = sqliteTable("lockdown_channels", {
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    previous: text("previous").$type<"allow" | "deny" | "neutral">().notNull(),
    previousConnect: text("previous_connect").$type<"allow" | "deny" | "neutral">().notNull().default("neutral")
}, table => [primaryKey({ columns: [table.guildId, table.channelId] })]);

export const channelLocks = sqliteTable("channel_locks", {
    channelId: text("channel_id").primaryKey(),
    guildId: text("guild_id").notNull(),
    sendMessages: text("send_messages").$type<"allow" | "deny" | "neutral">().notNull(),
    sendInThreads: text("send_in_threads").$type<"allow" | "deny" | "neutral">().notNull(),
    createThreads: text("create_threads").$type<"allow" | "deny" | "neutral">().notNull()
});

export const savedRoles = sqliteTable("saved_roles", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    roleIds: ids("role_ids")
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const tempChannels = sqliteTable("temp_channels", {
    channelId: text("channel_id").primaryKey(),
    guildId: text("guild_id").notNull(),
    ownerId: text("owner_id").notNull()
});

export const statsChannels = sqliteTable("stats_channels", {
    channelId: text("channel_id").primaryKey(),
    guildId: text("guild_id").notNull(),
    kind: text("kind").$type<"members" | "humans" | "bots" | "boosts" | "online">().notNull()
});

export const scheduledMessages = sqliteTable("scheduled_messages", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    content: text("content").notNull(),
    nextAt: time("next_at").notNull(),
    intervalMs: integer("interval_ms"),
    createdBy: text("created_by").notNull()
}, table => [index("scheduled_next_idx").on(table.nextAt)]);

export const autoDelete = sqliteTable("auto_delete", {
    channelId: text("channel_id").primaryKey(),
    guildId: text("guild_id").notNull(),
    seconds: integer("seconds").notNull()
});

export const channelGames = sqliteTable("channel_games", {
    channelId: text("channel_id").primaryKey(),
    guildId: text("guild_id").notNull(),
    kind: text("kind").$type<"counting" | "wordchain">().notNull(),
    count: integer("count").notNull().default(0),
    best: integer("best").notNull().default(0),
    lastUserId: text("last_user_id"),
    lastWord: text("last_word")
});

export const birthdays = sqliteTable("birthdays", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    month: integer("month").notNull(),
    day: integer("day").notNull(),
    lastYear: integer("last_year")
}, table => [
    primaryKey({ columns: [table.guildId, table.userId] }),
    index("birthdays_date_idx").on(table.month, table.day)
]);

export const inviteJoins = sqliteTable("invite_joins", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    inviterId: text("inviter_id"),
    code: text("code"),
    joinedAt: time("joined_at").notNull(),
    left: flag("left")
}, table => [
    primaryKey({ columns: [table.guildId, table.userId] }),
    index("invite_joins_inviter_idx").on(table.guildId, table.inviterId)
]);

export const boosterRoles = sqliteTable("booster_roles", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    roleId: text("role_id").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const xpMultipliers = sqliteTable("xp_multipliers", {
    guildId: text("guild_id").notNull(),
    roleId: text("role_id").notNull(),
    multiplier: real("multiplier").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.roleId] })]);

export const xpDaily = sqliteTable("xp_daily", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    day: integer("day").notNull(),
    xp: integer("xp").notNull()
}, table => [
    primaryKey({ columns: [table.guildId, table.userId, table.day] }),
    index("xp_daily_guild_day_idx").on(table.guildId, table.day)
]);

export const inventory = sqliteTable("inventory", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    itemId: text("item_id").notNull(),
    qty: integer("qty").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.userId, table.itemId] })]);

export const lotteries = sqliteTable("lotteries", {
    guildId: text("guild_id").primaryKey(),
    channelId: text("channel_id").notNull(),
    pot: integer("pot").notNull().default(0),
    drawAt: time("draw_at").notNull()
});

export const lotteryTickets = sqliteTable("lottery_tickets", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    count: integer("count").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const triviaStats = sqliteTable("trivia_stats", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    correct: integer("correct").notNull().default(0),
    wrong: integer("wrong").notNull().default(0)
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const marriages = sqliteTable("marriages", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    partnerId: text("partner_id").notNull(),
    since: time("since").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const pets = sqliteTable("pets", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    xp: integer("xp").notNull().default(0),
    fedAt: time("fed_at").notNull(),
    playedAt: time("played_at").notNull(),
    adoptedAt: time("adopted_at").notNull()
}, table => [primaryKey({ columns: [table.guildId, table.userId] })]);

export const todos = sqliteTable("todos", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    text: text("text").notNull(),
    done: flag("done"),
    createdAt: time("created_at").notNull()
}, table => [index("todos_user_idx").on(table.userId)]);

export const feeds = sqliteTable("feeds", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    kind: text("kind").$type<"youtube" | "twitch" | "reddit" | "rss" | "freegames">().notNull(),
    target: text("target").notNull(),
    lastSeen: text("last_seen"),
    roleId: text("role_id")
}, table => [index("feeds_guild_idx").on(table.guildId)]);

export const commandUsage = sqliteTable("command_usage", {
    name: text("name").primaryKey(),
    uses: integer("uses").notNull().default(0)
});

export const blacklist = sqliteTable("blacklist", {
    id: text("id").primaryKey(),
    kind: text("kind").$type<"user" | "guild">().notNull(),
    reason: text("reason"),
    createdAt: time("created_at").notNull()
});

export const reactionRoles = sqliteTable("reaction_roles", {
    messageId: text("message_id").notNull(),
    emoji: text("emoji").notNull(),
    guildId: text("guild_id").notNull(),
    roleId: text("role_id").notNull()
}, table => [primaryKey({ columns: [table.messageId, table.emoji] })]);

export const channelActivity = sqliteTable("channel_activity", {
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").notNull(),
    day: integer("day").notNull(),
    messages: integer("messages").notNull().default(0)
}, table => [
    primaryKey({ columns: [table.guildId, table.channelId, table.day] }),
    index("channel_activity_guild_day_idx").on(table.guildId, table.day)
]);

export const panelUsers = sqliteTable("panel_users", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    defaultPassword: integer("default_password", { mode: "boolean" }).notNull().default(false),
    createdAt: time("created_at").notNull()
});

export const panelSessions = sqliteTable("panel_sessions", {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id").notNull(),
    expiresAt: time("expires_at").notNull()
});
