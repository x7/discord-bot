import { ChatInputCommandInteraction, MessageFlags, SlashCommandBuilder } from "discord.js";
import { addReminder, deleteReminder, userReminders } from "../../db/reminders.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { parseDuration, timestamp } from "../../utils/time.js";

const MIN = 10_000;
const MAX = 365 * 86_400_000;

async function set(interaction: ChatInputCommandInteraction) {
    const delay = parseDuration(interaction.options.getString("in", true));

    if(!delay || delay < MIN || delay > MAX) {
        await replyNotice(interaction, "Use a time between `10s` and `365d`, like `30m` or `1h30m`.");
        return;
    }

    const reminder = addReminder({
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        text: interaction.options.getString("what", true),
        dueAt: new Date(Date.now() + delay)
    });

    await interaction.reply({
        content: `⏰ Got it, I'll remind you ${timestamp(reminder.dueAt.getTime())} (reminder #${reminder.id})`,
        flags: MessageFlags.Ephemeral
    });
}

async function list(interaction: ChatInputCommandInteraction) {
    const all = userReminders(interaction.user.id);
    const lines = all.slice(0, 15).map(r => `**#${r.id}** ${timestamp(r.dueAt.getTime())}  ${r.text}`);

    await interaction.reply(cardMessage({
        title: "Your reminders",
        body: lines.join("\n") || "You don't have any reminders. Set one with `/remind set`.",
        footer: all.length > 15 ? `${all.length} total, showing the next 15` : undefined
    }, true));
}

async function cancel(interaction: ChatInputCommandInteraction) {
    const id = interaction.options.getInteger("reminder", true);

    if(!deleteReminder(id, interaction.user.id)) {
        await replyNotice(interaction, `You don't have a reminder #${id}.`);
        return;
    }

    await interaction.reply(cardMessage({ title: "Reminder cancelled", body: `Reminder #${id} won't go off.`, color: GREEN }, true));
}

const actions: Record<string, (i: ChatInputCommandInteraction) => Promise<void>> = { set, list, cancel };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("remind")
        .setDescription("Reminders for later")
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Get reminded about something later")
            .addStringOption(opt => opt.setName("in").setDescription("When, like 10m, 2h, 1d12h or 2w").setRequired(true))
            .addStringOption(opt => opt.setName("what").setDescription("What to remind you about").setRequired(true).setMaxLength(500)))
        .addSubcommand(sub => sub.setName("list").setDescription("See your upcoming reminders"))
        .addSubcommand(sub => sub
            .setName("cancel")
            .setDescription("Cancel a reminder")
            .addIntegerOption(opt => opt.setName("reminder").setDescription("Which one").setRequired(true).setAutocomplete(true))),
    cooldown: 3,

    async execute(interaction) {
        await actions[interaction.options.getSubcommand()](interaction);
    },

    async autocomplete(interaction) {
        const typed = String(interaction.options.getFocused()).toLowerCase();
        const matches = userReminders(interaction.user.id)
            .filter(r => String(r.id).startsWith(typed) || r.text.toLowerCase().includes(typed))
            .slice(0, 25);

        await interaction.respond(matches.map(r => ({ name: `#${r.id} ${r.text}`.slice(0, 100), value: r.id })));
    }
});
