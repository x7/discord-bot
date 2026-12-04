import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { logger } from "../utils/logger.js";
import * as schema from "./schema.js";

const path = process.env.DATABASE_PATH || "data/bot.db";

mkdirSync(dirname(path), { recursive: true });

const sqlite = new Database(path);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("busy_timeout = 5000");

export const db = drizzle(sqlite, { schema });

export function migrateDb() {
    migrate(db, { migrationsFolder: join(import.meta.dirname, "..", "..", "drizzle") });
    logger.info(`Database ready at ${path}`);
}

export const closeDb = () => sqlite.close();

export const backupDb = (target: string) => sqlite.backup(target);
