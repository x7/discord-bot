import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { shuffle } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";
import { resultColor } from "./blackjack.js";
import { outcome, payout } from "./casino.js";

export const TILES = 20;
const COLS = 5;

export interface Mines {
    guildId: string;
    userId: string;
    bet: number;
    mines: Set<number>;
    revealed: Set<number>;
}

export const minesGames = new SessionStore<Mines>(5 * 60_000);

export function placeMines(count: number) {
    return new Set(shuffle([...Array(TILES).keys()]).slice(0, count));
}

export function minesMultiplier(mineCount: number, safePicks: number) {
    let mult = 1;

    for(let i = 0; i < safePicks; i++) {
        mult *= (TILES - i) / (TILES - mineCount - i);
    }

    return Math.floor(mult * 0.97 * 100) / 100;
}

function tile(game: Mines, key: string, idx: number, over: boolean) {
    const open = game.revealed.has(idx);
    const isMine = game.mines.has(idx);
    const button = new ButtonBuilder().setCustomId(customId("mines", key, idx)).setDisabled(open || over);

    if(open || (over && isMine)) {
        return button.setEmoji(isMine ? "💣" : "💎").setStyle(isMine ? ButtonStyle.Danger : ButtonStyle.Success);
    }

    return button.setLabel("​").setStyle(ButtonStyle.Secondary);
}

export function minesCard(game: Mines, key: string, end?: { won: number; total: number }) {
    const mult = minesMultiplier(game.mines.size, game.revealed.size);
    const grid = [];

    for(let row = 0; row < TILES / COLS; row++) {
        grid.push(Array.from({ length: COLS }, (_, col) => tile(game, key, row * COLS + col, Boolean(end))));
    }

    const cash = new ButtonBuilder()
        .setCustomId(customId("mines", key, "cash"))
        .setLabel(`Cash out ${Math.floor(game.bet * mult).toLocaleString("en-US")}`)
        .setStyle(ButtonStyle.Success)
        .setDisabled(Boolean(end) || game.revealed.size === 0);

    return card({
        title: `💣 Mines  ·  ${game.mines.size} mines`,
        color: end ? resultColor(game.bet, end.won) : undefined,
        body: end ? outcome(game.guildId, game.bet, end.won, end.total) : `**Multiplier** ${mult.toFixed(2)}x  ·  next gem ${minesMultiplier(game.mines.size, game.revealed.size + 1).toFixed(2)}x`,
        rows: [...grid, [cash]]
    });
}

export function endMines(game: Mines, key: string, won: number) {
    minesGames.end(key);

    return minesCard(game, key, { won, total: payout(game.guildId, game.userId, won) });
}

export function revealTile(game: Mines, key: string, idx: number) {
    if(game.mines.has(idx)) {
        game.revealed.add(idx);
        return endMines(game, key, 0);
    }

    game.revealed.add(idx);

    if(game.revealed.size === TILES - game.mines.size) {
        return endMines(game, key, Math.floor(game.bet * minesMultiplier(game.mines.size, game.revealed.size)));
    }

    return minesCard(game, key);
}
