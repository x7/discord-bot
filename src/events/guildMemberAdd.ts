import { Events } from "discord.js";
import { trackJoin } from "../services/invites.js";
import { checkAccountAge, checkRaid } from "../services/joins.js";
import { restoreRoles } from "../services/members.js";
import { cleanNickname } from "../services/nicknames.js";
import { logJoin } from "../services/serverlog.js";
import { onMemberJoin } from "../services/welcome.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.GuildMemberAdd,
    async execute(member) {
        await logJoin(member);
        await trackJoin(member);

        if(await checkRaid(member) || await checkAccountAge(member)) {
            return;
        }

        await restoreRoles(member);
        await cleanNickname(member);
        await onMemberJoin(member);
    }
});
