import { ApplicationCommandType, AttachmentBuilder, ContextMenuCommandBuilder, MediaGalleryBuilder, MessageFlags } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineContextMenu } from "../../types.js";
import { hexColor } from "../../utils/images.js";
import { quoteCard } from "../../views/images.js";

export default defineContextMenu({
    data: new ContextMenuCommandBuilder()
        .setName("Make a quote")
        .setType(ApplicationCommandType.Message),
    cooldown: 10,

    async execute(interaction) {
        if(!interaction.isMessageContextMenuCommand()) {
            return;
        }

        const msg = interaction.targetMessage;
        const text = msg.cleanContent.trim();

        if(!text) {
            await replyNotice(interaction, "That message has no text to quote.");
            return;
        }

        await interaction.deferReply();

        const member = msg.member;
        const image = await quoteCard({
            text: text.slice(0, 280),
            name: member?.displayName ?? msg.author.displayName,
            avatarUrl: (member ?? msg.author).displayAvatarURL({ extension: "png", size: 512 }),
            accent: hexColor(member?.displayColor),
            date: msg.createdAt
        });
        const alt = `Quote from ${msg.author.username}: ${text.slice(0, 200)}`;

        await interaction.editReply({
            components: [new MediaGalleryBuilder().addItems(item => item.setURL("attachment://quote.png").setDescription(alt))],
            files: [new AttachmentBuilder(image, { name: "quote.png" })],
            flags: MessageFlags.IsComponentsV2
        });
    }
});
