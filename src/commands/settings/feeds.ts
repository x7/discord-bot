import { ChannelType, ChatInputCommandInteraction, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { addFeed, Feed, guildFeeds, removeFeed } from "../../db/feeds.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { resolveYoutube, seenMarker, sources } from "../../services/feeds.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";

type Guild = ChatInputCommandInteraction<"cached">;

const MAX_FEEDS = 15;

const kinds: Record<Feed["kind"], { label: string; hint: string }> = {
    youtube: { label: "YouTube channel", hint: "channel link or @handle" },
    twitch: { label: "Twitch stream", hint: "Twitch username" },
    reddit: { label: "Subreddit", hint: "subreddit name, without r/" },
    rss: { label: "RSS or Atom feed", hint: "feed URL" },
    freegames: { label: "Free games (Epic, Steam)", hint: "leave empty" }
};

async function resolveTarget(kind: Feed["kind"], raw: string) {
    const value = raw.trim();
    const resolvers: Record<Feed["kind"], () => Promise<string | null> | string | null> = {
        youtube: () => resolveYoutube(value),
        twitch: () => /^\w{3,25}$/.test(value) ? value.toLowerCase() : null,
        reddit: () => {
            const sub = value.replace(/^\/?r\//i, "");

            return /^\w{2,21}$/.test(sub) ? sub : null;
        },
        rss: () => /^https?:\/\//.test(value) ? value : null,
        freegames: () => "all"
    };

    return resolvers[kind]();
}

async function add(interaction: Guild) {
    const kind = interaction.options.getString("kind", true) as Feed["kind"];
    const channel = interaction.options.getChannel("channel", true);

    if(guildFeeds(interaction.guildId).length >= MAX_FEEDS) {
        await replyNotice(interaction, `This server already has ${MAX_FEEDS} feeds, remove one first.`);
        return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const target = await resolveTarget(kind, interaction.options.getString("source") ?? "");

    if(!target) {
        await replyNotice(interaction, `That doesn't look right. For ${kinds[kind].label} use the ${kinds[kind].hint}.`);
        return;
    }

    const items = await sources[kind](target).catch(() => null);

    if(!items) {
        await replyNotice(interaction, "I couldn't read that feed. Double check it and try again.");
        return;
    }

    const role = interaction.options.getRole("ping");
    const feed = addFeed({ guildId: interaction.guildId, channelId: channel.id, kind, target, roleId: role?.id ?? null, lastSeen: seenMarker(kind, items) ?? null });

    await interaction.editReply(cardMessage({
        title: `Feed #${feed.id} added`,
        color: GREEN,
        body: `New posts from **${kinds[kind].label}** \`${target}\` will show up in ${channel}${role ? `, pinging ${role}` : ""}. I check every few minutes.`
    }));
}

async function list(interaction: Guild) {
    const lines = guildFeeds(interaction.guildId).map(f => `**#${f.id}** ${kinds[f.kind].label} \`${f.target}\` → <#${f.channelId}>${f.roleId ? ` <@&${f.roleId}>` : ""}`);

    await interaction.reply(cardMessage({ title: "Feeds", body: lines.join("\n") || "No feeds yet. Add one with `/feeds add`." }, true));
}

async function remove(interaction: Guild) {
    const id = interaction.options.getInteger("id", true);

    if(!removeFeed(interaction.guildId, id)) {
        await replyNotice(interaction, `There's no feed #${id}.`);
        return;
    }

    await interaction.reply(cardMessage({ body: `Removed feed #${id}.`, color: GREEN }, true));
}

const actions: Record<string, (i: Guild) => Promise<void>> = { add, list, remove };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("feeds")
        .setDescription("Post new videos, streams, Reddit posts and free games automatically")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("add")
            .setDescription("Follow something")
            .addStringOption(opt => opt.setName("kind").setDescription("What to follow").setRequired(true).addChoices(...Object.entries(kinds).map(([value, k]) => ({ name: k.label, value }))))
            .addChannelOption(opt => opt.setName("channel").setDescription("Where to post").setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
            .addStringOption(opt => opt.setName("source").setDescription("Channel link, username, subreddit or feed URL").setMaxLength(300))
            .addRoleOption(opt => opt.setName("ping").setDescription("Role to ping for new posts")))
        .addSubcommand(sub => sub.setName("list").setDescription("See this server's feeds"))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Stop following something")
            .addIntegerOption(opt => opt.setName("id").setDescription("Its number from the list").setRequired(true))),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
