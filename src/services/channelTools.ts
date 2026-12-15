import { ChannelType, Client, Message, SnowflakeUtil } from "discord.js";
import { getSettings } from "../db/settings.js";
import { allAutoDelete } from "../db/channels.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

const BULK_LIMIT = 14 * 86_400_000;

export const threadName = (content: string, author: string) => (content.replace(/\s+/g, " ").trim().slice(0, 80) || `${author}'s post`);

export async function runChannelTools(message: Message<true>) {
    const { autoPublishChannels, autoThreadChannels } = getSettings(message.guildId);

    if(autoPublishChannels.includes(message.channelId) && message.channel.type === ChannelType.GuildAnnouncement && message.crosspostable) {
        await message.crosspost().catch(err => logger.warn(`Auto publish in ${message.guildId} failed:`, err.message));
    }

    if(autoThreadChannels.includes(message.channelId) && message.channel.type === ChannelType.GuildText && !message.hasThread) {
        await message.startThread({ name: threadName(message.content, message.author.username), autoArchiveDuration: 1440 }).catch(err => logger.warn(`Auto thread in ${message.guildId} failed:`, err.message));
    }
}

export async function sweepAutoDelete(client: Client) {
    const rules = allAutoDelete().filter(r => ownsGuild(client, r.guildId));

    for(const rule of rules) {
        const channel = client.channels.cache.get(rule.channelId);

        if(!channel || !("bulkDelete" in channel)) {
            continue;
        }

        const now = Date.now();
        const cutoff = SnowflakeUtil.generate({ timestamp: now - rule.seconds * 1000 }).toString();
        const messages = await channel.messages.fetch({ limit: 100, before: cutoff }).catch(() => null);
        const old = messages?.filter(m => !m.pinned && now - m.createdTimestamp < BULK_LIMIT);

        if(old?.size) {
            await channel.bulkDelete(old, true).catch(err => logger.warn(`Auto delete in ${rule.guildId} failed:`, err.message));
        }
    }
}
