import "dotenv/config";
import { join } from "node:path";
import { ShardingManager } from "discord.js";
import { prepareDb } from "./db/startup.js";
import { logger } from "./utils/logger.js";

prepareDb();

const isTs = import.meta.filename.endsWith(".ts");
const manager = new ShardingManager(join(import.meta.dirname, isTs ? "index.ts" : "index.js"), {
    token: process.env.DISCORD_TOKEN,
    totalShards: process.env.SHARDS ? Number(process.env.SHARDS) : "auto",
    execArgv: isTs ? ["--import", "tsx"] : []
});

manager.on("shardCreate", shard => {
    logger.info(`Shard ${shard.id} starting`);
    shard.on("death", () => logger.warn(`Shard ${shard.id} died, restarting`));
});

await manager.spawn();
