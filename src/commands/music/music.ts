import { ChatInputCommandInteraction, InteractionContextType, SlashCommandBuilder } from "discord.js";
import type { Player, RepeatMode } from "lavalink-client";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { formatTime, lavalink, progressBar, searchSource, trackLine, voiceProblem } from "../../services/music.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";

type Guild = ChatInputCommandInteraction<"cached">;

const QUEUE_LIMIT = 500;

const isUrl = (text: string) => /^https?:\/\//.test(text);

async function play(interaction: Guild) {
    const query = interaction.options.getString("query", true);
    const existing = lavalink?.getPlayer(interaction.guildId);
    const problem = voiceProblem(interaction.member, existing);

    if(problem) {
        await replyNotice(interaction, problem);
        return;
    }

    await interaction.deferReply();

    const player = existing ?? lavalink!.createPlayer({
        guildId: interaction.guildId,
        voiceChannelId: interaction.member.voice.channelId!,
        textChannelId: interaction.channelId,
        selfDeaf: true,
        volume: 80
    });

    if(!player.connected) {
        await player.connect();
    }

    const res = await player.search(isUrl(query) ? query : { query, source: searchSource() }, interaction.user);

    if(!res.tracks.length) {
        await replyNotice(interaction, `Nothing found for **${query}**. Try other words or a direct audio link.`);
        return;
    }

    const room = QUEUE_LIMIT - player.queue.tracks.length;
    const adding = res.loadType === "playlist" ? res.tracks.slice(0, room) : [res.tracks[0]];

    await player.queue.add(adding);

    if(!player.playing) {
        await player.play();
    }

    const body = res.loadType === "playlist" ? `Added **${adding.length}** tracks from **${res.playlist?.name ?? "playlist"}**.` : `Queued ${trackLine(adding[0])}`;

    await interaction.editReply(cardMessage({ body, thumbnail: adding[0].info.artworkUrl ?? undefined }));
}

async function needPlayer(interaction: Guild) {
    const player = lavalink?.getPlayer(interaction.guildId);
    const problem = player ? voiceProblem(interaction.member, player) : "Nothing is playing.";

    if(problem) {
        await replyNotice(interaction, problem);
        return null;
    }

    return player!;
}

const simple = (run: (player: Player, interaction: Guild) => Promise<string>) => async (interaction: Guild) => {
    const player = await needPlayer(interaction);

    if(!player) {
        return;
    }

    await interaction.reply({ content: await run(player, interaction), allowedMentions: { parse: [] } });
};

async function queue(interaction: Guild) {
    const player = lavalink?.getPlayer(interaction.guildId);
    const current = player?.queue.current;

    if(!player || !current) {
        await replyNotice(interaction, "Nothing is playing.");
        return;
    }

    const upcoming = player.queue.tracks.slice(0, 10).map((t, idx) => `\`${idx + 1}.\` ${trackLine(t)}`);
    const more = player.queue.tracks.length > 10 ? `\n-# and ${player.queue.tracks.length - 10} more` : "";

    await interaction.reply(cardMessage({
        title: "Queue",
        body: [`**Now** ${trackLine(current)}`, "", (upcoming.join("\n") || "Nothing up next.") + more],
        footer: `Loop: ${player.repeatMode}  ·  Volume: ${player.volume}%`
    }));
}

async function nowPlaying(interaction: Guild) {
    const player = lavalink?.getPlayer(interaction.guildId);
    const current = player?.queue.current;

    if(!player || !current) {
        await replyNotice(interaction, "Nothing is playing.");
        return;
    }

    const bar = current.info.isStream ? "🔴 live" : `${progressBar(player.position, current.info.duration)}  \`${formatTime(player.position)} / ${formatTime(current.info.duration)}\``;

    await interaction.reply(cardMessage({ title: "🎶 Now playing", body: [trackLine(current), "", bar], thumbnail: current.info.artworkUrl ?? undefined }));
}

const loopLabels: Record<RepeatMode, string> = { off: "Loop is off.", track: "🔂 Looping this track.", queue: "🔁 Looping the queue." };

const actions: Record<string, (i: Guild) => Promise<void>> = {
    play,
    queue,
    nowplaying: nowPlaying,
    skip: simple(async player => {
        const title = player.queue.current?.info.title ?? "the track";

        if(!player.queue.tracks.length) {
            await player.stopPlaying(true, false);
            return `⏭️ Skipped **${title}**, queue is empty now.`;
        }

        await player.skip();

        return `⏭️ Skipped **${title}**.`;
    }),
    pause: simple(async player => {
        if(player.paused) {
            await player.resume();
            return "▶️ Resumed.";
        }

        await player.pause();

        return "⏸️ Paused. Run it again to resume.";
    }),
    stop: simple(async player => {
        await player.destroy("stopped by user");

        return "⏹️ Stopped and left the channel.";
    }),
    volume: simple(async (player, interaction) => {
        const vol = interaction.options.getInteger("percent", true);

        await player.setVolume(vol);

        return `🔊 Volume set to **${vol}%**.`;
    }),
    loop: simple(async (player, interaction) => {
        const mode = interaction.options.getString("mode", true) as RepeatMode;

        await player.setRepeatMode(mode);

        return loopLabels[mode];
    }),
    shuffle: simple(async player => {
        const count = await player.queue.shuffle();

        return `🔀 Shuffled ${count} tracks.`;
    }),
    remove: simple(async (player, interaction) => {
        const pos = interaction.options.getInteger("position", true);
        const removed = await player.queue.remove(pos - 1);

        return removed?.removed.length ? `Removed track ${pos} from the queue.` : `There's no track ${pos} in the queue.`;
    })
};

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("music")
        .setDescription("Play music in voice")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("play")
            .setDescription("Play a song or add it to the queue")
            .addStringOption(opt => opt.setName("query").setDescription("Search words or a link").setRequired(true).setMaxLength(300)))
        .addSubcommand(sub => sub.setName("queue").setDescription("See what's coming up"))
        .addSubcommand(sub => sub.setName("nowplaying").setDescription("See the current song"))
        .addSubcommand(sub => sub.setName("skip").setDescription("Skip the current song"))
        .addSubcommand(sub => sub.setName("pause").setDescription("Pause or resume"))
        .addSubcommand(sub => sub.setName("stop").setDescription("Stop and leave the channel"))
        .addSubcommand(sub => sub
            .setName("volume")
            .setDescription("Change the volume")
            .addIntegerOption(opt => opt.setName("percent").setDescription("0 to 150").setRequired(true).setMinValue(0).setMaxValue(150)))
        .addSubcommand(sub => sub
            .setName("loop")
            .setDescription("Loop the track or the queue")
            .addStringOption(opt => opt.setName("mode").setDescription("Loop mode").setRequired(true).addChoices({ name: "off", value: "off" }, { name: "track", value: "track" }, { name: "queue", value: "queue" })))
        .addSubcommand(sub => sub.setName("shuffle").setDescription("Shuffle the queue"))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Remove a track from the queue")
            .addIntegerOption(opt => opt.setName("position").setDescription("Its number in /music queue").setRequired(true).setMinValue(1))),
    cooldown: 2,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
