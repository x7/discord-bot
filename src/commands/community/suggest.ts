import { InteractionContextType, MessageFlags, SlashCommandBuilder } from "discord.js";
import { getSettings } from "../../db/settings.js";
import { createSuggestion, setSuggestionMessage } from "../../db/suggestions.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { suggestionCard } from "../../services/suggestions.js";
import { defineCommand } from "../../types.js";
import { asMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("suggest")
        .setDescription("Suggest something for the server")
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("idea")
            .setDescription("Your suggestion")
            .setRequired(true)
            .setMaxLength(1500)),
    cooldown: 60,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const { suggestionChannelId } = getSettings(interaction.guildId);
        const channel = suggestionChannelId ? interaction.guild.channels.cache.get(suggestionChannelId) : null;

        if(!channel?.isSendable()) {
            await replyNotice(interaction, "Suggestions aren't set up here yet. An admin can pick a channel in `/config` → Community.");
            return;
        }

        const suggestion = createSuggestion(interaction.guildId, channel.id, interaction.user.id, interaction.options.getString("idea", true));
        const sent = await channel.send(asMessage(suggestionCard(suggestion)));

        setSuggestionMessage(suggestion.id, sent.id);

        await interaction.reply({ content: `Posted your suggestion in ${channel}.`, flags: MessageFlags.Ephemeral });
    }
});
