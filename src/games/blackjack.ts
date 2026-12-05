import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { GREEN, GREY, RED } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { SessionStore } from "../utils/sessions.js";
import { Card, handLabel, handValue, newDeck } from "./cards.js";
import { outcome, payout } from "./casino.js";

export interface Blackjack {
    guildId: string;
    userId: string;
    bet: number;
    deck: Card[];
    player: Card[];
    dealer: Card[];
}

export const blackjackGames = new SessionStore<Blackjack>(5 * 60_000);

export function dealBlackjack(guildId: string, userId: string, bet: number): Blackjack {
    const deck = newDeck();

    return { guildId, userId, bet, deck, player: [deck.pop()!, deck.pop()!], dealer: [deck.pop()!, deck.pop()!] };
}

export function dealerPlays(game: Blackjack) {
    while(handValue(game.dealer) < 17) {
        game.dealer.push(game.deck.pop()!);
    }
}

export function settleBlackjack(game: Blackjack) {
    const player = handValue(game.player);
    const dealer = handValue(game.dealer);
    const natural = player === 21 && game.player.length === 2;
    const dealerNatural = dealer === 21 && game.dealer.length === 2;

    if(player > 21) {
        return { won: 0, text: "Bust!" };
    }

    if(natural && !dealerNatural) {
        return { won: Math.floor(game.bet * 2.5), text: "Blackjack!" };
    }

    if(dealerNatural && !natural) {
        return { won: 0, text: "Dealer has blackjack." };
    }

    if(dealer > 21 || player > dealer) {
        return { won: game.bet * 2, text: dealer > 21 ? "Dealer busts!" : "You beat the dealer!" };
    }

    if(player === dealer) {
        return { won: game.bet, text: "Push." };
    }

    return { won: 0, text: "Dealer wins." };
}

export function resultColor(bet: number, won: number) {
    if(won > bet) {
        return GREEN;
    }

    return won === bet ? GREY : RED;
}

const button = (key: string, action: string, label: string, style: ButtonStyle, disabled = false) => new ButtonBuilder()
    .setCustomId(customId("bj", key, action))
    .setLabel(label)
    .setStyle(style)
    .setDisabled(disabled);

export function blackjackCard(game: Blackjack, key: string, result?: { won: number; text: string; total: number }) {
    const dealerShown = result ? handLabel(game.dealer) : `${handLabel(game.dealer.slice(0, 1))} \`??\``;
    const dealerValue = result ? handValue(game.dealer) : "?";
    const color = result ? resultColor(game.bet, result.won) : undefined;

    return card({
        title: "🃏 Blackjack",
        color,
        body: [
            `**Your hand** ${handLabel(game.player)}  (${handValue(game.player)})`,
            `**Dealer** ${dealerShown}  (${dealerValue})`,
            "",
            result ? `**${result.text}** ${outcome(game.guildId, game.bet, result.won, result.total)}` : `-# Bet ${game.bet.toLocaleString("en-US")}`
        ],
        rows: result ? [] : [[
            button(key, "hit", "Hit", ButtonStyle.Primary),
            button(key, "stand", "Stand", ButtonStyle.Secondary),
            button(key, "double", "Double down", ButtonStyle.Secondary, game.player.length > 2)
        ]]
    });
}

export function finishBlackjack(game: Blackjack, key: string) {
    blackjackGames.end(key);

    if(handValue(game.player) <= 21) {
        dealerPlays(game);
    }

    const result = settleBlackjack(game);
    const total = payout(game.guildId, game.userId, result.won);

    return blackjackCard(game, key, { ...result, total });
}
