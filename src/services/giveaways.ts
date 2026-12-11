import { ButtonBuilder, ButtonStyle, Client } from "discord.js";
import { dueGiveaways, entries, entryCount, Giveaway, markEnded } from "../db/giveaways.js";
import { card } from "../utils/card.js";
import { GREY } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { logger } from "../utils/logger.js";
import { shuffle } from "../utils/random.js";
import { compact } from "../utils/text.js";
import { timestamp } from "../utils/time.js";
import { ownsGuild } from "../utils/shards.js";

export function giveawayCard(giveaway: Giveaway, winners?: string[]) {
    const ended = Boolean(winners) || giveaway.ended;
    const total = entryCount(giveaway.id);
    const enter = new ButtonBuilder()
        .setCustomId(customId("gw", giveaway.id))
        .setLabel(ended ? "Giveaway ended" : "Enter")
        .setEmoji("🎉")
        .setStyle(ended ? ButtonStyle.Secondary : ButtonStyle.Success)
        .setDisabled(ended);

    const status = ended
        ? `**Winners** ${winners?.length ? winners.map(id => `<@${id}>`).join(" ") : "nobody entered"}`
        : `**Ends** ${timestamp(giveaway.endsAt.getTime())} (${timestamp(giveaway.endsAt.getTime(), "f")})`;

    return card({
        title: `🎉 ${giveaway.prize}`,
        color: ended ? GREY : undefined,
        body: compact([
            status,
            ended ? null : `**Winners** ${giveaway.winners}`,
            `**Entries** ${total}`,
            `**Hosted by** <@${giveaway.hostId}>`
        ]),
        footer: `Giveaway #${giveaway.id}`,
        rows: [[enter]]
    });
}

export const pickWinners = (giveaway: Giveaway) => shuffle(entries(giveaway.id)).slice(0, giveaway.winners);

export async function announceWinners(client: Client, giveaway: Giveaway, winners: string[], reroll = false) {
    const channel = await client.channels.fetch(giveaway.channelId).catch(() => null);

    if(!channel?.isSendable()) {
        logger.warn(`Giveaway ${giveaway.id} channel is gone`);
        return;
    }

    const message = giveaway.messageId ? await channel.messages.fetch(giveaway.messageId).catch(() => null) : null;

    if(!reroll) {
        await message?.edit({ components: [giveawayCard(giveaway, winners)] }).catch(() => null);
    }

    const content = winners.length
        ? `🎉 ${reroll ? "New winner" + (winners.length > 1 ? "s" : "") : "Congrats"} ${winners.map(id => `<@${id}>`).join(" ")}, you won **${giveaway.prize}**!`
        : `Nobody entered the giveaway for **${giveaway.prize}**.`;

    await channel.send({
        content,
        allowedMentions: { users: winners },
        reply: message ? { messageReference: message.id, failIfNotExists: false } : undefined
    }).catch(err => logger.warn(`Giveaway ${giveaway.id} announcement failed:`, err.message));
}

export async function endGiveaway(client: Client, giveaway: Giveaway) {
    if(!markEnded(giveaway.id)) {
        return;
    }

    await announceWinners(client, { ...giveaway, ended: true }, pickWinners(giveaway));
}

export async function endDueGiveaways(client: Client) {
    for(const giveaway of dueGiveaways(new Date()).filter(g => ownsGuild(client, g.guildId))) {
        await endGiveaway(client, giveaway);
    }
}

