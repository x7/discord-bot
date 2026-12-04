import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { starboard } from "./schema.js";

export const starboardEntry = (messageId: string) => db.select().from(starboard).where(eq(starboard.messageId, messageId)).get();

export function saveStarboardEntry(messageId: string, guildId: string, starboardMessageId: string) {
    db.insert(starboard).values({ messageId, guildId, starboardMessageId }).onConflictDoNothing().run();
}

export function deleteStarboardEntry(messageId: string) {
    db.delete(starboard).where(eq(starboard.messageId, messageId)).run();
}
