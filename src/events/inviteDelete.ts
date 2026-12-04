import { Events } from "discord.js";
import { forgetInvite } from "../services/invites.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.InviteDelete,
    execute: forgetInvite
});
