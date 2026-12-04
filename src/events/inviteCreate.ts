import { Events } from "discord.js";
import { rememberInvite } from "../services/invites.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.InviteCreate,
    execute: rememberInvite
});
