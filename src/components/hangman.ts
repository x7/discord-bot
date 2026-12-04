import { gameGone } from "../games/casino.js";
import { hangmanCard, hangmanGames, isSolved, MAX_WRONG, wrongGuesses } from "../games/hangman.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "hm",
    type: "select",

    async execute(interaction, [key]) {
        const game = hangmanGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        game.guessed.add(interaction.values[0]);

        if(isSolved(game) || wrongGuesses(game).length >= MAX_WRONG) {
            hangmanGames.end(key);
        }

        await interaction.update({ components: [hangmanCard(game, key)] });
    }
});
