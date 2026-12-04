import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ApplicationCommandOptionType, ApplicationCommandType, type RESTPostAPIChatInputApplicationCommandsJSONBody } from "discord.js";
import { getCommands } from "./handlers/commands.js";

const T = ApplicationCommandOptionType;
const out = join(import.meta.dirname, "..", "web", "data", "commands.json");

const commands = (await getCommands())
    .map(cmd => ({ category: cmd.category, json: cmd.data.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody }))
    .filter(cmd => (cmd.json.type ?? ApplicationCommandType.ChatInput) === ApplicationCommandType.ChatInput);

const list = commands.map(({ category, json }) => {
    const subs = (json.options ?? []).flatMap(opt => {
        if(opt.type === T.SubcommandGroup) {
            return (opt.options ?? []).map(sub => `${opt.name} ${sub.name}`);
        }

        return opt.type === T.Subcommand ? [opt.name] : [];
    });

    return { name: json.name, description: json.description, category: category ?? "general", subcommands: subs, staff: Boolean(json.default_member_permissions) };
}).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

mkdirSync(join(out, ".."), { recursive: true });
writeFileSync(out, JSON.stringify(list, null, 2));

console.log(`Wrote ${list.length} commands to ${out}`);
