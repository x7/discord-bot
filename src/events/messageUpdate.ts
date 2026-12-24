import { Events } from "discord.js";
import { automodEdit } from "../services/automod.js";
import { logMessageEdit } from "../services/serverlog.js";
import { rememberEdited } from "../services/snipe.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.MessageUpdate,
    async execute(before, after) {
        if(!(await automodEdit(before, after))) {
            rememberEdited(before, after);
        }

        await logMessageEdit(before, after);
    }
});
