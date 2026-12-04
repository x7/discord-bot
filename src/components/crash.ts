import { gameGone, ownsGame } from "../games/casino.js";
import { cashOut, crashGames } from "../games/crash.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "crash",
    type: "button",

    async execute(interaction, [key]) {
        const game = crashGames.get(key);

        if(!game || game.cashedOut) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.userId))) {
            return;
        }

        await interaction.update({ components: [cashOut(game, key)] });
    }
});
