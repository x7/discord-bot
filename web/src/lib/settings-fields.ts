export type Row = Record<string, string | number | null>;

export type FieldKind = "channel" | "toggle" | "text" | "short" | "commands";

export interface Field {
    key: string;
    label: string;
    kind: FieldKind;
    hint?: string;
    max?: number;
    fallback?: string;
}

export interface Section {
    title: string;
    note: string;
    fields: Field[];
}

const channel = (key: string, label: string): Field => ({ key, label, kind: "channel" });
const toggle = (key: string, label: string): Field => ({ key, label, kind: "toggle" });
const text = (key: string, label: string, hint: string): Field => ({ key, label, kind: "text", hint, max: 1000 });

export const sections = {
    channels: {
        title: "Channels",
        note: "Where the bot posts things. Leave one off to turn that feature off.",
        fields: [
            channel("mod_log_channel_id", "Mod log"),
            channel("server_log_channel_id", "Server log"),
            channel("welcome_channel_id", "Welcome"),
            channel("leave_channel_id", "Goodbye"),
            channel("level_up_channel_id", "Level ups"),
            channel("suggestion_channel_id", "Suggestions"),
            channel("starboard_channel_id", "Starboard"),
            channel("birthday_channel_id", "Birthdays"),
            channel("invite_log_channel_id", "Invite log")
        ]
    },
    leveling: {
        title: "Leveling",
        note: "XP for chatting, plus voice time if you want it.",
        fields: [
            toggle("leveling_enabled", "Leveling"),
            toggle("voice_xp", "XP for voice time"),
            toggle("level_up_dm", "Send level ups in DMs"),
            toggle("stack_rewards", "Keep old level rewards")
        ]
    },
    automod: {
        title: "Automod",
        note: "Runs on every message. Staff and exempt roles are skipped.",
        fields: [
            toggle("automod_invites", "Block invite links"),
            toggle("automod_spam", "Stop message spam"),
            toggle("automod_phishing", "Block scam links"),
            toggle("automod_caps", "Block shouting"),
            toggle("automod_zalgo", "Block zalgo text"),
            toggle("automod_repeat", "Block repeated characters"),
            toggle("automod_duplicates", "Block copy paste floods"),
            toggle("clean_nicknames", "Clean hoisted nicknames")
        ]
    },
    members: {
        title: "Members",
        note: "What happens when people join, leave and boost.",
        fields: [
            toggle("welcome_image", "Welcome image card"),
            toggle("sticky_roles", "Give roles back on rejoin"),
            toggle("booster_roles", "Custom roles for boosters")
        ]
    },
    messages: {
        title: "Messages",
        note: "Use {user}, {username}, {server}, {count} and {level}.",
        fields: [
            text("welcome_message", "Welcome message", "Hey {user}, welcome to {server}! You're member #{count}."),
            text("leave_message", "Goodbye message", "{username} left the server."),
            text("level_up_message", "Level up message", "GG {user}, you reached level {level}!")
        ]
    },
    general: {
        title: "General",
        note: "Leave the prefix empty to only use slash commands.",
        fields: [
            { key: "prefix", label: "Text command prefix", kind: "short", hint: "None", max: 5 },
            { key: "currency_name", label: "Currency name", kind: "short", hint: "coins", max: 20, fallback: "coins" },
            { key: "currency_emoji", label: "Currency emoji", kind: "short", hint: "🪙", max: 40, fallback: "🪙" }
        ]
    },
    commands: {
        title: "Commands",
        note: "Ticked commands are turned off in this server.",
        fields: [{ key: "disabled_commands", label: "Disabled commands", kind: "commands" }]
    }
} satisfies Record<string, Section>;

export type SectionKey = keyof typeof sections;

export const LOCKED_COMMANDS = ["setup", "config", "help"];

export const isSection = (key: string): key is SectionKey => key in sections;

export function disabledList(raw: Row[string]) {
    try {
        return JSON.parse(String(raw ?? "[]")) as string[];
    } catch {
        return [];
    }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const summaries: Record<FieldKind, (fields: Field[], settings: Row) => { text: string; on: boolean }> = {
    channel: (fields, settings) => {
        const set = fields.filter(f => settings[f.key]).length;

        return { text: `${set} of ${fields.length} set`, on: set > 0 };
    },
    toggle: (fields, settings) => {
        const on = fields.filter(f => settings[f.key]).length;

        return { text: `${on} of ${fields.length} on`, on: on > 0 };
    },
    text: (fields, settings) => {
        const custom = fields.filter(f => settings[f.key]).length;

        return { text: custom ? `${custom} customised` : "Using defaults", on: custom > 0 };
    },
    short: (_fields, settings) => ({ text: settings.prefix ? `Prefix ${settings.prefix}` : "Slash commands only", on: Boolean(settings.prefix) }),
    commands: (_fields, settings) => {
        const off = disabledList(settings.disabled_commands).length;

        return { text: off ? `${plural(off, "command")} off` : "All commands on", on: off === 0 };
    }
};

export const summarize = (section: Section, settings: Row) => summaries[section.fields[0].kind](section.fields, settings);
