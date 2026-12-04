import Database from "better-sqlite3";
import { join } from "node:path";

const globalDb = globalThis as unknown as { botDb?: Database.Database };

function open() {
    const path = process.env.DATABASE_PATH || "data/bot.db";
    const full = path.startsWith("/") ? path : join(/*turbopackIgnore: true*/ process.cwd(), "..", path);
    const db = new Database(full);

    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");

    return db;
}

export const db = globalDb.botDb ?? (globalDb.botDb = open());
