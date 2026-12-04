import { Events } from "discord.js";
import { defineEvent } from "../types.js";
import { logger } from "../utils/logger.js";

export default defineEvent({
    name: Events.Error,
    execute(err) {
        logger.error("Client error:", err);
    }
});
