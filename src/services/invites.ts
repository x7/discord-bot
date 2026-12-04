import { Collection, Guild, GuildMember, Invite, PermissionFlagsBits } from "discord.js";
import { invitedBy, inviteStats, markLeft, recordJoin } from "../db/invites.js";
import { getSettings } from "../db/settings.js";
import { cardMessage } from "../utils/card.js";
import { sendToChannel } from "../utils/channels.js";
import { GREEN, GREY } from "../utils/colors.js";
import { logger } from "../utils/logger.js";

const uses = new Map<string, Map<string, { uses: number; inviterId: string | null }>>();

const snapshot = (invites: Collection<string, Invite>) => new Map(invites.map(inv => [inv.code, { uses: inv.uses ?? 0, inviterId: inv.inviterId }]));

async function fetchInvites(guild: Guild) {
    if(!guild.members.me?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return null;
    }

    return guild.invites.fetch().catch(() => null);
}

export async function cacheInvites(guild: Guild) {
    const invites = await fetchInvites(guild);

    if(invites) {
        uses.set(guild.id, snapshot(invites));
    }
}

export function rememberInvite(invite: Invite) {
    if(!invite.guild) {
        return;
    }

    const map = uses.get(invite.guild.id) ?? new Map();
    map.set(invite.code, { uses: invite.uses ?? 0, inviterId: invite.inviterId });
    uses.set(invite.guild.id, map);
}

export function forgetInvite(invite: Invite) {
    if(invite.guild) {
        uses.get(invite.guild.id)?.delete(invite.code);
    }
}

export function findUsedInvite(before: Map<string, { uses: number; inviterId: string | null }>, after: Map<string, { uses: number; inviterId: string | null }>) {
    for(const [code, now] of after) {
        if(now.uses > (before.get(code)?.uses ?? 0)) {
            return { code, inviterId: now.inviterId };
        }
    }

    return null;
}

export async function trackJoin(member: GuildMember) {
    const before = uses.get(member.guild.id);
    const invites = await fetchInvites(member.guild);

    if(!before || !invites) {
        return;
    }

    const after = snapshot(invites);
    uses.set(member.guild.id, after);

    const used = findUsedInvite(before, after);
    recordJoin(member.guild.id, member.id, used?.inviterId ?? null, used?.code ?? null);

    const { inviteLogChannelId } = getSettings(member.guild.id);

    if(!inviteLogChannelId) {
        return;
    }

    const stats = used?.inviterId ? inviteStats(member.guild.id, used.inviterId) : null;
    const body = used?.inviterId
        ? `${member} joined using \`${used.code}\` from <@${used.inviterId}>, who has invited **${stats!.active}** people`
        : `${member} joined, I couldn't tell which invite they used`;

    await sendToChannel(member.guild, inviteLogChannelId, cardMessage({ body, color: GREEN }), "Invite log").catch(err => logger.warn(err));
}

export async function trackLeave(guild: Guild, userId: string) {
    markLeft(guild.id, userId);

    const { inviteLogChannelId } = getSettings(guild.id);
    const row = invitedBy(guild.id, userId);

    if(!inviteLogChannelId || !row?.inviterId) {
        return;
    }

    await sendToChannel(guild, inviteLogChannelId, cardMessage({ body: `<@${userId}> left, they were invited by <@${row.inviterId}>`, color: GREY }), "Invite log");
}
