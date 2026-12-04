import {
    ActionRowBuilder,
    AnySelectMenuInteraction,
    ButtonBuilder,
    ButtonInteraction,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    Guild,
    MessageComponentInteraction,
    ModalBuilder,
    ModalSubmitInteraction,
    PermissionFlagsBits,
    RoleSelectMenuBuilder,
    StringSelectMenuBuilder,
    TextInputBuilder,
    TextInputStyle
} from "discord.js";
import { listRewards } from "../db/levels.js";
import { getSettings, SettingChanges, Settings, updateSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { card, RowItem } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { defaultBoostMessage } from "../services/members.js";
import { defaultMessages, PLACEHOLDERS } from "../utils/template.js";

interface Page {
    label: string;
    description: string;
    placeholders?: boolean;
    body: (guild: Guild, settings: Settings) => string[];
    rows: (settings: Settings) => RowItem[][];
}

interface TextField {
    title: string;
    label: string;
    placeholder: string;
    current: (settings: Settings) => string | null;
}

const TEXT_CHANNELS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const MAX_WORDS = 50;

type TemplateKey = "welcomeMessage" | "leaveMessage" | "levelUpMessage" | "welcomeDm" | "boosterMessage";

const template = (title: string, fallback: string, key: TemplateKey): TextField => ({
    title,
    label: "Message, leave empty to use the default",
    placeholder: fallback,
    current: s => s[key]
});

const textFields: Record<string, TextField> = {
    welcomeMessage: template("Welcome message", defaultMessages.welcome, "welcomeMessage"),
    leaveMessage: template("Leave message", defaultMessages.leave, "leaveMessage"),
    levelUpMessage: template("Level up message", defaultMessages.levelUp, "levelUpMessage"),
    welcomeDm: { ...template("Welcome DM", "Hey {user}, welcome to {server}!", "welcomeDm"), label: "DM sent to new members, leave empty for none" },
    boosterMessage: template("Boost message", defaultBoostMessage, "boosterMessage"),
    automodWords: {
        title: "Blocked words",
        label: "Words or phrases, separated by commas",
        placeholder: "badword, another bad word",
        current: s => s.automodWords.join(", ") || null
    }
};

const parseWords = (input = "") => [...new Set(input.split(",").map(w => w.trim().toLowerCase()).filter(Boolean))].slice(0, MAX_WORDS);

type Toggle = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

const toggle = (field: Toggle) => (_: string[], s: Settings) => ({ [field]: !s[field] });

const optional = (value: string | undefined) => value === undefined || value === "off" ? null : Number(value);

const firstValue = (field: keyof Settings) => (values: string[]) => ({ [field]: values[0] ?? null });

const list = (field: keyof Settings) => (values: string[]) => ({ [field]: values });

const text = (field: TemplateKey) => (values: string[]) => ({ [field]: values[0] || null });

const settingChanges: Record<string, (values: string[], settings: Settings) => SettingChanges> = {
    modlog: firstValue("modLogChannelId"),
    serverlog: firstValue("serverLogChannelId"),
    appeals: firstValue("appealsChannelId"),
    modmail: firstValue("modmailCategoryId"),
    raidJoins: values => ({ antiRaidJoins: optional(values[0]) }),
    raidAction: values => ({ antiRaidAction: values[0] as Settings["antiRaidAction"] }),
    accountAge: values => ({ minAccountAgeDays: optional(values[0]) }),
    ageAction: values => ({ accountAgeAction: values[0] as Settings["accountAgeAction"] }),
    welcomeChannel: firstValue("welcomeChannelId"),
    leaveChannel: firstValue("leaveChannelId"),
    autoRoles: list("autoRoleIds"),
    welcomeImage: toggle("welcomeImage"),
    sticky: toggle("stickyRoles"),
    levelChannel: firstValue("levelUpChannelId"),
    noXpChannels: list("noXpChannels"),
    noXpRoles: list("noXpRoles"),
    leveling: toggle("levelingEnabled"),
    levelDm: toggle("levelUpDm"),
    stack: toggle("stackRewards"),
    voiceXp: toggle("voiceXp"),
    invites: toggle("automodInvites"),
    spam: toggle("automodSpam"),
    phishing: toggle("automodPhishing"),
    caps: toggle("automodCaps"),
    zalgo: toggle("automodZalgo"),
    repeat: toggle("automodRepeat"),
    duplicates: toggle("automodDuplicates"),
    nicknames: toggle("cleanNicknames"),
    mentions: values => ({ automodMentions: optional(values[0]) }),
    emojis: values => ({ automodEmojis: optional(values[0]) }),
    action: values => ({ automodAction: values[0] as Settings["automodAction"] }),
    exemptChannels: list("automodExemptChannels"),
    exemptRoles: list("automodExemptRoles"),
    automodWords: values => ({ automodWords: parseWords(values[0]) }),
    suggestionChannel: firstValue("suggestionChannelId"),
    starboardChannel: firstValue("starboardChannelId"),
    starboardAt: values => ({ starboardThreshold: Number(values[0]) }),
    ticketCategory: firstValue("ticketCategoryId"),
    ticketStaff: firstValue("ticketStaffRoleId"),
    birthdayChannel: firstValue("birthdayChannelId"),
    birthdayRole: firstValue("birthdayRoleId"),
    boosterChannel: firstValue("boosterChannelId"),
    boosterRoles: toggle("boosterRoles"),
    inviteLog: firstValue("inviteLogChannelId"),
    autoPublish: list("autoPublishChannels"),
    autoThread: list("autoThreadChannels"),
    welcomeMessage: text("welcomeMessage"),
    leaveMessage: text("leaveMessage"),
    levelUpMessage: text("levelUpMessage"),
    welcomeDm: text("welcomeDm"),
    boosterMessage: text("boosterMessage")
};

const preview = (text: string | null, fallback: string) => `> ${(text ?? fallback).replace(/\n/g, "\n> ")}${text ? "" : "\n-# default"}`;

function channelLine(guild: Guild, label: string, id: string | null, off = "Off") {
    if(!id) {
        return `**${label}** ${off}`;
    }

    const found = guild.channels.cache.get(id);

    if(!found) {
        return `**${label}** ⚠️ channel was deleted, pick a new one`;
    }

    if(found.type === ChannelType.GuildCategory) {
        return `**${label}** ${found.name}`;
    }

    const canSend = found.permissionsFor(guild.members.me!)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]);

    return `**${label}** ${found}${canSend ? "" : " ⚠️ I can't send messages there"}`;
}

function channelMenu(page: string, key: string, placeholder: string, selected: string[] | string | null, types = TEXT_CHANNELS, max = 1) {
    const ids = [selected ?? []].flat();
    const menu = new ChannelSelectMenuBuilder()
        .setCustomId(customId("config", page, key))
        .setPlaceholder(placeholder)
        .setChannelTypes(...types)
        .setMinValues(0)
        .setMaxValues(max);

    if(ids.length) {
        menu.setDefaultChannels(ids);
    }

    return menu;
}

const editButton = (page: string, key: string) => new ButtonBuilder()
    .setCustomId(customId("config", page, key))
    .setLabel(`Edit ${textFields[key].title.toLowerCase()}`)
    .setStyle(ButtonStyle.Secondary);

const toggleButton = (page: string, key: string, name: string, on: boolean) => new ButtonBuilder()
    .setCustomId(customId("config", page, key))
    .setLabel(name)
    .setEmoji(on ? "✅" : "⬜")
    .setStyle(on ? ButtonStyle.Success : ButtonStyle.Secondary);

interface Choice {
    label: string;
    value: string;
    on: boolean;
}

const choiceMenu = (page: string, key: string, choices: Choice[]) => new StringSelectMenuBuilder()
    .setCustomId(customId("config", page, key))
    .addOptions(choices.map(c => ({ label: c.label, value: c.value, default: c.on })));

function numberMenu(page: string, key: string, current: number | null, offLabel: string, values: number[], label: (n: number) => string) {
    return choiceMenu(page, key, [
        { label: offLabel, value: "off", on: !current },
        ...values.map(n => ({ label: label(n), value: String(n), on: current === n }))
    ]);
}

const pickMenu = <T extends string>(page: string, key: string, options: Record<T, string>, current: T) => choiceMenu(page, key, (Object.entries(options) as [T, string][]).map(([value, label]) => ({ label, value, on: current === value })));

function roleMenu(page: string, key: string, placeholder: string, selected: string[], max = 1) {
    return new RoleSelectMenuBuilder()
        .setCustomId(customId("config", page, key))
        .setPlaceholder(placeholder)
        .setMinValues(0)
        .setMaxValues(max)
        .setDefaultRoles(selected);
}

const single = (id: string | null) => id ? [id] : [];

const onOff = (on: boolean) => on ? "On" : "Off";

const roleLine = (guild: Guild, label: string, ids: string[], none = "none") => `**${label}** ${ids.filter(id => guild.roles.cache.has(id)).map(id => `<@&${id}>`).join(" ") || none}`;

const channelList = (label: string, ids: string[], none = "none") => `**${label}** ${ids.map(id => `<#${id}>`).join(" ") || none}`;

const automodActions = {
    delete: "Just delete the message",
    warn: "Delete and give a warning",
    timeout: "Delete and time out for 10 minutes"
};

const raidActions = {
    timeout: "Raid: time out new joiners",
    kick: "Raid: kick new joiners",
    lockdown: "Raid: lock the whole server"
};

const ageActions = {
    flag: "Young accounts: just tell the mods",
    timeout: "Young accounts: time them out",
    kick: "Young accounts: kick them"
};

const pages: Record<string, Page> = {
    moderation: {
        label: "Moderation",
        description: "Logs, appeals and modmail",
        body: (guild, s) => [
            channelLine(guild, "Mod log", s.modLogChannelId),
            channelLine(guild, "Server log", s.serverLogChannelId),
            channelLine(guild, "Ban appeals", s.appealsChannelId),
            channelLine(guild, "Modmail category", s.modmailCategoryId, "Off, DMs to the bot are ignored"),
            "-# Automatic punishments for warnings live in `/setup punishments`"
        ],
        rows: s => [
            [channelMenu("moderation", "modlog", "Mod log channel, clear it to turn off", s.modLogChannelId)],
            [channelMenu("moderation", "serverlog", "Server log channel (edits, deletes, joins)", s.serverLogChannelId)],
            [channelMenu("moderation", "appeals", "Where ban appeals go, clear to turn off", s.appealsChannelId)],
            [channelMenu("moderation", "modmail", "Category for modmail threads", s.modmailCategoryId, [ChannelType.GuildCategory])]
        ]
    },
    protection: {
        label: "Protection",
        description: "Anti raid and young account checks",
        body: (_, s) => [
            `**Anti raid** ${s.antiRaidJoins ? `${s.antiRaidJoins} joins in ${s.antiRaidSeconds}s triggers it` : "Off"}`,
            `**Minimum account age** ${s.minAccountAgeDays ? `${s.minAccountAgeDays} days` : "Off"}`,
            "-# Raids and young accounts get reported in the mod log"
        ],
        rows: s => [
            [numberMenu("protection", "raidJoins", s.antiRaidJoins, "Anti raid off", [5, 10, 15, 25], n => `Anti raid at ${n} joins in ${s.antiRaidSeconds}s`)],
            [pickMenu("protection", "raidAction", raidActions, s.antiRaidAction)],
            [numberMenu("protection", "accountAge", s.minAccountAgeDays, "Account age check off", [1, 3, 7, 30], n => `Accounts must be ${n}+ days old`)],
            [pickMenu("protection", "ageAction", ageActions, s.accountAgeAction)]
        ]
    },
    welcome: {
        label: "Welcome",
        description: "Welcome and leave messages, auto roles",
        placeholders: true,
        body: (guild, s) => [
            channelLine(guild, "Welcome channel", s.welcomeChannelId),
            preview(s.welcomeMessage, defaultMessages.welcome),
            channelLine(guild, "Leave channel", s.leaveChannelId),
            preview(s.leaveMessage, defaultMessages.leave),
            roleLine(guild, "Auto roles", s.autoRoleIds),
            `**Welcome DM** ${s.welcomeDm ? "On" : "Off"}  ·  **Image card** ${onOff(s.welcomeImage)}  ·  **Sticky roles** ${onOff(s.stickyRoles)}`
        ],
        rows: s => [
            [channelMenu("welcome", "welcomeChannel", "Welcome channel, clear it to turn off", s.welcomeChannelId)],
            [channelMenu("welcome", "leaveChannel", "Leave channel, clear it to turn off", s.leaveChannelId)],
            [roleMenu("welcome", "autoRoles", "Roles new members get, clear to turn off", s.autoRoleIds, 10)],
            [editButton("welcome", "welcomeMessage"), editButton("welcome", "leaveMessage"), editButton("welcome", "welcomeDm")],
            [toggleButton("welcome", "welcomeImage", "Image card", s.welcomeImage), toggleButton("welcome", "sticky", "Give roles back on rejoin", s.stickyRoles)]
        ]
    },
    leveling: {
        label: "Leveling",
        description: "XP, level up messages and rewards",
        placeholders: true,
        body: (guild, s) => {
            const rewards = listRewards(guild.id).map(r => `Level ${r.level}: <@&${r.roleId}>`).join("\n");

            return [
                `**Leveling** ${onOff(s.levelingEnabled)}  ·  **Voice XP** ${onOff(s.voiceXp)}  ·  **Keep old rewards** ${onOff(s.stackRewards)}`,
                s.levelUpDm ? "**Level up messages** sent in DMs" : channelLine(guild, "Level up messages", s.levelUpChannelId, "same channel they leveled up in"),
                preview(s.levelUpMessage, defaultMessages.levelUp),
                channelList("No XP in", s.noXpChannels),
                roleLine(guild, "No XP for", s.noXpRoles),
                `**Rewards**\n${rewards || "none yet, add some with `/levelrewards add`"}`,
                "-# Multipliers and double XP live in `/setup`"
            ];
        },
        rows: s => [
            [channelMenu("leveling", "levelChannel", "Level up channel, clear it to use the same channel", s.levelUpChannelId)],
            [channelMenu("leveling", "noXpChannels", "Channels that don't give XP", s.noXpChannels, [...TEXT_CHANNELS, ChannelType.GuildVoice], 25)],
            [roleMenu("leveling", "noXpRoles", "Roles that don't earn XP", s.noXpRoles, 25)],
            [
                toggleButton("leveling", "leveling", "Leveling", s.levelingEnabled),
                toggleButton("leveling", "voiceXp", "Voice XP", s.voiceXp),
                toggleButton("leveling", "levelDm", "DM level ups", s.levelUpDm),
                toggleButton("leveling", "stack", "Keep old rewards", s.stackRewards)
            ],
            [editButton("leveling", "levelUpMessage")]
        ]
    },
    automod: {
        label: "Automod",
        description: "Filters for invites, spam, scams and more",
        body: (_, s) => [
            `**Filters** ${[
                ["invites", s.automodInvites],
                ["spam", s.automodSpam],
                ["scam links", s.automodPhishing],
                ["caps", s.automodCaps],
                ["zalgo", s.automodZalgo],
                ["repeated text", s.automodRepeat],
                ["duplicates", s.automodDuplicates]
            ].filter(([, on]) => on).map(([name]) => name).join(", ") || "none"}`,
            `**Mass mentions** ${s.automodMentions ? `${s.automodMentions}+ mentions` : "Off"}  ·  **Emoji spam** ${s.automodEmojis ? `${s.automodEmojis}+ emojis` : "Off"}`,
            `**Blocked words** ${s.automodWords.length ? s.automodWords.map(w => `||${w}||`).join(", ") : "none"}`,
            `**When something's caught** ${automodActions[s.automodAction]}`,
            `**Clean nicknames** ${onOff(s.cleanNicknames)}`,
            "-# People with Manage Messages are never touched. Exemptions are on the next page."
        ],
        rows: s => [
            [
                toggleButton("automod", "invites", "Invites", s.automodInvites),
                toggleButton("automod", "spam", "Spam", s.automodSpam),
                toggleButton("automod", "phishing", "Scam links", s.automodPhishing),
                toggleButton("automod", "caps", "Caps", s.automodCaps),
                toggleButton("automod", "zalgo", "Zalgo", s.automodZalgo)
            ],
            [
                toggleButton("automod", "repeat", "Repeated text", s.automodRepeat),
                toggleButton("automod", "duplicates", "Duplicates", s.automodDuplicates),
                toggleButton("automod", "nicknames", "Clean nicknames", s.cleanNicknames),
                editButton("automod", "automodWords")
            ],
            [numberMenu("automod", "mentions", s.automodMentions, "Mass mention filter off", [3, 5, 10], n => `Block messages with ${n}+ mentions`)],
            [numberMenu("automod", "emojis", s.automodEmojis, "Emoji filter off", [6, 10, 15], n => `Block messages with ${n}+ emojis`)],
            [pickMenu("automod", "action", automodActions, s.automodAction)]
        ]
    },
    exempt: {
        label: "Automod exemptions",
        description: "Channels and roles automod ignores",
        body: (guild, s) => [channelList("Ignored channels", s.automodExemptChannels), roleLine(guild, "Ignored roles", s.automodExemptRoles)],
        rows: s => [
            [channelMenu("exempt", "exemptChannels", "Channels automod ignores", s.automodExemptChannels, TEXT_CHANNELS, 25)],
            [roleMenu("exempt", "exemptRoles", "Roles automod ignores", s.automodExemptRoles, 25)]
        ]
    },
    community: {
        label: "Community",
        description: "Suggestions, starboard and tickets",
        body: (guild, s) => [
            channelLine(guild, "Suggestions", s.suggestionChannelId),
            `${channelLine(guild, "Starboard", s.starboardChannelId)}${s.starboardChannelId ? `, needs ${s.starboardThreshold} ⭐` : ""}`,
            channelLine(guild, "Ticket category", s.ticketCategoryId, "none, tickets go at the top"),
            roleLine(guild, "Ticket staff", single(s.ticketStaffRoleId), "none, only admins see tickets"),
            "-# Post the ticket button with `/panel tickets`"
        ],
        rows: s => [
            [channelMenu("community", "suggestionChannel", "Suggestions channel, clear to turn off", s.suggestionChannelId)],
            [channelMenu("community", "starboardChannel", "Starboard channel, clear to turn off", s.starboardChannelId)],
            [choiceMenu("community", "starboardAt", [2, 3, 5, 10].map(n => ({ label: `Starboard needs ${n} ⭐`, value: String(n), on: s.starboardThreshold === n })))],
            [channelMenu("community", "ticketCategory", "Category for ticket channels", s.ticketCategoryId, [ChannelType.GuildCategory])],
            [roleMenu("community", "ticketStaff", "Staff role that sees tickets", single(s.ticketStaffRoleId))]
        ]
    },
    extras: {
        label: "Extras",
        description: "Birthdays, boosts, invite log, auto publish",
        placeholders: true,
        body: (guild, s) => [
            channelLine(guild, "Birthdays", s.birthdayChannelId),
            roleLine(guild, "Birthday role", single(s.birthdayRoleId)),
            channelLine(guild, "Boost messages", s.boosterChannelId),
            `**Custom booster roles** ${onOff(s.boosterRoles)}`,
            channelLine(guild, "Invite log", s.inviteLogChannelId),
            channelList("Auto publish", s.autoPublishChannels),
            channelList("Auto threads", s.autoThreadChannels)
        ],
        rows: s => [
            [channelMenu("extras", "birthdayChannel", "Birthday channel, clear to turn off", s.birthdayChannelId)],
            [roleMenu("extras", "birthdayRole", "Role given for the day", single(s.birthdayRoleId))],
            [channelMenu("extras", "boosterChannel", "Boost thank you channel", s.boosterChannelId)],
            [channelMenu("extras", "inviteLog", "Invite log channel", s.inviteLogChannelId)],
            [channelMenu("extras", "autoPublish", "Announcement channels to auto publish", s.autoPublishChannels, [ChannelType.GuildAnnouncement], 10)],
            [channelMenu("extras", "autoThread", "Channels that get a thread per message", s.autoThreadChannels, [ChannelType.GuildText], 10)],
            [toggleButton("extras", "boosterRoles", "Custom booster roles", s.boosterRoles), editButton("extras", "boosterMessage")]
        ]
    }
};

function pageMenu(current: string) {
    return new StringSelectMenuBuilder()
        .setCustomId(customId("config", current, "page"))
        .addOptions(Object.entries(pages).map(([value, page]) => ({
            label: page.label,
            value,
            description: page.description,
            default: value === current
        })));
}

export function configCard(guild: Guild, pageKey = "moderation") {
    const page = pages[pageKey] ?? pages.moderation;
    const settings = getSettings(guild.id);

    return card({
        title: `Settings · ${page.label}`,
        body: page.body(guild, settings).join("\n\n"),
        footer: page.placeholders ? `Changes save right away  ·  Placeholders: ${PLACEHOLDERS}` : "Changes save right away",
        rows: [[pageMenu(pageKey)], ...page.rows(settings)]
    });
}

function textModal(page: string, key: string, settings: Settings) {
    const field = textFields[key];
    const current = field.current(settings);
    const input = new TextInputBuilder()
        .setCustomId("text")
        .setLabel(field.label)
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder(field.placeholder)
        .setMaxLength(1000)
        .setRequired(false);

    if(current) {
        input.setValue(current);
    }

    return new ModalBuilder()
        .setCustomId(customId("config", page, key))
        .setTitle(field.title)
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
}

type ConfigInteraction = AnySelectMenuInteraction | ButtonInteraction | ModalSubmitInteraction;

async function canEdit(interaction: ConfigInteraction) {
    if(interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
        return true;
    }

    await replyNotice(interaction, "You need the Manage Server permission to change settings.");

    return false;
}

async function render(interaction: MessageComponentInteraction | ModalSubmitInteraction, guild: Guild, page: string) {
    if(interaction.isModalSubmit() && !interaction.isFromMessage()) {
        return;
    }

    await (interaction as MessageComponentInteraction).update({ components: [configCard(guild, page)] });
}

export async function handleConfig(interaction: ConfigInteraction, page: string, key: string, values: string[]) {
    if(!interaction.inCachedGuild() || !(await canEdit(interaction))) {
        return;
    }

    if(key === "page") {
        await render(interaction, interaction.guild, values[0]);
        return;
    }

    if(interaction.isButton() && textFields[key]) {
        await interaction.showModal(textModal(page, key, getSettings(interaction.guildId)));
        return;
    }

    if(!settingChanges[key]) {
        return;
    }

    updateSettings(interaction.guildId, settingChanges[key](values, getSettings(interaction.guildId)));
    await render(interaction, interaction.guild, page);
}
