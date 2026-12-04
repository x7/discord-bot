import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { auditReason, fetchTarget, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("nick")
        .setDescription("Change or reset someone's nickname")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose nickname")
            .setRequired(true))
        .addStringOption(opt => opt
            .setName("name")
            .setDescription("New nickname, leave empty to reset it")
            .setMaxLength(32)),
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

        const problem = targetProblem(interaction, member, "rename", member.manageable);

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        const name = interaction.options.getString("name")?.trim() || null;
        const before = member.displayName;

        await member.setNickname(name, auditReason(interaction, null));

        await report(interaction, {
            title: name ? "Nickname changed" : "Nickname reset",
            body: [`**User** ${member}`, `**Before** ${before}`, `**After** ${name ?? member.user.displayName}`, `**By** ${interaction.user}`]
        });
    }
});
