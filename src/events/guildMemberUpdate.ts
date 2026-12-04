import { Events } from "discord.js";
import { onBoostChange } from "../services/members.js";
import { cleanNickname } from "../services/nicknames.js";
import { logMemberUpdate } from "../services/serverlog.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.GuildMemberUpdate,
    async execute(before, after) {
        await logMemberUpdate(before, after);
        await onBoostChange(before, after);

        if(before.partial || before.displayName !== after.displayName) {
            await cleanNickname(after);
        }
    }
});
