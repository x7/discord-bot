import type { Client } from "discord.js";
import { dueScheduled, removeScheduled, rescheduled, Scheduled } from "../db/channels.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

export function nextRun(item: Scheduled, now = Date.now()) {
    if(!item.intervalMs) {
        return null;
    }

    let next = item.nextAt.getTime();

    while(next <= now) {
        next += item.intervalMs;
    }

    return new Date(next);
}

async function send(client: Client, item: Scheduled) {
    const channel = await client.channels.fetch(item.channelId).catch(() => null);

    if(!channel?.isSendable()) {
        logger.warn(`Scheduled message ${item.id} channel is gone, removing it`);
        removeScheduled(item.guildId, item.id);
        return;
    }

    await channel.send({ content: item.content, allowedMentions: { parse: ["users", "roles", "everyone"] } }).catch(err => logger.warn(`Scheduled message ${item.id} failed:`, err.message));
}

export async function sendDueScheduled(client: Client) {
    for(const item of dueScheduled(new Date()).filter(i => ownsGuild(client, i.guildId))) {
        const next = nextRun(item);

        if(next) {
            rescheduled(item.id, next);
        }

        if(!next) {
            removeScheduled(item.guildId, item.id);
        }

        await send(client, item);
    }
}
