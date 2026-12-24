import { GuildMember, Message, PartialMessage, PermissionFlagsBits } from "discord.js";
import { getSettings, Settings } from "../db/settings.js";
import { sendTemp } from "../utils/channels.js";
import { ORANGE } from "../utils/colors.js";
import { logger } from "../utils/logger.js";
import { modCard } from "../utils/moderation.js";
import { sendModLog } from "../utils/modlog.js";
import { compact } from "../utils/text.js";
import { autoPunish, recordCase } from "./moderation.js";
import { findPhishing } from "./phishing.js";
import { issueWarning } from "./warnings.js";

const INVITE = /(?:discord\.gg|discord(?:app)?\.com\/invite)\/[\w-]+/i;
const EMOJI = /<a?:\w+:\d+>|\p{Extended_Pictographic}/gu;
const COMBINING = /[̀-ͯ҃-҉᪰-᫿᷀-᷿⃐-⃿︠-︯]/g;
const SPAM_WINDOW = 5000;
const SPAM_LIMIT = 5;
const DUPLICATE_WINDOW = 30_000;
const DUPLICATE_CHANNELS = 3;
const CAPS_MIN_LETTERS = 10;
const CAPS_RATIO = 0.7;
const REPEAT_RUN = 10;
const ZALGO_MARKS = 8;
const TRACK_TTL = 60_000;
const EDIT_WINDOW = 60_000;

const recent = new Map<string, { at: number; channelId: string; content: string }[]>();

setInterval(() => pruneTracker(Date.now()), TRACK_TTL).unref();

export function pruneTracker(now: number) {
    for(const [key, list] of recent) {
        const kept = list.filter(entry => now - entry.at < DUPLICATE_WINDOW);

        if(!kept.length) {
            recent.delete(key);
            continue;
        }

        recent.set(key, kept);
    }

    return recent.size;
}

export const trackerSize = () => recent.size;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const hasWord = (content: string, word: string) => new RegExp(`(?<![\\p{L}\\p{N}\\p{M}_])${escape(word)}(?![\\p{L}\\p{N}\\p{M}_])`, "iu").test(content);

function track(message: Message<true>) {
    const key = `${message.guildId}:${message.author.id}`;
    const now = Date.now();
    const list = (recent.get(key) ?? []).filter(entry => now - entry.at < DUPLICATE_WINDOW);

    list.push({ at: now, channelId: message.channelId, content: message.content.trim().toLowerCase() });
    recent.set(key, list);

    return list;
}

export function isShouting(content: string) {
    const letters = content.replace(/[^\p{L}]/gu, "");
    const upper = letters.replace(/[^\p{Lu}]/gu, "");

    return letters.length >= CAPS_MIN_LETTERS && upper.length / letters.length >= CAPS_RATIO;
}

export const hasRepeats = (content: string) => new RegExp(`(.)\\1{${REPEAT_RUN - 1},}`, "su").test(content);

export const isZalgo = (content: string) => (content.match(COMBINING)?.length ?? 0) >= ZALGO_MARKS;

export const emojiCount = (content: string) => content.match(EMOJI)?.length ?? 0;

type Check = (message: Message<true>, settings: Settings, history: ReturnType<typeof track>) => string | null;

const checks: Check[] = [
    (m, s) => s.automodPhishing && findPhishing(m.content) ? "posting a scam link" : null,
    (m, s) => s.automodInvites && INVITE.test(m.content) ? "posting invite links" : null,
    (m, s) => s.automodMentions && m.mentions.users.size + m.mentions.roles.size >= s.automodMentions ? "mass mentioning" : null,
    (m, s) => s.automodWords.some(word => hasWord(m.content, word)) ? "using a blocked word" : null,
    (m, s) => s.automodCaps && isShouting(m.content) ? "using too many caps" : null,
    (m, s) => s.automodRepeat && hasRepeats(m.content) ? "spamming repeated characters" : null,
    (m, s) => s.automodZalgo && isZalgo(m.content) ? "using zalgo text" : null,
    (m, s) => s.automodEmojis && emojiCount(m.content) >= s.automodEmojis ? "using too many emojis" : null,
    (m, s, history) => s.automodSpam && history.filter(e => Date.now() - e.at < SPAM_WINDOW).length > SPAM_LIMIT ? "spamming" : null,
    (m, s, history) => {
        const text = m.content.trim().toLowerCase();
        const channels = new Set(history.filter(e => e.content === text && text.length > 0).map(e => e.channelId));

        return s.automodDuplicates && channels.size >= DUPLICATE_CHANNELS ? "posting the same message in several channels" : null;
    }
];

export function findViolation(message: Message<true>, settings: Settings, edited = false) {
    const history = edited ? [] : track(message);

    for(const check of checks) {
        const found = check(message, settings, history);

        if(found) {
            return found;
        }
    }

    return null;
}

function isExempt(member: GuildMember | null, channelId: string, settings: Settings) {
    if(!member || member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return true;
    }

    return settings.automodExemptChannels.includes(channelId) || settings.automodExemptRoles.some(id => member.roles.cache.has(id));
}

async function punish(member: GuildMember, action: Settings["automodAction"], reason: string) {
    if(action === "warn") {
        const { warning, total, punishLine } = await issueWarning(member, member.client.user, reason);

        return compact([`**Action** warning #${warning.id} (${total} total)`, punishLine]);
    }

    if(action === "timeout") {
        return [await autoPunish(member, "timeout", reason, 10)];
    }

    const entry = recordCase(member.guild, member.user, member.client.user, "automod", reason);

    return [`**Action** message deleted (case #${entry.id})`];
}

export async function runAutomod(message: Message<true>, edited = false) {
    const settings = getSettings(message.guildId);

    if(isExempt(message.member, message.channelId, settings)) {
        return false;
    }

    const violation = findViolation(message, settings, edited);

    if(!violation) {
        return false;
    }

    await message.delete().catch(() => null);
    await sendTemp(message.channel, { content: `${message.author}, your message was removed for ${violation}.`, allowedMentions: { users: [message.author.id] } });

    const actionLines = await punish(message.member!, settings.automodAction, `Automod: ${violation}`).catch(err => {
        logger.warn(`Automod action in ${message.guildId} failed:`, err.message);
        return ["**Action** message deleted, the follow up failed"];
    });

    await sendModLog(message.guild, modCard({
        title: "🛡️ Automod",
        color: ORANGE,
        target: message.author,
        moderator: message.client.user,
        reason: violation,
        extra: [...actionLines, `**Message** ${message.content.slice(0, 500) || "*no text*"}`]
    }), message.channelId);

    return true;
}

function contentChanged(before: Message | PartialMessage, after: Message) {
    if(!before.partial) {
        return before.content !== after.content;
    }

    return after.editedTimestamp !== null && Date.now() - after.editedTimestamp < EDIT_WINDOW;
}

export async function automodEdit(before: Message | PartialMessage, after: Message | PartialMessage) {
    if(after.partial || !after.inGuild() || after.author.bot || after.webhookId || !contentChanged(before, after)) {
        return false;
    }

    return runAutomod(after, true);
}
