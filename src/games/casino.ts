import { ChatInputCommandInteraction, RepliableInteraction } from "discord.js";
import { addCoins, getBalance } from "../db/economy.js";
import { replyNotice } from "../handlers/interactions.js";
import { coins } from "../utils/economy.js";

export const MIN_BET = 10;
export const MAX_BET = 100_000;

export async function takeBet(interaction: ChatInputCommandInteraction<"cached">, bet: number) {
    const balance = getBalance(interaction.guildId, interaction.user.id).coins;

    if(bet > balance) {
        await replyNotice(interaction, `You only have ${coins(interaction.guildId, balance)}.`);
        return false;
    }

    addCoins(interaction.guildId, interaction.user.id, -bet);

    return true;
}

export const payout = (guildId: string, userId: string, amount: number) => addCoins(guildId, userId, amount);

export function outcome(guildId: string, bet: number, won: number, total: number) {
    const balance = `Balance ${coins(guildId, total)}`;

    if(won > bet) {
        return `You won ${coins(guildId, won - bet)}! ${balance}`;
    }

    if(won === bet) {
        return `You got your bet back. ${balance}`;
    }

    return `You lost ${coins(guildId, bet - won)}. ${balance}`;
}

export async function ownsGame(interaction: RepliableInteraction, userId: string) {
    if(interaction.user.id === userId) {
        return true;
    }

    await replyNotice(interaction, "This isn't your game, start your own one.");

    return false;
}

export async function gameGone(interaction: RepliableInteraction) {
    await replyNotice(interaction, "This game already ended or expired.");
}
