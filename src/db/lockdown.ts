import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { lockdownChannels } from "./schema.js";

export type LockedChannel = typeof lockdownChannels.$inferSelect;

export const lockedChannels = (guildId: string) => db.select().from(lockdownChannels).where(eq(lockdownChannels.guildId, guildId)).all();

export function saveLocked(rows: LockedChannel[]) {
    if(!rows.length) {
        return;
    }

    db.insert(lockdownChannels).values(rows).onConflictDoNothing().run();
}

export const clearLocked = (guildId: string) => db.delete(lockdownChannels).where(eq(lockdownChannels.guildId, guildId)).run();
