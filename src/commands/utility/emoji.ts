import { parseEmoji, SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { imageMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("emoji")
        .setDescription("Show a custom emoji full size")
        .addStringOption(opt => opt
            .setName("emoji")
            .setDescription("The custom emoji")
            .setRequired(true)),
    cooldown: 3,

    async execute(interaction) {
        const emoji = parseEmoji(interaction.options.getString("emoji", true).trim());

        if(!emoji?.id) {
            await replyNotice(interaction, "That only works with custom emojis, not regular ones.");
            return;
        }

        const url = (size: number) => interaction.client.rest.cdn.emoji(emoji.id!, { extension: emoji.animated ? "gif" : "png", size });

        await interaction.reply(imageMessage(`:${emoji.name}:`, url(512), url(4096)));
    }
});
