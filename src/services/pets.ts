import type { Pet } from "../db/social.js";

export const PET_KINDS: Record<string, string> = { cat: "🐱", dog: "🐶", fox: "🦊", bunny: "🐰", hamster: "🐹", dragon: "🐉", frog: "🐸", owl: "🦉" };

const HOUR = 3_600_000;
export const FEED_COOLDOWN = 2 * HOUR;
export const PLAY_COOLDOWN = HOUR;

export const petLevel = (xp: number) => Math.floor(Math.sqrt(xp / 20));

export const meter = (value: number) => {
    const filled = Math.round(value / 10);

    return `${"█".repeat(filled)}${"░".repeat(10 - filled)} ${value}%`;
};

export const decay = (since: Date, perHour: number, now = Date.now()) => Math.max(0, Math.min(100, Math.round(100 - (now - since.getTime()) / HOUR * perHour)));

export function petStats(pet: Pet, now = Date.now()) {
    const hunger = decay(pet.fedAt, 4, now);
    const fun = decay(pet.playedAt, 6, now);

    return { hunger, fun, mood: moodFor(Math.min(hunger, fun)), level: petLevel(pet.xp) };
}

function moodFor(lowest: number) {
    if(lowest > 70) {
        return "Thriving";
    }

    if(lowest > 40) {
        return "Content";
    }

    return lowest > 10 ? "Grumpy" : "Miserable";
}
