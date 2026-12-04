import { gameGone, ownsGame } from "../games/casino.js";
import { wordleGames, wordleModal } from "../games/wordle.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "wd",
    type: "button",

    async execute(interaction, [key]) {
        const game = wordleGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.player))) {
            return;
        }

        await interaction.showModal(wordleModal(key));
    }
});
