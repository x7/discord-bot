import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { triviaBoard, triviaStatsFor } from "../../db/social.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { asMessage, cardMessage } from "../../utils/card.js";
import { logger } from "../../utils/logger.js";
import { placeLabel } from "../../utils/text.js";
import { fetchQuestion, TriviaError, triviaCard, triviaCategories } from "../../views/trivia.js";

async function getQuestion(difficulty: string | null, category: number | null) {
    try {
        return await fetchQuestion(difficulty, category);
    } catch(err) {
        if(err instanceof TriviaError) {
            return err.message;
        }

        logger.warn("Trivia fetch failed:", (err as Error).message);

        return "Couldn't get a question right now, try again in a bit.";
    }
}

async function play(interaction: ChatInputCommandInteraction) {
    const question = await getQuestion(interaction.options.getString("difficulty"), interaction.options.getInteger("category"));

    if(typeof question === "string") {
        await replyNotice(interaction, question);
        return;
    }

    await interaction.reply(asMessage(triviaCard(question)));
}

export const ratio = (correct: number, wrong: number) => correct + wrong ? Math.round(correct / (correct + wrong) * 100) : 0;

async function leaderboard(interaction: ChatInputCommandInteraction) {
    if(!interaction.guildId) {
        await replyNotice(interaction, "The trivia leaderboard is per server, run this in one.");
        return;
    }

    const rows = triviaBoard(interaction.guildId, 10);
    const lines = rows.map((r, idx) => `${placeLabel(idx)} <@${r.userId}>  **${r.correct}** right  ·  ${ratio(r.correct, r.wrong)}%`);
    const mine = triviaStatsFor(interaction.guildId, interaction.user.id);

    await interaction.reply(cardMessage({
        title: "Trivia leaderboard",
        body: lines.join("\n") || "Nobody answered a question yet.",
        footer: mine ? `You: ${mine.correct} right, ${mine.wrong} wrong` : undefined
    }));
}

const actions: Record<string, (i: ChatInputCommandInteraction) => Promise<void>> = { play, leaderboard };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("trivia")
        .setDescription("Trivia questions and the server leaderboard")
        .addSubcommand(sub => sub
            .setName("play")
            .setDescription("Answer a random trivia question")
            .addStringOption(opt => opt
                .setName("difficulty")
                .setDescription("How hard, defaults to any")
                .addChoices({ name: "easy", value: "easy" }, { name: "medium", value: "medium" }, { name: "hard", value: "hard" }))
            .addIntegerOption(opt => opt
                .setName("category")
                .setDescription("Topic, defaults to any")
                .addChoices(...Object.entries(triviaCategories).map(([name, value]) => ({ name, value })))))
        .addSubcommand(sub => sub.setName("leaderboard").setDescription("Who answered the most questions right")),
    cooldown: 5,

    async execute(interaction) {
        await actions[interaction.options.getSubcommand()](interaction);
    }
});
