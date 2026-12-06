import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { randInt } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";
import { resultColor } from "./blackjack.js";
import { cardLabel } from "./cards.js";
import { outcome, payout } from "./casino.js";

export interface HighLow {
    guildId: string;
    userId: string;
    bet: number;
    current: number;
    streak: number;
    multiplier: number;
}

export const highLowGames = new SessionStore<HighLow>(5 * 60_000);

const suits = ["♠", "♥", "♦", "♣"];

const show = (rank: number) => cardLabel({ rank, suit: suits[rank % 4] });

export const drawRank = () => randInt(1, 13);

export function odds(current: number, dir: "higher" | "lower") {
    const winning = dir === "higher" ? 13 - current : current - 1;

    return winning / 13;
}

export function guessPays(current: number, dir: "higher" | "lower") {
    const chance = odds(current, dir);

    return chance > 0 ? Math.round(0.97 / chance * 100) / 100 : 0;
}

const button = (key: string, action: string, label: string, style: ButtonStyle, disabled = false) => new ButtonBuilder()
    .setCustomId(customId("hl", key, action))
    .setLabel(label)
    .setStyle(style)
    .setDisabled(disabled);

export function highLowCard(game: HighLow, key: string, end?: { won: number; total: number; next?: number }) {
    const cash = Math.floor(game.bet * game.multiplier);
    const body = end
        ? [`Next card was ${end.next ? show(end.next) : "never drawn"}`, outcome(game.guildId, game.bet, end.won, end.total)]
        : [
            `**Card** ${show(game.current)}`,
            `**Streak** ${game.streak}  ·  **Multiplier** ${game.multiplier.toFixed(2)}x`,
            `-# Ties lose. Cash out now for ${cash.toLocaleString("en-US")}`
        ];

    return card({
        title: "Higher or lower",
        color: end ? resultColor(game.bet, end.won) : undefined,
        body,
        rows: end ? [] : [[
            button(key, "higher", `Higher (${guessPays(game.current, "higher")}x)`, ButtonStyle.Primary, game.current === 13),
            button(key, "lower", `Lower (${guessPays(game.current, "lower")}x)`, ButtonStyle.Primary, game.current === 1),
            button(key, "cash", "Cash out", ButtonStyle.Success, game.streak === 0)
        ]]
    });
}

export function guess(game: HighLow, key: string, dir: "higher" | "lower", next = drawRank()) {
    const right = dir === "higher" ? next > game.current : next < game.current;

    if(!right) {
        highLowGames.end(key);
        return highLowCard(game, key, { won: 0, total: payout(game.guildId, game.userId, 0), next });
    }

    game.multiplier = Math.round(game.multiplier * guessPays(game.current, dir) * 100) / 100;
    game.streak++;
    game.current = next;

    return highLowCard(game, key);
}

export function cashHighLow(game: HighLow, key: string) {
    highLowGames.end(key);

    const won = Math.floor(game.bet * game.multiplier);

    return highLowCard(game, key, { won, total: payout(game.guildId, game.userId, won) });
}
