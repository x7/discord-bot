import { Events } from "discord.js";
import { handleMessage } from "../services/messages.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.MessageCreate,
    execute: handleMessage
});
