import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { backupDb } from "../db/index.js";
import { logger } from "../utils/logger.js";

export const KEEP_BACKUPS = 7;

export function backupName(date = new Date()) {
    return `bot-${date.toISOString().slice(0, 10)}.db`;
}

export function pruneBackups(dir: string, keep = KEEP_BACKUPS) {
    const files = readdirSync(dir).filter(f => /^bot-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
    const old = files.slice(0, Math.max(0, files.length - keep));

    for(const file of old) {
        rmSync(join(dir, file));
    }

    return old;
}

export async function dailyBackup(dbPath = process.env.DATABASE_PATH || "data/bot.db") {
    const dir = join(dirname(dbPath), "backups");
    const target = join(dir, backupName());

    mkdirSync(dir, { recursive: true });

    if(readdirSync(dir).includes(backupName())) {
        return null;
    }

    await backupDb(target);
    const removed = pruneBackups(dir);

    logger.info(`Backed up the database to ${target}${removed.length ? `, removed ${removed.length} old backup(s)` : ""}`);

    return target;
}
