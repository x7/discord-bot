import { PermissionFlagsBits, PermissionsBitField } from "discord.js";
import { spaceCamel } from "./text.js";

const keyPerms = [
    "ManageGuild",
    "ManageRoles",
    "ManageChannels",
    "ManageMessages",
    "BanMembers",
    "KickMembers",
    "ModerateMembers",
    "MentionEveryone",
    "ManageWebhooks"
] as const;

export function keyPermissions(perms: Readonly<PermissionsBitField>) {
    if(perms.has(PermissionFlagsBits.Administrator)) {
        return "Administrator";
    }

    return keyPerms.filter(perm => perms.has(perm)).map(spaceCamel).join(", ");
}
