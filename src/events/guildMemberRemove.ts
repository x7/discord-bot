import { Events } from "discord.js";
import { trackLeave } from "../services/invites.js";
import { rememberRoles } from "../services/members.js";
import { logLeave } from "../services/serverlog.js";
import { onMemberLeave } from "../services/welcome.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.GuildMemberRemove,
    async execute(member) {
        rememberRoles(member);
        await logLeave(member);
        await trackLeave(member.guild, member.id);
        await onMemberLeave(member);
    }
});
