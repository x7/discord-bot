import type { GuildMember, PartialGuildMember } from "discord.js";
import { removeBoosterRole, saveRoles, takeSavedRoles } from "../db/members.js";
import { getSettings } from "../db/settings.js";
import { cardMessage } from "../utils/card.js";
import { sendToChannel } from "../utils/channels.js";
import { logger } from "../utils/logger.js";
import { memberVars, renderTemplate } from "../utils/template.js";
import { assignableRoles } from "./welcome.js";

export const defaultBoostMessage = "💖 {user} just boosted **{server}**, thank you!";

export function rememberRoles(member: GuildMember | PartialGuildMember) {
    if(!getSettings(member.guild.id).stickyRoles) {
        return;
    }

    const roles = member.roles.cache.filter(r => r.id !== member.guild.id && !r.managed).map(r => r.id);

    if(roles.length) {
        saveRoles(member.guild.id, member.id, roles);
    }
}

export async function restoreRoles(member: GuildMember) {
    if(!getSettings(member.guild.id).stickyRoles) {
        return;
    }

    const roles = assignableRoles(member, takeSavedRoles(member.guild.id, member.id));

    if(roles.length) {
        await member.roles.add(roles, "Sticky roles").catch(err => logger.warn(`Sticky roles in ${member.guild.id} failed:`, err.message));
    }
}

export async function onBoostChange(before: GuildMember | PartialGuildMember, after: GuildMember) {
    const started = !before.premiumSince && after.premiumSince;
    const stopped = before.premiumSince && !after.premiumSince;

    if(stopped) {
        const row = removeBoosterRole(after.guild.id, after.id);
        await after.guild.roles.cache.get(row?.roleId ?? "")?.delete("Stopped boosting").catch(() => null);
        return;
    }

    const { boosterChannelId, boosterMessage } = getSettings(after.guild.id);

    if(!started || !boosterChannelId) {
        return;
    }

    const text = renderTemplate(boosterMessage ?? defaultBoostMessage, memberVars(after));

    await sendToChannel(after.guild, boosterChannelId, { ...cardMessage({ body: text, color: 0xf47fff, thumbnail: after.displayAvatarURL({ size: 256 }) }), allowedMentions: { users: [after.id] } }, "Boost message");
}
