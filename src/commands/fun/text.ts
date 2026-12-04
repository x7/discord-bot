import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { transforms } from "../../utils/transform.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("text")
        .setDescription("Mess with some text")
        .addStringOption(opt => opt
            .setName("style")
            .setDescription("How to change it")
            .setRequired(true)
            .addChoices(...Object.keys(transforms).map(k => ({ name: k, value: k }))))
        .addStringOption(opt => opt
            .setName("text")
            .setDescription("The text")
            .setRequired(true)
            .setMaxLength(300)),
    cooldown: 2,

    async execute(interaction) {
        const out = transforms[interaction.options.getString("style", true)](interaction.options.getString("text", true));

        if(out.length > 2000) {
            await replyNotice(interaction, "That came out too long, try shorter text.");
            return;
        }

        await interaction.reply({ content: out, allowedMentions: { parse: [] } });
    }
});
