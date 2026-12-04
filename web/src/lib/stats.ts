import "server-only";
import { db } from "./db";

const one = <T>(query: string, ...args: unknown[]) => db.prepare(query).get(...args) as T;

export function leaderboard(guildId: string, limit: number) {
    return db.prepare("SELECT user_id AS userId, xp FROM levels WHERE guild_id = ? AND xp > 0 ORDER BY xp DESC LIMIT ?").all(guildId, limit) as { userId: string; xp: number }[];
}

export function guildNumbers(guildId: string) {
    return {
        ranked: one<{ n: number }>("SELECT count(*) n FROM levels WHERE guild_id = ? AND xp > 0", guildId).n,
        cases: one<{ n: number }>("SELECT count(*) n FROM cases WHERE guild_id = ?", guildId).n,
        openTickets: one<{ n: number }>("SELECT count(*) n FROM tickets WHERE guild_id = ? AND closed_at IS NULL", guildId).n,
        tags: one<{ n: number }>("SELECT count(*) n FROM tags WHERE guild_id = ?", guildId).n
    };
}

const xpForNext = (level: number) => 5 * level ** 2 + 50 * level + 100;

export function levelFromXp(xp: number) {
    let level = 0;
    let left = xp;

    while(left >= xpForNext(level)) {
        left -= xpForNext(level);
        level++;
    }

    return { level, current: left, needed: xpForNext(level) };
}
