import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "./index.js";
import { dayNumber } from "./levels.js";
import { channelActivity, xpDaily } from "./schema.js";

export function countMessage(guildId: string, channelId: string) {
    db.insert(channelActivity)
        .values({ guildId, channelId, day: dayNumber(), messages: 1 })
        .onConflictDoUpdate({ target: [channelActivity.guildId, channelActivity.channelId, channelActivity.day], set: { messages: sql`${channelActivity.messages} + 1` } })
        .run();
}

export function topChannels(guildId: string, days: number, limit: number) {
    const total = sql<number>`sum(${channelActivity.messages})`;

    return db.select({ channelId: channelActivity.channelId, messages: total })
        .from(channelActivity)
        .where(and(eq(channelActivity.guildId, guildId), gt(channelActivity.day, dayNumber() - days)))
        .groupBy(channelActivity.channelId)
        .orderBy(desc(total))
        .limit(limit)
        .all();
}

export function messagesPerDay(guildId: string, days: number) {
    return db.select({ day: channelActivity.day, messages: sql<number>`sum(${channelActivity.messages})` })
        .from(channelActivity)
        .where(and(eq(channelActivity.guildId, guildId), gt(channelActivity.day, dayNumber() - days)))
        .groupBy(channelActivity.day)
        .orderBy(channelActivity.day)
        .all();
}

export function activeMembers(guildId: string, days: number) {
    return db.select({ total: sql<number>`count(distinct ${xpDaily.userId})` }).from(xpDaily).where(and(eq(xpDaily.guildId, guildId), gt(xpDaily.day, dayNumber() - days))).get()?.total ?? 0;
}
