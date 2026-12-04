import { ButtonBuilder, ButtonStyle, ChannelType, InteractionContextType, SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { fullDate } from "../../utils/time.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("firstmessage")
        .setDescription("Jump to the first message in a channel")
        .setContexts(InteractionContextType.Guild)
        .addChannelOption(opt => opt
            .setName("channel")
            .setDescription("Which channel, defaults to this one")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.PublicThread, ChannelType.GuildVoice)),
    cooldown: 5,

    async execute(interaction) {
        const channel = interaction.options.getChannel("channel") ?? interaction.channel;

        if(!channel || !("messages" in channel)) {
            await replyNotice(interaction, "I can't read messages in that channel.");
            return;
        }

        const first = (await channel.messages.fetch({ after: "0", limit: 1 }).catch(() => null))?.first();

        if(!first) {
            await replyNotice(interaction, "That channel has no messages I can see.");
            return;
        }

        const jump = new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Jump to it").setURL(first.url);

        await interaction.reply(cardMessage({
            title: "First message",
            body: [first.content.slice(0, 500) || "*no text*", "", `${first.author} in ${channel} ${fullDate(first.createdTimestamp)}`],
            rows: [[jump]]
        }));
    }
});
