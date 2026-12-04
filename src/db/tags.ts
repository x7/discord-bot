import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "./index.js";
import { tags } from "./schema.js";

const byName = (guildId: string, name: string) => and(eq(tags.guildId, guildId), eq(tags.name, name));

export const getTag = (guildId: string, name: string) => db.select().from(tags).where(byName(guildId, name)).get();

export const guildTags = (guildId: string) => db.select().from(tags).where(eq(tags.guildId, guildId)).orderBy(asc(tags.name)).all();

export function createTag(guildId: string, name: string, content: string, createdBy: string) {
    return db.insert(tags).values({ guildId, name, content, createdBy }).onConflictDoNothing().run().changes;
}

export const editTag = (guildId: string, name: string, content: string) => db.update(tags).set({ content }).where(byName(guildId, name)).run().changes;

export const deleteTag = (guildId: string, name: string) => db.delete(tags).where(byName(guildId, name)).run().changes;

export function useTag(guildId: string, name: string) {
    db.update(tags).set({ uses: sql`${tags.uses} + 1` }).where(byName(guildId, name)).run();
}
