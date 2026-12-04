import type { GuildMember, PartialGuildMember } from "discord.js";

export const defaultMessages = {
    welcome: "Welcome to **{server}**, {user}! You're member #{count}.",
    leave: "**{username}** left the server.",
    levelUp: "🎉 {user} reached **level {level}**!"
};

export const PLACEHOLDERS = "{user} {username} {server} {count} {level}";

export function renderTemplate(template: string, vars: Record<string, string | number>) {
    return template.replace(/\{(\w+)\}/g, (match, key: string) => key in vars ? String(vars[key]) : match);
}

export const memberVars = (member: GuildMember | PartialGuildMember) => ({
    user: `<@${member.id}>`,
    username: member.user.username,
    server: member.guild.name,
    count: member.guild.memberCount
});
