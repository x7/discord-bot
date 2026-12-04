import { setTimeout as wait } from "node:timers/promises";
import { ButtonBuilder, ButtonStyle, ChatInputCommandInteraction, MessageFlags } from "discord.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { SessionStore } from "../utils/sessions.js";
import { resultColor } from "./blackjack.js";
import { outcome, payout } from "./casino.js";

export interface Crash {
    guildId: string;
    userId: string;
    bet: number;
    crashAt: number;
    multiplier: number;
    cashedOut: boolean;
}

const TICK_MS = 1500;
const STEP = 1.2;

export const crashGames = new SessionStore<Crash>(5 * 60_000);

export function rollCrashPoint(random = Math.random()) {
    return Math.max(1, Math.floor(97 / (1 - random)) / 100);
}

const cashButton = (key: string, disabled: boolean) => new ButtonBuilder()
    .setCustomId(customId("crash", key))
    .setLabel("Cash out")
    .setEmoji("💰")
    .setStyle(ButtonStyle.Success)
    .setDisabled(disabled);

export function crashCard(game: Crash, key: string, end?: { won: number; total: number }) {
    const crashed = end && !game.cashedOut;
    const line = crashed ? `💥 Crashed at **${game.crashAt.toFixed(2)}x**` : `📈 **${game.multiplier.toFixed(2)}x**`;

    return card({
        title: "Crash",
        color: end ? resultColor(game.bet, end.won) : undefined,
        body: [
            line,
            end ? outcome(game.guildId, game.bet, end.won, end.total) : `Cash out before it crashes, you'd get **${Math.floor(game.bet * game.multiplier).toLocaleString("en-US")}** now`
        ],
        rows: [[cashButton(key, Boolean(end))]]
    });
}

export function cashOut(game: Crash, key: string) {
    crashGames.end(key);
    game.cashedOut = true;

    const won = Math.floor(game.bet * game.multiplier);

    return crashCard(game, key, { won, total: payout(game.guildId, game.userId, won) });
}

export async function runCrash(interaction: ChatInputCommandInteraction<"cached">, game: Crash) {
    const key = crashGames.create(game);

    await interaction.reply({ components: [crashCard(game, key)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });

    while(!game.cashedOut) {
        await wait(TICK_MS);

        if(game.cashedOut) {
            return;
        }

        const next = Math.round(game.multiplier * STEP * 100) / 100;

        if(next >= game.crashAt) {
            crashGames.end(key);
            await interaction.editReply({ components: [crashCard(game, key, { won: 0, total: payout(game.guildId, game.userId, 0) })] });
            return;
        }

        game.multiplier = next;
        await interaction.editReply({ components: [crashCard(game, key)] }).catch(() => null);
    }
}
