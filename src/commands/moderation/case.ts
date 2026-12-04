import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { Case, getCase, setCaseReason, userCases } from "../../db/cases.js";
import { userNotes } from "../../db/notes.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN, YELLOW } from "../../utils/colors.js";
import { GuildInteraction } from "../../utils/moderation.js";
import { capitalize, compact } from "../../utils/text.js";
import { timestamp } from "../../utils/time.js";

const SHOWN = 12;

const actionIcons: Record<string, string> = {
    ban: "🔨",
    unban: "🔓",
    kick: "👢",
    softban: "🧹",
    timeout: "🔇",
    untimeout: "🔊",
    warn: "⚠️",
    automod: "🛡️"
};

export const caseLine = (c: Case) => `${actionIcons[c.action] ?? "•"} **#${c.id} ${capitalize(c.action)}** ${c.reason ?? "no reason"}\n-# by <@${c.moderatorId}> ${timestamp(c.createdAt.getTime())}${c.expiresAt && !c.resolved ? `, ends ${timestamp(c.expiresAt.getTime())}` : ""}`;

async function view(interaction: GuildInteraction) {
    const id = interaction.options.getInteger("id", true);
    const found = getCase(interaction.guildId, id);

    if(!found) {
        await replyNotice(interaction, `There's no case #${id} here.`);
        return;
    }

    await interaction.reply(cardMessage({
        title: `${actionIcons[found.action] ?? ""} Case #${found.id} · ${capitalize(found.action)}`,
        color: YELLOW,
        body: compact([
            `**User** <@${found.userId}> \`${found.userId}\``,
            `**By** <@${found.moderatorId}>`,
            `**Reason** ${found.reason ?? "none given"}`,
            `**When** ${timestamp(found.createdAt.getTime(), "f")}`,
            found.expiresAt ? `**${found.resolved ? "Ended" : "Ends"}** ${timestamp(found.expiresAt.getTime())}` : null
        ])
    }, true));
}

async function reason(interaction: GuildInteraction) {
    const id = interaction.options.getInteger("id", true);

    if(!setCaseReason(interaction.guildId, id, interaction.options.getString("reason", true))) {
        await replyNotice(interaction, `There's no case #${id} here.`);
        return;
    }

    await interaction.reply(cardMessage({ title: `Case #${id} updated`, color: GREEN, body: "The reason was changed." }, true));
}

async function history(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user", true);
    const list = userCases(interaction.guildId, user.id);
    const notes = userNotes(interaction.guildId, user.id).length;
    const counts = Object.entries(list.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.action]: (acc[c.action] ?? 0) + 1 }), {}))
        .map(([action, n]) => `${n} ${action}`)
        .join(", ");

    await interaction.reply(cardMessage({
        title: `${user.displayName}'s history`,
        thumbnail: user.displayAvatarURL({ size: 128 }),
        color: list.length ? YELLOW : GREEN,
        body: list.length ? [counts, "", ...list.slice(0, SHOWN).map(caseLine)] : `${user} has a clean record.`,
        footer: compact([list.length > SHOWN ? `Showing the latest ${SHOWN} of ${list.length}` : null, notes ? `${notes} staff note${notes === 1 ? "" : "s"}, see /note list` : null]).join("  ·  ") || undefined
    }, true));
}

const actions = { view, reason, history };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("case")
        .setDescription("Look up moderation cases")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("view")
            .setDescription("See one case")
            .addIntegerOption(opt => opt.setName("id").setDescription("Case number").setRequired(true).setMinValue(1)))
        .addSubcommand(sub => sub
            .setName("reason")
            .setDescription("Change a case's reason")
            .addIntegerOption(opt => opt.setName("id").setDescription("Case number").setRequired(true).setMinValue(1))
            .addStringOption(opt => opt.setName("reason").setDescription("The new reason").setRequired(true).setMaxLength(400)))
        .addSubcommand(sub => sub
            .setName("history")
            .setDescription("Everything that's happened to someone, bans, kicks, timeouts and warnings")
            .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
