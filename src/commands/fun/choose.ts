import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { pick } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";
import { splitOptions } from "../../utils/text.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("choose")
        .setDescription("Let the bot pick for you")
        .addStringOption(opt => opt
            .setName("options")
            .setDescription("Separate with commas or |, like pizza, burgers, tacos")
            .setRequired(true)
            .setMaxLength(500)),
    cooldown: 2,

    async execute(interaction) {
        const options = splitOptions(interaction.options.getString("options", true));

        if(options.length < 2) {
            await replyNotice(interaction, "Give me at least 2 options, separated by commas.");
            return;
        }

        const pending = "🤔 *thinking...*";

        await reveal(interaction, pending, `${pending} I pick **${pick(options)}**`);
    }
});
