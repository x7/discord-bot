import {
    ChannelType,
    Guild,
    GuildExplicitContentFilter,
    GuildMFALevel,
    GuildVerificationLevel,
    InteractionContextType,
    SlashCommandBuilder
} from "discord.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { compact, spaceCamel } from "../../utils/text.js";
import { fullDate } from "../../utils/time.js";

const channelLabels: [ChannelType, string][] = [
    [ChannelType.GuildText, "text"],
    [ChannelType.GuildVoice, "voice"],
    [ChannelType.GuildAnnouncement, "announcement"],
    [ChannelType.GuildForum, "forum"],
    [ChannelType.GuildStageVoice, "stage"],
    [ChannelType.GuildCategory, "categories"]
];

const boostTiers = [2, 7, 14];

const contentFilters: Record<GuildExplicitContentFilter, string> = {
    [GuildExplicitContentFilter.Disabled]: "Off",
    [GuildExplicitContentFilter.MembersWithoutRoles]: "Members without roles",
    [GuildExplicitContentFilter.AllMembers]: "All members"
};

function channelBreakdown(guild: Guild) {
    const counts = channelLabels
        .map(([type, label]) => [guild.channels.cache.filter(ch => ch.type === type).size, label] as const)
        .filter(([n]) => n > 0);

    return counts.map(([n, label]) => `${n} ${label}`).join(", ") || "none";
}

function boostLine(guild: Guild) {
    const boosts = guild.premiumSubscriptionCount ?? 0;
    const next = boostTiers[guild.premiumTier];

    if(next === undefined) {
        return `${boosts}, Tier 3 (maxed)`;
    }

    return `${boosts}, Tier ${guild.premiumTier} (${next - boosts} more to Tier ${guild.premiumTier + 1})`;
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("serverinfo")
        .setDescription("Show info about this server")
        .setContexts(InteractionContextType.Guild),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const guild = await interaction.guild.fetch();
        const online = guild.approximatePresenceCount;

        await interaction.reply(cardMessage({
            title: guild.name,
            body: compact([
                guild.description,
                `**Owner** <@${guild.ownerId}>`,
                `**ID** \`${guild.id}\``,
                `**Created** ${fullDate(guild.createdTimestamp)}`,
                `**Members** ${guild.memberCount}${online ? ` (${online} online)` : ""}`,
                `**Channels** ${channelBreakdown(guild)}`,
                `**Roles** ${guild.roles.cache.size - 1}  **Emojis** ${guild.emojis.cache.size}`,
                `**Boosts** ${boostLine(guild)}`,
                "",
                `**Verification** ${spaceCamel(GuildVerificationLevel[guild.verificationLevel])}`,
                `**Content filter** ${contentFilters[guild.explicitContentFilter]}`,
                `**Mod 2FA** ${guild.mfaLevel === GuildMFALevel.Elevated ? "Required" : "Not required"}`
            ]),
            thumbnail: guild.iconURL({ size: 256 }) ?? undefined
        }));
    }
});
