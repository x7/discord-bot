import { setTimeout as wait } from "node:timers/promises";
import {
    AttachmentBuilder,
    ButtonBuilder,
    ButtonInteraction,
    ButtonStyle,
    ChannelType,
    Collection,
    Guild,
    Message,
    MessageFlags,
    OverwriteResolvable,
    PermissionFlagsBits,
    TextChannel
} from "discord.js";
import { getSettings } from "../db/settings.js";
import { closeTicket, createTicket, openTicketFor, Ticket, ticketByChannel } from "../db/tickets.js";
import { replyNotice } from "../handlers/interactions.js";
import { asMessage, card } from "../utils/card.js";
import { GREY } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { withLock } from "../utils/locks.js";
import { compact } from "../utils/text.js";
import { timestamp } from "../utils/time.js";

type TicketInteraction = ButtonInteraction<"cached">;

const MEMBER_PERMS = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];

export const openButton = () => new ButtonBuilder()
    .setCustomId(customId("ticket", "open"))
    .setLabel("Open a ticket")
    .setEmoji("🎫")
    .setStyle(ButtonStyle.Primary);

export const closeButton = () => new ButtonBuilder()
    .setCustomId(customId("ticket", "close"))
    .setLabel("Close")
    .setEmoji("🔒")
    .setStyle(ButtonStyle.Danger);

interface PrivateChannel {
    name: string;
    categoryId: string | null;
    memberId: string | null;
    reason: string;
}

export async function createPrivateChannel(guild: Guild, opts: PrivateChannel) {
    const { ticketStaffRoleId } = getSettings(guild.id);
    const category = opts.categoryId && guild.channels.cache.get(opts.categoryId)?.type === ChannelType.GuildCategory ? opts.categoryId : null;
    const overwrites: OverwriteResolvable[] = [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: guild.client.user.id, allow: [...MEMBER_PERMS, PermissionFlagsBits.ManageChannels] }
    ];

    if(opts.memberId) {
        overwrites.push({ id: opts.memberId, allow: MEMBER_PERMS });
    }

    if(ticketStaffRoleId && guild.roles.cache.has(ticketStaffRoleId)) {
        overwrites.push({ id: ticketStaffRoleId, allow: MEMBER_PERMS });
    }

    return guild.channels.create({
        name: opts.name.slice(0, 90),
        type: ChannelType.GuildText,
        parent: category,
        permissionOverwrites: overwrites,
        reason: opts.reason
    });
}

async function startTicket(interaction: TicketInteraction) {
    const existing = openTicketFor(interaction.guildId, interaction.user.id);

    if(existing && interaction.guild.channels.cache.has(existing.channelId)) {
        await replyNotice(interaction, `You already have a ticket open: <#${existing.channelId}>`);
        return;
    }

    if(existing) {
        closeTicket(existing.id);
    }

    const { ticketCategoryId, ticketStaffRoleId } = getSettings(interaction.guildId);

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const channel = await createPrivateChannel(interaction.guild, {
        name: `ticket-${interaction.user.username}`,
        categoryId: ticketCategoryId,
        memberId: interaction.user.id,
        reason: `Ticket opened by ${interaction.user.username}`
    });

    createTicket(interaction.guildId, channel.id, interaction.user.id);

    await channel.send({
        ...asMessage(card({
            title: "🎫 Ticket opened",
            body: compact([`Hey ${interaction.user}, tell us what you need and someone will be with you soon.`, ticketStaffRoleId ? `<@&${ticketStaffRoleId}>` : null]),
            rows: [[closeButton()]]
        })),
        allowedMentions: { users: [interaction.user.id], roles: ticketStaffRoleId ? [ticketStaffRoleId] : [] }
    });

    await interaction.editReply(`Your ticket is open: ${channel}`);
}

const openTicket = (interaction: TicketInteraction) => withLock(`ticket:${interaction.guildId}:${interaction.user.id}`, () => startTicket(interaction));

async function fetchAll(channel: TextChannel) {
    const ret: Message[] = [];
    let before: string | undefined;

    for(let i = 0; i < 10; i++) {
        const batch: Collection<string, Message> = await channel.messages.fetch({ limit: 100, before });

        ret.push(...batch.values());
        before = batch.last()?.id;

        if(batch.size < 100) {
            break;
        }
    }

    return ret.reverse();
}

function transcriptLine(message: Message) {
    const time = new Date(message.createdTimestamp).toISOString().replace("T", " ").slice(0, 19);
    const files = message.attachments.map(a => ` [file: ${a.url}]`).join("");
    const text = message.content || message.components.flatMap(c => JSON.stringify(c.toJSON()).match(/"content":"(.*?)"/g) ?? []).join(" ") || "";

    return `[${time}] ${message.author.username}: ${text}${files}`;
}

export async function sendTranscript(guild: Guild, channel: TextChannel, ticket: Ticket, closedBy: string) {
    const { modLogChannelId } = getSettings(guild.id);
    const logChannel = modLogChannelId ? guild.channels.cache.get(modLogChannelId) : null;

    if(!logChannel?.isSendable()) {
        return;
    }

    const lines = (await fetchAll(channel)).map(transcriptLine);
    const file = new AttachmentBuilder(Buffer.from(lines.join("\n")), { name: `${channel.name}.txt` });
    const summary = card({
        title: ticket.kind === "modmail" ? "📬 Modmail closed" : "🎫 Ticket closed",
        color: GREY,
        body: [`**Opened by** <@${ticket.userId}>`, `**Closed by** <@${closedBy}>`, `**Opened** ${timestamp(ticket.openedAt.getTime())}`, `**Messages** ${lines.length}`],
        footer: timestamp(Date.now(), "f")
    }).addFileComponents(f => f.setURL(`attachment://${file.name}`));

    await logChannel.send({ ...asMessage(summary), files: [file] }).catch(() => null);
}

function isStaff(interaction: TicketInteraction) {
    const { ticketStaffRoleId } = getSettings(interaction.guildId);

    return interaction.member.permissions.has(PermissionFlagsBits.ManageChannels) || (ticketStaffRoleId !== null && interaction.member.roles.cache.has(ticketStaffRoleId));
}

async function closeTicketChannel(interaction: TicketInteraction) {
    const ticket = ticketByChannel(interaction.channelId);

    if(!ticket || interaction.channel?.type !== ChannelType.GuildText) {
        await replyNotice(interaction, "This isn't an open ticket.");
        return;
    }

    if(interaction.user.id !== ticket.userId && !isStaff(interaction)) {
        await replyNotice(interaction, "Only the person who opened this or staff can close it.");
        return;
    }

    await interaction.reply({ content: "🔒 Closing in 5 seconds...", allowedMentions: { parse: [] } });
    closeTicket(ticket.id);

    if(ticket.kind === "modmail") {
        const user = await interaction.client.users.fetch(ticket.userId).catch(() => null);
        await user?.send(`📬 Your conversation with the **${interaction.guild.name}** staff was closed. Message me again any time.`).catch(() => null);
    }

    await sendTranscript(interaction.guild, interaction.channel, ticket, interaction.user.id);
    await wait(5000);
    await interaction.channel.delete(`Closed by ${interaction.user.username}`).catch(() => null);
}

export const ticketActions: Record<string, (interaction: TicketInteraction) => Promise<void>> = {
    open: openTicket,
    close: closeTicketChannel
};
