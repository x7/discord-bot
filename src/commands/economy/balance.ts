import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { getBalance } from "../../db/economy.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { coins } from "../../utils/economy.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("balance")
        .setDescription("See how many coins someone has")
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt.setName("user").setDescription("Whose balance, defaults to you")),
    cooldown: 2,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const user = interaction.options.getUser("user") ?? interaction.user;
        const { coins: wallet, bank, streak } = getBalance(interaction.guildId, user.id);

        await interaction.reply(cardMessage({
            title: user.displayName,
            thumbnail: user.displayAvatarURL({ size: 128 }),
            body: [
                `**Wallet** ${coins(interaction.guildId, wallet)}`,
                `**Bank** ${coins(interaction.guildId, bank)}`,
                `**Total** ${coins(interaction.guildId, wallet + bank)}`,
                streak > 1 ? `🔥 ${streak} day streak` : ""
            ].filter(Boolean),
            footer: "Earn more with /daily, /work and /earn"
        }));
    }
});
