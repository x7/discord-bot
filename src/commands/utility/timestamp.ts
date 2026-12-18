import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { parseDuration, timestamp } from "../../utils/time.js";

const styles: [string, string][] = [
    ["R", "Relative"],
    ["t", "Short time"],
    ["T", "Long time"],
    ["d", "Short date"],
    ["D", "Long date"],
    ["f", "Date and time"],
    ["F", "Full date and time"]
];

const hasZone = (input: string) => /z$|utc|gmt|[+-]\d{2}:?\d{2}$/i.test(input);

function parseTime(input: string) {
    const trimmed = input.trim();
    const relative = parseDuration(trimmed.replace(/^in\s+/i, ""));

    if(relative) {
        return Date.now() + relative;
    }

    if(/^\d{9,13}$/.test(trimmed)) {
        return trimmed.length > 10 ? Number(trimmed) : Number(trimmed) * 1000;
    }

    const parsed = Date.parse(hasZone(trimmed) ? trimmed : `${trimmed.replace(/(\d)T(\d)/i, "$1 $2")} UTC`);

    return Number.isNaN(parsed) ? null : parsed;
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("timestamp")
        .setDescription("Make a Discord timestamp that shows in everyone's own timezone")
        .addStringOption(opt => opt
            .setName("time")
            .setDescription("Like 2h, 2026-12-25 18:00 or a unix timestamp")
            .setRequired(true)),
    cooldown: 3,

    async execute(interaction) {
        const ms = parseTime(interaction.options.getString("time", true));

        if(ms === null) {
            await replyNotice(interaction, "Couldn't read that time. Try `2h`, `in 3d`, `2026-12-25 18:00` or a unix timestamp.");
            return;
        }

        const lines = styles.map(([style, label]) => `${timestamp(ms, style)}  \`${timestamp(ms, style)}\`\n-# ${label}`);

        await interaction.reply(cardMessage({
            title: "Timestamp",
            body: lines.join("\n"),
            footer: "Copy the code next to the style you want. Dates without a timezone are read as UTC."
        }));
    }
});
