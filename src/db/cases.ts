import { and, asc, desc, eq, lte } from "drizzle-orm";
import { db } from "./index.js";
import { cases } from "./schema.js";

export type Case = typeof cases.$inferSelect;

export type CaseInput = Omit<Case, "id" | "createdAt" | "resolved" | "expiresAt"> & { expiresAt?: Date | null };

export const addCase = (input: CaseInput) => db.insert(cases).values({ ...input, createdAt: new Date() }).returning().get();

export const getCase = (guildId: string, id: number) => db.select().from(cases).where(and(eq(cases.guildId, guildId), eq(cases.id, id))).get();

export const userCases = (guildId: string, userId: string) => db.select().from(cases).where(and(eq(cases.guildId, guildId), eq(cases.userId, userId))).orderBy(desc(cases.id)).all();

export const setCaseReason = (guildId: string, id: number, reason: string) => db.update(cases).set({ reason }).where(and(eq(cases.guildId, guildId), eq(cases.id, id))).run().changes;

export const expiredCases = (now: Date) => db.select().from(cases).where(and(eq(cases.resolved, false), lte(cases.expiresAt, now))).orderBy(asc(cases.expiresAt)).all();

export function resolveCases(guildId: string, userId: string, action: string) {
    db.update(cases).set({ resolved: true }).where(and(eq(cases.guildId, guildId), eq(cases.userId, userId), eq(cases.action, action))).run();
}

export const resolveCase = (id: number) => db.update(cases).set({ resolved: true }).where(eq(cases.id, id)).run();
