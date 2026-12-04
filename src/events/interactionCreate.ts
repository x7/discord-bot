import { Events } from "discord.js";
import { handleInteraction } from "../handlers/interactions.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.InteractionCreate,
    execute: handleInteraction
});
