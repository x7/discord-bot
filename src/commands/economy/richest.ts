import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { richest } from "../../db/economy.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { coins } from "../../utils/economy.js";
import { placeLabel } from "../../utils/text.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("richest")
        .setDescription("The 10 richest people in this server, wallet and bank together")
        .setContexts(InteractionContextType.Guild),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const lines = richest(interaction.guildId, 10).map((row, idx) => `${placeLabel(idx)} <@${row.userId}>  ${coins(interaction.guildId, row.coins + row.bank)}`);

        await interaction.reply(cardMessage({
            title: `${interaction.guild.name} rich list`,
            thumbnail: interaction.guild.iconURL({ size: 128 }) ?? undefined,
            body: lines.join("\n") || "Nobody has any coins yet, try `/daily`."
        }));
    }
});
