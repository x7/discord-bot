import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { GREEN } from "../../utils/colors.js";
import { auditReason, fetchTarget, modCard, reasonOption, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { recordCase } from "../../services/moderation.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("untimeout")
        .setDescription("Remove someone's timeout early")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose timeout to remove")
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

        if(!member.isCommunicationDisabled()) {
            await replyNotice(interaction, `${member} isn't timed out.`);
            return;
        }

        const reason = interaction.options.getString("reason");
        const problem = targetProblem(interaction, member, "untime out", member.moderatable);

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        await member.timeout(null, auditReason(interaction, reason));

        const entry = recordCase(interaction.guild, member.user, interaction.user, "untimeout", reason);

        await report(interaction, modCard({ title: "Timeout removed", caseId: entry.id, color: GREEN, target: member.user, moderator: interaction.user, reason }));
    }
});
