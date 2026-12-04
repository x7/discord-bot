import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { userWarnings } from "../../db/warnings.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN, YELLOW } from "../../utils/colors.js";
import { timestamp } from "../../utils/time.js";

const SHOWN = 10;

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("warnings")
        .setDescription("See someone's warnings")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose warnings")
            .setRequired(true)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const user = interaction.options.getUser("user", true);
        const list = userWarnings(interaction.guildId, user.id);

        if(!list.length) {
            await interaction.reply(cardMessage({ title: `${user.displayName}'s warnings`, body: `${user} has no warnings.`, color: GREEN }, true));
            return;
        }

        const lines = list.slice(0, SHOWN).map(w => `**#${w.id}** ${w.reason}\n-# by <@${w.moderatorId}> ${timestamp(w.createdAt.getTime())}`);
        const more = list.length > SHOWN ? `, showing the latest ${SHOWN}` : "";

        await interaction.reply(cardMessage({
            title: `${user.displayName}'s warnings`,
            body: lines.join("\n"),
            color: YELLOW,
            thumbnail: user.displayAvatarURL({ size: 128 }),
            footer: `${list.length} total${more}`
        }, true));
    }
});
