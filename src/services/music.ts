import type { Client, GuildMember, SendableChannels } from "discord.js";
import { LavalinkManager, Player, Track, UnresolvedTrack } from "lavalink-client";
import { cardMessage } from "../utils/card.js";
import { logger } from "../utils/logger.js";

export let lavalink: LavalinkManager | null = null;

export const searchSource = () => process.env.YOUTUBE_ENABLED === "true" ? "ytmsearch" : "scsearch";

export function musicConfigured() {
    return Boolean(process.env.LAVALINK_HOST && process.env.LAVALINK_PASSWORD);
}

export const formatTime = (ms: number) => {
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, "0");

    return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

export function trackLine(track: Track | UnresolvedTrack) {
    const { title, uri, author, isStream, duration = 0 } = track.info;
    const length = isStream ? "live" : formatTime(duration);

    return `[${title.slice(0, 80)}](${uri ?? "https://soundcloud.com"}) · ${author ?? "unknown"} · \`${length}\``;
}

export function progressBar(position: number, duration: number, size = 16) {
    const filled = duration ? Math.round(position / duration * size) : 0;

    return `${"▬".repeat(Math.max(0, filled))}🔘${"▬".repeat(Math.max(0, size - filled))}`;
}

async function announce(client: Client, player: Player, payload: ReturnType<typeof cardMessage>) {
    const channel = player.textChannelId ? await client.channels.fetch(player.textChannelId).catch(() => null) : null;

    if(channel?.isSendable()) {
        await (channel as SendableChannels).send(payload).catch(() => null);
    }
}

export async function startMusic(client: Client) {
    if(!musicConfigured()) {
        logger.info("Music is off, set LAVALINK_HOST and LAVALINK_PASSWORD to turn it on");
        return;
    }

    lavalink = new LavalinkManager({
        nodes: [{
            id: "main",
            host: process.env.LAVALINK_HOST!,
            port: Number(process.env.LAVALINK_PORT ?? 2333),
            authorization: process.env.LAVALINK_PASSWORD!,
            secure: process.env.LAVALINK_SECURE === "true"
        }],
        sendToShard: (guildId, payload) => client.guilds.cache.get(guildId)?.shard?.send(payload),
        autoSkip: true,
        client: { id: client.user!.id, username: client.user!.username },
        playerOptions: {
            defaultSearchPlatform: searchSource(),
            onDisconnect: { autoReconnect: false, destroyPlayer: true },
            onEmptyQueue: { destroyAfterMs: 120_000 }
        },
        queueOptions: { maxPreviousTracks: 10 }
    });

    lavalink.on("trackStart", (player, track) => {
        if(track) {
            void announce(client, player, cardMessage({ title: "🎶 Now playing", body: trackLine(track), thumbnail: track.info.artworkUrl ?? undefined }));
        }
    });

    lavalink.on("queueEnd", player => {
        void announce(client, player, cardMessage({ body: "Queue finished. I'll leave in 2 minutes unless something gets added." }));
    });

    lavalink.nodeManager.on("connect", node => logger.info(`Lavalink node ${node.id} connected`));
    lavalink.nodeManager.on("error", (node, err) => logger.warn(`Lavalink node ${node.id} error:`, (err as Error)?.message ?? err));
    lavalink.nodeManager.on("disconnect", (node, reason) => logger.warn(`Lavalink node ${node.id} disconnected:`, reason?.reason ?? ""));

    client.on("raw", data => {
        void lavalink?.sendRawData(data);
    });

    await lavalink.init({ id: client.user!.id, username: client.user!.username });
}

export function voiceProblem(member: GuildMember, player: Player | undefined) {
    if(!lavalink || !lavalink.useable) {
        return "Music isn't available right now. The bot owner needs to run Lavalink, see the README.";
    }

    if(!member.voice.channelId) {
        return "Join a voice channel first.";
    }

    if(player && player.voiceChannelId !== member.voice.channelId) {
        return `I'm already playing in <#${player.voiceChannelId}>, join that channel.`;
    }

    return null;
}
