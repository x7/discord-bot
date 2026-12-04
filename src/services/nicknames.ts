import type { GuildMember } from "discord.js";
import { getSettings } from "../db/settings.js";
import { logger } from "../utils/logger.js";

const FALLBACK = "Moderated nickname";
const COMBINING = /[̀-ͯ҃-҉᪰-᫿᷀-᷿⃐-⃿︠-︯]/g;
const HOIST = /^[^\p{L}\p{N}]+/u;
const INVISIBLE = /[​-‏⁠-⁯﻿]/g;

export function cleanName(name: string, blocked: string[] = []) {
    let ret = name.normalize("NFKC").replace(COMBINING, "").replace(INVISIBLE, "").replace(HOIST, "").trim();

    for(const word of blocked) {
        ret = ret.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "");
    }

    ret = ret.replace(/\s{2,}/g, " ").trim();

    return ret.length >= 2 ? ret.slice(0, 32) : FALLBACK;
}

export async function cleanNickname(member: GuildMember) {
    const settings = getSettings(member.guild.id);

    if(!settings.cleanNicknames || member.user.bot || !member.manageable) {
        return;
    }

    const current = member.displayName;
    const cleaned = cleanName(current, settings.automodWords);

    if(cleaned === current) {
        return;
    }

    await member.setNickname(cleaned, "Nickname cleanup").catch(err => logger.warn(`Nickname cleanup in ${member.guild.id} failed:`, err.message));
}
