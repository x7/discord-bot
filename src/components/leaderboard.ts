import { defineComponent } from "../types.js";
import { leaderboardCard, Period, periods } from "../views/leaderboard.js";

export default defineComponent({
    id: "lb",
    type: "button",

    async execute(interaction, [page, , period]) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        const safe = (period in periods ? period : "all") as Period;

        await interaction.update({ components: [leaderboardCard(interaction.guild, Number(page), safe)] });
    }
});
