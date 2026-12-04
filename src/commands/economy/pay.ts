import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { getBalance, transfer } from "../../db/economy.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { coins } from "../../utils/economy.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("pay")
        .setDescription("Give some of your coins to someone")
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt.setName("user").setDescription("Who to pay").setRequired(true))
        .addIntegerOption(opt => opt.setName("amount").setDescription("How many coins").setRequired(true).setMinValue(1)),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const target = interaction.options.getUser("user", true);
        const amount = interaction.options.getInteger("amount", true);

        if(target.id === interaction.user.id || target.bot) {
            await replyNotice(interaction, target.bot ? "Bots don't need money." : "You can't pay yourself.");
            return;
        }

        if(!transfer(interaction.guildId, interaction.user.id, target.id, amount)) {
            await replyNotice(interaction, `You only have ${coins(interaction.guildId, getBalance(interaction.guildId, interaction.user.id).coins)} in your wallet.`);
            return;
        }

        await interaction.reply({
            ...cardMessage({ title: "Payment sent", color: GREEN, body: `${interaction.user} paid ${target} ${coins(interaction.guildId, amount)}.` }),
            allowedMentions: { users: [target.id] }
        });
    }
});
