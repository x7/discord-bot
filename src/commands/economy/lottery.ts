import { ChannelType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { buyTickets, getLottery, lotteryEntries, startLottery, stopLottery } from "../../db/economy.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { LOTTERY_EVERY, TICKET_PRICE } from "../../services/lottery.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN, YELLOW } from "../../utils/colors.js";
import { coins } from "../../utils/economy.js";
import { GuildInteraction } from "../../utils/moderation.js";
import { timestamp } from "../../utils/time.js";

async function info(interaction: GuildInteraction) {
    const lottery = getLottery(interaction.guildId);

    if(!lottery) {
        await replyNotice(interaction, "There's no lottery running. An admin can start one with `/lottery start`.");
        return;
    }

    const entries = lotteryEntries(interaction.guildId);
    const mine = entries.find(e => e.userId === interaction.user.id)?.count ?? 0;
    const total = entries.reduce((sum, e) => sum + e.count, 0);

    await interaction.reply(cardMessage({
        title: "🎟️ Lottery",
        color: YELLOW,
        body: [
            `**Pot** ${coins(interaction.guildId, lottery.pot)}`,
            `**Draw** ${timestamp(lottery.drawAt.getTime())}`,
            `**Tickets sold** ${total} to ${entries.length} players`,
            `**Your tickets** ${mine}${total ? ` (${Math.round(mine / total * 100)}% chance)` : ""}`
        ],
        footer: `Tickets cost ${TICKET_PRICE} each`
    }));
}

async function buy(interaction: GuildInteraction) {
    if(!getLottery(interaction.guildId)) {
        await replyNotice(interaction, "There's no lottery running right now.");
        return;
    }

    const amount = interaction.options.getInteger("tickets") ?? 1;
    const owned = buyTickets(interaction.guildId, interaction.user.id, amount, TICKET_PRICE);

    if(owned === null) {
        await replyNotice(interaction, `${amount} tickets cost ${coins(interaction.guildId, amount * TICKET_PRICE)}, you don't have enough.`);
        return;
    }

    await interaction.reply(cardMessage({ title: "Tickets bought", color: GREEN, body: `You bought ${amount} ticket${amount === 1 ? "" : "s"}, you have ${owned} now. Good luck!` }));
}

async function start(interaction: GuildInteraction) {
    if(!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
        await replyNotice(interaction, "You need the Manage Server permission for that.");
        return;
    }

    const channel = interaction.options.getChannel("channel") ?? interaction.channel;
    const running = getLottery(interaction.guildId);
    const drawAt = running?.drawAt ?? new Date(Date.now() + LOTTERY_EVERY);

    startLottery(interaction.guildId, channel!.id, drawAt);

    if(running) {
        await interaction.reply(cardMessage({ title: "Lottery updated", color: GREEN, body: `Winners get announced in ${channel} now, the next draw is still ${timestamp(drawAt.getTime())}.` }));
        return;
    }

    await interaction.reply(cardMessage({ title: "Lottery started", color: GREEN, body: `Draws happen every week in ${channel}, the first one is ${timestamp(drawAt.getTime())}.` }));
}

async function stop(interaction: GuildInteraction) {
    if(!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
        await replyNotice(interaction, "You need the Manage Server permission for that.");
        return;
    }

    const stopped = stopLottery(interaction.guildId);

    await interaction.reply(cardMessage({ title: "Lottery stopped", color: GREEN, body: stopped ? `The ${coins(interaction.guildId, stopped.pot)} pot was cleared, tickets aren't refunded.` : "There wasn't one running." }, true));
}

const actions = { info, buy, start, stop };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("lottery")
        .setDescription("A weekly lottery, the winner takes the whole pot")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("info").setDescription("See the pot and your chances"))
        .addSubcommand(sub => sub.setName("buy").setDescription(`Buy tickets, ${TICKET_PRICE} each`).addIntegerOption(opt => opt.setName("tickets").setDescription("How many").setMinValue(1).setMaxValue(100)))
        .addSubcommand(sub => sub
            .setName("start")
            .setDescription("Start a weekly lottery (admin)")
            .addChannelOption(opt => opt.setName("channel").setDescription("Where to announce winners").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
        .addSubcommand(sub => sub.setName("stop").setDescription("Stop the lottery (admin)")),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
