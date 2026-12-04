import { and, count, desc, eq } from "drizzle-orm";
import { db } from "./index.js";
import { warnings } from "./schema.js";

export type Warning = typeof warnings.$inferSelect;

const forUser = (guildId: string, userId: string) => and(eq(warnings.guildId, guildId), eq(warnings.userId, userId));

export function addWarning(guildId: string, userId: string, moderatorId: string, reason: string) {
    return db.insert(warnings)
        .values({ guildId, userId, moderatorId, reason, createdAt: new Date() })
        .returning()
        .get();
}

export function userWarnings(guildId: string, userId: string) {
    return db.select().from(warnings).where(forUser(guildId, userId)).orderBy(desc(warnings.id)).all();
}

export function countWarnings(guildId: string, userId: string) {
    return db.select({ total: count() }).from(warnings).where(forUser(guildId, userId)).get()?.total ?? 0;
}

export function removeWarning(guildId: string, userId: string, id: number) {
    return db.delete(warnings).where(and(forUser(guildId, userId), eq(warnings.id, id))).run().changes;
}

export function clearWarnings(guildId: string, userId: string) {
    return db.delete(warnings).where(forUser(guildId, userId)).run().changes;
}
