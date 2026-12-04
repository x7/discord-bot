import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { asMessage } from "../../utils/card.js";
import { leaderboardCard, Period } from "../../views/leaderboard.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("leaderboard")
        .setDescription("See who has the most XP in this server")
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("period")
            .setDescription("All time, this week or this month")
            .addChoices({ name: "All time", value: "all" }, { name: "This week", value: "week" }, { name: "This month", value: "month" })),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await interaction.reply(asMessage(leaderboardCard(interaction.guild, 0, (interaction.options.getString("period") ?? "all") as Period)));
    }
});
