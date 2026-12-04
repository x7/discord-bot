import type { Client } from "discord.js";
import type { Event } from "../types.js";
import { loadModules } from "../utils/loadModules.js";
import { logger } from "../utils/logger.js";

export async function loadEvents(client: Client) {
    const events = await loadModules<Event<any>>("events");

    for(const event of events) {
        const method = event.once ? "once" : "on";
        client[method](event.name, event.execute);
    }

    logger.info(`Loaded ${events.length} event(s)`);
}
