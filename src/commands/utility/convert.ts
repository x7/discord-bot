import { ChatInputCommandInteraction, SlashCommandBuilder, SlashCommandNumberOption } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { convertCurrency, convertUnits, round } from "../../services/convert.js";
import { defineCommand } from "../../types.js";

const amountOpt = (desc: string) => (opt: SlashCommandNumberOption) => opt.setName("amount").setDescription(desc).setRequired(true);

async function units(interaction: ChatInputCommandInteraction) {
    const amount = interaction.options.getNumber("amount", true);
    const from = interaction.options.getString("from", true);
    const to = interaction.options.getString("to", true);
    const result = convertUnits(amount, from, to);

    if(result === null) {
        await replyNotice(interaction, "I can't convert between those. Try things like `km` to `mi`, `kg` to `lb`, `c` to `f`, `gb` to `mb`.");
        return;
    }

    await interaction.reply({ content: `📐 ${round(amount)} ${from} = **${result.toLocaleString("en-US")} ${to}**`, allowedMentions: { parse: [] } });
}

async function currency(interaction: ChatInputCommandInteraction) {
    const amount = interaction.options.getNumber("amount", true);
    const from = interaction.options.getString("from", true).toUpperCase();
    const to = interaction.options.getString("to", true).toUpperCase();

    await interaction.deferReply();

    const result = await convertCurrency(amount, from, to);

    if(!result) {
        await replyNotice(interaction, "Use three letter currency codes like `USD`, `EUR`, `GBP` or `JPY`.");
        return;
    }

    await interaction.editReply({ content: `💱 ${amount.toLocaleString("en-US")} ${from} = **${result.value.toLocaleString("en-US")} ${to}**\n-# 1 ${from} = ${result.rate} ${to}, rates from ${result.date}`, allowedMentions: { parse: [] } });
}

const actions: Record<string, (i: ChatInputCommandInteraction) => Promise<void>> = { units, currency };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("convert")
        .setDescription("Convert units or currencies")
        .addSubcommand(sub => sub
            .setName("units")
            .setDescription("Length, weight, volume, speed, data, time and temperature")
            .addNumberOption(amountOpt("How much"))
            .addStringOption(opt => opt.setName("from").setDescription("From unit, like km, lb, c").setRequired(true).setMaxLength(12))
            .addStringOption(opt => opt.setName("to").setDescription("To unit, like mi, kg, f").setRequired(true).setMaxLength(12)))
        .addSubcommand(sub => sub
            .setName("currency")
            .setDescription("Convert money with today's rates")
            .addNumberOption(amountOpt("How much"))
            .addStringOption(opt => opt.setName("from").setDescription("From currency, like USD").setRequired(true).setMinLength(3).setMaxLength(3))
            .addStringOption(opt => opt.setName("to").setDescription("To currency, like EUR").setRequired(true).setMinLength(3).setMaxLength(3))),
    cooldown: 3,

    async execute(interaction) {
        await actions[interaction.options.getSubcommand()](interaction);
    }
});
