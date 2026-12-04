import type { Guild, MessageCreateOptions, SendableChannels } from "discord.js";
import { logger } from "./logger.js";

export async function sendToChannel(guild: Guild, channelId: string, payload: MessageCreateOptions, label: string) {
    const channel = guild.channels.cache.get(channelId);

    if(!channel?.isSendable()) {
        logger.warn(`${label} channel ${channelId} in ${guild.id} is gone or not sendable`);
        return;
    }

    await channel.send(payload).catch(err => logger.warn(`${label} in ${guild.id} failed:`, err.message));
}

export async function sendTemp(channel: SendableChannels, payload: MessageCreateOptions, ms = 6000) {
    const sent = await channel.send(payload).catch(() => null);

    if(sent) {
        setTimeout(() => sent.delete().catch(() => null), ms).unref();
    }
}
