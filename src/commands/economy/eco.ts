import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, SlashCommandSubcommandBuilder } from "discord.js";
import { addCoins, getBalance, resetEconomy, setBalance } from "../../db/economy.js";
import { updateSettings } from "../../db/settings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { coins } from "../../utils/economy.js";
import { GuildInteraction } from "../../utils/moderation.js";

const done = (interaction: GuildInteraction, body: string) => interaction.reply(cardMessage({ title: "Economy updated", color: GREEN, body }, true));

async function change(interaction: GuildInteraction, sign: 1 | -1) {
    const user = interaction.options.getUser("user", true);
    const amount = interaction.options.getInteger("amount", true);
    const total = addCoins(interaction.guildId, user.id, amount * sign);

    await done(interaction, `${sign > 0 ? "Gave" : "Took"} ${coins(interaction.guildId, amount)} ${sign > 0 ? "to" : "from"} ${user}. Their wallet is now ${coins(interaction.guildId, total)}.`);
}

async function set(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user", true);
    const amount = interaction.options.getInteger("amount", true);

    setBalance(interaction.guildId, user.id, { coins: amount });

    await done(interaction, `${user}'s wallet is now ${coins(interaction.guildId, amount)}. Bank: ${coins(interaction.guildId, getBalance(interaction.guildId, user.id).bank)}.`);
}

async function reset(interaction: GuildInteraction) {
    if(interaction.options.getString("confirm", true) !== "RESET") {
        await replyNotice(interaction, "Type `RESET` in the confirm box to wipe every balance in this server.");
        return;
    }

    const wiped = resetEconomy(interaction.guildId);

    await done(interaction, `Wiped ${wiped} balances. Items and cooldowns were kept.`);
}

async function currency(interaction: GuildInteraction) {
    const name = interaction.options.getString("name", true).trim().toLowerCase();
    const emoji = interaction.options.getString("emoji", true).trim();

    updateSettings(interaction.guildId, { currencyName: name, currencyEmoji: emoji });

    await done(interaction, `Money is now called **${name}** and shown as ${coins(interaction.guildId, 1234)}.`);
}

const actions = {
    give: (i: GuildInteraction) => change(i, 1),
    take: (i: GuildInteraction) => change(i, -1),
    set,
    reset,
    currency
};

const userAmount = (sub: SlashCommandSubcommandBuilder) => sub
    .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true))
    .addIntegerOption(opt => opt.setName("amount").setDescription("How many coins").setRequired(true).setMinValue(0).setMaxValue(1_000_000_000));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("eco")
        .setDescription("Manage the server economy")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => userAmount(sub.setName("give").setDescription("Give someone coins")))
        .addSubcommand(sub => userAmount(sub.setName("take").setDescription("Take coins from someone")))
        .addSubcommand(sub => userAmount(sub.setName("set").setDescription("Set someone's wallet")))
        .addSubcommand(sub => sub
            .setName("reset")
            .setDescription("Wipe every balance in the server")
            .addStringOption(opt => opt.setName("confirm").setDescription("Type RESET").setRequired(true)))
        .addSubcommand(sub => sub
            .setName("currency")
            .setDescription("Rename the currency")
            .addStringOption(opt => opt.setName("name").setDescription("Like gems or bucks").setRequired(true).setMaxLength(20))
            .addStringOption(opt => opt.setName("emoji").setDescription("Like 💎").setRequired(true).setMaxLength(60))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
