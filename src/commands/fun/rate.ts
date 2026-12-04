import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { hashPercent } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("rate")
        .setDescription("Rate anything out of 10")
        .addStringOption(opt => opt
            .setName("thing")
            .setDescription("What to rate")
            .setRequired(true)
            .setMaxLength(100)),
    cooldown: 2,

    async execute(interaction) {
        const thing = interaction.options.getString("thing", true).trim();
        const score = Math.round(hashPercent(`rate:${thing.toLowerCase()}`) / 10);
        const pending = `📊 *rating ${thing}...*`;

        await reveal(interaction, pending, `${pending} I'd give it a **${score}/10**`);
    }
});
