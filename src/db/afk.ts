import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./index.js";
import { afk } from "./schema.js";

export type Afk = typeof afk.$inferSelect;

const MAX_PINGS = 20;

const forUser = (guildId: string, userId: string) => and(eq(afk.guildId, guildId), eq(afk.userId, userId));

export function setAfk(guildId: string, userId: string, reason: string | null) {
    const since = new Date();

    db.insert(afk).values({ guildId, userId, reason, since }).onConflictDoUpdate({ target: [afk.guildId, afk.userId], set: { reason, since, pings: sql`'[]'` } }).run();
}

export const clearAfk = (guildId: string, userId: string) => db.delete(afk).where(forUser(guildId, userId)).returning().get();

export function afkAmong(guildId: string, userIds: string[]) {
    if(!userIds.length) {
        return [];
    }

    return db.select().from(afk).where(and(eq(afk.guildId, guildId), inArray(afk.userId, userIds))).all();
}

export function addPing(row: Afk, ping: Afk["pings"][number]) {
    const pings = [...row.pings, ping].slice(-MAX_PINGS);

    db.update(afk).set({ pings }).where(forUser(row.guildId, row.userId)).run();
}
