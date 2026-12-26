import { and, eq } from "drizzle-orm";
import { db } from "./index.js";
import { channelLocks, lockdownChannels } from "./schema.js";

export type LockedChannel = typeof lockdownChannels.$inferSelect;
export type ChannelLock = typeof channelLocks.$inferSelect;

export const lockedChannels = (guildId: string) => db.select().from(lockdownChannels).where(eq(lockdownChannels.guildId, guildId)).all();

export function saveLocked(rows: LockedChannel[]) {
    if(!rows.length) {
        return;
    }

    db.insert(lockdownChannels).values(rows).onConflictDoNothing().run();
}

export const clearLocked = (guildId: string) => db.delete(lockdownChannels).where(eq(lockdownChannels.guildId, guildId)).run();

export function setLockdownPrevious(guildId: string, channelId: string, previous: LockedChannel["previous"]) {
    db.update(lockdownChannels).set({ previous }).where(and(eq(lockdownChannels.guildId, guildId), eq(lockdownChannels.channelId, channelId))).run();
}

export const getLock = (channelId: string) => db.select().from(channelLocks).where(eq(channelLocks.channelId, channelId)).get();

export function saveLock(lock: ChannelLock) {
    db.insert(channelLocks).values(lock).onConflictDoUpdate({ target: channelLocks.channelId, set: lock }).run();
}

export const removeLock = (channelId: string) => db.delete(channelLocks).where(eq(channelLocks.channelId, channelId)).run();
