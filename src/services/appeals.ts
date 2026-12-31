import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, DiscordAPIError, MessageFlags, ModalBuilder, ModalSubmitInteraction, PermissionFlagsBits, RESTJSONErrorCodes, TextInputBuilder, TextInputStyle } from "discord.js";
import { addAppeal, getAppeal, pendingAppeal, setAppealStatus } from "../db/appeals.js";
import { resolveCases } from "../db/cases.js";
import { getSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { asMessage, card } from "../utils/card.js";
import { GREEN, RED, YELLOW } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { logger } from "../utils/logger.js";
import { recordCase } from "./moderation.js";

export async function showAppealForm(interaction: ButtonInteraction, guildId: string) {
    const guild = interaction.client.guilds.cache.get(guildId);
    const ban = guild ? await guild.bans.fetch(interaction.user.id).catch(() => null) : null;

    if(!guild || !ban) {
        await replyNotice(interaction, "You aren't banned there anymore.");
        return;
    }

    if(pendingAppeal(guildId, interaction.user.id)) {
        await replyNotice(interaction, "You already have an appeal waiting, staff will get to it.");
        return;
    }

    const input = new TextInputBuilder()
        .setCustomId("text")
        .setLabel("Why should you be unbanned?")
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(20)
        .setMaxLength(1500);

    await interaction.showModal(new ModalBuilder()
        .setCustomId(customId("appeal", "submit", guildId))
        .setTitle(`Appeal your ban from ${guild.name}`.slice(0, 45))
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
}

const decisionButton = (id: number, decision: "accept" | "deny") => new ButtonBuilder()
    .setCustomId(customId("appeal", decision, id))
    .setLabel(decision === "accept" ? "Unban" : "Deny")
    .setStyle(decision === "accept" ? ButtonStyle.Success : ButtonStyle.Danger);

export async function submitAppeal(interaction: ModalSubmitInteraction, guildId: string) {
    const guild = interaction.client.guilds.cache.get(guildId);
    const channelId = guild ? getSettings(guildId).appealsChannelId : null;
    const channel = channelId ? guild!.channels.cache.get(channelId) : null;

    if(!guild || !channel?.isSendable()) {
        await replyNotice(interaction, "That server isn't taking appeals right now.");
        return;
    }

    const ban = await guild.bans.fetch(interaction.user.id).catch(() => null);
    const appeal = addAppeal(guildId, interaction.user.id, interaction.fields.getTextInputValue("text"));

    await channel.send(asMessage(card({
        title: `📝 Ban appeal #${appeal.id}`,
        color: YELLOW,
        thumbnail: interaction.user.displayAvatarURL({ size: 128 }),
        body: [`**User** ${interaction.user} \`${interaction.user.id}\``, `**Ban reason** ${ban?.reason ?? "none given"}`, "", appeal.text],
        rows: [[decisionButton(appeal.id, "accept"), decisionButton(appeal.id, "deny")]]
    })));

    await interaction.reply({ content: "Your appeal was sent. You'll get a DM when staff decide.", flags: MessageFlags.Ephemeral });
}

async function liftBan(interaction: ButtonInteraction<"cached">, userId: string, reason: string) {
    try {
        await interaction.guild.members.unban(userId, reason);
        return true;
    } catch(err) {
        if(err instanceof DiscordAPIError && err.code === RESTJSONErrorCodes.UnknownBan) {
            return true;
        }

        logger.warn(`Unbanning ${userId} for an appeal failed:`, err instanceof Error ? err.message : err);
        return false;
    }
}

export async function decideAppeal(interaction: ButtonInteraction<"cached">, decision: "accept" | "deny", id: number) {
    const appeal = getAppeal(id);

    if(!interaction.memberPermissions.has(PermissionFlagsBits.BanMembers)) {
        await replyNotice(interaction, "You need the Ban Members permission to decide appeals.");
        return;
    }

    if(!appeal || appeal.status !== "pending") {
        await replyNotice(interaction, "That appeal was already decided.");
        return;
    }

    const accepted = decision === "accept";
    setAppealStatus(id, accepted ? "accepted" : "denied");

    if(accepted) {
        if(!await liftBan(interaction, appeal.userId, `Appeal #${id} accepted by ${interaction.user.username}`)) {
            setAppealStatus(id, "pending");
            await replyNotice(interaction, "I couldn't unban them, so the appeal is still open. Check that I have the Ban Members permission and try again.");
            return;
        }

        resolveCases(interaction.guildId, appeal.userId, "ban");
        recordCase(interaction.guild, { id: appeal.userId }, interaction.user, "unban", `Appeal #${id} accepted`);
    }

    const user = await interaction.client.users.fetch(appeal.userId).catch(() => null);
    const dm = accepted ? `✅ Your appeal in **${interaction.guild.name}** was accepted, you can rejoin now.` : `❌ Your appeal in **${interaction.guild.name}** was denied.`;
    await user?.send(dm).catch(() => null);

    await interaction.update({ components: [card({
        title: `📝 Ban appeal #${id} ${accepted ? "accepted" : "denied"}`,
        color: accepted ? GREEN : RED,
        body: [`**User** <@${appeal.userId}>`, `**Decided by** ${interaction.user}`, "", appeal.text]
    })] });
}
