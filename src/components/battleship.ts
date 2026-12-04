import { battleshipCard, battleshipGames, fire, winner } from "../games/battleship.js";
import { gameGone, ownsGame } from "../games/casino.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "bs",
    type: "button",

    async execute(interaction, [key, cell]) {
        const game = battleshipGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.player))) {
            return;
        }

        fire(game, Number(cell));

        if(winner(game)) {
            battleshipGames.end(key);
        }

        await interaction.update({ components: [battleshipCard(game, key)] });
    }
});
