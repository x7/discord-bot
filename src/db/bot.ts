import { desc, eq, sql } from "drizzle-orm";
import { db } from "./index.js";
import { blacklist, commandUsage } from "./schema.js";

export function countUse(name: string) {
    db.insert(commandUsage).values({ name, uses: 1 }).onConflictDoUpdate({ target: commandUsage.name, set: { uses: sql`${commandUsage.uses} + 1` } }).run();
}

export const topCommands = (limit: number) => db.select().from(commandUsage).orderBy(desc(commandUsage.uses)).limit(limit).all();

export const totalUses = () => db.select({ total: sql<number>`coalesce(sum(${commandUsage.uses}), 0)` }).from(commandUsage).get()?.total ?? 0;

const listed = new Map<string, string | null>();

export function loadBlacklist() {
    listed.clear();

    for(const row of db.select().from(blacklist).all()) {
        listed.set(row.id, row.reason);
    }
}

export const isBlacklisted = (...ids: (string | null | undefined)[]) => ids.some(id => id && listed.has(id));

export function addToBlacklist(id: string, kind: "user" | "guild", reason: string | null) {
    db.insert(blacklist).values({ id, kind, reason, createdAt: new Date() }).onConflictDoUpdate({ target: blacklist.id, set: { reason } }).run();
    listed.set(id, reason);
}

export function removeFromBlacklist(id: string) {
    listed.delete(id);

    return db.delete(blacklist).where(eq(blacklist.id, id)).run().changes;
}

export const blacklistEntries = () => db.select().from(blacklist).all();
