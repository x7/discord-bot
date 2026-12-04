import { Events } from "discord.js";
import { onVoiceUpdate } from "../services/tempvoice.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.VoiceStateUpdate,
    execute: onVoiceUpdate
});
