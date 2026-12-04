import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { weatherFor } from "../../services/weather.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("weather")
        .setDescription("Current weather and a short forecast")
        .addStringOption(opt => opt
            .setName("place")
            .setDescription("City or town")
            .setRequired(true)
            .setMaxLength(80)),
    cooldown: 4,

    async execute(interaction) {
        const place = interaction.options.getString("place", true);

        await interaction.deferReply();

        const report = await weatherFor(place);

        if(!report) {
            await replyNotice(interaction, `Couldn't find a place called **${place}**.`);
            return;
        }

        await interaction.editReply(cardMessage(report));
    }
});
