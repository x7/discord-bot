import { ButtonBuilder, ButtonStyle, Guild } from "discord.js";
import { countPeriod, countRanked, leaderboard, periodLeaderboard } from "../db/levels.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { levelFromXp } from "../utils/levels.js";
import { placeLabel } from "../utils/text.js";

const PER_PAGE = 10;

export const periods = {
    all: { label: "All time", days: 0 },
    week: { label: "This week", days: 7 },
    month: { label: "This month", days: 30 }
};

export type Period = keyof typeof periods;

const nav = (label: string, period: Period, page: number, disabled: boolean) => new ButtonBuilder()
    .setCustomId(customId("lb", page, label, period))
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(disabled);

const periodButton = (current: Period, period: Period) => new ButtonBuilder()
    .setCustomId(customId("lb", 0, `p-${period}`, period))
    .setLabel(periods[period].label)
    .setStyle(current === period ? ButtonStyle.Primary : ButtonStyle.Secondary)
    .setDisabled(current === period);

function rowsFor(guildId: string, period: Period, offset: number) {
    if(period === "all") {
        return leaderboard(guildId, offset, PER_PAGE).map(r => ({ userId: r.userId, xp: r.xp, level: levelFromXp(r.xp).level as number | null }));
    }

    return periodLeaderboard(guildId, periods[period].days, offset, PER_PAGE).map(r => ({ userId: r.userId, xp: r.xp, level: null }));
}

export function leaderboardCard(guild: Guild, page = 0, period: Period = "all") {
    const total = period === "all" ? countRanked(guild.id) : countPeriod(guild.id, periods[period].days);
    const pages = Math.max(1, Math.ceil(total / PER_PAGE));
    const current = Math.min(Math.max(page, 0), pages - 1);
    const rows = rowsFor(guild.id, period, current * PER_PAGE);

    const lines = rows.map((row, idx) => {
        const level = row.level === null ? "" : `Level ${row.level}  ·  `;

        return `${placeLabel(current * PER_PAGE + idx)} <@${row.userId}>  ${level}${row.xp.toLocaleString("en-US")} XP`;
    });

    return card({
        title: `${guild.name} leaderboard · ${periods[period].label}`,
        body: lines.join("\n") || (period === "all" ? "Nobody has any XP yet, start chatting!" : "Nobody earned XP in this period yet."),
        thumbnail: guild.iconURL({ size: 128 }) ?? undefined,
        footer: `Page ${current + 1}/${pages}  ·  ${total} members`,
        rows: [
            (Object.keys(periods) as Period[]).map(p => periodButton(period, p)),
            ...(pages > 1 ? [[nav("Previous", period, current - 1, current === 0), nav("Next", period, current + 1, current >= pages - 1)]] : [])
        ]
    });
}
