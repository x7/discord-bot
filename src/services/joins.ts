import type { GuildMember } from "discord.js";
import { getSettings } from "../db/settings.js";
import { ORANGE, RED } from "../utils/colors.js";
import { logger } from "../utils/logger.js";
import { sendModLog } from "../utils/modlog.js";
import { timestamp } from "../utils/time.js";
import { autoPunish, lockServer } from "./moderation.js";

const RAID_COOLDOWN = 5 * 60_000;

const joins = new Map<string, { at: number; member: GuildMember }[]>();
const raidUntil = new Map<string, number>();

export function recentJoins(guildId: string, member: GuildMember, windowMs: number, now = Date.now()) {
    const list = (joins.get(guildId) ?? []).filter(j => now - j.at < windowMs);

    list.push({ at: now, member });
    joins.set(guildId, list);

    return list;
}

async function handleRaid(member: GuildMember, raiders: GuildMember[]) {
    const { guild } = member;
    const { antiRaidAction, antiRaidSeconds } = getSettings(guild.id);
    const reason = `Anti raid: ${raiders.length} joins in ${antiRaidSeconds}s`;

    raidUntil.set(guild.id, Date.now() + RAID_COOLDOWN);

    if(antiRaidAction === "lockdown") {
        const { locked } = await lockServer(guild, reason);

        await sendModLog(guild, { title: "🚨 Raid detected, server locked down", color: RED, body: [`**Joins** ${raiders.length} in ${antiRaidSeconds}s`, `**Channels locked** ${locked}`, "Lift it with `/unlock server:true`"] }, "");
        return;
    }

    for(const raider of raiders) {
        await autoPunish(raider, antiRaidAction, reason, 60).catch(() => null);
    }

    await sendModLog(guild, { title: "🚨 Raid detected", color: RED, body: [`**Joins** ${raiders.length} in ${antiRaidSeconds}s`, `**Action** ${antiRaidAction} on all of them`, raiders.map(m => `${m}`).join(" ").slice(0, 1500)] }, "");
}

export async function checkRaid(member: GuildMember) {
    const { antiRaidJoins, antiRaidSeconds, antiRaidAction } = getSettings(member.guild.id);

    if(!antiRaidJoins) {
        return false;
    }

    const list = recentJoins(member.guild.id, member, antiRaidSeconds * 1000);
    const active = (raidUntil.get(member.guild.id) ?? 0) > Date.now();

    if(active && antiRaidAction !== "lockdown") {
        await autoPunish(member, antiRaidAction, "Anti raid: joined during a raid", 60).catch(() => null);
        return true;
    }

    if(active || list.length < antiRaidJoins) {
        return false;
    }

    joins.delete(member.guild.id);
    await handleRaid(member, list.map(j => j.member)).catch(err => logger.warn(`Anti raid in ${member.guild.id} failed:`, err.message));

    return true;
}

export async function checkAccountAge(member: GuildMember) {
    const { minAccountAgeDays, accountAgeAction } = getSettings(member.guild.id);
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;

    if(!minAccountAgeDays || member.user.bot || ageDays >= minAccountAgeDays) {
        return false;
    }

    const reason = `Account is ${Math.floor(ageDays)} days old, the minimum is ${minAccountAgeDays}`;
    const line = accountAgeAction === "flag" ? "**Action** none, just flagged" : await autoPunish(member, accountAgeAction, reason, 60 * 24);

    await sendModLog(member.guild, {
        title: "🆕 New account joined",
        color: ORANGE,
        thumbnail: member.displayAvatarURL({ size: 128 }),
        body: [`**Member** ${member} \`${member.id}\``, `**Created** ${timestamp(member.user.createdTimestamp)}`, line]
    }, "");

    return accountAgeAction !== "flag";
}
