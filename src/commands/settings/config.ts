import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { asMessage } from "../../utils/card.js";
import { configCard } from "../../views/config.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("config")
        .setDescription("Change the bot's settings for this server")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await interaction.reply(asMessage(configCard(interaction.guild), true));
    }
});
