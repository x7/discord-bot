import { Events } from "discord.js";
import { loadBlacklist } from "../db/bot.js";
import { cacheInvites } from "../services/invites.js";
import { startMusic } from "../services/music.js";
import { loadOwners } from "../services/owner.js";
import { refreshPhishingList } from "../services/phishing.js";
import { startScheduler } from "../services/scheduler.js";
import { sweepTempChannels } from "../services/tempvoice.js";
import { defineEvent } from "../types.js";
import { logger } from "../utils/logger.js";

export default defineEvent({
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        logger.info(`Logged in as ${client.user.tag} in ${client.guilds.cache.size} server(s)`);

        loadBlacklist();
        await loadOwners(client);
        await Promise.all(client.guilds.cache.map(guild => cacheInvites(guild)));
        await sweepTempChannels(client);

        const phishing = await refreshPhishingList(true);
        logger.info(`Loaded ${phishing} scam domains`);

        startScheduler(client);
        await startMusic(client).catch(err => logger.warn("Music failed to start:", err.message));
    }
});
