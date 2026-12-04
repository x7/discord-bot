import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { clearWarnings, removeWarning, userWarnings } from "../../db/warnings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { GREEN } from "../../utils/colors.js";
import { modCard, reasonOption } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("clearwarn")
        .setDescription("Remove one or all of someone's warnings")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose warnings")
            .setRequired(true))
        .addIntegerOption(opt => opt
            .setName("warning")
            .setDescription("Which warning, leave empty to clear all of them")
            .setAutocomplete(true))
        .addStringOption(reasonOption),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const user = interaction.options.getUser("user", true);
        const id = interaction.options.getInteger("warning");
        const removed = id ? removeWarning(interaction.guildId, user.id, id) : clearWarnings(interaction.guildId, user.id);

        if(!removed) {
            await replyNotice(interaction, id ? `${user} doesn't have a warning #${id}.` : `${user} has no warnings to clear.`);
            return;
        }

        await report(interaction, modCard({
            title: id ? `Warning #${id} removed` : "Warnings cleared",
            color: GREEN,
            target: user,
            moderator: interaction.user,
            reason: interaction.options.getString("reason"),
            extra: [`**Removed** ${removed}`]
        }));
    },

    async autocomplete(interaction) {
        const userId = interaction.options.get("user")?.value;

        if(!interaction.guildId || typeof userId !== "string") {
            await interaction.respond([]);
            return;
        }

        const typed = String(interaction.options.getFocused());
        const matches = userWarnings(interaction.guildId, userId)
            .filter(w => String(w.id).startsWith(typed) || w.reason.toLowerCase().includes(typed.toLowerCase()))
            .slice(0, 25);

        await interaction.respond(matches.map(w => ({ name: `#${w.id} ${w.reason}`.slice(0, 100), value: w.id })));
    }
});
