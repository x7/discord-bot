import { ButtonBuilder, ButtonStyle } from "discord.js";
import { Suggestion, tally } from "../db/suggestions.js";
import { card } from "../utils/card.js";
import { GREEN, RED } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { compact } from "../utils/text.js";

const statusInfo = {
    pending: { label: "Open for votes", color: undefined },
    approved: { label: "✅ Approved", color: GREEN },
    denied: { label: "❌ Denied", color: RED }
};

const voteButton = (suggestion: Suggestion, dir: "up" | "down", total: number) => new ButtonBuilder()
    .setCustomId(customId("sg", suggestion.id, dir))
    .setLabel(String(total))
    .setEmoji(dir === "up" ? "👍" : "👎")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(suggestion.status !== "pending");

export function suggestionCard(suggestion: Suggestion) {
    const { up, down } = tally(suggestion.id);
    const status = statusInfo[suggestion.status];

    return card({
        title: `Suggestion #${suggestion.id}`,
        color: status.color,
        body: compact([
            suggestion.text,
            "",
            `**From** <@${suggestion.userId}>`,
            `**Status** ${status.label}`,
            suggestion.staffNote ? `**Staff note** ${suggestion.staffNote}` : null
        ]),
        rows: [[voteButton(suggestion, "up", up), voteButton(suggestion, "down", down)]]
    });
}
