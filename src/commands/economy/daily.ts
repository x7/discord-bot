import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { getBalance, setBalance } from "../../db/economy.js";
import { defineCommand } from "../../types.js";
import { claimReward, ClaimContext, coins } from "../../utils/economy.js";

const DAY = 86_400_000;
const BASE = 250;
const PER_DAY = 25;
const MAX_BONUS_DAYS = 10;

export function dailyReward({ guildId, userId, last }: ClaimContext) {
    const keptStreak = last && Date.now() - last.getTime() < DAY * 2;
    const streak = keptStreak ? getBalance(guildId, userId).streak + 1 : 1;
    const amount = BASE + Math.min(streak - 1, MAX_BONUS_DAYS) * PER_DAY;

    setBalance(guildId, userId, { streak });

    const bonus = streak > 1 ? `\n🔥 **${streak} day streak**, that's ${coins(guildId, amount - BASE)} extra` : "\n-# Come back tomorrow to start a streak";

    return { amount, text: `You claimed ${coins(guildId, amount)}.${bonus}` };
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("daily")
        .setDescription("Claim your daily coins, more if you keep a streak")
        .setContexts(InteractionContextType.Guild),
    cooldown: 3,

    execute: interaction => claimReward(interaction, { action: "daily", cooldown: DAY, title: "Daily reward", run: dailyReward })
});
