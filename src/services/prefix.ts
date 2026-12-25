import {
    APIApplicationCommandOption,
    ApplicationCommandOptionType,
    ChatInputCommandInteraction,
    Message,
    MessageFlags
} from "discord.js";
import { isBlacklisted } from "../db/bot.js";
import { getSettings } from "../db/settings.js";
import { guard, missingPermissions, runCommand } from "../handlers/interactions.js";
import type { SlashCommand } from "../types.js";

type Resolved = string | number | boolean | object | null;

interface Parsed {
    group: string | null;
    sub: string | null;
    values: Map<string, string>;
}

const T = ApplicationCommandOptionType;

export function tokenize(input: string) {
    const ret: string[] = [];

    for(const [, quoted, plain] of input.matchAll(/"([^"]*)"|(\S+)/g)) {
        ret.push(quoted ?? plain);
    }

    return ret;
}

function leafOptions(options: APIApplicationCommandOption[], tokens: string[]) {
    const first = options.find(o => o.type === T.SubcommandGroup && o.name === tokens[0]?.toLowerCase());

    if(first && first.type === T.SubcommandGroup) {
        const sub = first.options?.find(o => o.name === tokens[1]?.toLowerCase());

        return { group: first.name, sub: sub?.name ?? null, options: sub?.options ?? [], used: 2 };
    }

    const sub = options.find(o => o.type === T.Subcommand && o.name === tokens[0]?.toLowerCase());

    if(sub && sub.type === T.Subcommand) {
        return { group: null, sub: sub.name, options: sub.options ?? [], used: 1 };
    }

    return { group: null, sub: null, options, used: 0 };
}

const isRequired = (opt: APIApplicationCommandOption) => "required" in opt && Boolean(opt.required);

export function greedyOption(options: APIApplicationCommandOption[]) {
    const firstOptionalText = options.findIndex(o => o.type === T.String && !isRequired(o));
    const limit = firstOptionalText === -1 ? options.length - 1 : firstOptionalText;

    return options.slice(0, limit + 1).filter(o => o.type === T.String).at(-1) ?? null;
}

export function parseArgs(command: SlashCommand, rawArgs: string): Parsed & { leaf: APIApplicationCommandOption[]; needsSub: boolean } {
    const json = command.data.toJSON();
    const tokens = tokenize(rawArgs);
    const { group, sub, options, used } = leafOptions(json.options ?? [], tokens);
    const hasSubs = (json.options ?? []).some(o => o.type === T.Subcommand || o.type === T.SubcommandGroup);
    const rest = tokens.slice(used);
    const values = new Map<string, string>();
    const named = rest.filter(t => /^\w+:/.test(t) && options.some(o => o.name === t.split(":")[0]));
    const positional = rest.filter(t => !named.includes(t));

    for(const token of named) {
        const idx = token.indexOf(":");
        values.set(token.slice(0, idx), token.slice(idx + 1));
    }

    const free = options.filter(o => !values.has(o.name));
    const greedy = greedyOption(free);
    let pos = 0;

    for(const opt of free) {
        if(pos >= positional.length) {
            break;
        }

        values.set(opt.name, opt === greedy ? positional.slice(pos).join(" ") : positional[pos]);
        pos = opt === greedy ? positional.length : pos + 1;

        if(opt === greedy) {
            break;
        }
    }

    return { group, sub, values, leaf: options, needsSub: hasSubs && !sub };
}

const snowflake = (raw: string) => raw.match(/\d{17,20}/)?.[0] ?? null;

async function resolveValue(message: Message<true>, type: ApplicationCommandOptionType, raw: string): Promise<Resolved> {
    const id = snowflake(raw);
    const resolvers: Partial<Record<ApplicationCommandOptionType, () => Resolved | Promise<Resolved>>> = {
        [T.String]: () => raw,
        [T.Integer]: () => Number.isInteger(Number(raw)) ? Number(raw) : null,
        [T.Number]: () => Number.isFinite(Number(raw)) ? Number(raw) : null,
        [T.Boolean]: () => ["true", "yes", "on", "1", "y"].includes(raw.toLowerCase()),
        [T.User]: async () => id ? message.client.users.fetch(id).catch(() => null) : null,
        [T.Channel]: () => id ? message.guild.channels.cache.get(id) ?? null : null,
        [T.Role]: () => id ? message.guild.roles.cache.get(id) ?? null : null,
        [T.Mentionable]: () => id ? message.guild.roles.cache.get(id) ?? message.client.users.cache.get(id) ?? null : null,
        [T.Attachment]: () => message.attachments.first() ?? null
    };

    return (await resolvers[type]?.()) ?? null;
}

class MissingOption extends Error {}

type Limits = { min_value?: number; max_value?: number; min_length?: number; max_length?: number };

export function limitProblem(opt: APIApplicationCommandOption, value: Resolved) {
    const lim = opt as Limits;

    if(typeof value === "number" && lim.min_value !== undefined && value < lim.min_value) {
        return `\`${opt.name}\` has to be at least ${lim.min_value}.`;
    }

    if(typeof value === "number" && lim.max_value !== undefined && value > lim.max_value) {
        return `\`${opt.name}\` can't be more than ${lim.max_value}.`;
    }

    if(typeof value === "string" && lim.min_length !== undefined && value.length < lim.min_length) {
        return `\`${opt.name}\` needs at least ${lim.min_length} characters.`;
    }

    if(typeof value === "string" && lim.max_length !== undefined && value.length > lim.max_length) {
        return `\`${opt.name}\` can't be longer than ${lim.max_length} characters.`;
    }

    return null;
}

type Choice = { name: string; value: string | number };

const choicesOf = (opt: APIApplicationCommandOption) => (opt as { choices?: Choice[] }).choices ?? [];

export function pickChoice(choices: Choice[], raw: string) {
    const wanted = raw.trim().toLowerCase();

    return choices.find(c => String(c.value).toLowerCase() === wanted || c.name.toLowerCase() === wanted)?.value ?? null;
}

const choiceLabel = ({ name, value }: Choice) => name.toLowerCase() === String(value).toLowerCase() ? name : `${value} (${name})`;

const expected: Partial<Record<ApplicationCommandOptionType, string>> = {
    [T.Integer]: "a whole number",
    [T.Number]: "a number",
    [T.User]: "a mention or a user ID",
    [T.Channel]: "a channel mention or ID from this server",
    [T.Role]: "a role mention or ID from this server",
    [T.Mentionable]: "a mention or an ID"
};

export function unreadable(opt: APIApplicationCommandOption) {
    const choices = choicesOf(opt);

    if(choices.length) {
        return `\`${opt.name}\` has to be one of: ${choices.map(choiceLabel).join(", ")}.`;
    }

    return expected[opt.type] ? `\`${opt.name}\` has to be ${expected[opt.type]}.` : null;
}

async function resolveAll(message: Message<true>, parsed: Parsed & { leaf: APIApplicationCommandOption[] }) {
    const resolved = new Map<string, Resolved>();
    const members = new Map<string, unknown>();
    let problem: string | null = null;

    for(const opt of parsed.leaf) {
        const raw = parsed.values.get(opt.name);
        const choices = choicesOf(opt);
        const read = (text: string) => choices.length ? pickChoice(choices, text) : resolveValue(message, opt.type, text);
        const value = raw === undefined ? null : await read(raw);

        resolved.set(opt.name, value);

        if(raw !== undefined && value === null) {
            problem ??= unreadable(opt);
        }

        if(opt.type === T.User && value) {
            members.set(opt.name, await message.guild.members.fetch((value as { id: string }).id).catch(() => null));
        }
    }

    return { resolved, members, problem };
}

function optionsShim(parsed: Parsed, resolved: Map<string, Resolved>, members: Map<string, unknown>, message: Message<true>) {
    const get = (name: string, required?: boolean) => {
        const value = resolved.get(name) ?? null;

        if(required && value === null) {
            throw new MissingOption(name);
        }

        return value;
    };

    return {
        getString: get,
        getInteger: get,
        getNumber: get,
        getBoolean: get,
        getUser: get,
        getChannel: get,
        getRole: get,
        getMentionable: get,
        getAttachment: get,
        getMember: (name: string) => members.get(name) ?? null,
        getSubcommand: () => parsed.sub,
        getSubcommandGroup: () => parsed.group,
        getFocused: () => "",
        data: [],
        resolved: { attachments: message.attachments }
    };
}

function cleanPayload(payload: unknown) {
    if(typeof payload === "string") {
        return { content: payload, allowedMentions: { parse: [] } };
    }

    const p = { ...(payload as Record<string, unknown>) };
    const flags = Number(p.flags ?? 0);

    p.flags = flags & MessageFlags.IsComponentsV2;
    delete p.ephemeral;
    delete p.withResponse;
    delete p.fetchReply;

    return p;
}

export function createShim(message: Message<true>, command: SlashCommand, parsed: Parsed, resolved: Map<string, Resolved>, members: Map<string, unknown>) {
    let sent: Message | null = null;

    const shim = {
        id: message.id,
        commandName: command.data.name,
        client: message.client,
        user: message.author,
        member: message.member,
        guild: message.guild,
        guildId: message.guildId,
        channel: message.channel,
        channelId: message.channelId,
        createdTimestamp: message.createdTimestamp,
        memberPermissions: message.member?.permissions ?? null,
        appPermissions: message.guild.members.me?.permissionsIn(message.channel) ?? null,
        locale: "en-US",
        replied: false,
        deferred: false,
        options: optionsShim(parsed, resolved, members, message),
        inGuild: () => true,
        inCachedGuild: () => true,
        inRawGuild: () => false,
        isChatInputCommand: () => true,
        isContextMenuCommand: () => false,
        isMessageContextMenuCommand: () => false,
        isUserContextMenuCommand: () => false,
        isRepliable: () => true,

        async reply(payload: unknown) {
            sent = await message.reply(cleanPayload(payload) as never);
            shim.replied = true;

            return { resource: { message: sent }, ...sent };
        },

        async deferReply() {
            shim.deferred = true;
            await message.channel.sendTyping().catch(() => null);
        },

        async editReply(payload: unknown) {
            const clean = cleanPayload(payload) as never;

            if(sent) {
                sent = await sent.edit(clean);
                return sent;
            }

            sent = await message.reply(clean);
            shim.replied = true;

            return sent;
        },

        async followUp(payload: unknown) {
            return message.channel.send(cleanPayload(payload) as never);
        },

        async fetchReply() {
            return sent;
        },

        async deleteReply() {
            await sent?.delete().catch(() => null);
        },

        async showModal() {
            await message.reply({ content: `\`${command.data.name}\` needs a pop-up form, use the slash command \`/${command.data.name}\` for that.`, allowedMentions: { parse: [] } });
        }
    };

    return shim;
}

export async function runPrefixCommand(message: Message<true>) {
    const { prefix } = getSettings(message.guildId);

    if(!prefix || !message.content.startsWith(prefix) || isBlacklisted(message.author.id, message.guildId)) {
        return false;
    }

    const body = message.content.slice(prefix.length).trim();
    const [name = ""] = body.split(/\s+/, 1);
    const command = message.client.commands.get(name.toLowerCase()) as SlashCommand | undefined;

    if(!command || !("description" in command.data)) {
        return false;
    }

    if(missingPermissions(command, message.member?.permissions ?? null)) {
        await message.reply({ content: "You don't have permission to use that.", allowedMentions: { parse: [] } });
        return true;
    }

    const parsed = parseArgs(command, body.slice(name.length));

    if(parsed.needsSub) {
        const subs = parsed.leaf.filter(o => o.type === T.Subcommand || o.type === T.SubcommandGroup).map(o => o.name).join(", ");
        await message.reply({ content: `Pick one: ${subs}. Example: \`${prefix}${command.data.name} ${parsed.leaf[0]?.name ?? ""}\``, allowedMentions: { parse: [] } });
        return true;
    }

    const { resolved, members, problem: badOption } = await resolveAll(message, parsed);
    const problem = badOption ?? parsed.leaf.map(o => limitProblem(o, resolved.get(o.name) ?? null)).find(Boolean);

    if(problem) {
        await message.reply({ content: problem, allowedMentions: { parse: [] } });
        return true;
    }

    const shim = createShim(message, command, parsed, resolved, members) as unknown as ChatInputCommandInteraction;

    await guard(shim, `${prefix}${command.data.name}`, async () => {
        try {
            await runCommand(shim);
        } catch(err) {
            if(!(err instanceof MissingOption)) {
                throw err;
            }

            await message.reply({ content: `Missing \`${err.message}\`. Usage: \`${prefix}${command.data.name}${parsed.sub ? ` ${parsed.sub}` : ""} ${parsed.leaf.map(o => isRequired(o) ? `<${o.name}>` : `[${o.name}]`).join(" ")}\``, allowedMentions: { parse: [] } });
        }
    });

    return true;
}
