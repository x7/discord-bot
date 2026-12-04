import { AttachmentBuilder, InteractionContextType, MediaGalleryBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";
import { countRanked, getLevelRow, rankOf } from "../../db/levels.js";
import { getSettings } from "../../db/settings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { hexColor } from "../../utils/images.js";
import { levelFromXp } from "../../utils/levels.js";
import { rankCard } from "../../views/images.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("rank")
        .setDescription("See your level and XP")
        .setContexts(InteractionContextType.Guild)
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Whose rank, defaults to you")),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        if(!getSettings(interaction.guildId).levelingEnabled) {
            await replyNotice(interaction, "Leveling is turned off in this server.");
            return;
        }

        await interaction.deferReply();

        const user = interaction.options.getUser("user") ?? interaction.user;
        const member = interaction.options.getMember("user") ?? (user.id === interaction.user.id ? interaction.member : null);
        const xp = getLevelRow(interaction.guildId, user.id)?.xp ?? 0;
        const { level, current, needed } = levelFromXp(xp);
        const image = await rankCard({
            name: member?.displayName ?? user.displayName,
            avatarUrl: (member ?? user).displayAvatarURL({ extension: "png", size: 256 }),
            accent: hexColor(member?.displayColor),
            level,
            current,
            needed,
            rank: xp ? rankOf(interaction.guildId, xp) : null,
            totalXp: xp
        });
        const alt = `${user.username} is level ${level}, ${current} of ${needed} XP to the next level, rank ${xp ? rankOf(interaction.guildId, xp) : "none"} of ${countRanked(interaction.guildId)}`;
        const file = new AttachmentBuilder(image, { name: "rank.png", description: alt });

        await interaction.editReply({
            components: [new MediaGalleryBuilder().addItems(item => item.setURL("attachment://rank.png").setDescription(alt))],
            files: [file],
            flags: MessageFlags.IsComponentsV2
        });
    }
});
