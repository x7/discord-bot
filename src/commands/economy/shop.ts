import { AutocompleteInteraction, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, SlashCommandIntegerOption, SlashCommandStringOption } from "discord.js";
import { addCoins, addItem, addShopItem, getBalance, getShopItem, itemCount, removeShopItem, shop, shopCount } from "../../db/economy.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { coins } from "../../utils/economy.js";
import { getItem, itemLabel, items } from "../../utils/items.js";
import { GuildInteraction, roleProblem } from "../../utils/moderation.js";

const MAX_ROLES = 25;

const itemOption = (opt: SlashCommandStringOption) => opt
    .setName("item")
    .setDescription("Which item")
    .setRequired(true)
    .setAutocomplete(true);

const amountOption = (opt: SlashCommandIntegerOption) => opt.setName("amount").setDescription("How many, defaults to 1").setMinValue(1).setMaxValue(1000);

async function list(interaction: GuildInteraction) {
    const g = interaction.guildId;
    const roles = shop(g).map(item => `<@&${item.roleId}>  ${coins(g, item.price)}`);
    const goods = items.filter(item => item.price).map(item => `${itemLabel(item.id)}  ${coins(g, item.price!)}\n-# ${item.description}`);

    await interaction.reply(cardMessage({
        title: `${interaction.guild.name} shop`,
        body: [
            "**Items**",
            goods.join("\n"),
            "",
            "**Roles**",
            roles.join("\n") || "-# None yet, admins can add some with `/shop add`"
        ],
        footer: `Your wallet: ${getBalance(g, interaction.user.id).coins.toLocaleString("en-US")}  ·  /shop buy  ·  /shop sell`
    }));
}

async function buyRole(interaction: GuildInteraction, id: number) {
    const item = getShopItem(interaction.guildId, id);
    const role = item ? interaction.guild.roles.cache.get(item.roleId) : null;

    if(!item || !role) {
        await replyNotice(interaction, "That role isn't in the shop anymore.");
        return;
    }

    if(interaction.member.roles.cache.has(role.id)) {
        await replyNotice(interaction, `You already have ${role}.`);
        return;
    }

    if(!role.editable) {
        await replyNotice(interaction, `I can't give out ${role}, my role needs to be above it.`);
        return;
    }

    if(!(await charge(interaction, item.price))) {
        return;
    }

    await interaction.member.roles.add(role, "Bought in the shop").catch(err => {
        addCoins(interaction.guildId, interaction.user.id, item.price);
        throw err;
    });

    await interaction.reply(cardMessage({ title: "Purchased", color: GREEN, body: `You bought ${role} for ${coins(interaction.guildId, item.price)}.` }));
}

async function charge(interaction: GuildInteraction, price: number) {
    const wallet = getBalance(interaction.guildId, interaction.user.id).coins;

    if(wallet < price) {
        await replyNotice(interaction, `You need ${coins(interaction.guildId, price - wallet)} more for that.`);
        return false;
    }

    addCoins(interaction.guildId, interaction.user.id, -price);

    return true;
}

async function buy(interaction: GuildInteraction) {
    const [kind, id] = interaction.options.getString("item", true).split(":");
    const amount = interaction.options.getInteger("amount") ?? 1;

    if(kind === "role") {
        await buyRole(interaction, Number(id));
        return;
    }

    const item = getItem(id);

    if(!item?.price) {
        await replyNotice(interaction, "That isn't for sale, pick something from the list.");
        return;
    }

    if(!(await charge(interaction, item.price * amount))) {
        return;
    }

    const owned = addItem(interaction.guildId, interaction.user.id, item.id, amount);

    await interaction.reply(cardMessage({ title: "Purchased", color: GREEN, body: `You bought ${amount}x ${itemLabel(item.id)} for ${coins(interaction.guildId, item.price * amount)}.\n-# You have ${owned} now` }));
}

async function sell(interaction: GuildInteraction) {
    const raw = interaction.options.getString("item", true);
    const item = getItem(raw.replace(/^item:/, ""));
    const amount = interaction.options.getInteger("amount") ?? 1;

    if(!item) {
        await replyNotice(interaction, "That isn't an item you can sell.");
        return;
    }

    if(itemCount(interaction.guildId, interaction.user.id, item.id) < amount) {
        await replyNotice(interaction, `You don't have ${amount}x ${itemLabel(item.id)}.`);
        return;
    }

    addItem(interaction.guildId, interaction.user.id, item.id, -amount);
    const total = addCoins(interaction.guildId, interaction.user.id, item.sell * amount);

    await interaction.reply(cardMessage({ title: "Sold", color: GREEN, body: [`You sold ${amount}x ${itemLabel(item.id)} for ${coins(interaction.guildId, item.sell * amount)}.`, `**Wallet** ${coins(interaction.guildId, total)}`] }));
}

async function add(interaction: GuildInteraction) {
    const role = interaction.options.getRole("role", true);
    const problem = roleProblem(interaction, role);

    if(problem) {
        await replyNotice(interaction, problem);
        return;
    }

    if(shopCount(interaction.guildId) >= MAX_ROLES) {
        await replyNotice(interaction, `The shop can hold ${MAX_ROLES} roles at most.`);
        return;
    }

    addShopItem(interaction.guildId, role.id, interaction.options.getInteger("price", true));

    await interaction.reply(cardMessage({ title: "Added to the shop", color: GREEN, body: `${role} for ${coins(interaction.guildId, interaction.options.getInteger("price", true))}` }, true));
}

async function remove(interaction: GuildInteraction) {
    const [, id] = interaction.options.getString("item", true).split(":");

    if(!removeShopItem(interaction.guildId, Number(id))) {
        await replyNotice(interaction, "That role isn't in the shop.");
        return;
    }

    await interaction.reply(cardMessage({ title: "Removed from the shop", color: GREEN, body: "It's gone." }, true));
}

const actions = { list, buy, sell, add, remove };
const adminOnly = new Set(["add", "remove"]);

function choices(interaction: AutocompleteInteraction<"cached">) {
    const sub = interaction.options.getSubcommand();
    const roleChoices = shop(interaction.guildId).map(item => ({
        name: `${interaction.guild.roles.cache.get(item.roleId)?.name ?? "deleted role"} role (${item.price.toLocaleString("en-US")})`,
        value: `role:${item.id}`
    }));

    if(sub === "remove") {
        return roleChoices;
    }

    if(sub === "sell") {
        return items.filter(item => itemCount(interaction.guildId, interaction.user.id, item.id) > 0).map(item => ({ name: `${item.emoji} ${item.name} (sells for ${item.sell})`, value: `item:${item.id}` }));
    }

    const goods = items.filter(item => item.price).map(item => ({ name: `${item.emoji} ${item.name} (${item.price!.toLocaleString("en-US")})`, value: `item:${item.id}` }));

    return [...goods, ...roleChoices];
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("shop")
        .setDescription("Buy and sell items and roles")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("list").setDescription("See what's for sale"))
        .addSubcommand(sub => sub.setName("buy").setDescription("Buy something").addStringOption(itemOption).addIntegerOption(amountOption))
        .addSubcommand(sub => sub.setName("sell").setDescription("Sell an item you own").addStringOption(itemOption).addIntegerOption(amountOption))
        .addSubcommand(sub => sub
            .setName("add")
            .setDescription("Sell a role in the shop (admin)")
            .addRoleOption(opt => opt.setName("role").setDescription("The role to sell").setRequired(true))
            .addIntegerOption(opt => opt.setName("price").setDescription("How many coins").setRequired(true).setMinValue(1).setMaxValue(10_000_000)))
        .addSubcommand(sub => sub.setName("remove").setDescription("Take a role out of the shop (admin)").addStringOption(itemOption)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const sub = interaction.options.getSubcommand() as keyof typeof actions;

        if(adminOnly.has(sub) && !interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
            await replyNotice(interaction, "You need the Manage Server permission to change the shop.");
            return;
        }

        await actions[sub](interaction);
    },

    async autocomplete(interaction) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        const typed = String(interaction.options.getFocused()).toLowerCase();

        await interaction.respond(choices(interaction).filter(c => c.name.toLowerCase().includes(typed)).slice(0, 25).map(c => ({ ...c, name: c.name.slice(0, 100) })));
    }
});
