import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { splitOptions } from "../../utils/text.js";

const MAX_ANSWERS = 10;
const MAX_ANSWER_LEN = 55;

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("poll")
        .setDescription("Start a poll")
        .addStringOption(opt => opt
            .setName("question")
            .setDescription("What to ask")
            .setRequired(true)
            .setMaxLength(300))
        .addStringOption(opt => opt
            .setName("options")
            .setDescription("Separate with commas or |, like yes, no, maybe")
            .setRequired(true)
            .setMaxLength(600))
        .addIntegerOption(opt => opt
            .setName("hours")
            .setDescription("How long it runs, defaults to 24")
            .setMinValue(1)
            .setMaxValue(768))
        .addBooleanOption(opt => opt
            .setName("multiple")
            .setDescription("Let people pick more than one answer")),
    cooldown: 10,

    async execute(interaction) {
        const answers = splitOptions(interaction.options.getString("options", true));

        if(answers.length < 2 || answers.length > MAX_ANSWERS) {
            await replyNotice(interaction, `A poll needs between 2 and ${MAX_ANSWERS} options, separated by commas.`);
            return;
        }

        const tooLong = answers.find(answer => answer.length > MAX_ANSWER_LEN);

        if(tooLong) {
            await replyNotice(interaction, `Options can be ${MAX_ANSWER_LEN} characters max, \`${tooLong.slice(0, 30)}...\` is too long.`);
            return;
        }

        await interaction.reply({
            poll: {
                question: { text: interaction.options.getString("question", true) },
                answers: answers.map(text => ({ text })),
                duration: interaction.options.getInteger("hours") ?? 24,
                allowMultiselect: interaction.options.getBoolean("multiple") ?? false
            }
        });
    }
});
