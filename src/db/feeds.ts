import { and, eq } from "drizzle-orm";
import { db } from "./index.js";
import { feeds } from "./schema.js";

export type Feed = typeof feeds.$inferSelect;

export const addFeed = (values: Omit<Feed, "id">) => db.insert(feeds).values(values).returning().get();

export const guildFeeds = (guildId: string) => db.select().from(feeds).where(eq(feeds.guildId, guildId)).all();

export const allFeeds = () => db.select().from(feeds).all();

export const setFeedSeen = (id: number, lastSeen: string) => db.update(feeds).set({ lastSeen }).where(eq(feeds.id, id)).run();

export const removeFeed = (guildId: string, id: number) => db.delete(feeds).where(and(eq(feeds.guildId, guildId), eq(feeds.id, id))).run().changes;
