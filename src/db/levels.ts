import { and, asc, count, desc, eq, gt, lte, sql } from "drizzle-orm";
import { db } from "./index.js";
import { levelRewards, levels, xpDaily, xpMultipliers } from "./schema.js";

const forUser = (guildId: string, userId: string) => and(eq(levels.guildId, guildId), eq(levels.userId, userId));

export function getLevelRow(guildId: string, userId: string) {
    return db.select().from(levels).where(forUser(guildId, userId)).get();
}

export const dayNumber = (date = new Date()) => Math.floor(date.getTime() / 86_400_000);

function logDaily(guildId: string, userId: string, amount: number) {
    db.insert(xpDaily)
        .values({ guildId, userId, day: dayNumber(), xp: amount })
        .onConflictDoUpdate({ target: [xpDaily.guildId, xpDaily.userId, xpDaily.day], set: { xp: sql`${xpDaily.xp} + ${amount}` } })
        .run();
}

export function addXp(guildId: string, userId: string, amount: number, touch = true) {
    const now = new Date();
    const set = touch ? { xp: sql`max(0, ${levels.xp} + ${amount})`, lastXpAt: now } : { xp: sql`max(0, ${levels.xp} + ${amount})` };

    if(amount > 0) {
        logDaily(guildId, userId, amount);
    }

    return db.insert(levels)
        .values({ guildId, userId, xp: Math.max(0, amount), lastXpAt: touch ? now : new Date(0) })
        .onConflictDoUpdate({ target: [levels.guildId, levels.userId], set })
        .returning()
        .get().xp;
}

export function setXp(guildId: string, userId: string, xp: number) {
    db.insert(levels).values({ guildId, userId, xp, lastXpAt: new Date(0) }).onConflictDoUpdate({ target: [levels.guildId, levels.userId], set: { xp } }).run();
}

export function resetXp(guildId: string, userId?: string) {
    const where = userId ? forUser(guildId, userId) : eq(levels.guildId, guildId);
    const dailyWhere = userId ? and(eq(xpDaily.guildId, guildId), eq(xpDaily.userId, userId)) : eq(xpDaily.guildId, guildId);

    db.delete(xpDaily).where(dailyWhere).run();

    return db.delete(levels).where(where).run().changes;
}

export function periodLeaderboard(guildId: string, days: number, offset: number, limit: number) {
    const total = sql<number>`sum(${xpDaily.xp})`;

    return db.select({ userId: xpDaily.userId, xp: total })
        .from(xpDaily)
        .where(and(eq(xpDaily.guildId, guildId), gt(xpDaily.day, dayNumber() - days)))
        .groupBy(xpDaily.userId)
        .orderBy(desc(total))
        .limit(limit)
        .offset(offset)
        .all();
}

export function countPeriod(guildId: string, days: number) {
    return db.select({ total: sql<number>`count(distinct ${xpDaily.userId})` }).from(xpDaily).where(and(eq(xpDaily.guildId, guildId), gt(xpDaily.day, dayNumber() - days))).get()?.total ?? 0;
}

export const listMultipliers = (guildId: string) => db.select().from(xpMultipliers).where(eq(xpMultipliers.guildId, guildId)).all();

export function setMultiplier(guildId: string, roleId: string, multiplier: number) {
    db.insert(xpMultipliers).values({ guildId, roleId, multiplier }).onConflictDoUpdate({ target: [xpMultipliers.guildId, xpMultipliers.roleId], set: { multiplier } }).run();
}

export const removeMultiplier = (guildId: string, roleId: string) => db.delete(xpMultipliers).where(and(eq(xpMultipliers.guildId, guildId), eq(xpMultipliers.roleId, roleId))).run().changes;

export function rankOf(guildId: string, xp: number) {
    const above = db.select({ total: count() }).from(levels).where(and(eq(levels.guildId, guildId), gt(levels.xp, xp))).get();

    return (above?.total ?? 0) + 1;
}

export function countRanked(guildId: string) {
    return db.select({ total: count() }).from(levels).where(eq(levels.guildId, guildId)).get()?.total ?? 0;
}

export function leaderboard(guildId: string, offset: number, limit: number) {
    return db.select().from(levels).where(eq(levels.guildId, guildId)).orderBy(desc(levels.xp)).limit(limit).offset(offset).all();
}

export function listRewards(guildId: string) {
    return db.select().from(levelRewards).where(eq(levelRewards.guildId, guildId)).orderBy(asc(levelRewards.level)).all();
}

export function rewardsUpTo(guildId: string, level: number) {
    return db.select().from(levelRewards).where(and(eq(levelRewards.guildId, guildId), lte(levelRewards.level, level))).all();
}

export function setReward(guildId: string, level: number, roleId: string) {
    db.insert(levelRewards)
        .values({ guildId, level, roleId })
        .onConflictDoUpdate({ target: [levelRewards.guildId, levelRewards.level], set: { roleId } })
        .run();
}

export function removeReward(guildId: string, level: number) {
    return db.delete(levelRewards).where(and(eq(levelRewards.guildId, guildId), eq(levelRewards.level, level))).run().changes;
}
