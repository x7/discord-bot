import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { pictures } from "../../services/fun.js";
import { defineCommand } from "../../types.js";
import { imageMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("image")
        .setDescription("Get a random picture")
        .addStringOption(opt => opt
            .setName("kind")
            .setDescription("What kind")
            .setRequired(true)
            .addChoices(...Object.keys(pictures).map(k => ({ name: k, value: k })))),
    cooldown: 3,

    async execute(interaction) {
        await interaction.deferReply();

        const pic = await pictures[interaction.options.getString("kind", true)]().catch(() => null);

        if(!pic) {
            await replyNotice(interaction, "The picture site didn't answer, try again in a moment.");
            return;
        }

        await interaction.editReply(imageMessage(pic.title, pic.image, pic.source));
    }
});
