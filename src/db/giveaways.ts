import { and, count, eq, lte } from "drizzle-orm";
import { db } from "./index.js";
import { giveawayEntries, giveaways } from "./schema.js";

export type Giveaway = typeof giveaways.$inferSelect;

export function createGiveaway(values: Omit<Giveaway, "id" | "messageId" | "ended">) {
    return db.insert(giveaways).values(values).returning().get();
}

export function setGiveawayMessage(id: number, messageId: string) {
    db.update(giveaways).set({ messageId }).where(eq(giveaways.id, id)).run();
}

export const getGiveaway = (id: number) => db.select().from(giveaways).where(eq(giveaways.id, id)).get();

export const guildGiveaways = (guildId: string) => db.select().from(giveaways).where(eq(giveaways.guildId, guildId)).all();

export const dueGiveaways = (now: Date) => db.select().from(giveaways).where(and(eq(giveaways.ended, false), lte(giveaways.endsAt, now))).all();

export function markEnded(id: number) {
    return db.update(giveaways).set({ ended: true, endsAt: new Date() }).where(and(eq(giveaways.id, id), eq(giveaways.ended, false))).run().changes > 0;
}

export function toggleEntry(giveawayId: number, userId: string) {
    const removed = db.delete(giveawayEntries).where(and(eq(giveawayEntries.giveawayId, giveawayId), eq(giveawayEntries.userId, userId))).run().changes;

    if(removed) {
        return false;
    }

    db.insert(giveawayEntries).values({ giveawayId, userId }).run();

    return true;
}

export const entries = (giveawayId: number) => db.select().from(giveawayEntries).where(eq(giveawayEntries.giveawayId, giveawayId)).all().map(e => e.userId);

export const entryCount = (giveawayId: number) => db.select({ total: count() }).from(giveawayEntries).where(eq(giveawayEntries.giveawayId, giveawayId)).get()?.total ?? 0;
