import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { randInt } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("roll")
        .setDescription("Roll a die")
        .addIntegerOption(opt => opt
            .setName("sides")
            .setDescription("How many sides, defaults to 6")
            .setMinValue(2)
            .setMaxValue(1000)),
    cooldown: 2,

    async execute(interaction) {
        const sides = interaction.options.getInteger("sides") ?? 6;
        const pending = `🎲 *rolling a d${sides}...*`;

        await reveal(interaction, pending, `${pending} and it lands on **${randInt(1, sides)}**`);
    }
});
