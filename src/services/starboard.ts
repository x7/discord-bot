import type { Message, MessageReaction, PartialMessageReaction } from "discord.js";
import { getSettings } from "../db/settings.js";
import { deleteStarboardEntry, saveStarboardEntry, starboardEntry } from "../db/starboard.js";
import { asMessage, card } from "../utils/card.js";
import { YELLOW } from "../utils/colors.js";
import { withLock } from "../utils/locks.js";

const STAR = "⭐";

function starCard(message: Message<true>, stars: number) {
    const image = message.attachments.find(a => a.contentType?.startsWith("image/"))?.url;

    return card({
        title: `${STAR} ${stars}  ·  ${message.member?.displayName ?? message.author.username}`,
        color: YELLOW,
        thumbnail: message.author.displayAvatarURL({ size: 128 }),
        body: [message.content.slice(0, 2000) || "*no text*", "", `${message.channel}  ·  [jump to message](${message.url})`],
        image
    });
}

async function fetchFull(reaction: MessageReaction | PartialMessageReaction) {
    const full = reaction.partial ? await reaction.fetch().catch(() => null) : reaction;

    if(!full) {
        return null;
    }

    const message = full.message.partial ? await full.message.fetch().catch(() => null) : full.message;

    return message?.inGuild() ? { reaction: full, message } : null;
}

export async function updateStarboard(raw: MessageReaction | PartialMessageReaction) {
    if(raw.emoji.name !== STAR || !raw.message.guildId) {
        return;
    }

    await withLock(`star:${raw.message.id}`, () => syncStarboard(raw, raw.message.guildId!));
}

async function syncStarboard(raw: MessageReaction | PartialMessageReaction, guildId: string) {
    const { starboardChannelId, starboardThreshold } = getSettings(guildId);

    if(!starboardChannelId || raw.message.channelId === starboardChannelId) {
        return;
    }

    const found = await fetchFull(raw);

    if(!found || found.message.author.bot) {
        return;
    }

    const { reaction, message } = found;
    const board = message.guild.channels.cache.get(starboardChannelId);

    if(!board?.isSendable()) {
        return;
    }

    const entry = starboardEntry(message.id);
    const existing = entry ? await board.messages.fetch(entry.starboardMessageId).catch(() => null) : null;

    if(entry && !existing) {
        deleteStarboardEntry(message.id);
    }

    if(existing) {
        await existing.edit({ components: [starCard(message, reaction.count)] }).catch(() => null);
        return;
    }

    if(reaction.count < starboardThreshold) {
        return;
    }

    const posted = await board.send(asMessage(starCard(message, reaction.count)));
    saveStarboardEntry(message.id, message.guildId, posted.id);
}
