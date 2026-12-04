import { ChannelType, Client, Guild, PermissionFlagsBits } from "discord.js";
import { addStatsChannel, allStatsChannels, removeStatsChannel, StatsKind } from "../db/channels.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

export const statsKinds: Record<StatsKind, { label: string; count: (guild: Guild) => number }> = {
    members: { label: "Members", count: g => g.memberCount },
    humans: { label: "Humans", count: g => g.members.cache.filter(m => !m.user.bot).size },
    bots: { label: "Bots", count: g => g.members.cache.filter(m => m.user.bot).size },
    boosts: { label: "Boosts", count: g => g.premiumSubscriptionCount ?? 0 },
    online: { label: "Online", count: g => g.presences.cache.filter(p => p.status !== "offline").size }
};

export const statsName = (kind: StatsKind, guild: Guild) => `${statsKinds[kind].label}: ${statsKinds[kind].count(guild).toLocaleString("en-US")}`;

export async function createStatsChannels(guild: Guild, kinds: StatsKind[]) {
    if(kinds.some(k => k === "humans" || k === "bots")) {
        await guild.members.fetch().catch(() => null);
    }

    const category = await guild.channels.create({ name: "📊 Server stats", type: ChannelType.GuildCategory, position: 0 });

    for(const kind of kinds) {
        const channel = await guild.channels.create({
            name: statsName(kind, guild),
            type: ChannelType.GuildVoice,
            parent: category.id,
            permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.Connect] }]
        });

        addStatsChannel(channel.id, guild.id, kind);
    }

    return category;
}

export async function refreshStats(client: Client) {
    const fetched = new Set<string>();

    for(const row of allStatsChannels().filter(r => ownsGuild(client, r.guildId))) {
        const guild = client.guilds.cache.get(row.guildId);
        const channel = guild?.channels.cache.get(row.channelId);

        if(!guild || !channel) {
            removeStatsChannel(row.channelId);
            continue;
        }

        if((row.kind === "humans" || row.kind === "bots") && !fetched.has(guild.id)) {
            fetched.add(guild.id);
            await guild.members.fetch().catch(() => null);
        }

        const name = statsName(row.kind, guild);

        if(channel.name !== name) {
            await channel.setName(name).catch(err => logger.warn(`Stats channel ${row.channelId} rename failed:`, err.message));
        }
    }
}
