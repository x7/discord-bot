import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { YELLOW } from "../../utils/colors.js";
import { dmAction, recordCase } from "../../services/moderation.js";
import { auditReason, fetchTarget, modCard, reasonOption, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { formatDuration, parseDuration, timestamp } from "../../utils/time.js";

const MIN = 5_000;
const MAX = 28 * 86_400_000;

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("timeout")
        .setDescription("Stop someone from talking for a while")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Who to time out")
            .setRequired(true))
        .addStringOption(opt => opt
            .setName("duration")
            .setDescription("How long, like 10m, 1h or 1d12h (max 28d)")
            .setRequired(true))
        .addStringOption(reasonOption),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const member = await fetchTarget(interaction);

        if(!member) {
            return;
        }

        const duration = parseDuration(interaction.options.getString("duration", true));
        const reason = interaction.options.getString("reason");

        if(!duration || duration < MIN || duration > MAX) {
            await replyNotice(interaction, "Use a duration between `5s` and `28d`, like `10m` or `1h30m`.");
            return;
        }

        if(member.permissions.has(PermissionFlagsBits.Administrator)) {
            await replyNotice(interaction, "Admins can't be timed out.");
            return;
        }

        const problem = targetProblem(interaction, member, "time out", member.moderatable);

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        await member.timeout(duration, auditReason(interaction, reason));
        const dmed = await dmAction(member.user, interaction.guild, `timed out for ${formatDuration(duration)}`, reason);

        const entry = recordCase(interaction.guild, member.user, interaction.user, "timeout", reason);

        await report(interaction, modCard({
            title: "Timed out",
            caseId: entry.id,
            color: YELLOW,
            target: member.user,
            moderator: interaction.user,
            reason,
            dmed,
            extra: [`**Until** ${timestamp(Date.now() + duration, "f")} (${timestamp(Date.now() + duration)})`]
        }));
    }
});
