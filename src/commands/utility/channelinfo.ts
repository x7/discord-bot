import { ChannelType, GuildBasedChannel, InteractionContextType, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { compact, spaceCamel, yesNo } from "../../utils/text.js";
import { formatDuration, fullDate } from "../../utils/time.js";

const typeName = (channel: GuildBasedChannel) => spaceCamel(ChannelType[channel.type].replace(/^Guild/, ""));

function details(channel: GuildBasedChannel) {
    const slowmode = "rateLimitPerUser" in channel ? channel.rateLimitPerUser : 0;
    const voice = channel.isVoiceBased() ? channel : null;

    return [
        "topic" in channel && channel.topic ? `**Topic** ${channel.topic}` : null,
        "nsfw" in channel ? `**NSFW** ${yesNo(channel.nsfw)}` : null,
        slowmode ? `**Slowmode** ${formatDuration(slowmode * 1000)}` : null,
        voice ? `**Bitrate** ${voice.bitrate / 1000}kbps` : null,
        voice ? `**User limit** ${voice.userLimit || "none"}` : null
    ];
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("channelinfo")
        .setDescription("Show info about a channel")
        .setContexts(InteractionContextType.Guild)
        .addChannelOption(opt => opt
            .setName("channel")
            .setDescription("The channel, defaults to this one")),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const id = interaction.options.getChannel("channel")?.id ?? interaction.channelId;
        const channel = interaction.guild.channels.resolve(id);

        if(!channel) {
            await replyNotice(interaction, "I can't see that channel.");
            return;
        }

        await interaction.reply(cardMessage({
            title: channel.name,
            body: compact([
                `**Channel** ${channel}`,
                `**Type** ${typeName(channel)}`,
                `**ID** \`${channel.id}\``,
                channel.createdTimestamp ? `**Created** ${fullDate(channel.createdTimestamp)}` : null,
                channel.parent ? `**Category** ${channel.parent.name}` : null,
                "",
                ...details(channel)
            ])
        }));
    }
});
