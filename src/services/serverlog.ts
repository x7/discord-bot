import type { Guild, GuildMember, Message, PartialGuildMember, PartialMessage } from "discord.js";
import { getSettings } from "../db/settings.js";
import { cardMessage, CardOptions } from "../utils/card.js";
import { sendToChannel } from "../utils/channels.js";
import { GREEN, GREY, ORANGE, RED, YELLOW } from "../utils/colors.js";
import { compact } from "../utils/text.js";
import { timestamp } from "../utils/time.js";

type AnyMessage = Message | PartialMessage;
type AnyMember = GuildMember | PartialGuildMember;

const clip = (text: string | null | undefined) => text?.slice(0, 1000) || "*no text*";

async function sendServerLog(guild: Guild, options: CardOptions, sourceChannelId?: string) {
    const { serverLogChannelId } = getSettings(guild.id);

    if(!serverLogChannelId || serverLogChannelId === sourceChannelId) {
        return;
    }

    await sendToChannel(guild, serverLogChannelId, cardMessage({ ...options, footer: timestamp(Date.now(), "f") }), "Server log");
}

const shouldSkip = (message: AnyMessage) => !message.inGuild() || message.author?.bot || message.webhookId;

export async function logMessageDelete(message: AnyMessage) {
    if(shouldSkip(message) || !message.guild) {
        return;
    }

    const files = message.attachments.map(a => a.name);

    await sendServerLog(message.guild, {
        title: "🗑️ Message deleted",
        color: RED,
        body: compact([
            `**Author** ${message.author ?? "unknown, it was sent before I started"}`,
            `**Channel** ${message.channel}`,
            `**Message** ${message.partial ? "*not cached*" : clip(message.content)}`,
            files.length ? `**Files** ${files.join(", ")}` : null
        ])
    }, message.channelId);
}

export async function logMessageEdit(before: AnyMessage, after: AnyMessage) {
    if(shouldSkip(after) || !after.guild || before.content === after.content) {
        return;
    }

    await sendServerLog(after.guild, {
        title: "✏️ Message edited",
        color: YELLOW,
        body: [
            `**Author** ${after.author}`,
            `**Channel** ${after.channel}  ·  [jump](${after.url})`,
            `**Before** ${before.partial ? "*not cached*" : clip(before.content)}`,
            `**After** ${clip(after.content)}`
        ]
    }, after.channelId);
}

export async function logJoin(member: GuildMember) {
    await sendServerLog(member.guild, {
        title: "📥 Member joined",
        color: GREEN,
        thumbnail: member.displayAvatarURL({ size: 128 }),
        body: [
            `**Member** ${member} (${member.user.username})`,
            `**Account created** ${timestamp(member.user.createdTimestamp)}`,
            `**Members now** ${member.guild.memberCount}`
        ]
    });
}

export async function logLeave(member: AnyMember) {
    const roles = member.roles.cache.filter(r => r.id !== member.guild.id).map(r => `${r}`);

    await sendServerLog(member.guild, {
        title: "📤 Member left",
        color: GREY,
        thumbnail: member.displayAvatarURL({ size: 128 }),
        body: compact([
            `**Member** ${member} (${member.user.username})`,
            member.joinedTimestamp ? `**Joined** ${timestamp(member.joinedTimestamp)}` : null,
            roles.length ? `**Roles** ${roles.join(" ")}` : null
        ])
    });
}

export async function logMemberUpdate(before: AnyMember, after: GuildMember) {
    const added = after.roles.cache.filter(r => !before.roles.cache.has(r.id)).map(r => `${r}`);
    const removed = before.roles.cache.filter(r => !after.roles.cache.has(r.id)).map(r => `${r}`);
    const nickChanged = !before.partial && before.nickname !== after.nickname;
    const lines = compact([
        nickChanged ? `**Nickname** ${before.nickname ?? "*none*"} → ${after.nickname ?? "*none*"}` : null,
        added.length ? `**Roles added** ${added.join(" ")}` : null,
        removed.length && !before.partial ? `**Roles removed** ${removed.join(" ")}` : null
    ]);

    if(!lines.length) {
        return;
    }

    await sendServerLog(after.guild, {
        title: "👤 Member updated",
        color: ORANGE,
        thumbnail: after.displayAvatarURL({ size: 128 }),
        body: [`**Member** ${after}`, ...lines]
    });
}
