import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { issueWarning } from "../../services/warnings.js";
import { defineCommand } from "../../types.js";
import { YELLOW } from "../../utils/colors.js";
import { dmAction } from "../../services/moderation.js";
import { fetchTarget, modCard, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { compact } from "../../utils/text.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("warn")
        .setDescription("Give someone a warning")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Who to warn")
            .setRequired(true))
        .addStringOption(opt => opt
            .setName("reason")
            .setDescription("Why, they'll see this")
            .setRequired(true)
            .setMaxLength(400)),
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

        const problem = targetProblem(interaction, member, "warn", true);

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        const reason = interaction.options.getString("reason", true);
        const dmed = await dmAction(member.user, interaction.guild, "warned", reason);
        const { warning, entry, total, punishLine } = await issueWarning(member, interaction.user, reason);

        await report(interaction, modCard({
            title: `Warning #${warning.id}`,
            caseId: entry.id,
            color: YELLOW,
            target: member.user,
            moderator: interaction.user,
            reason,
            dmed,
            extra: compact([`**Total warnings** ${total}`, punishLine])
        }));
    }
});
