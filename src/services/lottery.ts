import type { Client } from "discord.js";
import { addCoins, dueLotteries, Lottery, lotteryEntries, resetLottery } from "../db/economy.js";
import { cardMessage } from "../utils/card.js";
import { YELLOW } from "../utils/colors.js";
import { coins } from "../utils/economy.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

export const LOTTERY_EVERY = 7 * 86_400_000;
export const TICKET_PRICE = 100;

export function pickLotteryWinner(entries: { userId: string; count: number }[], roll = Math.random()) {
    const total = entries.reduce((sum, e) => sum + e.count, 0);
    let ticket = Math.floor(roll * total);

    for(const entry of entries) {
        ticket -= entry.count;

        if(ticket < 0) {
            return entry.userId;
        }
    }

    return null;
}

export async function drawLottery(client: Client, lottery: Lottery) {
    const entries = lotteryEntries(lottery.guildId);
    const winner = pickLotteryWinner(entries);

    resetLottery(lottery.guildId, new Date(Date.now() + LOTTERY_EVERY));

    if(winner) {
        addCoins(lottery.guildId, winner, lottery.pot);
    }

    const channel = await client.channels.fetch(lottery.channelId).catch(() => null);

    if(!channel?.isSendable()) {
        logger.warn(`Lottery channel ${lottery.channelId} is gone`);
        return;
    }

    const body = winner
        ? `<@${winner}> won the pot of ${coins(lottery.guildId, lottery.pot)} out of ${entries.length} players!`
        : "Nobody bought a ticket this week.";

    await channel.send({ ...cardMessage({ title: "🎟️ Lottery draw", color: YELLOW, body, footer: "Next draw in 7 days, buy tickets with /lottery buy" }), allowedMentions: { users: winner ? [winner] : [] } });
}

export async function drawDueLotteries(client: Client) {
    for(const lottery of dueLotteries(new Date()).filter(l => ownsGuild(client, l.guildId))) {
        await drawLottery(client, lottery);
    }
}
