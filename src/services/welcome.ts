import type { GuildMember, PartialGuildMember } from "discord.js";
import { getSettings } from "../db/settings.js";
import { AttachmentBuilder } from "discord.js";
import { asMessage, card, cardMessage } from "../utils/card.js";
import { hexColor } from "../utils/images.js";
import { welcomeCard } from "../views/images.js";
import { GREY } from "../utils/colors.js";
import { sendToChannel } from "../utils/channels.js";
import { logger } from "../utils/logger.js";
import { defaultMessages, memberVars, renderTemplate } from "../utils/template.js";

export function assignableRoles(member: GuildMember, roleIds: string[]) {
    const top = member.guild.members.me?.roles.highest.position ?? 0;

    return roleIds.filter(id => {
        const role = member.guild.roles.cache.get(id);

        return role && !role.managed && role.position < top && !member.roles.cache.has(id);
    });
}

async function giveAutoRoles(member: GuildMember, roleIds: string[]) {
    const roles = assignableRoles(member, roleIds);

    if(member.user.bot || !roles.length) {
        return;
    }

    await member.roles.add(roles, "Auto role").catch(err => logger.warn(`Auto roles in ${member.guild.id} failed:`, err.message));
}

async function welcomePayload(member: GuildMember, text: string, image: boolean) {
    if(!image) {
        return cardMessage({ body: text, thumbnail: member.displayAvatarURL({ size: 256 }) });
    }

    const png = await welcomeCard({
        name: member.displayName,
        avatarUrl: member.displayAvatarURL({ extension: "png", size: 256 }),
        server: member.guild.name,
        memberNumber: member.guild.memberCount,
        accent: hexColor(member.guild.members.me?.displayColor)
    });
    const container = card({ body: text }).addMediaGalleryComponents(g => g.addItems(item => item.setURL("attachment://welcome.png")));

    return { ...asMessage(container), files: [new AttachmentBuilder(png, { name: "welcome.png" })] };
}

export async function onMemberJoin(member: GuildMember) {
    const settings = getSettings(member.guild.id);

    await giveAutoRoles(member, settings.autoRoleIds);

    if(settings.welcomeDm && !member.user.bot) {
        await member.send(renderTemplate(settings.welcomeDm, memberVars(member))).catch(() => null);
    }

    if(!settings.welcomeChannelId) {
        return;
    }

    const text = renderTemplate(settings.welcomeMessage ?? defaultMessages.welcome, memberVars(member));
    const payload = await welcomePayload(member, text, settings.welcomeImage);

    await sendToChannel(member.guild, settings.welcomeChannelId, { ...payload, allowedMentions: { users: [member.id] } }, "Welcome");
}

export async function onMemberLeave(member: GuildMember | PartialGuildMember) {
    const settings = getSettings(member.guild.id);

    if(!settings.leaveChannelId) {
        return;
    }

    const text = renderTemplate(settings.leaveMessage ?? defaultMessages.leave, memberVars(member));

    await sendToChannel(member.guild, settings.leaveChannelId, cardMessage({ body: text, color: GREY }), "Leave");
}
