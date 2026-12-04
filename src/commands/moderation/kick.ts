import { GuildMember, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { dmAction, recordCase } from "../../services/moderation.js";
import { defineCommand } from "../../types.js";
import { ORANGE } from "../../utils/colors.js";
import { auditReason, fetchTarget, modCard, reasonOption, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";

const DAY = 86_400;

async function softban(member: GuildMember, audit: string) {
    await member.guild.members.ban(member, { reason: `${audit} (softban)`, deleteMessageSeconds: DAY });
    await member.guild.members.unban(member.id, `${audit} (softban)`);
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("kick")
        .setDescription("Kick someone from the server")
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Who to kick")
            .setRequired(true))
        .addStringOption(reasonOption)
        .addBooleanOption(opt => opt
            .setName("clean")
            .setDescription("Also delete their messages from the last day (softban, needs Ban Members)")),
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

        const reason = interaction.options.getString("reason");
        const clean = interaction.options.getBoolean("clean") ?? false;
        const problem = targetProblem(interaction, member, "kick", clean ? member.bannable : member.kickable);

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        if(clean && !interaction.memberPermissions.has(PermissionFlagsBits.BanMembers)) {
            await replyNotice(interaction, "Cleaning up messages needs the Ban Members permission.");
            return;
        }

        const dmed = await dmAction(member.user, interaction.guild, "kicked", reason);
        const audit = auditReason(interaction, reason);

        await (clean ? softban(member, audit) : member.kick(audit));

        const entry = recordCase(interaction.guild, member.user, interaction.user, clean ? "softban" : "kick", reason);

        await report(interaction, modCard({
            title: clean ? "Softbanned" : "Kicked",
            caseId: entry.id,
            color: ORANGE,
            target: member.user,
            moderator: interaction.user,
            reason,
            dmed,
            extra: clean ? ["**Messages** last 24 hours deleted"] : []
        }));
    }
});
