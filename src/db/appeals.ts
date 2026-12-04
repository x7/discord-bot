import { and, eq } from "drizzle-orm";
import { db } from "./index.js";
import { appeals } from "./schema.js";

export type Appeal = typeof appeals.$inferSelect;

export const addAppeal = (guildId: string, userId: string, text: string) => db.insert(appeals).values({ guildId, userId, text, createdAt: new Date() }).returning().get();

export const getAppeal = (id: number) => db.select().from(appeals).where(eq(appeals.id, id)).get();

export const pendingAppeal = (guildId: string, userId: string) => db.select().from(appeals).where(and(eq(appeals.guildId, guildId), eq(appeals.userId, userId), eq(appeals.status, "pending"))).get();

export const setAppealStatus = (id: number, status: Appeal["status"]) => db.update(appeals).set({ status }).where(eq(appeals.id, id)).run();
