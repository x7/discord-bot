import { dirname } from "node:path";
import type { Client } from "discord.js";
import type { Command } from "../types.js";
import { loadModuleFiles, register } from "../utils/loadModules.js";

export async function getCommands(fresh = false) {
    const files = await loadModuleFiles<Command>("commands", fresh);

    return files.map(({ file, value }) => Object.assign(value, { category: dirname(file) === "." ? "general" : dirname(file) }));
}

export async function loadCommands(client: Client, fresh = false) {
    const commands = await getCommands(fresh);

    client.commands.clear();
    register(client.commands, commands, cmd => cmd.data.name, "command");

    return commands.length;
}
