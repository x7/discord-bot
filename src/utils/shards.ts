import { Client, ShardClientUtil } from "discord.js";

const sum = (values: unknown[]) => values.reduce<number>((total, v) => total + Number(v), 0);

export async function botTotals(client: Client) {
    if(!client.shard) {
        return {
            guilds: client.guilds.cache.size,
            users: client.guilds.cache.reduce((total, g) => total + g.memberCount, 0),
            shards: 1
        };
    }

    const [guilds, users] = await Promise.all([
        client.shard.fetchClientValues("guilds.cache.size"),
        client.shard.broadcastEval(c => c.guilds.cache.reduce((total, g) => total + g.memberCount, 0))
    ]);

    return { guilds: sum(guilds), users: sum(users), shards: client.shard.count };
}

export function ownsGuild(client: Client, guildId: string) {
    if(!client.shard) {
        return true;
    }

    return client.shard.ids.includes(ShardClientUtil.shardIdForGuildId(guildId, client.shard.count));
}

export const isMainShard = (client: Client) => !client.shard || client.shard.ids.includes(0);
