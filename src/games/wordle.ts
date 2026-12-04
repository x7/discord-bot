import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { card } from "../utils/card.js";
import { GREEN, RED } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { pick } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";
import { wordleWords } from "./words.js";

export const MAX_GUESSES = 6;

export interface Wordle {
    answer: string;
    guesses: string[];
    player: string;
}

export const wordleGames = new SessionStore<Wordle>(20 * 60_000);

export const newWordle = (player: string): Wordle => ({ answer: pick(wordleWords), guesses: [], player });

export function score(guess: string, answer: string) {
    const ret = Array<"hit" | "near" | "miss">(5).fill("miss");
    const left = [...answer];

    [...guess].forEach((letter, idx) => {
        if(answer[idx] === letter) {
            ret[idx] = "hit";
            left[idx] = "";
        }
    });

    [...guess].forEach((letter, idx) => {
        const at = left.indexOf(letter);

        if(ret[idx] === "miss" && at !== -1) {
            ret[idx] = "near";
            left[at] = "";
        }
    });

    return ret;
}

const squares = { hit: "🟩", near: "🟨", miss: "⬛" };

export const isWon = (game: Wordle) => game.guesses.at(-1) === game.answer;
export const isOver = (game: Wordle) => isWon(game) || game.guesses.length >= MAX_GUESSES;

function boardLines(game: Wordle) {
    const rows = game.guesses.map(g => `${score(g, game.answer).map(s => squares[s]).join("")}  \`${g.toUpperCase()}\``);
    const blanks = Array(MAX_GUESSES - game.guesses.length).fill("⬜⬜⬜⬜⬜");

    return [...rows, ...blanks].join("\n");
}

function verdict(game: Wordle) {
    if(isWon(game)) {
        return `🎉 Got it in ${game.guesses.length}/${MAX_GUESSES}!`;
    }

    if(isOver(game)) {
        return `The word was **${game.answer.toUpperCase()}**.`;
    }

    return `<@${game.player}>, ${MAX_GUESSES - game.guesses.length} guesses left.`;
}

function endColor(game: Wordle) {
    if(isWon(game)) {
        return GREEN;
    }

    return isOver(game) ? RED : undefined;
}

export function wordleCard(game: Wordle, key: string) {
    const guess = new ButtonBuilder().setCustomId(customId("wd", key)).setLabel("Guess").setStyle(ButtonStyle.Primary);

    return card({
        title: "Wordle",
        color: endColor(game),
        body: [boardLines(game), "", verdict(game)],
        rows: isOver(game) ? [] : [[guess]]
    });
}

export const wordleModal = (key: string) => new ModalBuilder()
    .setCustomId(customId("wdm", key))
    .setTitle("Your guess")
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(new TextInputBuilder()
        .setCustomId("word")
        .setLabel("Five letter word")
        .setStyle(TextInputStyle.Short)
        .setMinLength(5)
        .setMaxLength(5)
        .setRequired(true)));
