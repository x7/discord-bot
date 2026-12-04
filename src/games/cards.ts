import { shuffle } from "../utils/random.js";

export interface Card {
    rank: number;
    suit: string;
}

const suits = ["♠", "♥", "♦", "♣"];
const faces: Record<number, string> = { 1: "A", 11: "J", 12: "Q", 13: "K" };

export function newDeck() {
    const deck: Card[] = [];

    for(const suit of suits) {
        for(let rank = 1; rank <= 13; rank++) {
            deck.push({ rank, suit });
        }
    }

    return shuffle(deck);
}

export const cardLabel = (card: Card) => `\`${faces[card.rank] ?? card.rank}${card.suit}\``;

export const handLabel = (hand: Card[]) => hand.map(cardLabel).join(" ");

export function handValue(hand: Card[]) {
    let total = 0;
    let aces = 0;

    for(const card of hand) {
        total += Math.min(card.rank, 10);
        aces += card.rank === 1 ? 1 : 0;
    }

    while(aces > 0 && total + 10 <= 21) {
        total += 10;
        aces--;
    }

    return total;
}
