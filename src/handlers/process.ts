import type { Client } from "discord.js";
import { closeDb } from "../db/index.js";
import { logger } from "../utils/logger.js";

export function registerProcessHandlers(client: Client) {
    process.on("unhandledRejection", err => logger.error("Unhandled rejection:", err));
    process.on("uncaughtException", err => logger.error("Uncaught exception:", err));

    for(const signal of ["SIGINT", "SIGTERM"] as const) {
        process.once(signal, () => shutdown(client, signal));
    }
}

async function shutdown(client: Client, signal: string) {
    logger.info(`${signal} received, shutting down`);
    await client.destroy();
    closeDb();
    process.exit(0);
}
