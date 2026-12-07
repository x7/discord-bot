import { ChatInputCommandInteraction, InteractionContextType, SlashCommandBuilder } from "discord.js";
import { getBirthday, guildBirthdays, removeBirthday, setBirthday } from "../../db/birthdays.js";
import { getSettings } from "../../db/settings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { birthdayDate, daysIn, formatBirthday, MONTHS } from "../../services/birthdays.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";

type Guild = ChatInputCommandInteraction<"cached">;

export function daysUntil(month: number, day: number, now = new Date()) {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    let next = birthdayDate(now.getUTCFullYear(), month, day);

    if(next < today) {
        next = birthdayDate(now.getUTCFullYear() + 1, month, day);
    }

    return Math.round((next - today) / 86_400_000);
}

async function set(interaction: Guild) {
    const month = interaction.options.getInteger("month", true);
    const day = interaction.options.getInteger("day", true);

    if(day > daysIn(month)) {
        await replyNotice(interaction, `${MONTHS[month - 1]} only has ${daysIn(month)} days.`);
        return;
    }

    setBirthday(interaction.guildId, interaction.user.id, month, day);

    const note = getSettings(interaction.guildId).birthdayChannelId ? "" : "\n-# This server hasn't picked a birthday channel yet, so nobody will be pinged.";

    await interaction.reply(cardMessage({ body: `🎂 Saved your birthday as **${formatBirthday(month, day)}**.${note}`, color: GREEN }, true));
}

async function show(interaction: Guild) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const row = getBirthday(interaction.guildId, user.id);

    if(!row) {
        await replyNotice(interaction, `${user.id === interaction.user.id ? "You haven't" : `${user.username} hasn't`} set a birthday.`);
        return;
    }

    const left = daysUntil(row.month, row.day);
    const when = left === 0 ? "That's today! 🎉" : `In ${left} day${left === 1 ? "" : "s"}.`;

    await interaction.reply({ content: `🎂 ${user}'s birthday is **${formatBirthday(row.month, row.day)}**. ${when}`, allowedMentions: { parse: [] } });
}

async function upcoming(interaction: Guild) {
    const rows = guildBirthdays(interaction.guildId)
        .map(r => ({ ...r, left: daysUntil(r.month, r.day) }))
        .sort((a, b) => a.left - b.left)
        .slice(0, 15);
    const lines = rows.map(r => `**${formatBirthday(r.month, r.day)}** <@${r.userId}>${r.left === 0 ? " 🎉 today" : ` in ${r.left}d`}`);

    await interaction.reply(cardMessage({ title: "🎂 Upcoming birthdays", body: lines.join("\n") || "Nobody set a birthday yet. Use `/birthday set`." }));
}

async function remove(interaction: Guild) {
    if(!removeBirthday(interaction.guildId, interaction.user.id)) {
        await replyNotice(interaction, "You didn't have a birthday saved.");
        return;
    }

    await interaction.reply(cardMessage({ body: "Removed your birthday.", color: GREEN }, true));
}

const actions: Record<string, (i: Guild) => Promise<void>> = { set, show, upcoming, remove };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("birthday")
        .setDescription("Birthdays in this server")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Save your birthday")
            .addIntegerOption(opt => opt.setName("month").setDescription("Month").setRequired(true).addChoices(...MONTHS.map((name, idx) => ({ name, value: idx + 1 }))))
            .addIntegerOption(opt => opt.setName("day").setDescription("Day of the month").setRequired(true).setMinValue(1).setMaxValue(31)))
        .addSubcommand(sub => sub
            .setName("show")
            .setDescription("See someone's birthday")
            .addUserOption(opt => opt.setName("user").setDescription("Who, defaults to you")))
        .addSubcommand(sub => sub.setName("upcoming").setDescription("The next birthdays in the server"))
        .addSubcommand(sub => sub.setName("remove").setDescription("Forget your birthday")),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
