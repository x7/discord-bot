import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { imageMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("avatar")
        .setDescription("Show someone's avatar")
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose avatar, defaults to you")),
    cooldown: 3,

    async execute(interaction) {
        const user = interaction.options.getUser("user") ?? interaction.user;

        await interaction.reply(imageMessage(
            `${user.displayName}'s avatar`,
            user.displayAvatarURL({ size: 1024 }),
            user.displayAvatarURL({ size: 4096 })
        ));
    }
});
