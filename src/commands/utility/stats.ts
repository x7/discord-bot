import { AttachmentBuilder, ChatInputCommandInteraction, InteractionContextType, MessageFlags, SlashCommandBuilder } from "discord.js";
import { activeMembers, messagesPerDay, topChannels } from "../../db/activity.js";
import { dayNumber } from "../../db/levels.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { card, cardMessage } from "../../utils/card.js";
import { canvas, grain, MUTED, PAPER, png, SIGNAL } from "../../utils/images.js";
import { placeLabel } from "../../utils/text.js";

type Guild = ChatInputCommandInteraction<"cached">;

export function fillDays(rows: { day: number; messages: number }[], days: number, today = dayNumber()) {
    const byDay = new Map(rows.map(r => [r.day, r.messages]));

    return Array.from({ length: days }, (_, i) => byDay.get(today - days + 1 + i) ?? 0);
}

export function activityChart(values: number[]) {
    const width = 900;
    const height = 280;
    const { c, ctx } = canvas(width, height);
    const max = Math.max(1, ...values);
    const gap = 4;
    const barWidth = (width - 80 - gap * (values.length - 1)) / values.length;

    grain(ctx, width, height);

    values.forEach((v, idx) => {
        const h = Math.max(2, (v / max) * 180);

        ctx.fillStyle = idx === values.length - 1 ? SIGNAL : PAPER;
        ctx.globalAlpha = idx === values.length - 1 ? 1 : 0.85;
        ctx.fillRect(40 + idx * (barWidth + gap), 220 - h, barWidth, h);
    });

    ctx.globalAlpha = 1;
    ctx.fillStyle = MUTED;
    ctx.font = "16px Mono";
    ctx.fillText(`${values.length} DAYS AGO`, 40, 254);
    ctx.fillText(`PEAK ${max.toLocaleString("en-US")}`, 40, 28);

    const today = "TODAY";
    ctx.fillText(today, width - 40 - ctx.measureText(today).width, 254);

    return png(c);
}

async function members(interaction: Guild) {
    const guild = interaction.guild;
    const all = await guild.members.fetch({ withPresences: true }).catch(() => guild.members.cache);
    const bots = all.filter(m => m.user.bot).size;
    const online = all.filter(m => m.presence && m.presence.status !== "offline").size;
    const weekAgo = Date.now() - 7 * 86_400_000;
    const joined = all.filter(m => (m.joinedTimestamp ?? 0) > weekAgo).size;

    await interaction.reply(cardMessage({
        title: `${guild.name} members`,
        thumbnail: guild.iconURL({ size: 128 }) ?? undefined,
        body: [
            `**Total** ${guild.memberCount.toLocaleString("en-US")}`,
            `**Humans** ${(all.size - bots).toLocaleString("en-US")}  ·  **Bots** ${bots}`,
            `**Online now** ${online.toLocaleString("en-US")}`,
            `**Joined this week** ${joined}`,
            `**Chatted this week** ${activeMembers(guild.id, 7)}`,
            `**Boosts** ${guild.premiumSubscriptionCount ?? 0} (tier ${guild.premiumTier})`
        ]
    }));
}

async function activity(interaction: Guild) {
    const days = interaction.options.getInteger("days") ?? 14;
    const values = fillDays(messagesPerDay(interaction.guildId, days), days);
    const total = values.reduce((a, b) => a + b, 0);
    const top = topChannels(interaction.guildId, days, 5).map((ch, idx) => `${placeLabel(idx)} <#${ch.channelId}>  ${ch.messages.toLocaleString("en-US")}`);
    const container = card({
        title: `Activity · last ${days} days`,
        body: [`**${total.toLocaleString("en-US")}** messages, about ${Math.round(total / days)} a day`, "", top.join("\n") || "No messages counted yet."]
    }).addMediaGalleryComponents(g => g.addItems(i => i.setURL("attachment://activity.png").setDescription(`Messages per day for the last ${days} days`)));

    await interaction.reply({ components: [container], files: [new AttachmentBuilder(activityChart(values), { name: "activity.png" })], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
}

const actions: Record<string, (i: Guild) => Promise<void>> = { members, activity };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("stats")
        .setDescription("Server statistics")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("members").setDescription("Member counts"))
        .addSubcommand(sub => sub
            .setName("activity")
            .setDescription("Messages per day and the busiest channels")
            .addIntegerOption(opt => opt.setName("days").setDescription("How far back, default 14").setMinValue(3).setMaxValue(60))),
    cooldown: 10,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
