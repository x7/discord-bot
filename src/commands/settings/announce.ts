import { ChannelType, ChatInputCommandInteraction, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, SlashCommandSubcommandBuilder } from "discord.js";
import { addScheduled, guildScheduled, removeScheduled } from "../../db/channels.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN, parseColor } from "../../utils/colors.js";
import { formatDuration, parseDuration, timestamp } from "../../utils/time.js";

type Guild = ChatInputCommandInteraction<"cached">;

const MAX_SCHEDULED = 25;
const MIN_REPEAT = 10 * 60_000;
const MAX_TIME = 365 * 86_400_000;

function targetChannel(interaction: Guild) {
    const channel = interaction.options.getChannel("channel") ?? interaction.channel;

    return channel?.isSendable() ? channel : null;
}

const pings = (interaction: Guild) => interaction.memberPermissions.has(PermissionFlagsBits.MentionEveryone) ? ["users", "roles", "everyone"] as const : ["users"] as const;

async function deliver(interaction: Guild, payload: object) {
    const channel = targetChannel(interaction);

    if(!channel) {
        await replyNotice(interaction, "I can't send messages there.");
        return;
    }

    await channel.send({ ...payload, allowedMentions: { parse: [...pings(interaction)] } });
    await interaction.reply(cardMessage({ body: `Sent in ${channel}.`, color: GREEN }, true));
}

const say = (interaction: Guild) => deliver(interaction, { content: interaction.options.getString("text", true).replace(/\\n/g, "\n") });

async function embed(interaction: Guild) {
    const rawColor = interaction.options.getString("color");
    const color = rawColor ? parseColor(rawColor) : null;

    if(rawColor && color === null) {
        await replyNotice(interaction, "Give the color as hex like `#ff5a1f`.");
        return;
    }

    await deliver(interaction, cardMessage({
        title: interaction.options.getString("title") ?? undefined,
        body: interaction.options.getString("text", true).replace(/\\n/g, "\n"),
        color: color ?? undefined,
        image: interaction.options.getAttachment("image")?.url,
        footer: interaction.options.getString("footer") ?? undefined
    }));
}

async function schedule(interaction: Guild) {
    const channel = targetChannel(interaction);
    const delay = parseDuration(interaction.options.getString("in", true));
    const rawRepeat = interaction.options.getString("repeat");
    const repeat = rawRepeat ? parseDuration(rawRepeat) : null;

    if(!channel || channel.isDMBased()) {
        await replyNotice(interaction, "I can't send messages there.");
        return;
    }

    if(!delay || delay > MAX_TIME || (rawRepeat && (!repeat || repeat < MIN_REPEAT || repeat > MAX_TIME))) {
        await replyNotice(interaction, "Use times like `30m`, `2h` or `1d`, up to `365d`. Repeats need to be at least `10m` apart.");
        return;
    }

    if(guildScheduled(interaction.guildId).length >= MAX_SCHEDULED) {
        await replyNotice(interaction, `This server already has ${MAX_SCHEDULED} scheduled messages, cancel some first.`);
        return;
    }

    const item = addScheduled({
        guildId: interaction.guildId,
        channelId: channel.id,
        content: interaction.options.getString("text", true).replace(/\\n/g, "\n"),
        nextAt: new Date(Date.now() + delay),
        intervalMs: repeat,
        createdBy: interaction.user.id
    });
    const every = repeat ? `, then every ${formatDuration(repeat)}` : "";

    await interaction.reply(cardMessage({ title: `Scheduled #${item.id}`, color: GREEN, body: `Goes out in ${channel} ${timestamp(item.nextAt.getTime())}${every}.` }, true));
}

async function list(interaction: Guild) {
    const items = guildScheduled(interaction.guildId);
    const lines = items.map(i => `**#${i.id}** <#${i.channelId}> ${timestamp(i.nextAt.getTime())}${i.intervalMs ? ` · every ${formatDuration(i.intervalMs)}` : ""}\n-# ${i.content.slice(0, 80)}`);

    await interaction.reply(cardMessage({ title: "Scheduled messages", body: lines.join("\n") || "Nothing scheduled." }, true));
}

async function cancel(interaction: Guild) {
    const id = interaction.options.getInteger("id", true);

    if(!removeScheduled(interaction.guildId, id)) {
        await replyNotice(interaction, `There's no scheduled message #${id}.`);
        return;
    }

    await interaction.reply(cardMessage({ body: `Cancelled #${id}.`, color: GREEN }, true));
}

const actions: Record<string, (i: Guild) => Promise<void>> = { say, embed, schedule, list, cancel };

const channelOpt = (sub: SlashCommandSubcommandBuilder) => sub.addChannelOption(opt => opt
    .setName("channel")
    .setDescription("Where, defaults to here")
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement));

const textOpt = (sub: SlashCommandSubcommandBuilder) => sub.addStringOption(opt => opt
    .setName("text")
    .setDescription("The message, use \\n for new lines")
    .setRequired(true)
    .setMaxLength(2000));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("announce")
        .setDescription("Send or schedule messages as the bot")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => channelOpt(textOpt(sub.setName("say").setDescription("Send a plain message"))))
        .addSubcommand(sub => channelOpt(textOpt(sub.setName("embed").setDescription("Send a styled card")))
            .addStringOption(opt => opt.setName("title").setDescription("Heading").setMaxLength(200))
            .addStringOption(opt => opt.setName("color").setDescription("Hex color like #ff5a1f").setMaxLength(10))
            .addAttachmentOption(opt => opt.setName("image").setDescription("Picture under the text"))
            .addStringOption(opt => opt.setName("footer").setDescription("Small text at the bottom").setMaxLength(200)))
        .addSubcommand(sub => channelOpt(textOpt(sub.setName("schedule").setDescription("Send a message later, or on repeat"))
            .addStringOption(opt => opt.setName("in").setDescription("When, like 30m or 2h").setRequired(true)))
            .addStringOption(opt => opt.setName("repeat").setDescription("Repeat every, like 1d or 12h")))
        .addSubcommand(sub => sub.setName("list").setDescription("See scheduled messages"))
        .addSubcommand(sub => sub
            .setName("cancel")
            .setDescription("Cancel a scheduled message")
            .addIntegerOption(opt => opt.setName("id").setDescription("Its number from the list").setRequired(true))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
