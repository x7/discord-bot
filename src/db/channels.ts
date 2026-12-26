import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "./index.js";
import { autoDelete, channelGames, channelLocks, scheduledMessages, statsChannels, tempChannels } from "./schema.js";

export type StatsKind = typeof statsChannels.$inferSelect["kind"];
export type ChannelGame = typeof channelGames.$inferSelect;
export type Scheduled = typeof scheduledMessages.$inferSelect;

export const addTempChannel = (channelId: string, guildId: string, ownerId: string) => db.insert(tempChannels).values({ channelId, guildId, ownerId }).run();

export const getTempChannel = (channelId: string) => db.select().from(tempChannels).where(eq(tempChannels.channelId, channelId)).get();

export const setTempOwner = (channelId: string, ownerId: string) => db.update(tempChannels).set({ ownerId }).where(eq(tempChannels.channelId, channelId)).run();

export const removeTempChannel = (channelId: string) => db.delete(tempChannels).where(eq(tempChannels.channelId, channelId)).run();

export const allTempChannels = () => db.select().from(tempChannels).all();

export const addStatsChannel = (channelId: string, guildId: string, kind: StatsKind) => db.insert(statsChannels).values({ channelId, guildId, kind }).run();

export const guildStatsChannels = (guildId: string) => db.select().from(statsChannels).where(eq(statsChannels.guildId, guildId)).all();

export const allStatsChannels = () => db.select().from(statsChannels).all();

export const removeStatsChannel = (channelId: string) => db.delete(statsChannels).where(eq(statsChannels.channelId, channelId)).run().changes;

export const addScheduled = (values: Omit<Scheduled, "id">) => db.insert(scheduledMessages).values(values).returning().get();

export const guildScheduled = (guildId: string) => db.select().from(scheduledMessages).where(eq(scheduledMessages.guildId, guildId)).orderBy(asc(scheduledMessages.nextAt)).all();

export const dueScheduled = (now: Date) => db.select().from(scheduledMessages).where(lte(scheduledMessages.nextAt, now)).all();

export const rescheduled = (id: number, nextAt: Date) => db.update(scheduledMessages).set({ nextAt }).where(eq(scheduledMessages.id, id)).run();

export const removeScheduled = (guildId: string, id: number) => db.delete(scheduledMessages).where(and(eq(scheduledMessages.guildId, guildId), eq(scheduledMessages.id, id))).run().changes;

export function setAutoDelete(channelId: string, guildId: string, seconds: number) {
    db.insert(autoDelete).values({ channelId, guildId, seconds }).onConflictDoUpdate({ target: autoDelete.channelId, set: { seconds } }).run();
}

export const getAutoDelete = (channelId: string) => db.select().from(autoDelete).where(eq(autoDelete.channelId, channelId)).get();

export const allAutoDelete = () => db.select().from(autoDelete).all();

export const guildAutoDelete = (guildId: string) => db.select().from(autoDelete).where(eq(autoDelete.guildId, guildId)).all();

export const removeAutoDelete = (channelId: string) => db.delete(autoDelete).where(eq(autoDelete.channelId, channelId)).run().changes;

export function setChannelGame(channelId: string, guildId: string, kind: ChannelGame["kind"]) {
    db.insert(channelGames).values({ channelId, guildId, kind }).onConflictDoUpdate({ target: channelGames.channelId, set: { kind, count: 0, lastUserId: null, lastWord: null } }).run();
}

export const getChannelGame = (channelId: string) => db.select().from(channelGames).where(eq(channelGames.channelId, channelId)).get();

export const guildChannelGames = (guildId: string) => db.select().from(channelGames).where(eq(channelGames.guildId, guildId)).all();

export const updateChannelGame = (channelId: string, changes: Partial<Omit<ChannelGame, "channelId" | "guildId" | "kind">>) => db.update(channelGames).set(changes).where(eq(channelGames.channelId, channelId)).run();

export const removeChannelGame = (channelId: string) => db.delete(channelGames).where(eq(channelGames.channelId, channelId)).run().changes;

export function forgetChannel(channelId: string) {
    db.delete(tempChannels).where(eq(tempChannels.channelId, channelId)).run();
    db.delete(statsChannels).where(eq(statsChannels.channelId, channelId)).run();
    db.delete(autoDelete).where(eq(autoDelete.channelId, channelId)).run();
    db.delete(channelGames).where(eq(channelGames.channelId, channelId)).run();
    db.delete(channelLocks).where(eq(channelLocks.channelId, channelId)).run();
}
