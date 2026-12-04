import "dotenv/config";
import { REST, Routes } from "discord.js";
import { getCommands } from "./handlers/commands.js";
import { logger } from "./utils/logger.js";

const { DISCORD_TOKEN, CLIENT_ID } = process.env;

if(!DISCORD_TOKEN || !CLIENT_ID) {
    throw new Error("Set DISCORD_TOKEN and CLIENT_ID in .env");
}

const commands = await getCommands();
const body = commands.map(cmd => cmd.data.toJSON());

await new REST().setToken(DISCORD_TOKEN).put(Routes.applicationCommands(CLIENT_ID), { body });

logger.info(`Deployed ${body.length} command(s) globally`);
