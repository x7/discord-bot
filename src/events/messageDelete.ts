import { Events } from "discord.js";
import { logMessageDelete } from "../services/serverlog.js";
import { rememberDeleted } from "../services/snipe.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.MessageDelete,
    async execute(message) {
        rememberDeleted(message);
        await logMessageDelete(message);
    }
});
