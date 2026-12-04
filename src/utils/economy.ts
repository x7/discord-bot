import { ChatInputCommandInteraction, MessageFlags } from "discord.js";
import { addCoins, lastUsed, markUsed } from "../db/economy.js";
import { getSettings } from "../db/settings.js";
import { notInGuild } from "../handlers/interactions.js";
import { cardMessage } from "./card.js";
import { GREEN, RED } from "./colors.js";
import { timestamp } from "./time.js";

export const coins = (guildId: string, amount: number) => `${getSettings(guildId).currencyEmoji} **${amount.toLocaleString("en-US")}**`;

export const currencyName = (guildId: string) => getSettings(guildId).currencyName;

export interface ClaimContext {
    guildId: string;
    userId: string;
    last: Date | null;
}

export interface ClaimResult {
    amount: number;
    text: string;
    title?: string;
}

interface Claim {
    action: string;
    cooldown: number;
    title: string;
    run: (ctx: ClaimContext) => ClaimResult | string;
}

export function cooldownLeft(guildId: string, userId: string, action: string, cooldown: number) {
    const last = lastUsed(guildId, userId, action);
    const readyAt = (last?.getTime() ?? 0) + cooldown;

    return { last, readyAt: readyAt > Date.now() ? readyAt : 0 };
}

export async function claimReward(interaction: ChatInputCommandInteraction, claim: Claim) {
    if(!interaction.inCachedGuild()) {
        await notInGuild(interaction);
        return;
    }

    const { guildId, user } = interaction;
    const { last, readyAt } = cooldownLeft(guildId, user.id, claim.action, claim.cooldown);

    if(readyAt) {
        await interaction.reply({ content: `⏳ You can do that again ${timestamp(readyAt)}.`, flags: MessageFlags.Ephemeral });
        return;
    }

    const result = claim.run({ guildId, userId: user.id, last });

    if(typeof result === "string") {
        await interaction.reply({ content: result, flags: MessageFlags.Ephemeral });
        return;
    }

    markUsed(guildId, user.id, claim.action);
    const total = addCoins(guildId, user.id, result.amount);

    await interaction.reply(cardMessage({
        title: result.title ?? claim.title,
        color: result.amount >= 0 ? GREEN : RED,
        body: [result.text, `**Wallet** ${coins(guildId, total)}`]
    }));
}
