import { randInt } from "./random.js";

export const XP_COOLDOWN = 60_000;

export const randomXp = () => randInt(15, 25);

export const xpForNext = (level: number) => 5 * level ** 2 + 50 * level + 100;

export function levelFromXp(xp: number) {
    let level = 0;
    let rest = xp;

    while(rest >= xpForNext(level)) {
        rest -= xpForNext(level);
        level++;
    }

    return { level, current: rest, needed: xpForNext(level) };
}

export function progressBar(current: number, needed: number, size = 12) {
    const filled = Math.round(current / needed * size);

    return "▰".repeat(filled) + "▱".repeat(size - filled);
}
