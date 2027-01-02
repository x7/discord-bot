import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    Client,
    DiscordAPIError,
    Guild,
    GuildMember,
    OverwriteType,
    PermissionFlagsBits,
    RESTJSONErrorCodes,
    User
} from "discord.js";
import { addCase, Case, expiredCases, getCase, resolveCase, resolveCases } from "../db/cases.js";
import { clearLocked, LockedChannel, lockedChannels, saveLocked } from "../db/lockdown.js";
import { getSettings } from "../db/settings.js";
import { GREEN, ORANGE, RED } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { logger } from "../utils/logger.js";
import { modCard, previousState, restoreValue } from "../utils/moderation.js";
import { sendModLog } from "../utils/modlog.js";
import { formatDuration } from "../utils/time.js";
import { ownsGuild } from "../utils/shards.js";

export type AutoAction = "timeout" | "kick" | "ban";

type Ref = { id: string };

export function recordCase(guild: Guild, target: Ref, moderator: Ref, action: string, reason: string | null, expiresAt?: Date | null) {
    if(action === "ban") {
        resolveCases(guild.id, target.id, "ban");
    }

    return addCase({ guildId: guild.id, userId: target.id, moderatorId: moderator.id, action, reason, expiresAt });
}

const appealRow = (guildId: string) => new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder()
    .setCustomId(customId("appeal", "open", guildId))
    .setLabel("Appeal this ban")
    .setStyle(ButtonStyle.Secondary));

export async function dmAction(user: User, guild: Guild, action: string, reason: string | null) {
    if(user.bot) {
        return false;
    }

    const content = `You were ${action} in **${guild.name}**.${reason ? ` Reason: ${reason}` : ""}`;
    const canAppeal = action.startsWith("banned") && Boolean(getSettings(guild.id).appealsChannelId);

    return user.send({ content, components: canAppeal ? [appealRow(guild.id)] : [] }).then(() => true).catch(() => false);
}

const actionInfo = {
    timeout: { title: "Timed out", color: ORANGE, verb: "timed out" },
    kick: { title: "Kicked", color: ORANGE, verb: "kicked" },
    ban: { title: "Banned", color: RED, verb: "banned" }
};

export async function autoPunish(member: GuildMember, action: AutoAction, reason: string, minutes?: number | null) {
    const { client } = member;
    const ms = (minutes ?? 60) * 60_000;
    const verb = action === "timeout" ? `timed out for ${formatDuration(ms)}` : actionInfo[action].verb;

    if(action === "timeout" && (!member.moderatable || member.permissions.has(PermissionFlagsBits.Administrator))) {
        return `**Auto ${action}** skipped, I can't do that to them`;
    }

    if(action !== "timeout" && !(action === "kick" ? member.kickable : member.bannable)) {
        return `**Auto ${action}** skipped, I can't do that to them`;
    }

    await dmAction(member.user, member.guild, verb, reason);

    const runners = {
        timeout: () => member.timeout(ms, reason),
        kick: () => member.kick(reason),
        ban: () => member.guild.members.ban(member, { reason })
    };

    await runners[action]();

    const entry = recordCase(member.guild, member.user, client.user, action, reason);

    return `**Auto ${action}** ${verb} (case #${entry.id})`;
}

const lockableTypes = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice, ChannelType.GuildStageVoice];

export async function lockServer(guild: Guild, reason: string) {
    const everyone = guild.roles.everyone;
    const targets = guild.channels.cache.filter(ch => lockableTypes.includes(ch.type) && !ch.isThread());
    const saved: LockedChannel[] = [];

    for(const channel of targets.values()) {
        if(channel.isThread()) {
            continue;
        }

        const overwrite = channel.permissionOverwrites.cache.get(everyone.id);
        const previous = previousState(overwrite, PermissionFlagsBits.SendMessages);
        const previousConnect = previousState(overwrite, PermissionFlagsBits.Connect);
        const done = await channel.permissionOverwrites.edit(everyone, { SendMessages: false, Connect: false }, { reason, type: OverwriteType.Role }).then(() => true).catch(() => false);

        if(done) {
            saved.push({ guildId: guild.id, channelId: channel.id, previous, previousConnect });
        }
    }

    saveLocked(saved);

    return { locked: saved.length, total: targets.size };
}

export async function unlockServer(guild: Guild, reason: string) {
    const rows = lockedChannels(guild.id);
    let restored = 0;

    for(const row of rows) {
        const channel = guild.channels.cache.get(row.channelId);

        if(!channel || channel.isThread()) {
            continue;
        }

        const changes = { SendMessages: restoreValue[row.previous], Connect: restoreValue[row.previousConnect] };
        const ok = await channel.permissionOverwrites.edit(guild.roles.everyone, changes, { reason }).then(() => true).catch(() => false);
        restored += ok ? 1 : 0;
    }

    clearLocked(guild.id);

    return { restored, total: rows.length };
}

const UNBAN_RETRY_MS = 5 * 60_000;

const unbanRetries = new Map<number, number>();

async function expireBan(client: Client, entry: Case) {
    // earlier unbans in the same run can be slow, so a mod may have changed this ban since
    if(getCase(entry.guildId, entry.id)?.resolved || Date.now() < (unbanRetries.get(entry.id) ?? 0)) {
        return;
    }

    const guild = client.guilds.cache.get(entry.guildId);

    if(!guild) {
        resolveCase(entry.id);
        return;
    }

    const unbanned = await guild.members.unban(entry.userId, `Temp ban from case #${entry.id} ran out`).then(() => true).catch(err => {
        if(err instanceof DiscordAPIError && err.code === RESTJSONErrorCodes.UnknownBan) {
            return false;
        }

        unbanRetries.set(entry.id, Date.now() + UNBAN_RETRY_MS);
        throw err;
    });

    unbanRetries.delete(entry.id);
    resolveCase(entry.id);

    if(!unbanned) {
        return;
    }

    const target = { id: entry.userId };
    const unban = recordCase(guild, target, client.user!, "unban", `Temp ban (case #${entry.id}) ran out`);

    await sendModLog(guild, modCard({ title: `Temp ban ended · Case #${unban.id}`, color: GREEN, target, moderator: client.user!, reason: unban.reason }), "");
}

export async function expireTempBans(client: Client) {
    for(const entry of expiredCases(new Date()).filter(e => ownsGuild(client, e.guildId))) {
        if(entry.action !== "ban") {
            resolveCase(entry.id);
            continue;
        }

        await expireBan(client, entry).catch(err => logger.warn(`Ending the temp ban from case ${entry.id} failed:`, err.message));
    }
}
