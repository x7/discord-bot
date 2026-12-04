import { addCoins, getBalance } from "../db/economy.js";
import { replyNotice } from "../handlers/interactions.js";
import { blackjackCard, blackjackGames, finishBlackjack } from "../games/blackjack.js";
import { gameGone, ownsGame } from "../games/casino.js";
import { handValue } from "../games/cards.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "bj",
    type: "button",

    async execute(interaction, [key, action]) {
        const game = blackjackGames.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(!(await ownsGame(interaction, game.userId))) {
            return;
        }

        if(action === "double") {
            if(getBalance(game.guildId, game.userId).coins < game.bet) {
                await replyNotice(interaction, "You don't have enough to double down.");
                return;
            }

            addCoins(game.guildId, game.userId, -game.bet);
            game.bet *= 2;
        }

        if(action !== "stand") {
            game.player.push(game.deck.pop()!);
        }

        const done = action !== "hit" || handValue(game.player) >= 21;
        const view = done ? finishBlackjack(game, key) : blackjackCard(game, key);

        await interaction.update({ components: [view] });
    }
});
