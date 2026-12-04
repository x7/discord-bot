import { replyNotice } from "../handlers/interactions.js";
import { defineComponent } from "../types.js";
import { canPlay, gameCard, playerToMove, playMove } from "../views/tictactoe.js";

export default defineComponent({
    id: "ttt",
    type: "button",

    async execute(interaction, [cellRaw, board, x, o]) {
        const game = { board, x, o };
        const cell = Number(cellRaw);
        const user = interaction.user.id;

        if(user !== x && user !== o) {
            await replyNotice(interaction, "You're not in this game.");
            return;
        }

        if(user !== playerToMove(game)) {
            await replyNotice(interaction, "It's not your turn.");
            return;
        }

        if(!canPlay(game, cell)) {
            await interaction.deferUpdate();
            return;
        }

        const next = playMove(game, cell, interaction.client.user.id);

        await interaction.update({ components: [gameCard({ ...game, board: next })] });
    }
});
