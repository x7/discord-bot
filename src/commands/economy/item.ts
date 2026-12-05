import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { addItem, itemCount, userItems } from "../../db/economy.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { coins } from "../../utils/economy.js";
import { findItem, getItem, itemLabel } from "../../utils/items.js";
import { GuildInteraction } from "../../utils/moderation.js";

async function inventory(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const owned = userItems(interaction.guildId, user.id);
    const worth = owned.reduce((sum, row) => sum + (getItem(row.itemId)?.sell ?? 0) * row.qty, 0);
    const lines = owned.map(row => `${itemLabel(row.itemId)} ×${row.qty}`);

    await interaction.reply(cardMessage({
        title: `${user.displayName}'s inventory`,
        thumbnail: user.displayAvatarURL({ size: 128 }),
        body: lines.join("\n") || "Nothing here yet. Buy stuff with `/shop buy` or go `/earn fish`.",
        footer: owned.length ? `Sells for ${worth.toLocaleString("en-US")} in total` : undefined
    }));
}

async function use(interaction: GuildInteraction) {
    const item = findItem(interaction.options.getString("item", true));

    if(!item?.use) {
        await replyNotice(interaction, item ? `${item.name} isn't something you use, ${item.description.toLowerCase()}.` : "That isn't an item.");
        return;
    }

    if(!itemCount(interaction.guildId, interaction.user.id, item.id)) {
        await replyNotice(interaction, `You don't have a ${itemLabel(item.id)}.`);
        return;
    }

    addItem(interaction.guildId, interaction.user.id, item.id, -1);

    await interaction.reply(cardMessage({ title: `${item.emoji} ${item.name}`, color: GREEN, body: item.use({ guildId: interaction.guildId, userId: interaction.user.id }) }));
}

async function give(interaction: GuildInteraction) {
    const target = interaction.options.getUser("user", true);
    const item = findItem(interaction.options.getString("item", true));
    const amount = interaction.options.getInteger("amount") ?? 1;

    if(!item || target.bot || target.id === interaction.user.id) {
        await replyNotice(interaction, item ? "Pick someone else to give it to." : "That isn't an item.");
        return;
    }

    if(itemCount(interaction.guildId, interaction.user.id, item.id) < amount) {
        await replyNotice(interaction, `You don't have ${amount}x ${itemLabel(item.id)}.`);
        return;
    }

    addItem(interaction.guildId, interaction.user.id, item.id, -amount);
    addItem(interaction.guildId, target.id, item.id, amount);

    await interaction.reply({
        ...cardMessage({ title: "Gift sent", color: GREEN, body: `${interaction.user} gave ${target} ${amount}x ${itemLabel(item.id)}.\n-# Worth ${coins(interaction.guildId, item.sell * amount)}` }),
        allowedMentions: { users: [target.id] }
    });
}

const actions = { inventory, use, give };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("item")
        .setDescription("Your items")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("inventory").setDescription("See what you or someone else owns").addUserOption(opt => opt.setName("user").setDescription("Whose inventory")))
        .addSubcommand(sub => sub.setName("use").setDescription("Use an item").addStringOption(opt => opt.setName("item").setDescription("Which one").setRequired(true).setAutocomplete(true)))
        .addSubcommand(sub => sub
            .setName("give")
            .setDescription("Give an item to someone")
            .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true))
            .addStringOption(opt => opt.setName("item").setDescription("Which one").setRequired(true).setAutocomplete(true))
            .addIntegerOption(opt => opt.setName("amount").setDescription("How many").setMinValue(1).setMaxValue(1000))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    },

    async autocomplete(interaction) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        const usable = interaction.options.getSubcommand() === "use";
        const typed = String(interaction.options.getFocused()).toLowerCase();
        const owned = userItems(interaction.guildId, interaction.user.id)
            .map(row => ({ row, item: getItem(row.itemId) }))
            .filter(({ item }) => item && (!usable || item.use) && item.name.toLowerCase().includes(typed));

        await interaction.respond(owned.slice(0, 25).map(({ row, item }) => ({ name: `${item!.emoji} ${item!.name} ×${row.qty}`, value: item!.id })));
    }
});
