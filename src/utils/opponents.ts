import type { User } from "discord.js";

export function opponentProblem(player: User, opponent: User, botId: string) {
    if(opponent.id === player.id) {
        return "You can't play against yourself.";
    }

    if(opponent.bot && opponent.id !== botId) {
        return "Other bots don't know how to play, pick a person or leave it empty to play me.";
    }

    return null;
}
