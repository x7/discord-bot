import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { dmAction, recordCase } from "../../services/moderation.js";
import { defineCommand } from "../../types.js";
import { RED } from "../../utils/colors.js";
import { auditReason, modCard, reasonOption, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { formatDuration, parseDuration, timestamp } from "../../utils/time.js";

const MAX_TEMP = 365 * 86_400_000;

const deleteChoices = [
    { name: "Don't delete any", value: 0 },
    { name: "Last hour", value: 3600 },
    { name: "Last 24 hours", value: 86400 },
    { name: "Last 7 days", value: 604800 }
];

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("ban")
        .setDescription("Ban someone, optionally for a set time")
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Who to ban, works for people not in the server too")
            .setRequired(true))
        .addStringOption(reasonOption)
        .addStringOption(opt => opt
            .setName("duration")
            .setDescription("Unban them automatically after this, like 7d or 12h. Leave empty for permanent"))
        .addIntegerOption(opt => opt
            .setName("delete_messages")
            .setDescription("Delete their recent messages")
            .addChoices(...deleteChoices)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const user = interaction.options.getUser("user", true);
        const member = interaction.options.getMember("user");
        const reason = interaction.options.getString("reason");
        const rawDuration = interaction.options.getString("duration");
        const duration = rawDuration ? parseDuration(rawDuration) : null;
        const problem = member ? targetProblem(interaction, member, "ban", member.bannable) : null;

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        if(rawDuration && (!duration || duration < 60_000 || duration > MAX_TEMP)) {
            await replyNotice(interaction, "Use a duration between `1m` and `365d`, like `7d` or `12h`, or leave it empty for a permanent ban.");
            return;
        }

        const verb = duration ? `banned for ${formatDuration(duration)}` : "banned";
        const dmed = member ? await dmAction(user, interaction.guild, verb, reason) : undefined;

        await interaction.guild.members.ban(user, {
            reason: auditReason(interaction, reason),
            deleteMessageSeconds: interaction.options.getInteger("delete_messages") ?? 0
        });

        const expiresAt = duration ? new Date(Date.now() + duration) : null;
        const entry = recordCase(interaction.guild, user, interaction.user, "ban", reason, expiresAt);

        await report(interaction, modCard({
            title: duration ? "Temp banned" : "Banned",
            caseId: entry.id,
            color: RED,
            target: user,
            moderator: interaction.user,
            reason,
            dmed,
            extra: expiresAt ? [`**Unbanned** ${timestamp(expiresAt.getTime())}`] : []
        }));
    }
});
