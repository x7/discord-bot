import type { Client, GuildMember, Message, SendableChannels } from "discord.js";
import { addXp, getLevelRow, listMultipliers, listRewards, rewardsUpTo } from "../db/levels.js";
import { getSettings, Settings } from "../db/settings.js";
import { sendToChannel } from "../utils/channels.js";
import { levelFromXp, randomXp, XP_COOLDOWN } from "../utils/levels.js";
import { logger } from "../utils/logger.js";
import { defaultMessages, memberVars, renderTemplate } from "../utils/template.js";
import { assignableRoles } from "./welcome.js";

export const VOICE_XP = 10;

export function xpMultiplier(member: GuildMember, settings: Settings, now = Date.now()) {
    const roleBoost = listMultipliers(member.guild.id)
        .filter(m => member.roles.cache.has(m.roleId))
        .reduce((best, m) => Math.max(best, m.multiplier), 1);
    const doubled = settings.doubleXpUntil && settings.doubleXpUntil.getTime() > now ? 2 : 1;

    return roleBoost * doubled;
}

export function earnsXp(member: GuildMember, channelId: string, settings: Settings) {
    if(!settings.levelingEnabled || member.user.bot) {
        return false;
    }

    return !settings.noXpChannels.includes(channelId) && !settings.noXpRoles.some(id => member.roles.cache.has(id));
}

async function announce(member: GuildMember, settings: Settings, level: number, fallback: SendableChannels | null) {
    const content = renderTemplate(settings.levelUpMessage ?? defaultMessages.levelUp, { ...memberVars(member), level });
    const payload = { content, allowedMentions: { users: [member.id] } };

    if(settings.levelUpDm) {
        await member.send(`${content}\n-# in **${member.guild.name}**`).catch(() => null);
        return;
    }

    if(settings.levelUpChannelId) {
        await sendToChannel(member.guild, settings.levelUpChannelId, payload, "Level up");
        return;
    }

    await fallback?.send(payload).catch(err => logger.warn(`Level up message in ${member.guild.id} failed:`, err.message));
}

export function rewardChanges(member: GuildMember, level: number, stack: boolean) {
    const earned = rewardsUpTo(member.guild.id, level).sort((a, b) => b.level - a.level);
    const keep = stack ? earned : earned.slice(0, 1);
    const drop = stack ? [] : listRewards(member.guild.id).filter(r => !keep.some(k => k.roleId === r.roleId) && member.roles.cache.has(r.roleId)).map(r => r.roleId);

    return { add: assignableRoles(member, keep.map(r => r.roleId)), remove: drop.filter(id => member.guild.roles.cache.get(id)?.editable) };
}

async function giveRewards(member: GuildMember, level: number, stack: boolean) {
    const { add, remove } = rewardChanges(member, level, stack);
    const reason = `Reached level ${level}`;

    if(add.length) {
        await member.roles.add(add, reason).catch(err => logger.warn(`Level rewards in ${member.guild.id} failed:`, err.message));
    }

    if(remove.length) {
        await member.roles.remove(remove, reason).catch(err => logger.warn(`Old rewards in ${member.guild.id} failed:`, err.message));
    }
}

export async function grantXp(member: GuildMember, base: number, settings: Settings, fallback: SendableChannels | null, touch = true) {
    const before = levelFromXp(getLevelRow(member.guild.id, member.id)?.xp ?? 0).level;
    const amount = Math.round(base * xpMultiplier(member, settings));
    const after = levelFromXp(addXp(member.guild.id, member.id, amount, touch)).level;

    if(after > before) {
        await announce(member, settings, after, fallback);
        await giveRewards(member, after, settings.stackRewards);
    }

    return amount;
}

export async function onMessage(message: Message) {
    if(!message.inGuild() || message.author.bot || message.webhookId) {
        return;
    }

    const settings = getSettings(message.guildId);
    const row = getLevelRow(message.guildId, message.author.id);
    const member = message.member ?? await message.guild.members.fetch(message.author.id).catch(() => null);

    if(!member || !earnsXp(member, message.channelId, settings) || (row && Date.now() - row.lastXpAt.getTime() < XP_COOLDOWN)) {
        return;
    }

    await grantXp(member, randomXp(), settings, message.channel);
}

export function voiceEarners(members: GuildMember[], afkChannelId: string | null) {
    const humans = members.filter(m => !m.user.bot);
    const active = humans.filter(m => !m.voice.selfMute && !m.voice.selfDeaf && !m.voice.serverMute && !m.voice.serverDeaf);

    if(humans.length < 2 || humans[0]?.voice.channelId === afkChannelId) {
        return [];
    }

    return active;
}

export async function awardVoiceXp(client: Client) {
    for(const guild of client.guilds.cache.values()) {
        const settings = getSettings(guild.id);

        if(!settings.voiceXp || !settings.levelingEnabled) {
            continue;
        }

        const channels = guild.channels.cache.filter(ch => ch.isVoiceBased());

        for(const channel of channels.values()) {
            const earners = voiceEarners([...channel.members.values()], guild.afkChannelId).filter(m => earnsXp(m, channel.id, settings));

            for(const member of earners) {
                await grantXp(member, VOICE_XP, settings, null, false);
            }
        }
    }
}
