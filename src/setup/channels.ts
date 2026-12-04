import { ChannelType, MessageFlags, PermissionFlagsBits, SlashCommandChannelOption } from "discord.js";
import { guildAutoDelete, guildChannelGames, guildStatsChannels, removeAutoDelete, removeChannelGame, removeStatsChannel, setAutoDelete, setChannelGame, StatsKind } from "../db/channels.js";
import { getSettings, updateSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { createStatsChannels, statsKinds } from "../services/stats.js";
import { formatDuration, parseDuration } from "../utils/time.js";
import { done, listing, SetupGroup } from "./shared.js";

const textChannel = (desc: string) => (opt: SlashCommandChannelOption) => opt.setName("channel").setDescription(desc).setRequired(true).addChannelTypes(ChannelType.GuildText);

export const autoDeleteGroup: SetupGroup = {
    name: "autodelete",
    build: g => g
        .setName("autodelete")
        .setDescription("Delete messages in a channel after a while")
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Turn it on for a channel")
            .addChannelOption(textChannel("Which channel"))
            .addStringOption(opt => opt.setName("after").setDescription("How long to keep messages, like 30s, 10m, 1d").setRequired(true)))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Turn it off for a channel")
            .addChannelOption(textChannel("Which channel")))
        .addSubcommand(sub => sub.setName("list").setDescription("See channels with auto delete")),
    actions: {
        async set(interaction) {
            const channel = interaction.options.getChannel("channel", true);
            const ms = parseDuration(interaction.options.getString("after", true));

            if(!ms || ms < 5000 || ms > 14 * 86_400_000) {
                await replyNotice(interaction, "Pick something between `5s` and `14d`.");
                return;
            }

            setAutoDelete(channel.id, interaction.guildId, Math.round(ms / 1000));
            await done(interaction, `Messages in ${channel} get deleted after ${formatDuration(ms)}. Pinned messages stay.`);
        },

        async remove(interaction) {
            const channel = interaction.options.getChannel("channel", true);

            if(!removeAutoDelete(channel.id)) {
                await replyNotice(interaction, `${channel} doesn't have auto delete.`);
                return;
            }

            await done(interaction, `Auto delete is off in ${channel}.`);
        },

        list: interaction => listing(interaction, "Auto delete", guildAutoDelete(interaction.guildId).map(r => `<#${r.channelId}> after ${formatDuration(r.seconds * 1000)}`), "No channels have auto delete.")
    }
};

export const statsGroup: SetupGroup = {
    name: "stats",
    build: g => g
        .setName("stats")
        .setDescription("Voice channels that show live server counts")
        .addSubcommand(sub => sub
            .setName("create")
            .setDescription("Create stat channels")
            .addStringOption(opt => opt.setName("show").setDescription(`Comma list from: ${Object.keys(statsKinds).join(", ")}`).setRequired(true)))
        .addSubcommand(sub => sub.setName("remove").setDescription("Delete all stat channels")),
    actions: {
        async create(interaction) {
            const kinds = [...new Set(interaction.options.getString("show", true).toLowerCase().split(/[\s,]+/).filter(k => k in statsKinds))] as StatsKind[];

            if(!kinds.length) {
                await replyNotice(interaction, `Pick from ${Object.keys(statsKinds).join(", ")}.`);
                return;
            }

            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const category = await createStatsChannels(interaction.guild, kinds);
            await interaction.editReply({ content: `📊 Made ${kinds.length} stat channel(s) under **${category.name}**. They update every 10 minutes.` });
        },

        async remove(interaction) {
            const rows = guildStatsChannels(interaction.guildId);

            for(const row of rows) {
                removeStatsChannel(row.channelId);
                await interaction.guild.channels.cache.get(row.channelId)?.delete("Stats channels removed").catch(() => null);
            }

            await done(interaction, `Deleted ${rows.length} stat channel(s).`);
        }
    }
};

export const tempVoiceGroup: SetupGroup = {
    name: "tempvoice",
    build: g => g
        .setName("tempvoice")
        .setDescription("Join to create voice channels")
        .addSubcommand(sub => sub.setName("create").setDescription("Make the join to create channel"))
        .addSubcommand(sub => sub.setName("disable").setDescription("Turn it off")),
    actions: {
        async create(interaction) {
            const hub = await interaction.guild.channels.create({
                name: "➕ Join to create",
                type: ChannelType.GuildVoice,
                permissionOverwrites: [{ id: interaction.guildId, deny: [PermissionFlagsBits.Speak] }]
            });

            updateSettings(interaction.guildId, { tempVoiceChannelId: hub.id });
            await done(interaction, `Joining ${hub} now creates a private voice channel for that person. Move it wherever you like.`);
        },

        async disable(interaction) {
            const id = getSettings(interaction.guildId).tempVoiceChannelId;

            updateSettings(interaction.guildId, { tempVoiceChannelId: null });
            await interaction.guild.channels.cache.get(id ?? "")?.delete("Temp voice turned off").catch(() => null);
            await done(interaction, "Join to create is off.");
        }
    }
};

export const channelGameGroup: SetupGroup = {
    name: "channelgame",
    build: g => g
        .setName("channelgame")
        .setDescription("Counting and word chain channels")
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Make a channel a game channel")
            .addChannelOption(textChannel("Which channel"))
            .addStringOption(opt => opt.setName("game").setDescription("Which game").setRequired(true).addChoices({ name: "counting", value: "counting" }, { name: "word chain", value: "wordchain" })))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Turn a game channel back to normal")
            .addChannelOption(textChannel("Which channel")))
        .addSubcommand(sub => sub.setName("list").setDescription("See game channels")),
    actions: {
        async set(interaction) {
            const channel = interaction.options.getChannel("channel", true);
            const game = interaction.options.getString("game", true) as "counting" | "wordchain";

            setChannelGame(channel.id, interaction.guildId, game);
            await done(interaction, game === "counting" ? `${channel} is a counting channel now. Start at 1, no counting twice in a row.` : `${channel} is a word chain now. Each word starts with the last letter of the one before.`);
        },

        async remove(interaction) {
            const channel = interaction.options.getChannel("channel", true);

            if(!removeChannelGame(channel.id)) {
                await replyNotice(interaction, `${channel} isn't a game channel.`);
                return;
            }

            await done(interaction, `${channel} is a normal channel again.`);
        },

        list: interaction => listing(interaction, "Game channels", guildChannelGames(interaction.guildId).map(r => `<#${r.channelId}> ${r.kind}, at ${r.count}, best ${r.best}`), "No game channels.")
    }
};
