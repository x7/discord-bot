import { and, asc, eq, ne, or, isNull } from "drizzle-orm";
import { db } from "./index.js";
import { birthdays } from "./schema.js";

export type Birthday = typeof birthdays.$inferSelect;

const forUser = (guildId: string, userId: string) => and(eq(birthdays.guildId, guildId), eq(birthdays.userId, userId));

export function setBirthday(guildId: string, userId: string, month: number, day: number) {
    db.insert(birthdays).values({ guildId, userId, month, day }).onConflictDoUpdate({ target: [birthdays.guildId, birthdays.userId], set: { month, day, lastYear: null } }).run();
}

export const getBirthday = (guildId: string, userId: string) => db.select().from(birthdays).where(forUser(guildId, userId)).get();

export const removeBirthday = (guildId: string, userId: string) => db.delete(birthdays).where(forUser(guildId, userId)).run().changes;

export const guildBirthdays = (guildId: string) => db.select().from(birthdays).where(eq(birthdays.guildId, guildId)).orderBy(asc(birthdays.month), asc(birthdays.day)).all();

export function birthdaysToCelebrate(month: number, day: number, year: number) {
    return db.select().from(birthdays).where(and(eq(birthdays.month, month), eq(birthdays.day, day), or(isNull(birthdays.lastYear), ne(birthdays.lastYear, year)))).all();
}

export const markCelebrated = (guildId: string, userId: string, year: number) => db.update(birthdays).set({ lastYear: year }).where(forUser(guildId, userId)).run();

export const celebratedBefore = (year: number, month: number, day: number) => db.select().from(birthdays).where(and(eq(birthdays.lastYear, year), or(ne(birthdays.month, month), ne(birthdays.day, day)))).all();
