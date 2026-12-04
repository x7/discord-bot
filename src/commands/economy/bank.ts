import { InteractionContextType, SlashCommandBuilder, SlashCommandStringOption } from "discord.js";
import { addCoins, deposit, getBalance, withdraw } from "../../db/economy.js";
import { addXp, getLevelRow } from "../../db/levels.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { coins } from "../../utils/economy.js";
import { GuildInteraction } from "../../utils/moderation.js";

export const COINS_PER_XP = 5;
export const XP_SELL_RATE = 2;

function amountOf(interaction: GuildInteraction, max: number) {
    const raw = interaction.options.getString("amount", true).trim().toLowerCase();

    if(raw === "all" || raw === "max") {
        return max;
    }

    const n = Number(raw.replace(/[,_]/g, ""));

    return Number.isInteger(n) && n > 0 ? n : null;
}

async function moveMoney(interaction: GuildInteraction, dir: "deposit" | "withdraw") {
    const balance = getBalance(interaction.guildId, interaction.user.id);
    const amount = amountOf(interaction, dir === "deposit" ? balance.coins : balance.bank);

    if(!amount) {
        await replyNotice(interaction, "Give a whole number, or `all`.");
        return;
    }

    const result = (dir === "deposit" ? deposit : withdraw)(interaction.guildId, interaction.user.id, amount);

    if(!result) {
        await replyNotice(interaction, `You don't have ${coins(interaction.guildId, amount)} in your ${dir === "deposit" ? "wallet" : "bank"}.`);
        return;
    }

    await interaction.reply(cardMessage({
        title: dir === "deposit" ? "Deposited" : "Withdrew",
        color: GREEN,
        body: [`**Moved** ${coins(interaction.guildId, amount)}`, `**Wallet** ${coins(interaction.guildId, result.coins)}`, `**Bank** ${coins(interaction.guildId, result.bank)}`],
        footer: "Money in the bank can't be stolen with /rob"
    }));
}

async function buyXp(interaction: GuildInteraction) {
    const wallet = getBalance(interaction.guildId, interaction.user.id).coins;
    const amount = amountOf(interaction, Math.floor(wallet / COINS_PER_XP));

    if(!amount || amount * COINS_PER_XP > wallet) {
        await replyNotice(interaction, `XP costs ${COINS_PER_XP} coins each, you can afford ${Math.floor(wallet / COINS_PER_XP)}.`);
        return;
    }

    addCoins(interaction.guildId, interaction.user.id, -amount * COINS_PER_XP);
    addXp(interaction.guildId, interaction.user.id, amount, false);

    await interaction.reply(cardMessage({ title: "XP bought", color: GREEN, body: `You traded ${coins(interaction.guildId, amount * COINS_PER_XP)} for **${amount} XP**.` }));
}

async function sellXp(interaction: GuildInteraction) {
    const xp = getLevelRow(interaction.guildId, interaction.user.id)?.xp ?? 0;
    const amount = amountOf(interaction, xp);

    if(!amount || amount > xp) {
        await replyNotice(interaction, `You only have ${xp} XP.`);
        return;
    }

    addXp(interaction.guildId, interaction.user.id, -amount, false);
    addCoins(interaction.guildId, interaction.user.id, amount * XP_SELL_RATE);

    await interaction.reply(cardMessage({ title: "XP sold", color: GREEN, body: `You traded **${amount} XP** for ${coins(interaction.guildId, amount * XP_SELL_RATE)}.\n-# Your level might have dropped` }));
}

const actions = {
    deposit: (i: GuildInteraction) => moveMoney(i, "deposit"),
    withdraw: (i: GuildInteraction) => moveMoney(i, "withdraw"),
    buyxp: buyXp,
    sellxp: sellXp
};

const amountOption = (desc: string) => (opt: SlashCommandStringOption) => opt.setName("amount").setDescription(desc).setRequired(true);

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("bank")
        .setDescription("Keep your coins safe, or trade them for XP")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("deposit").setDescription("Move coins from your wallet to the bank").addStringOption(amountOption("How much, or all")))
        .addSubcommand(sub => sub.setName("withdraw").setDescription("Move coins from the bank to your wallet").addStringOption(amountOption("How much, or all")))
        .addSubcommand(sub => sub.setName("buyxp").setDescription(`Buy XP, ${COINS_PER_XP} coins each`).addStringOption(amountOption("How much XP, or max")))
        .addSubcommand(sub => sub.setName("sellxp").setDescription(`Sell XP for ${XP_SELL_RATE} coins each`).addStringOption(amountOption("How much XP, or all"))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
