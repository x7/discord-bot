import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { getSuggestion, setStatus } from "../../db/suggestions.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { suggestionCard } from "../../services/suggestions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";

const pastTense = { approve: "approved", deny: "denied" } as const;

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("suggestion")
        .setDescription("Approve or deny a suggestion")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("action")
            .setDescription("What to do")
            .setRequired(true)
            .addChoices({ name: "Approve", value: "approve" }, { name: "Deny", value: "deny" }))
        .addIntegerOption(opt => opt.setName("id").setDescription("Suggestion number").setRequired(true).setMinValue(1))
        .addStringOption(opt => opt.setName("note").setDescription("A note shown on the suggestion").setMaxLength(500)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const id = interaction.options.getInteger("id", true);
        const suggestion = getSuggestion(id);

        if(!suggestion || suggestion.guildId !== interaction.guildId) {
            await replyNotice(interaction, `There's no suggestion #${id} here.`);
            return;
        }

        const status = pastTense[interaction.options.getString("action", true) as keyof typeof pastTense];

        setStatus(id, status, interaction.options.getString("note"));

        const channel = interaction.guild.channels.cache.get(suggestion.channelId);
        const message = channel?.isTextBased() && suggestion.messageId ? await channel.messages.fetch(suggestion.messageId).catch(() => null) : null;

        await message?.edit({ components: [suggestionCard(getSuggestion(id)!)] });

        await interaction.reply(cardMessage({
            title: `Suggestion #${id} ${status}`,
            color: GREEN,
            body: message ? `[Jump to it](${message.url})` : "Couldn't find the original message, it was probably deleted."
        }, true));
    }
});
