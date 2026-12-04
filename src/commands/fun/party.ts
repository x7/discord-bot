import { SlashCommandBuilder } from "discord.js";
import { dares, neverHaveIEver, truths, wouldYouRather } from "../../games/words.js";
import { defineCommand } from "../../types.js";
import { pick } from "../../utils/random.js";

const prompts: Record<string, () => string> = {
    truth: () => `🫣 **Truth:** ${pick(truths)}`,
    dare: () => `😈 **Dare:** ${pick(dares)}`,
    nhie: () => `🙊 ${pick(neverHaveIEver)}`,
    wyr: () => {
        const [a, b] = pick(wouldYouRather);

        return `🤔 Would you rather 🅰️ **${a}** or 🅱️ **${b}**?`;
    }
};

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("party")
        .setDescription("Party games for the chat")
        .addStringOption(opt => opt
            .setName("game")
            .setDescription("Which one")
            .setRequired(true)
            .addChoices(
                { name: "Truth", value: "truth" },
                { name: "Dare", value: "dare" },
                { name: "Would you rather", value: "wyr" },
                { name: "Never have I ever", value: "nhie" }
            )),
    cooldown: 3,

    async execute(interaction) {
        const game = interaction.options.getString("game", true);
        const res = await interaction.reply({ content: prompts[game](), allowedMentions: { parse: [] }, withResponse: true });
        const msg = res.resource?.message;

        if(game === "wyr") {
            await msg?.react("🅰️").catch(() => null);
            await msg?.react("🅱️").catch(() => null);
        }
    }
});
