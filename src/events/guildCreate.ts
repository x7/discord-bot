import { Events } from "discord.js";
import { isBlacklisted } from "../db/bot.js";
import { cacheInvites } from "../services/invites.js";
import { defineEvent } from "../types.js";
import { logger } from "../utils/logger.js";

export default defineEvent({
    name: Events.GuildCreate,
    async execute(guild) {
        if(isBlacklisted(guild.id, guild.ownerId)) {
            logger.warn(`Left blacklisted server ${guild.name} (${guild.id})`);
            await guild.leave();
            return;
        }

        logger.info(`Joined ${guild.name} (${guild.id}), ${guild.memberCount} members`);
        await cacheInvites(guild);
    }
});
