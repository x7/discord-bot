import { StringSelectMenuBuilder } from "discord.js";
import { card } from "../utils/card.js";
import { GREEN, RED } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { pick } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";
import { hangmanWords } from "./words.js";

export const MAX_WRONG = 6;

export interface Hangman {
    word: string;
    guessed: Set<string>;
    starter: string;
}

export const hangmanGames = new SessionStore<Hangman>(15 * 60_000);

const stages = ["", "😐", "😐 👕", "😐 👕 👖", "😟 👕 👖 👟", "😨 👕 👖 👟👟", "💀"];

export const newHangman = (starter: string): Hangman => ({ word: pick(hangmanWords), guessed: new Set(), starter });

export const wrongGuesses = (game: Hangman) => [...game.guessed].filter(l => !game.word.includes(l));

export const masked = (game: Hangman) => [...game.word].map(l => game.guessed.has(l) ? l.toUpperCase() : "＿").join(" ");

export const isSolved = (game: Hangman) => [...game.word].every(l => game.guessed.has(l));

const letterMenu = (key: string, letters: string[], game: Hangman, label: string) => new StringSelectMenuBuilder()
    .setCustomId(customId("hm", key, label))
    .setPlaceholder(`Guess a letter ${label}`)
    .addOptions(letters.filter(l => !game.guessed.has(l)).map(l => ({ label: l.toUpperCase(), value: l })));

function endColor(won: boolean, lost: boolean) {
    if(won) {
        return GREEN;
    }

    return lost ? RED : undefined;
}

function endText(won: boolean, lost: boolean) {
    if(won) {
        return "🎉 Solved!";
    }

    return lost ? "💀 Out of guesses." : "";
}

export function hangmanCard(game: Hangman, key: string) {
    const wrong = wrongGuesses(game);
    const lost = wrong.length >= MAX_WRONG;
    const won = isSolved(game);
    const first = "abcdefghijklm".split("").filter(l => !game.guessed.has(l));
    const second = "nopqrstuvwxyz".split("").filter(l => !game.guessed.has(l));
    const rows = lost || won ? [] : [first.length ? [letterMenu(key, first, game, "A to M")] : [], second.length ? [letterMenu(key, second, game, "N to Z")] : []].filter(r => r.length);

    return card({
        title: "Hangman",
        color: endColor(won, lost),
        body: [
            `## ${lost ? game.word.toUpperCase().split("").join(" ") : masked(game)}`,
            `${stages[wrong.length]}  ${"❤️".repeat(MAX_WRONG - wrong.length)}`,
            wrong.length ? `**Misses** ${wrong.map(l => l.toUpperCase()).join(" ")}` : "Anyone can guess.",
            endText(won, lost)
        ].filter(Boolean),
        rows
    });
}
