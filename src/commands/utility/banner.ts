import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { imageMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("banner")
        .setDescription("Show someone's profile banner")
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose banner, defaults to you")),
    cooldown: 3,

    async execute(interaction) {
        const user = await (interaction.options.getUser("user") ?? interaction.user).fetch(true);
        const banner = user.bannerURL({ size: 1024 });

        if(!banner) {
            const color = user.hexAccentColor ? ` Their profile color is \`${user.hexAccentColor}\`.` : "";
            await replyNotice(interaction, `${user.displayName} doesn't have a banner.${color}`);
            return;
        }

        await interaction.reply(imageMessage(`${user.displayName}'s banner`, banner, user.bannerURL({ size: 4096 })!));
    }
});
