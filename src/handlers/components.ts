import type { Client } from "discord.js";
import type { ComponentHandler } from "../types.js";
import { loadModules, register } from "../utils/loadModules.js";

export async function loadComponents(client: Client, fresh = false) {
    const components = await loadModules<ComponentHandler<any>>("components", fresh);

    client.components.clear();
    register(client.components, components, c => `${c.type}:${c.id}`, "component");
}
