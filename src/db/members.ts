import { and, eq } from "drizzle-orm";
import { db } from "./index.js";
import { boosterRoles, savedRoles } from "./schema.js";

const savedFor = (guildId: string, userId: string) => and(eq(savedRoles.guildId, guildId), eq(savedRoles.userId, userId));

export function saveRoles(guildId: string, userId: string, roleIds: string[]) {
    db.insert(savedRoles).values({ guildId, userId, roleIds }).onConflictDoUpdate({ target: [savedRoles.guildId, savedRoles.userId], set: { roleIds } }).run();
}

export const takeSavedRoles = (guildId: string, userId: string) => db.delete(savedRoles).where(savedFor(guildId, userId)).returning().get()?.roleIds ?? [];

const boosterFor = (guildId: string, userId: string) => and(eq(boosterRoles.guildId, guildId), eq(boosterRoles.userId, userId));

export const getBoosterRole = (guildId: string, userId: string) => db.select().from(boosterRoles).where(boosterFor(guildId, userId)).get();

export function setBoosterRole(guildId: string, userId: string, roleId: string) {
    db.insert(boosterRoles).values({ guildId, userId, roleId }).onConflictDoUpdate({ target: [boosterRoles.guildId, boosterRoles.userId], set: { roleId } }).run();
}

export const removeBoosterRole = (guildId: string, userId: string) => db.delete(boosterRoles).where(boosterFor(guildId, userId)).returning().get();
