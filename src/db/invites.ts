import { and, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "./index.js";
import { inviteJoins } from "./schema.js";

export function recordJoin(guildId: string, userId: string, inviterId: string | null, code: string | null) {
    const joinedAt = new Date();

    db.insert(inviteJoins).values({ guildId, userId, inviterId, code, joinedAt })
        .onConflictDoUpdate({ target: [inviteJoins.guildId, inviteJoins.userId], set: { inviterId, code, joinedAt, left: false } })
        .run();
}

export const markLeft = (guildId: string, userId: string) => db.update(inviteJoins).set({ left: true }).where(and(eq(inviteJoins.guildId, guildId), eq(inviteJoins.userId, userId))).returning().get();

export function inviteStats(guildId: string, inviterId: string) {
    const row = db.select({
        total: count(),
        left: sql<number>`coalesce(sum(${inviteJoins.left}), 0)`
    }).from(inviteJoins).where(and(eq(inviteJoins.guildId, guildId), eq(inviteJoins.inviterId, inviterId))).get();
    const total = row?.total ?? 0;
    const left = row?.left ?? 0;

    return { total, left, active: total - left };
}

export const invitedBy = (guildId: string, userId: string) => db.select().from(inviteJoins).where(and(eq(inviteJoins.guildId, guildId), eq(inviteJoins.userId, userId))).get();

export function topInviters(guildId: string, limit: number) {
    const active = sql<number>`sum(case when ${inviteJoins.left} = 0 then 1 else 0 end)`;

    return db.select({ inviterId: inviteJoins.inviterId, active })
        .from(inviteJoins)
        .where(and(eq(inviteJoins.guildId, guildId), isNotNull(inviteJoins.inviterId)))
        .groupBy(inviteJoins.inviterId)
        .orderBy(desc(active))
        .limit(limit)
        .all();
}
