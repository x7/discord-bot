import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { addCoins, addItem, getBalance, itemCount, markUsed } from "../../db/economy.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN, RED } from "../../utils/colors.js";
import { coins, cooldownLeft } from "../../utils/economy.js";
import { itemLabel } from "../../utils/items.js";
import { timestamp } from "../../utils/time.js";

const COOLDOWN = 30 * 60_000;
const MIN_TARGET = 100;
const MIN_ROBBER = 200;

export function robOutcome(victimWallet: number, roll = Math.random()) {
    if(roll >= 0.45) {
        return { stolen: 0 };
    }

    return { stolen: Math.max(1, Math.floor(victimWallet * (0.1 + roll / 2))) };
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("rob")
        .setDescription("Try to steal from someone's wallet")
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt.setName("user").setDescription("Who to rob").setRequired(true)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const g = interaction.guildId;
        const target = interaction.options.getUser("user", true);
        const { readyAt } = cooldownLeft(g, interaction.user.id, "rob", COOLDOWN);
        const victim = getBalance(g, target.id).coins;
        const robber = getBalance(g, interaction.user.id).coins;

        if(target.id === interaction.user.id || target.bot) {
            await replyNotice(interaction, "Pick a real person to rob.");
            return;
        }

        if(readyAt) {
            await replyNotice(interaction, `You're laying low, try again ${timestamp(readyAt)}.`);
            return;
        }

        if(robber < MIN_ROBBER || victim < MIN_TARGET) {
            await replyNotice(interaction, robber < MIN_ROBBER ? `You need ${coins(g, MIN_ROBBER)} in your wallet to pay a fine if you get caught.` : `${target} has less than ${coins(g, MIN_TARGET)} on them, not worth it.`);
            return;
        }

        markUsed(g, interaction.user.id, "rob");

        if(itemCount(g, target.id, "padlock")) {
            addItem(g, target.id, "padlock", -1);
            await interaction.reply({ ...cardMessage({ title: "Blocked", color: RED, body: `${target}'s ${itemLabel("padlock")} stopped you. It broke in the process.` }), allowedMentions: { users: [target.id] } });
            return;
        }

        const { stolen } = robOutcome(victim);

        if(!stolen) {
            const fine = Math.floor(robber * 0.15);
            addCoins(g, interaction.user.id, -fine);
            addCoins(g, target.id, fine);

            await interaction.reply({ ...cardMessage({ title: "Caught", color: RED, body: `You got caught and had to pay ${target} ${coins(g, fine)}.` }), allowedMentions: { users: [target.id] } });
            return;
        }

        addCoins(g, target.id, -stolen);
        addCoins(g, interaction.user.id, stolen);

        await interaction.reply({ ...cardMessage({ title: "Robbed", color: GREEN, body: `You stole ${coins(g, stolen)} from ${target}.\n-# Tip: keep coins in \`/bank\` so this doesn't happen to you` }), allowedMentions: { users: [target.id] } });
    }
});
