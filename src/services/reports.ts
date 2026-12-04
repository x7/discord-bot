import { ButtonBuilder, ButtonInteraction, ButtonStyle, MessageFlags, ModalSubmitInteraction, PermissionFlagsBits } from "discord.js";
import { getSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { asMessage, card } from "../utils/card.js";
import { sendToChannel } from "../utils/channels.js";
import { GREEN, GREY, ORANGE } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { compact } from "../utils/text.js";
import { timestamp } from "../utils/time.js";
import { autoPunish } from "./moderation.js";

const button = (action: string, label: string, style: ButtonStyle, ...args: string[]) => new ButtonBuilder()
    .setCustomId(customId("report", action, ...args))
    .setLabel(label)
    .setStyle(style);

export async function submitReport(interaction: ModalSubmitInteraction<"cached">, channelId: string, messageId: string) {
    const channel = interaction.guild.channels.cache.get(channelId);
    const message = channel?.isTextBased() ? await channel.messages.fetch(messageId).catch(() => null) : null;

    if(!message) {
        await replyNotice(interaction, "That message was deleted already.");
        return;
    }

    const note = interaction.fields.getTextInputValue("text").trim();
    const ids = [channelId, messageId, message.author.id];
    const view = card({
        title: "🚩 Message reported",
        color: ORANGE,
        body: compact([
            `**Author** ${message.author} \`${message.author.id}\``,
            `**Reported by** ${interaction.user}`,
            `**Where** ${message.url}`,
            note ? `**Why** ${note}` : null,
            `**Message** ${message.content.slice(0, 1000) || "*no text, probably an image*"}`
        ]),
        footer: `Sent ${timestamp(message.createdTimestamp)}`,
        rows: [[
            button("delete", "Delete message", ButtonStyle.Secondary, ...ids),
            button("timeout", "Time out 1h", ButtonStyle.Danger, ...ids),
            button("ban", "Ban", ButtonStyle.Danger, ...ids),
            button("dismiss", "Dismiss", ButtonStyle.Secondary, ...ids)
        ]]
    });

    await sendToChannel(interaction.guild, getSettings(interaction.guildId).modLogChannelId!, asMessage(view), "Report");
    await interaction.reply({ content: "Thanks, the staff team got your report.", flags: MessageFlags.Ephemeral });
}

const needed = {
    delete: PermissionFlagsBits.ManageMessages,
    timeout: PermissionFlagsBits.ModerateMembers,
    ban: PermissionFlagsBits.BanMembers,
    dismiss: PermissionFlagsBits.ManageMessages
};

type ReportAction = keyof typeof needed;

async function runAction(interaction: ButtonInteraction<"cached">, action: ReportAction, channelId: string, messageId: string, userId: string) {
    const channel = interaction.guild.channels.cache.get(channelId);
    const message = channel?.isTextBased() ? await channel.messages.fetch(messageId).catch(() => null) : null;
    const member = await interaction.guild.members.fetch(userId).catch(() => null);
    const reason = `Report handled by ${interaction.user.username}`;

    if(action === "dismiss") {
        return "dismissed it";
    }

    if(action === "delete") {
        await message?.delete().catch(() => null);
        return message ? "deleted the message" : "found the message was already gone";
    }

    if(!member) {
        return "couldn't act, they already left";
    }

    await message?.delete().catch(() => null);
    const line = await autoPunish(member, action, reason, 60);

    return line.replace(/\*\*/g, "").toLowerCase();
}

export async function handleReportButton(interaction: ButtonInteraction<"cached">, action: string, channelId: string, messageId: string, userId: string) {
    if(!(action in needed) || !interaction.memberPermissions.has(needed[action as ReportAction])) {
        await replyNotice(interaction, "You don't have permission for that.");
        return;
    }

    const result = await runAction(interaction, action as ReportAction, channelId, messageId, userId);
    const view = card({
        title: action === "dismiss" ? "🚩 Report dismissed" : "🚩 Report handled",
        color: action === "dismiss" ? GREY : GREEN,
        body: [`${interaction.user} ${result}.`, `**Author** <@${userId}>`]
    });

    await interaction.update({ components: [view] });
}
