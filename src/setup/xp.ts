import { listMultipliers, removeMultiplier, setMultiplier } from "../db/levels.js";
import { getSettings, updateSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { formatDuration, parseDuration, timestamp } from "../utils/time.js";
import { done, listing, SetupGroup } from "./shared.js";

export const multiplierGroup: SetupGroup = {
    name: "xpmultiplier",
    build: g => g
        .setName("xpmultiplier")
        .setDescription("Roles that earn more or less XP")
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Give a role an XP multiplier")
            .addRoleOption(opt => opt.setName("role").setDescription("Which role").setRequired(true))
            .addNumberOption(opt => opt.setName("multiplier").setDescription("Like 1.5 for 50% more, 0.5 for half").setRequired(true).setMinValue(0).setMaxValue(10)))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Remove a role's multiplier")
            .addRoleOption(opt => opt.setName("role").setDescription("Which role").setRequired(true)))
        .addSubcommand(sub => sub.setName("list").setDescription("See multipliers")),
    actions: {
        async set(interaction) {
            const role = interaction.options.getRole("role", true);
            const multiplier = interaction.options.getNumber("multiplier", true);

            setMultiplier(interaction.guildId, role.id, multiplier);
            await done(interaction, `${role} now earns **${multiplier}x** XP. If someone has several, the biggest one counts.`);
        },

        async remove(interaction) {
            const role = interaction.options.getRole("role", true);

            if(!removeMultiplier(interaction.guildId, role.id)) {
                await replyNotice(interaction, `${role} doesn't have a multiplier.`);
                return;
            }

            await done(interaction, `Removed the multiplier from ${role}.`);
        },

        list: interaction => listing(interaction, "XP multipliers", listMultipliers(interaction.guildId).map(m => `<@&${m.roleId}> **${m.multiplier}x**`), "No multipliers set.")
    }
};

export const doubleXpGroup: SetupGroup = {
    name: "doublexp",
    build: g => g
        .setName("doublexp")
        .setDescription("Double XP events")
        .addSubcommand(sub => sub
            .setName("start")
            .setDescription("Start double XP")
            .addStringOption(opt => opt.setName("for").setDescription("How long, like 2h or 1d").setRequired(true)))
        .addSubcommand(sub => sub.setName("stop").setDescription("End double XP early"))
        .addSubcommand(sub => sub.setName("status").setDescription("Is double XP on?")),
    actions: {
        async start(interaction) {
            const ms = parseDuration(interaction.options.getString("for", true));

            if(!ms || ms > 30 * 86_400_000) {
                await replyNotice(interaction, "Use a length up to `30d`, like `2h`.");
                return;
            }

            const until = new Date(Date.now() + ms);

            updateSettings(interaction.guildId, { doubleXpUntil: until });
            await done(interaction, `⚡ Double XP is on for ${formatDuration(ms)}, ends ${timestamp(until.getTime())}.`);
        },

        async stop(interaction) {
            updateSettings(interaction.guildId, { doubleXpUntil: null });
            await done(interaction, "Double XP is off.");
        },

        async status(interaction) {
            const until = getSettings(interaction.guildId).doubleXpUntil;
            const on = until && until.getTime() > Date.now();

            await done(interaction, on ? `⚡ Double XP ends ${timestamp(until.getTime())}.` : "Double XP is off.");
        }
    }
};
