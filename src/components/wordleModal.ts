import { replyNotice } from "../handlers/interactions.js";
import { gameGone } from "../games/casino.js";
import { isOver, wordleCard, wordleGames } from "../games/wordle.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "wdm",
    type: "modal",

    async execute(interaction, [key]) {
        const game = wordleGames.get(key);
        const word = interaction.fields.getTextInputValue("word").trim().toLowerCase();

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!/^[a-z]{5}$/.test(word)) {
            await replyNotice(interaction, "Letters only, five of them.");
            return;
        }

        game.guesses.push(word);

        if(isOver(game)) {
            wordleGames.end(key);
        }

        if(!interaction.isFromMessage()) {
            return;
        }

        await interaction.update({ components: [wordleCard(game, key)] });
    }
});
