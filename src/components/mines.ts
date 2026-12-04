import { gameGone, ownsGame } from "../games/casino.js";
import { endMines, minesGames, minesMultiplier, revealTile } from "../games/mines.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "mines",
    type: "button",

    async execute(interaction, [key, action]) {
        const game = minesGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.userId))) {
            return;
        }

        const won = Math.floor(game.bet * minesMultiplier(game.mines.size, game.revealed.size));
        const view = action === "cash" ? endMines(game, key, won) : revealTile(game, key, Number(action));

        await interaction.update({ components: [view] });
    }
});
