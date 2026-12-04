import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { pick } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

const answers = [
    "Yes.",
    "No.",
    "Definitely.",
    "Absolutely not.",
    "Without a doubt.",
    "Don't count on it.",
    "Most likely.",
    "Very doubtful.",
    "Ask again later.",
    "Signs point to yes.",
    "My sources say no.",
    "Better not tell you now.",
    "You already know the answer.",
    "Not a chance.",
    "It is certain.",
    "Outlook not so good."
];

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("8ball")
        .setDescription("Ask the magic 8ball a question")
        .addStringOption(opt => opt
            .setName("question")
            .setDescription("What do you want to know?")
            .setRequired(true)
            .setMaxLength(200)),
    cooldown: 3,

    async execute(interaction) {
        const question = interaction.options.getString("question", true);
        const answer = pick(answers);

        await reveal(interaction, `🎱 ${question} *shaking...*`, `🎱 ${question} **${answer}**`);
    }
});
