import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { pick } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("coinflip")
        .setDescription("Flip a coin"),
    cooldown: 2,

    async execute(interaction) {
        const side = pick(["Heads", "Tails"]);
        const pending = "🪙 *flipping coin...*";

        await reveal(interaction, pending, `${pending} and it lands on **${side}**`);
    }
});
