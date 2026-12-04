import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Collection } from "discord.js";
import { logger } from "./logger.js";

const isModule = (file: string) => /\.(ts|js)$/.test(file) && !file.endsWith(".d.ts");

export async function loadModuleFiles<T>(folder: string, fresh = false) {
    const dir = join(import.meta.dirname, "..", folder);
    const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter(isModule);

    return Promise.all(files.map(async file => {
        const url = pathToFileURL(join(dir, file)).href;
        const mod = await import(fresh ? `${url}?v=${Date.now()}` : url);

        return { file, value: mod.default as T };
    }));
}

export async function loadModules<T>(folder: string, fresh = false) {
    const files = await loadModuleFiles<T>(folder, fresh);

    return files.map(f => f.value);
}

export function register<T>(target: Collection<string, T>, items: T[], keyOf: (item: T) => string, label: string) {
    for(const item of items) {
        target.set(keyOf(item), item);
    }

    logger.info(`Loaded ${items.length} ${label}(s)`);
}
