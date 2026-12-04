import { gameGone, ownsGame } from "../games/casino.js";
import { flip, isCleared, memoryCard, memoryGames } from "../games/memory.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "mem",
    type: "button",

    async execute(interaction, [key, idx]) {
        const game = memoryGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.player))) {
            return;
        }

        flip(game, Number(idx));

        if(isCleared(game)) {
            memoryGames.end(key);
        }

        await interaction.update({ components: [memoryCard(game, key)] });
    }
});
