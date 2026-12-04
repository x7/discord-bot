import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { pick } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

const moves = {
    rock: { emoji: "🪨", beats: "scissors" },
    paper: { emoji: "📄", beats: "rock" },
    scissors: { emoji: "✂️", beats: "paper" }
};

type Move = keyof typeof moves;

function outcome(player: Move, bot: Move) {
    if(player === bot) {
        return "It's a tie.";
    }

    return moves[player].beats === bot ? "You win!" : "I win!";
}

const show = (move: Move) => `${moves[move].emoji} **${move}**`;

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("rps")
        .setDescription("Play rock paper scissors against the bot")
        .addStringOption(opt => opt
            .setName("choice")
            .setDescription("Your move")
            .setRequired(true)
            .addChoices(...Object.keys(moves).map(move => ({ name: move, value: move })))),
    cooldown: 2,

    async execute(interaction) {
        const player = interaction.options.getString("choice", true) as Move;
        const bot = pick(Object.keys(moves) as Move[]);
        const pending = "✊ *rock, paper, scissors, shoot...*";

        await reveal(interaction, pending, `${pending} you threw ${show(player)}, I threw ${show(bot)}. **${outcome(player, bot)}**`);
    }
});
