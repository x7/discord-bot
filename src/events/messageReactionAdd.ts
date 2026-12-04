import { Events } from "discord.js";
import { handleReactionRole } from "../services/roles.js";
import { updateStarboard } from "../services/starboard.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.MessageReactionAdd,
    async execute(reaction, user) {
        await handleReactionRole(reaction, user, true);
        await updateStarboard(reaction);
    }
});
