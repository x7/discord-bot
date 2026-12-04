import { ChannelType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { auditReason } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { formatDuration, parseDuration } from "../../utils/time.js";

const MAX_SECONDS = 6 * 3600;

function parseSlowmode(input: string) {
    const clean = input.trim().toLowerCase();

    if(clean === "off" || clean === "0") {
        return 0;
    }

    const ms = parseDuration(clean);

    return ms === null ? null : Math.round(ms / 1000);
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("slowmode")
        .setDescription("Set how long people wait between messages")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("duration")
            .setDescription("Like 5s, 1m or 2h (max 6h), or off")
            .setRequired(true))
        .addChannelOption(opt => opt
            .setName("channel")
            .setDescription("Which channel, defaults to this one")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildVoice, ChannelType.GuildStageVoice)),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const seconds = parseSlowmode(interaction.options.getString("duration", true));
        const id = interaction.options.getChannel("channel")?.id ?? interaction.channelId;
        const channel = interaction.guild.channels.resolve(id);

        if(seconds === null || seconds > MAX_SECONDS) {
            await replyNotice(interaction, "Use a duration up to `6h`, like `10s` or `1m`, or `off` to turn it off.");
            return;
        }

        if(!channel || !("setRateLimitPerUser" in channel)) {
            await replyNotice(interaction, "Slowmode can't be set on that channel.");
            return;
        }

        await channel.setRateLimitPerUser(seconds, auditReason(interaction, null));

        await report(interaction, {
            title: seconds ? "🐢 Slowmode on" : "Slowmode off",
            body: [`**Channel** ${channel}`, seconds ? `**Delay** ${formatDuration(seconds * 1000)} between messages` : "People can send messages freely again", `**By** ${interaction.user}`]
        });
    }
});
