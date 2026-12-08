import { ActionRowBuilder, Client, Guild, Message, StringSelectMenuBuilder, StringSelectMenuInteraction } from "discord.js";
import { getSettings } from "../db/settings.js";
import { createTicket, openModmailFor, openTicketFor, Ticket, ticketByChannel } from "../db/tickets.js";
import { asMessage, card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { withLock } from "../utils/locks.js";
import { SessionStore } from "../utils/sessions.js";
import { closeButton, createPrivateChannel } from "./tickets.js";

interface Pending {
    content: string;
    files: string[];
}

const NOTE_PREFIX = "=";

const pending = new SessionStore<Pending>(5 * 60_000);

const fileLines = (files: string[]) => files.map(url => `📎 ${url}`);

function incomingCard(message: Pending, author: { username: string; id: string }) {
    return card({
        title: `💬 ${author.username}`,
        body: [message.content || "*no text*", ...fileLines(message.files)],
        footer: `Reply here to answer them. Start a message with ${NOTE_PREFIX} to keep it between staff`
    });
}

async function modmailGuilds(client: Client, userId: string) {
    const ret: Guild[] = [];

    for(const guild of client.guilds.cache.values()) {
        if(!getSettings(guild.id).modmailCategoryId) {
            continue;
        }

        const member = await guild.members.fetch(userId).catch(() => null);

        if(member) {
            ret.push(guild);
        }
    }

    return ret;
}

async function threadChannel(client: Client, ticket: Ticket) {
    const channel = await client.channels.fetch(ticket.channelId).catch(() => null);

    return channel?.isSendable() ? channel : null;
}

async function openThread(guild: Guild, user: { id: string; username: string }) {
    const existing = openTicketFor(guild.id, user.id, "modmail");
    const existingChannel = existing ? guild.channels.cache.get(existing.channelId) : null;

    if(existingChannel?.isSendable()) {
        return existingChannel;
    }

    const { modmailCategoryId, ticketStaffRoleId } = getSettings(guild.id);
    const channel = await createPrivateChannel(guild, { name: `mail-${user.username}`, categoryId: modmailCategoryId, memberId: null, reason: `Modmail from ${user.username}` });

    createTicket(guild.id, channel.id, user.id, "modmail");

    await channel.send({
        ...asMessage(card({ title: "📬 New modmail", body: [`From <@${user.id}> \`${user.id}\``, ticketStaffRoleId ? `<@&${ticketStaffRoleId}>` : ""].filter(Boolean), rows: [[closeButton()]] })),
        allowedMentions: { roles: ticketStaffRoleId ? [ticketStaffRoleId] : [] }
    });

    return channel;
}

async function deliver(guild: Guild, message: Message, content: Pending) {
    const channel = await openThread(guild, message.author);

    await channel.send(asMessage(incomingCard(content, message.author)));
    await message.react("✅").catch(() => null);
}

async function handleDirectMessage(message: Message) {
    const content = { content: message.content.slice(0, 3000), files: message.attachments.map(a => a.url) };
    const open = openModmailFor(message.author.id);

    if(open.length === 1) {
        const channel = await threadChannel(message.client, open[0]);

        if(channel) {
            await channel.send(asMessage(incomingCard(content, message.author)));
            await message.react("✅").catch(() => null);
            return;
        }
    }

    const guilds = await modmailGuilds(message.client, message.author.id);

    if(!guilds.length) {
        await message.reply("None of the servers we share have modmail turned on.").catch(() => null);
        return;
    }

    if(guilds.length === 1) {
        await deliver(guilds[0], message, content);
        return;
    }

    const menu = new StringSelectMenuBuilder()
        .setCustomId(customId("modmail", pending.create(content)))
        .setPlaceholder("Which server is this for?")
        .addOptions(guilds.slice(0, 25).map(g => ({ label: g.name.slice(0, 100), value: g.id })));

    await message.reply({ content: "You share a few servers with me, which staff team should get this?", components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)] });
}

export const onDirectMessage = (message: Message) => withLock(`modmail:${message.author.id}`, () => handleDirectMessage(message));

export async function pickModmailServer(interaction: StringSelectMenuInteraction, key: string) {
    const content = pending.end(key);
    const guild = interaction.client.guilds.cache.get(interaction.values[0]);

    if(!content || !guild) {
        await interaction.update({ content: "That expired, send your message again.", components: [] });
        return;
    }

    const channel = await openThread(guild, interaction.user);

    await channel.send(asMessage(incomingCard(content, interaction.user)));
    await interaction.update({ content: `✅ Sent to the **${guild.name}** staff. Keep messaging me here to add more.`, components: [] });
}

export async function relayStaffReply(message: Message<true>) {
    const ticket = ticketByChannel(message.channelId);

    if(ticket?.kind !== "modmail" || message.content.startsWith(NOTE_PREFIX)) {
        return false;
    }

    const user = await message.client.users.fetch(ticket.userId).catch(() => null);
    const files = message.attachments.map(a => a.url);
    const text = [`**${message.guild.name} staff:** ${message.content}`, ...fileLines(files)].join("\n").slice(0, 2000);
    const sent = await user?.send(text).then(() => true).catch(() => false);

    await message.react(sent ? "📨" : "❌").catch(() => null);

    return true;
}
