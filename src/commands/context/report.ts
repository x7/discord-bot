import { ActionRowBuilder, ApplicationCommandType, ContextMenuCommandBuilder, InteractionContextType, ModalBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { getSettings } from "../../db/settings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineContextMenu } from "../../types.js";
import { customId } from "../../utils/customId.js";

export default defineContextMenu({
    data: new ContextMenuCommandBuilder()
        .setName("Report message")
        .setType(ApplicationCommandType.Message)
        .setContexts(InteractionContextType.Guild),
    cooldown: 30,

    async execute(interaction) {
        if(!interaction.isMessageContextMenuCommand() || !interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        if(!getSettings(interaction.guildId).modLogChannelId) {
            await replyNotice(interaction, "This server hasn't set up a mod log yet, so reports have nowhere to go.");
            return;
        }

        const target = interaction.targetMessage;

        if(target.author.id === interaction.user.id || target.author.bot) {
            await replyNotice(interaction, target.author.bot ? "You can't report bot messages." : "You can't report your own message.");
            return;
        }

        const input = new TextInputBuilder()
            .setCustomId("text")
            .setLabel("What's wrong with it? (optional)")
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(500)
            .setRequired(false);

        await interaction.showModal(new ModalBuilder()
            .setCustomId(customId("report", "submit", target.channelId, target.id))
            .setTitle("Report message")
            .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
    }
});
