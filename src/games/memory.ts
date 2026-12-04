import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { GREEN } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { shuffle } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";

const FACES = ["🍕", "🐸", "🚀", "🎸", "🌵", "🍩", "👾", "🦊"];

export interface Memory {
    tiles: string[];
    matched: Set<number>;
    open: number[];
    moves: number;
    player: string;
    started: number;
}

export const memoryGames = new SessionStore<Memory>(10 * 60_000);

export const newMemory = (player: string): Memory => ({ tiles: shuffle([...FACES, ...FACES]), matched: new Set(), open: [], moves: 0, player, started: Date.now() });

export const isCleared = (game: Memory) => game.matched.size === game.tiles.length;

export function flip(game: Memory, idx: number) {
    if(game.open.length === 2) {
        game.open = [];
    }

    if(game.matched.has(idx) || game.open.includes(idx)) {
        return;
    }

    game.open.push(idx);

    if(game.open.length < 2) {
        return;
    }

    game.moves++;
    const [a, b] = game.open;

    if(game.tiles[a] === game.tiles[b]) {
        game.matched.add(a).add(b);
        game.open = [];
    }
}

function tile(game: Memory, key: string, idx: number) {
    const shown = game.matched.has(idx) || game.open.includes(idx);
    const button = new ButtonBuilder()
        .setCustomId(customId("mem", key, idx))
        .setStyle(game.matched.has(idx) ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(game.matched.has(idx) || isCleared(game));

    if(shown) {
        return button.setEmoji(game.tiles[idx]);
    }

    return button.setLabel("‎");
}

export function memoryCard(game: Memory, key: string) {
    const buttons = game.tiles.map((_, idx) => tile(game, key, idx));
    const done = isCleared(game);
    const seconds = Math.round((Date.now() - game.started) / 1000);

    return card({
        title: "Memory",
        color: done ? GREEN : undefined,
        body: done ? `🎉 Cleared in **${game.moves}** moves and ${seconds}s.` : `<@${game.player}>, find all 8 pairs. Moves: ${game.moves}`,
        rows: [0, 4, 8, 12].map(start => buttons.slice(start, start + 4))
    });
}
