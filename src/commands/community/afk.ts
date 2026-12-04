import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { setAfk } from "../../db/afk.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("afk")
        .setDescription("Let people know you're away when they ping you")
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt.setName("reason").setDescription("Why you're away").setMaxLength(200)),
    cooldown: 10,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const reason = interaction.options.getString("reason");

        setAfk(interaction.guildId, interaction.user.id, reason);

        await interaction.reply({
            content: `💤 ${interaction.user} is now AFK${reason ? `: ${reason}` : ""}. It goes away when you next send a message.`,
            allowedMentions: { parse: [] }
        });
    }
});
