import { and, desc, eq } from "drizzle-orm";
import { db } from "./index.js";
import { modNotes } from "./schema.js";

export function addNote(guildId: string, userId: string, authorId: string, text: string) {
    return db.insert(modNotes).values({ guildId, userId, authorId, text, createdAt: new Date() }).returning().get();
}

export const userNotes = (guildId: string, userId: string) => db.select().from(modNotes).where(and(eq(modNotes.guildId, guildId), eq(modNotes.userId, userId))).orderBy(desc(modNotes.id)).all();

export const deleteNote = (guildId: string, id: number) => db.delete(modNotes).where(and(eq(modNotes.guildId, guildId), eq(modNotes.id, id))).run().changes;
