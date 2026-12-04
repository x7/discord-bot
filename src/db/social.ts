import { and, desc, eq, or, sql } from "drizzle-orm";
import { db } from "./index.js";
import { marriages, pets, todos, triviaStats } from "./schema.js";

export type Pet = typeof pets.$inferSelect;

export const partnerOf = (guildId: string, userId: string) => db.select().from(marriages).where(and(eq(marriages.guildId, guildId), eq(marriages.userId, userId))).get();

export function marry(guildId: string, a: string, b: string) {
    const since = new Date();

    db.insert(marriages).values([{ guildId, userId: a, partnerId: b, since }, { guildId, userId: b, partnerId: a, since }]).run();
}

export const divorce = (guildId: string, userId: string) => db.delete(marriages).where(and(eq(marriages.guildId, guildId), or(eq(marriages.userId, userId), eq(marriages.partnerId, userId)))).run().changes;

const petFor = (guildId: string, userId: string) => and(eq(pets.guildId, guildId), eq(pets.userId, userId));

export const getPet = (guildId: string, userId: string) => db.select().from(pets).where(petFor(guildId, userId)).get();

export function adoptPet(guildId: string, userId: string, name: string, kind: string) {
    const now = new Date();

    return db.insert(pets).values({ guildId, userId, name, kind, fedAt: now, playedAt: now, adoptedAt: now }).returning().get();
}

export const updatePet = (guildId: string, userId: string, changes: Partial<Pick<Pet, "name" | "xp" | "fedAt" | "playedAt">>) => db.update(pets).set(changes).where(petFor(guildId, userId)).returning().get();

export const releasePet = (guildId: string, userId: string) => db.delete(pets).where(petFor(guildId, userId)).run().changes;

export const userTodos = (userId: string) => db.select().from(todos).where(eq(todos.userId, userId)).orderBy(todos.done, todos.id).all();

export const addTodo = (userId: string, text: string) => db.insert(todos).values({ userId, text, createdAt: new Date() }).returning().get();

export const setTodoDone = (userId: string, id: number, done: boolean) => db.update(todos).set({ done }).where(and(eq(todos.userId, userId), eq(todos.id, id))).run().changes;

export const removeTodo = (userId: string, id: number) => db.delete(todos).where(and(eq(todos.userId, userId), eq(todos.id, id))).run().changes;

export const clearDoneTodos = (userId: string) => db.delete(todos).where(and(eq(todos.userId, userId), eq(todos.done, true))).run().changes;

export function recordTrivia(guildId: string, userId: string, correct: boolean) {
    const col = correct ? "correct" : "wrong";

    db.insert(triviaStats).values({ guildId, userId, [col]: 1 })
        .onConflictDoUpdate({ target: [triviaStats.guildId, triviaStats.userId], set: { [col]: sql`${triviaStats[col]} + 1` } })
        .run();
}

export const triviaBoard = (guildId: string, limit: number) => db.select().from(triviaStats).where(eq(triviaStats.guildId, guildId)).orderBy(desc(triviaStats.correct)).limit(limit).all();

export const triviaStatsFor = (guildId: string, userId: string) => db.select().from(triviaStats).where(and(eq(triviaStats.guildId, guildId), eq(triviaStats.userId, userId))).get();
