import { getSettings, updateSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { done, Guild, listing, SetupGroup } from "./shared.js";

const LOCKED = new Set(["setup", "config", "help"]);

export function commandKey(interaction: Guild, raw: string) {
    const name = raw.trim().toLowerCase().replace(/^\//, "");

    if(name.startsWith("category:")) {
        const category = name.slice(9);
        const exists = interaction.client.commands.some(c => c.category === category);

        return exists && category !== "settings" ? name : null;
    }

    return interaction.client.commands.has(name) && !LOCKED.has(name) ? name : null;
}

async function toggle(interaction: Guild, disable: boolean) {
    const key = commandKey(interaction, interaction.options.getString("command", true));

    if(!key) {
        await replyNotice(interaction, "I don't know that command, or it can't be turned off. Use a name like `rob` or `category:economy`.");
        return;
    }

    const current = getSettings(interaction.guildId).disabledCommands.filter(c => c !== key);

    updateSettings(interaction.guildId, { disabledCommands: disable ? [...current, key] : current });
    await done(interaction, `\`${key}\` is ${disable ? "off" : "on"} in this server.${disable ? "\n-# It still shows up in the menu, Discord hides it only through Server Settings → Integrations." : ""}`);
}

export const commandsGroup: SetupGroup = {
    name: "commands",
    build: g => g
        .setName("commands")
        .setDescription("Turn commands or whole categories on and off")
        .addSubcommand(sub => sub
            .setName("disable")
            .setDescription("Turn a command off")
            .addStringOption(opt => opt.setName("command").setDescription("Name, or category:name for a whole category").setRequired(true).setAutocomplete(true)))
        .addSubcommand(sub => sub
            .setName("enable")
            .setDescription("Turn a command back on")
            .addStringOption(opt => opt.setName("command").setDescription("Name, or category:name").setRequired(true).setAutocomplete(true)))
        .addSubcommand(sub => sub.setName("list").setDescription("See what's turned off")),
    actions: {
        disable: interaction => toggle(interaction, true),
        enable: interaction => toggle(interaction, false),
        list: interaction => listing(interaction, "Turned off", getSettings(interaction.guildId).disabledCommands.map(c => `\`${c}\``), "Everything is on.")
    }
};

export const prefixGroup: SetupGroup = {
    name: "prefix",
    build: g => g
        .setName("prefix")
        .setDescription("Text commands like !rank")
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Turn on text commands with this prefix")
            .addStringOption(opt => opt.setName("prefix").setDescription("Like ! or ?").setRequired(true).setMaxLength(5)))
        .addSubcommand(sub => sub.setName("off").setDescription("Turn text commands off")),
    actions: {
        async set(interaction) {
            const prefix = interaction.options.getString("prefix", true).trim();

            if(!prefix || /\s/.test(prefix)) {
                await replyNotice(interaction, "The prefix can't have spaces.");
                return;
            }

            updateSettings(interaction.guildId, { prefix });
            await done(interaction, `Text commands are on. Try \`${prefix}rank\` or \`${prefix}ban @user spam\`.`);
        },

        async off(interaction) {
            updateSettings(interaction.guildId, { prefix: null });
            await done(interaction, "Text commands are off, only slash commands work.");
        }
    }
};
