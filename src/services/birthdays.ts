import type { Client } from "discord.js";
import { Birthday, birthdaysToCelebrate, celebratedIn, markCelebrated } from "../db/birthdays.js";
import { getSettings } from "../db/settings.js";
import { cardMessage } from "../utils/card.js";
import { sendToChannel } from "../utils/channels.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const daysIn = (month: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

export const formatBirthday = (month: number, day: number) => `${MONTHS[month - 1]} ${day}`;

export function birthdayDate(year: number, month: number, day: number) {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();

    return Date.UTC(year, month - 1, Math.min(day, last));
}

export function todaysBirthdays(now: Date) {
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const day = now.getUTCDate();

    if(month === 2 && day === 28 && birthdayDate(year, 2, 29) === birthdayDate(year, 2, 28)) {
        return [[2, 28], [2, 29]];
    }

    return [[month, day]];
}

async function endBirthday(client: Client, row: Birthday) {
    const roleId = getSettings(row.guildId).birthdayRoleId;
    const guild = client.guilds.cache.get(row.guildId);

    if(!roleId || !guild) {
        return;
    }

    const member = await guild.members.fetch(row.userId).catch(() => null);

    if(!member?.roles.cache.has(roleId)) {
        return;
    }

    await member.roles.remove(roleId, "Birthday is over").catch(() => null);
}

export async function celebrateBirthdays(client: Client, now = new Date()) {
    const year = now.getUTCFullYear();
    const today = todaysBirthdays(now);
    const isToday = (row: { month: number; day: number }) => today.some(([m, d]) => row.month === m && row.day === d);
    const over = [...celebratedIn(year), ...celebratedIn(year - 1)].filter(r => !isToday(r) && ownsGuild(client, r.guildId));
    const due = today.flatMap(([m, d]) => birthdaysToCelebrate(m, d, year)).filter(r => ownsGuild(client, r.guildId));

    for(const row of over) {
        await endBirthday(client, row);
    }

    for(const row of due) {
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
