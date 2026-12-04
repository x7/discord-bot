import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { keyPermissions } from "../../utils/permissions.js";
import { compact, yesNo } from "../../utils/text.js";
import { fullDate } from "../../utils/time.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("roleinfo")
        .setDescription("Show info about a role")
        .setContexts(InteractionContextType.Guild)
        .addRoleOption(opt => opt
            .setName("role")
            .setDescription("The role")
            .setRequired(true)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const role = interaction.options.getRole("role", true);
        const perms = keyPermissions(role.permissions);

        await interaction.reply(cardMessage({
            title: role.name,
            body: compact([
                `**Role** ${role}`,
                `**ID** \`${role.id}\``,
                `**Color** ${role.color ? `\`${role.hexColor}\`` : "default"}`,
                `**Position** ${role.position} of ${interaction.guild.roles.cache.size - 1}`,
                `**Created** ${fullDate(role.createdTimestamp)}`,
                "",
                `**Mentionable** ${yesNo(role.mentionable)}`,
                `**Shown separately** ${yesNo(role.hoist)}`,
                role.managed ? "**Managed** by a bot or integration" : null,
                perms ? `**Key permissions** ${perms}` : null
            ]),
            color: role.color || undefined,
            thumbnail: role.iconURL({ size: 256 }) ?? undefined
        }));
    }
});
