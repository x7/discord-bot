import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonInteraction,
    ButtonStyle,
    ChannelType,
    Client,
    MessageFlags,
    ModalBuilder,
    ModalSubmitInteraction,
    PermissionFlagsBits,
    TextInputBuilder,
    TextInputStyle,
    VoiceChannel,
    VoiceState
} from "discord.js";
import { addTempChannel, allTempChannels, getTempChannel, removeTempChannel, setTempOwner } from "../db/channels.js";
import { getSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { asMessage, card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { logger } from "../utils/logger.js";

const button = (channelId: string, action: string, label: string, emoji: string) => new ButtonBuilder()
    .setCustomId(customId("tv", action, channelId))
    .setLabel(label)
    .setEmoji(emoji)
    .setStyle(ButtonStyle.Secondary);

const controls = (channelId: string, ownerId: string) => card({
    title: "Your voice channel",
    body: [`<@${ownerId}> owns this channel. It's deleted when everyone leaves.`],
    rows: [[
        button(channelId, "rename", "Rename", "✏️"),
        button(channelId, "limit", "Limit", "👥"),
        button(channelId, "lock", "Lock", "🔒"),
        button(channelId, "unlock", "Unlock", "🔓"),
        button(channelId, "claim", "Claim", "👑")
    ]]
});

async function createRoom(state: VoiceState) {
    const member = state.member!;
    const creator = state.channel!;
    const channel = await state.guild.channels.create({
        name: `${member.displayName}'s room`.slice(0, 100),
        type: ChannelType.GuildVoice,
        parent: creator.parentId,
        permissionOverwrites: [{ id: member.id, allow: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.MoveMembers, PermissionFlagsBits.Connect] }],
        reason: `Temp voice for ${member.user.username}`
    });

    addTempChannel(channel.id, state.guild.id, member.id);

    await member.voice.setChannel(channel).catch(async () => {
        removeTempChannel(channel.id);
        await channel.delete().catch(() => null);
    });

    await channel.send({ ...asMessage(controls(channel.id, member.id)), allowedMentions: { users: [member.id] } }).catch(() => null);
}

async function cleanUp(state: VoiceState) {
    const channel = state.channel;

    if(!channel || channel.members.size > 0 || !getTempChannel(channel.id)) {
        return;
    }

    removeTempChannel(channel.id);
    await channel.delete("Temp voice empty").catch(() => null);
}

export async function onVoiceUpdate(before: VoiceState, after: VoiceState) {
    const { tempVoiceChannelId } = getSettings(after.guild.id);

    if(before.channelId && before.channelId !== after.channelId) {
        await cleanUp(before);
    }

    if(tempVoiceChannelId && after.channelId === tempVoiceChannelId && after.member && !after.member.user.bot) {
        await createRoom(after).catch(err => logger.warn(`Temp voice in ${after.guild.id} failed:`, err.message));
    }
}

export async function sweepTempChannels(client: Client) {
    for(const row of allTempChannels()) {
        const channel = await client.channels.fetch(row.channelId).catch(() => null);

        if(!channel) {
            removeTempChannel(row.channelId);
            continue;
        }

        if(channel.type === ChannelType.GuildVoice && channel.members.size === 0) {
            removeTempChannel(row.channelId);
            await channel.delete("Temp voice empty").catch(() => null);
        }
    }
}

function textModal(channelId: string, action: string, label: string, max: number) {
    const input = new TextInputBuilder().setCustomId("text").setLabel(label).setStyle(TextInputStyle.Short).setMaxLength(max);

    return new ModalBuilder().setCustomId(customId("tv", action, channelId)).setTitle("Voice channel").addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
}

async function ownedChannel(interaction: ButtonInteraction<"cached"> | ModalSubmitInteraction<"cached">, channelId: string, allowClaim = false) {
    const row = getTempChannel(channelId);
    const channel = interaction.guild.channels.cache.get(channelId);

    if(!row || channel?.type !== ChannelType.GuildVoice) {
        await replyNotice(interaction, "This channel is gone.");
        return null;
    }

    if(row.ownerId !== interaction.user.id && !allowClaim) {
        await replyNotice(interaction, `Only <@${row.ownerId}> can change this channel.`);
        return null;
    }

    return { row, channel: channel as VoiceChannel };
}

const done = (interaction: ButtonInteraction | ModalSubmitInteraction, text: string) => interaction.reply({ content: text, flags: MessageFlags.Ephemeral });

export async function handleVoiceButton(interaction: ButtonInteraction<"cached">, action: string, channelId: string) {
    const owned = await ownedChannel(interaction, channelId, action === "claim");

    if(!owned) {
        return;
    }

    const { row, channel } = owned;
    const everyone = interaction.guild.roles.everyone;

    if(action === "claim") {
        if(channel.members.has(row.ownerId)) {
            await replyNotice(interaction, `<@${row.ownerId}> is still here, they own it.`);
            return;
        }

        setTempOwner(channelId, interaction.user.id);
        await channel.permissionOverwrites.delete(row.ownerId, "Temp voice claimed").catch(() => null);
        await channel.permissionOverwrites.edit(interaction.user.id, { ManageChannels: true, MoveMembers: true, Connect: true });
        await done(interaction, "👑 It's yours now.");
        return;
    }

    if(action === "rename" || action === "limit") {
        await interaction.showModal(action === "rename" ? textModal(channelId, "rename", "New name", 100) : textModal(channelId, "limit", "User limit, 0 for none", 2));
        return;
    }

    await channel.permissionOverwrites.edit(everyone, { Connect: action === "lock" ? false : null });
    await done(interaction, action === "lock" ? "🔒 Locked, nobody new can join." : "🔓 Unlocked.");
}

export async function handleVoiceModal(interaction: ModalSubmitInteraction<"cached">, action: string, channelId: string) {
    const owned = await ownedChannel(interaction, channelId);

    if(!owned) {
        return;
    }

    const value = interaction.fields.getTextInputValue("text").trim();

    if(action === "rename") {
        await owned.channel.setName(value);
        await done(interaction, `✏️ Renamed to **${value}**.`);
        return;
    }

    const limit = Number(value);

    if(!Number.isInteger(limit) || limit < 0 || limit > 99) {
        await replyNotice(interaction, "Use a number from 0 to 99.");
        return;
    }

    await owned.channel.setUserLimit(limit);
    await done(interaction, limit ? `👥 Limited to ${limit} people.` : "👥 No limit now.");
}
