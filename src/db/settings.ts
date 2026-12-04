import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { guildSettings } from "./schema.js";

export type Settings = typeof guildSettings.$inferSelect;

export type SettingChanges = Partial<Omit<Settings, "guildId">>;

export function getSettings(guildId: string): Settings {
    const row = db.select().from(guildSettings).where(eq(guildSettings.guildId, guildId)).get();

    if(row) {
        return row;
    }

    return db.insert(guildSettings).values({ guildId }).onConflictDoNothing().returning().get()
        ?? db.select().from(guildSettings).where(eq(guildSettings.guildId, guildId)).get()!;
}

export function updateSettings(guildId: string, changes: SettingChanges) {
    db.insert(guildSettings)
        .values({ guildId, ...changes })
        .onConflictDoUpdate({ target: guildSettings.guildId, set: changes })
        .run();
}
