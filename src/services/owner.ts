import { inspect } from "node:util";
import { Client, Message } from "discord.js";
import { addToBlacklist, blacklistEntries, removeFromBlacklist, topCommands, totalUses } from "../db/bot.js";
import { loadCommands } from "../handlers/commands.js";
import { loadComponents } from "../handlers/components.js";
import { cardMessage } from "../utils/card.js";
import { logger } from "../utils/logger.js";

const owners = new Set((process.env.OWNER_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean));

export async function loadOwners(client: Client) {
    const app = await client.application?.fetch().catch(() => null);
    const owner = app?.owner;

    if(owner && "members" in owner) {
        owner.members.forEach(m => owners.add(m.id));
        return;
    }

    if(owner) {
        owners.add(owner.id);
    }
}

export const isOwner = (userId: string) => owners.has(userId);

export const ownerIds = () => [...owners];

export function redact(text: string, secrets: (string | undefined)[]) {
    return secrets.filter((s): s is string => Boolean(s && s.length > 8)).reduce((out, secret) => out.split(secret).join("[redacted]"), text);
}

const block = (text: string) => `\`\`\`js\n${text.slice(0, 1900)}\n\`\`\``;

type OwnerCommand = (message: Message, args: string[], rest: string) => Promise<unknown>;

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

const commands: Record<string, OwnerCommand> = {
    async eval(message, _, code) {
        const started = performance.now();
        let output: string;

        try {
            const result = await new AsyncFunction("client", "message", code.includes("return") ? code : `return (${code})`)(message.client, message);
            output = typeof result === "string" ? result : inspect(result, { depth: 1 });
        } catch(err) {
            output = `Error: ${(err as Error).message}`;
        }

        const clean = redact(output, [process.env.DISCORD_TOKEN, message.client.token ?? undefined]);

        await message.reply(`${block(clean)}-# ${(performance.now() - started).toFixed(1)}ms`);
    },

    async reload(message) {
        const count = await loadCommands(message.client, true);
        await loadComponents(message.client, true);
        await message.reply(`🔁 Reloaded ${count} commands and the components. Services and events need a restart.`);
    },

    async servers(message) {
        const guilds = [...message.client.guilds.cache.values()].sort((a, b) => b.memberCount - a.memberCount);
        const lines = guilds.slice(0, 25).map(g => `**${g.name}** \`${g.id}\` ${g.memberCount.toLocaleString("en-US")} members`);

        await message.reply(cardMessage({ title: `In ${guilds.length} servers`, body: lines.join("\n"), footer: guilds.length > 25 ? "Showing the biggest 25" : undefined }));
    },

    async leave(message, [id]) {
        const guild = message.client.guilds.cache.get(id ?? "");

        if(!guild) {
            await message.reply("I'm not in a server with that ID.");
            return;
        }

        await guild.leave();
        await message.reply(`👋 Left **${guild.name}**.`);
    },

    async blacklist(message, [action, id, ...reason]) {
        if(action === "list") {
            const rows = blacklistEntries().map(r => `\`${r.id}\` ${r.kind}${r.reason ? `, ${r.reason}` : ""}`);
            await message.reply(rows.join("\n") || "Nobody is blacklisted.");
            return;
        }

        if(!id || !/^\d{17,20}$/.test(id)) {
            await message.reply("Usage: `blacklist add <id> [reason]`, `blacklist remove <id>` or `blacklist list`");
            return;
        }

        if(action === "remove") {
            await message.reply(removeFromBlacklist(id) ? `Removed \`${id}\`.` : "They weren't blacklisted.");
            return;
        }

        const kind = message.client.guilds.cache.has(id) ? "guild" : "user";
        addToBlacklist(id, kind, reason.join(" ") || null);

        await message.reply(`⛔ Blacklisted ${kind} \`${id}\`.`);
    },

    async stats(message) {
        const top = topCommands(10).map(c => `\`/${c.name}\` ${c.uses.toLocaleString("en-US")}`);

        await message.reply(cardMessage({ title: "Command usage", body: [`**Total** ${totalUses().toLocaleString("en-US")}`, "", ...top] }));
    }
};

export function ownerTrigger(content: string, botId: string, inDm: boolean) {
    const mention = content.match(new RegExp(`^<@!?${botId}>\\s*`));

    if(mention) {
        return content.slice(mention[0].length);
    }

    return inDm ? content : null;
}

export async function runOwnerCommand(message: Message) {
    const body = ownerTrigger(message.content, message.client.user.id, !message.inGuild());

    if(body === null || !isOwner(message.author.id)) {
        return false;
    }

    const [name = "", ...args] = body.trim().split(/\s+/);
    const command = commands[name.toLowerCase()];

    if(!command) {
        return false;
    }

    logger.info(`Owner command ${name} from ${message.author.username}`);
    await command(message, args, body.trim().slice(name.length).trim().replace(/^```(?:js)?\n?|```$/g, ""));

    return true;
}
