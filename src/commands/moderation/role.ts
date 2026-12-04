import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, SlashCommandSubcommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { auditReason, fetchTarget, roleProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";

const actions = {
    add: { title: "Role added", joiner: "given to", already: "already has" },
    remove: { title: "Role removed", joiner: "taken from", already: "doesn't have" }
};

type Action = keyof typeof actions;

const subcommand = (name: Action, description: string) => (sub: SlashCommandSubcommandBuilder) => sub
    .setName(name)
    .setDescription(description)
    .addUserOption(opt => opt
        .setName("user")
        .setDescription("Who")
        .setRequired(true))
    .addRoleOption(opt => opt
        .setName("role")
        .setDescription("Which role")
        .setRequired(true));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("role")
        .setDescription("Give or take a role")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(subcommand("add", "Give someone a role"))
        .addSubcommand(subcommand("remove", "Take a role from someone")),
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

        const action = interaction.options.getSubcommand() as Action;
        const role = interaction.options.getRole("role", true);
        const has = member.roles.cache.has(role.id);
        const problem = roleProblem(interaction, role);

        if(problem) {
            await replyNotice(interaction, problem);
            return;
        }

        if(has === (action === "add")) {
            await replyNotice(interaction, `${member} ${actions[action].already} ${role}.`);
            return;
        }

        const reason = auditReason(interaction, null);
        await (action === "add" ? member.roles.add(role, reason) : member.roles.remove(role, reason));

        await report(interaction, {
            title: actions[action].title,
            color: role.color || undefined,
            body: [`${role} ${actions[action].joiner} ${member}`, `**By** ${interaction.user}`]
        });
    }
});
