import { replyNotice } from "../handlers/interactions.js";
import { gameGone } from "../games/casino.js";
import { botMove, connect4Card, connect4Games, play } from "../games/connect4.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "c4",
    type: "button",

    async execute(interaction, [key, col]) {
        const game = connect4Games.get(key);

        if(!game) {
            await gameGone(interaction);
            return;
        }

        if(game.players[game.turn] !== interaction.user.id) {
            await replyNotice(interaction, game.players.includes(interaction.user.id) ? "It's not your turn." : "You're not in this game.");
            return;
        }

        play(game, Number(col));

        if(game.vsBot && game.winner === null) {
            play(game, botMove(game.board));
        }

        if(game.winner !== null) {
            connect4Games.end(key);
        }

        await interaction.update({ components: [connect4Card(game, key)] });
    }
});
