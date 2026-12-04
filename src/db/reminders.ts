import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "./index.js";
import { reminders } from "./schema.js";

export type Reminder = typeof reminders.$inferSelect;

export function addReminder(values: Omit<Reminder, "id">) {
    return db.insert(reminders).values(values).returning().get();
}

export const userReminders = (userId: string) => db.select().from(reminders).where(eq(reminders.userId, userId)).orderBy(asc(reminders.dueAt)).all();

export const dueReminders = (now: Date) => db.select().from(reminders).where(lte(reminders.dueAt, now)).all();

export function deleteReminder(id: number, userId?: string) {
    const where = userId ? and(eq(reminders.id, id), eq(reminders.userId, userId)) : eq(reminders.id, id);

    return db.delete(reminders).where(where).run().changes;
}
