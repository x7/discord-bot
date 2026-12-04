import { and, asc, eq } from "drizzle-orm";
import { db } from "./index.js";
import { punishments } from "./schema.js";

export type Punishment = typeof punishments.$inferSelect;

export const listPunishments = (guildId: string) => db.select().from(punishments).where(eq(punishments.guildId, guildId)).orderBy(asc(punishments.warns)).all();

export const punishmentAt = (guildId: string, warns: number) => db.select().from(punishments).where(and(eq(punishments.guildId, guildId), eq(punishments.warns, warns))).get();

export function setPunishment(step: Punishment) {
    db.insert(punishments).values(step).onConflictDoUpdate({ target: [punishments.guildId, punishments.warns], set: { action: step.action, minutes: step.minutes } }).run();
}

export const removePunishment = (guildId: string, warns: number) => db.delete(punishments).where(and(eq(punishments.guildId, guildId), eq(punishments.warns, warns))).run().changes;
