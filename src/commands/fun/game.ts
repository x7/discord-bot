import { AttachmentBuilder, ChatInputCommandInteraction, MessageFlags, SlashCommandBuilder, SlashCommandSubcommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { battleshipCard, battleshipGames, newBattleship } from "../../games/battleship.js";
import { connect4Card, connect4Games, emptyBoard } from "../../games/connect4.js";
import { hangmanCard, hangmanGames, newHangman } from "../../games/hangman.js";
import { memoryCard, memoryGames, newMemory } from "../../games/memory.js";
import { minesweeperText } from "../../games/minesweeper.js";
import { accuracy, normalize, wpm } from "../../games/typerace.js";
import { typeraceSentences } from "../../games/words.js";
import { newWordle, wordleCard, wordleGames } from "../../games/wordle.js";
import { defineCommand } from "../../types.js";
import { asMessage, card, cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { opponentProblem } from "../../utils/opponents.js";
import { pick } from "../../utils/random.js";
import { EMPTY_BOARD, gameCard } from "../../views/tictactoe.js";
import { typeraceImage } from "../../views/typerace.js";

type Run = (interaction: ChatInputCommandInteraction) => Promise<unknown>;

async function versus(interaction: ChatInputCommandInteraction, start: (opponentId: string) => ReturnType<typeof asMessage>) {
    const bot = interaction.client.user;
    const opponent = interaction.options.getUser("opponent") ?? bot;
    const problem = opponentProblem(interaction.user, opponent, bot.id);

    if(problem) {
        await replyNotice(interaction, problem);
        return;
    }

    await interaction.reply({ ...start(opponent.id), allowedMentions: { users: opponent.bot ? [] : [opponent.id] } });
}

function connect4(interaction: ChatInputCommandInteraction) {
    return versus(interaction, opponentId => {
        const game = { board: emptyBoard(), players: [interaction.user.id, opponentId] as [string, string], turn: 0 as const, winner: null, vsBot: opponentId === interaction.client.user.id };
        const key = connect4Games.create(game);

        return asMessage(connect4Card(game, key));
    });
}

const tictactoe = (interaction: ChatInputCommandInteraction) => versus(interaction, opponentId => asMessage(gameCard({ board: EMPTY_BOARD, x: interaction.user.id, o: opponentId })));

const solo = <T>(store: { create: (g: T) => string }, make: (userId: string) => T, view: (g: T, key: string) => ReturnType<typeof card>) => async (interaction: ChatInputCommandInteraction) => {
    const game = make(interaction.user.id);

    await interaction.reply(asMessage(view(game, store.create(game))));
};

async function minesweeper(interaction: ChatInputCommandInteraction) {
    const mines = interaction.options.getInteger("mines") ?? 10;

    await interaction.reply(cardMessage({ title: `Minesweeper · ${mines} mines`, body: minesweeperText(8, mines), footer: "Click the spoilers to dig" }));
}

async function typerace(interaction: ChatInputCommandInteraction) {
    if(!interaction.channel?.isSendable()) {
        await replyNotice(interaction, "I can't watch messages here.");
        return;
    }

    const sentence = pick(typeraceSentences);
    const file = new AttachmentBuilder(typeraceImage(sentence), { name: "race.png", description: "The sentence to type" });
    const container = card({ title: "Type race", body: "First to type the sentence wins. You have 60 seconds." }).addMediaGalleryComponents(g => g.addItems(i => i.setURL("attachment://race.png")));

    await interaction.reply({ components: [container], files: [file], flags: MessageFlags.IsComponentsV2 });

    const started = Date.now();
    const target = normalize(sentence);
    const winner = await interaction.channel.awaitMessages({ filter: m => !m.author.bot && normalize(m.content) === target, max: 1, time: 60_000 });
    const msg = winner.first();

    if(!msg) {
        await interaction.followUp(cardMessage({ title: "Type race", body: "Nobody finished in time." }));
        return;
    }

    const elapsed = msg.createdTimestamp - started;

    await msg.reply(cardMessage({ title: "Type race", color: GREEN, body: `🏁 ${msg.author} wins with **${wpm(sentence, elapsed)} WPM**, ${accuracy(msg.content, sentence)}% accuracy in ${(elapsed / 1000).toFixed(1)}s.` }));
}

const games: Record<string, Run> = {
    tictactoe,
    connect4,
    hangman: solo(hangmanGames, newHangman, hangmanCard),
    wordle: solo(wordleGames, newWordle, wordleCard),
    memory: solo(memoryGames, newMemory, memoryCard),
    battleship: solo(battleshipGames, newBattleship, battleshipCard),
    minesweeper,
    typerace
};

const withOpponent = (name: string, description: string) => (sub: SlashCommandSubcommandBuilder) => sub
    .setName(name)
    .setDescription(description)
    .addUserOption(opt => opt.setName("opponent").setDescription("Who to play, leave empty to play the bot"));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("game")
        .setDescription("Play a minigame")
        .addSubcommand(withOpponent("tictactoe", "Tic tac toe"))
        .addSubcommand(withOpponent("connect4", "Connect four in a row"))
        .addSubcommand(sub => sub.setName("hangman").setDescription("Guess the word before the man is done for"))
        .addSubcommand(sub => sub.setName("wordle").setDescription("Guess the five letter word in six tries"))
        .addSubcommand(sub => sub.setName("memory").setDescription("Flip tiles and match all the pairs"))
        .addSubcommand(sub => sub.setName("battleship").setDescription("Sink the bot's fleet before it sinks yours"))
        .addSubcommand(sub => sub
            .setName("minesweeper")
            .setDescription("Classic minesweeper with spoiler tags")
            .addIntegerOption(opt => opt.setName("mines").setDescription("How many mines, default 10").setMinValue(3).setMaxValue(25)))
        .addSubcommand(sub => sub.setName("typerace").setDescription("Race the channel to type a sentence")),
    cooldown: 5,

    async execute(interaction) {
        await games[interaction.options.getSubcommand()](interaction);
    }
});
