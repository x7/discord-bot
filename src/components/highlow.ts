import { gameGone, ownsGame } from "../games/casino.js";
import { cashHighLow, guess, highLowGames } from "../games/highlow.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "hl",
    type: "button",

    async execute(interaction, [key, action]) {
        const game = highLowGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.userId))) {
            return;
        }

        const view = action === "cash" ? cashHighLow(game, key) : guess(game, key, action as "higher" | "lower");

        await interaction.update({ components: [view] });
    }
});
