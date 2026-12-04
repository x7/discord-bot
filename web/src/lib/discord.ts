import "server-only";

const API = "https://discord.com/api/v10";
export interface PartialGuild {
    id: string;
    name: string;
    icon: string | null;
}

export interface Channel {
    id: string;
    name: string;
    type: number;
    position: number;
}

export interface Member {
    user: { id: string; username: string; global_name: string | null; avatar: string | null };
    nick: string | null;
}

const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, ttl: number, load: () => Promise<T>) {
    const hit = cache.get(key);

    if(hit && Date.now() - hit.at < ttl) {
        return hit.value as T;
    }

    const value = await load();
    cache.set(key, { at: Date.now(), value });

    return value;
}

async function call<T>(path: string) {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }, cache: "no-store" });

    if(!res.ok) {
        throw new Error(`Discord ${path} answered ${res.status}`);
    }

    return res.json() as Promise<T>;
}

export const botGuilds = () => cached("bg", 60_000, () => call<PartialGuild[]>("/users/@me/guilds"));

export const guildChannels = (guildId: string) => cached(`ch:${guildId}`, 30_000, () => call<Channel[]>(`/guilds/${guildId}/channels`));

export const guildMembers = (guildId: string) => cached(`m:${guildId}`, 300_000, () => call<Member[]>(`/guilds/${guildId}/members?limit=1000`));

export const iconUrl = (guild: { id: string; icon: string | null }) => guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128` : null;

export const avatarUrl = (id: string, avatar: string | null) => avatar ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.png?size=64` : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(id) >> 22n) % 6}.png`;

export function inviteUrl() {
    const params = new URLSearchParams({ client_id: process.env.CLIENT_ID ?? "", scope: "bot applications.commands", permissions: "8" });

    return `https://discord.com/oauth2/authorize?${params}`;
}
