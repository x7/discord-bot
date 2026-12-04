import { and, eq } from "drizzle-orm";
import { db } from "./index.js";
import { reactionRoles } from "./schema.js";

const forEmoji = (messageId: string, emoji: string) => and(eq(reactionRoles.messageId, messageId), eq(reactionRoles.emoji, emoji));

export function setReactionRole(guildId: string, messageId: string, emoji: string, roleId: string) {
    db.insert(reactionRoles).values({ guildId, messageId, emoji, roleId }).onConflictDoUpdate({ target: [reactionRoles.messageId, reactionRoles.emoji], set: { roleId } }).run();
}

export const reactionRole = (messageId: string, emoji: string) => db.select().from(reactionRoles).where(forEmoji(messageId, emoji)).get();

export const removeReactionRole = (messageId: string, emoji: string) => db.delete(reactionRoles).where(forEmoji(messageId, emoji)).run().changes;

export const guildReactionRoles = (guildId: string) => db.select().from(reactionRoles).where(eq(reactionRoles.guildId, guildId)).all();
