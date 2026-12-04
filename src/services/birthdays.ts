import type { Client } from "discord.js";
import { birthdaysToCelebrate, celebratedBefore, markCelebrated } from "../db/birthdays.js";
import { getSettings } from "../db/settings.js";
import { cardMessage } from "../utils/card.js";
import { sendToChannel } from "../utils/channels.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const daysIn = (month: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

export const formatBirthday = (month: number, day: number) => `${MONTHS[month - 1]} ${day}`;

export async function celebrateBirthdays(client: Client, now = new Date()) {
    const month = now.getUTCMonth() + 1;
    const day = now.getUTCDate();
    const year = now.getUTCFullYear();

    for(const row of celebratedBefore(year, month, day).filter(r => ownsGuild(client, r.guildId))) {
        const roleId = getSettings(row.guildId).birthdayRoleId;
        const member = roleId ? await client.guilds.cache.get(row.guildId)?.members.fetch(row.userId).catch(() => null) : null;

        await member?.roles.remove(roleId!, "Birthday is over").catch(() => null);
    }

    for(const row of birthdaysToCelebrate(month, day, year).filter(r => ownsGuild(client, r.guildId))) {
        const guild = client.guilds.cache.get(row.guildId);
        const member = guild ? await guild.members.fetch(row.userId).catch(() => null) : null;

        markCelebrated(row.guildId, row.userId, year);

        if(!guild || !member) {
            continue;
        }

        const { birthdayChannelId, birthdayRoleId } = getSettings(guild.id);

        if(birthdayRoleId) {
            await member.roles.add(birthdayRoleId, "Happy birthday").catch(err => logger.warn(`Birthday role in ${guild.id} failed:`, err.message));
        }

        if(birthdayChannelId) {
            await sendToChannel(guild, birthdayChannelId, { ...cardMessage({ body: `🎂 Happy birthday ${member}! Have a great one.`, thumbnail: member.displayAvatarURL({ size: 256 }), color: 0xff8fab }), allowedMentions: { users: [member.id] } }, "Birthday");
        }
    }
}
