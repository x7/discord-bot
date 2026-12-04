import {
    APIApplicationCommandOption,
    APIApplicationCommandSubcommandGroupOption,
    APIApplicationCommandSubcommandOption,
    ApplicationCommandOptionType,
    ButtonBuilder,
    ButtonStyle,
    Client,
    InteractionContextType,
    PermissionsBitField,
    RESTPostAPIChatInputApplicationCommandsJSONBody,
    StringSelectMenuBuilder
} from "discord.js";
import type { SlashCommand } from "../types.js";
import { card, RowItem } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { capitalize, spaceCamel } from "../utils/text.js";

const PER_PAGE = 8;

const categoryInfo: Record<string, string> = {
    fun: "Minigames, pets, marriage, jokes and pictures",
    moderation: "Bans, warnings, cases, notes and lockdowns",
    utility: "Lookups, weather, translate, reminders and tools",
    leveling: "XP, rank cards and the leaderboard",
    economy: "Coins, jobs, the shop, the bank and the casino",
    community: "Giveaways, tickets, birthdays, invites and panels",
    settings: "Config, setup, feeds and announcements",
    music: "Play music in voice channels",
    general: "Everything else"
};

interface Entry {
    path: string;
    description: string;
    options: APIApplicationCommandOption[];
}

type Groups = Map<string, SlashCommand[]>;

const describe = (category: string) => categoryInfo[category] ?? "No description yet";

const mention = (path: string, id?: string) => id ? `</${path}:${id}>` : `\`/${path}\``;

export function slashCommands(client: Client) {
    return [...client.commands.values()]
        .filter((cmd): cmd is SlashCommand => "description" in cmd.data)
        .sort((a, b) => a.data.name.localeCompare(b.data.name));
}

export function findCommand(client: Client, name: string) {
    const clean = name.trim().replace(/^\//, "").toLowerCase();

    return slashCommands(client).find(cmd => cmd.data.name === clean);
}

function groupCommands(client: Client): Groups {
    const groups: Groups = new Map();

    for(const cmd of slashCommands(client)) {
        const key = cmd.category ?? "general";
        groups.set(key, [...(groups.get(key) ?? []), cmd]);
    }

    return new Map([...groups].sort(([a], [b]) => a.localeCompare(b)));
}

async function commandIds(client: Client) {
    const app = client.application!;
    const registered = app.commands.cache.size ? app.commands.cache : await app.commands.fetch();

    return new Map(registered.map(cmd => [cmd.name, cmd.id]));
}

function categoryMenu(groups: Groups, selected: string) {
    const options = [...groups].map(([key, cmds]) => ({
        label: capitalize(key),
        value: key,
        description: `${cmds.length} commands, ${describe(key)}`.slice(0, 100),
        default: key === selected
    }));

    return new StringSelectMenuBuilder()
        .setCustomId(customId("help"))
        .setPlaceholder("Browse a category")
        .addOptions({ label: "Overview", value: "overview", description: "All categories", default: selected === "overview" }, ...options);
}

function navButton(label: string, category: string, page: number, disabled = false) {
    return new ButtonBuilder()
        .setCustomId(customId("help", category, page))
        .setLabel(label)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled);
}

function overview(groups: Groups) {
    const total = [...groups.values()].reduce((sum, cmds) => sum + cmds.length, 0);
    const lines = [...groups].map(([key, cmds]) => `**${capitalize(key)}** \`${cmds.length}\`\n-# ${describe(key)}`);

    return card({
        title: "Help",
        body: [
            "Pick a category below to browse its commands, or use `/help command:<name>` to look one up.",
            "",
            lines.join("\n")
        ],
        footer: `${total} commands in ${groups.size} categories`,
        rows: [[categoryMenu(groups, "overview")]]
    });
}

function categoryPage(groups: Groups, category: string, page: number, ids: Map<string, string>) {
    const cmds = groups.get(category) ?? [];
    const pages = Math.max(1, Math.ceil(cmds.length / PER_PAGE));
    const current = Math.min(Math.max(page, 0), pages - 1);
    const lines = cmds
        .slice(current * PER_PAGE, (current + 1) * PER_PAGE)
        .map(cmd => `${mention(cmd.data.name, ids.get(cmd.data.name))}\n-# ${cmd.data.description}`);

    const rows: RowItem[][] = [[categoryMenu(groups, category)]];

    if(pages > 1) {
        rows.push([
            navButton("Previous", category, current - 1, current === 0),
            navButton("Next", category, current + 1, current >= pages - 1)
        ]);
    }

    return card({
        title: capitalize(category),
        body: [describe(category), "", lines.join("\n")],
        footer: `Page ${current + 1}/${pages}  ·  ${cmds.length} commands`,
        rows
    });
}

export async function helpView(client: Client, target = "overview", page = 0) {
    const groups = groupCommands(client);

    if(!groups.has(target)) {
        return overview(groups);
    }

    return categoryPage(groups, target, page, await commandIds(client));
}

function expand(prefix: string, opt: APIApplicationCommandSubcommandOption | APIApplicationCommandSubcommandGroupOption): Entry[] {
    const path = `${prefix} ${opt.name}`;

    if(opt.type === ApplicationCommandOptionType.SubcommandGroup) {
        return (opt.options ?? []).flatMap(sub => expand(path, sub));
    }

    return [{ path, description: opt.description, options: opt.options ?? [] }];
}

function entries(json: RESTPostAPIChatInputApplicationCommandsJSONBody): Entry[] {
    const opts = json.options ?? [];
    const subs = opts.filter(opt => opt.type === ApplicationCommandOptionType.Subcommand || opt.type === ApplicationCommandOptionType.SubcommandGroup);

    if(!subs.length) {
        return [{ path: json.name, description: json.description, options: opts }];
    }

    return subs.flatMap(sub => expand(json.name, sub as APIApplicationCommandSubcommandOption));
}

const isRequired = (opt: APIApplicationCommandOption) => "required" in opt && Boolean(opt.required);

const usage = (entry: Entry) => `\`/${[entry.path, ...entry.options.map(opt => isRequired(opt) ? `<${opt.name}>` : `[${opt.name}]`)].join(" ")}\``;

function permissions(raw?: string | null) {
    if(raw === undefined || raw === null) {
        return null;
    }

    const names = new PermissionsBitField(BigInt(raw)).toArray().map(spaceCamel);

    return names.join(", ") || "Admins only";
}

function infoLines(cmd: SlashCommand, json: RESTPostAPIChatInputApplicationCommandsJSONBody) {
    const perms = permissions(json.default_member_permissions);
    const serverOnly = json.contexts?.length === 1 && json.contexts[0] === InteractionContextType.Guild;

    return [
        `**Category** ${capitalize(cmd.category ?? "general")}`,
        cmd.cooldown && `**Cooldown** ${cmd.cooldown}s`,
        perms && `**Needs** ${perms}`,
        serverOnly && "**Servers only**"
    ].filter(Boolean).join("\n");
}

export async function commandDetail(client: Client, cmd: SlashCommand) {
    const json = cmd.data.toJSON();
    const id = (await commandIds(client)).get(json.name);
    const list = entries(json);
    const hasSubs = list.length > 1 || list[0].path !== json.name;

    const usageBlock = hasSubs
        ? list.map(entry => `${usage(entry)}\n-# ${entry.description}`).join("\n")
        : usage(list[0]);
    const optionLines = hasSubs ? [] : list[0].options.map(opt => `\`${opt.name}\` ${isRequired(opt) ? "required" : "optional"}, ${opt.description}`);

    const sections = [
        json.description,
        `**Usage**\n${usageBlock}`,
        optionLines.length && `**Options**\n${optionLines.join("\n")}`,
        infoLines(cmd, json)
    ].filter(Boolean);

    return card({
        title: mention(json.name, id),
        body: sections.join("\n\n"),
        footer: list.some(entry => entry.options.length) ? "<required>  [optional]" : undefined,
        rows: [[navButton(`Back to ${capitalize(cmd.category ?? "general")}`, cmd.category ?? "general", 0)]]
    });
}
