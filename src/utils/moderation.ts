import {
    ButtonInteraction,
    ChannelType,
    ChatInputCommandInteraction,
    GuildMember,
    InteractionContextType,
    PermissionFlagsBits,
    PermissionOverwrites,
    Role,
    SlashCommandBuilder,
    SlashCommandStringOption,
    User
} from "discord.js";
import { getLock, LockedChannel, lockedChannels, removeLock, saveLock, setLockdownPrevious } from "../db/lockdown.js";
import { notInGuild, replyNotice } from "../handlers/interactions.js";
import { defineCommand } from "../types.js";
import { CardOptions } from "./card.js";
import { GREEN, RED } from "./colors.js";
import { report } from "./modlog.js";

export type GuildInteraction = ChatInputCommandInteraction<"cached">;

const isOwner = (member: GuildMember) => member.guild.ownerId === member.id;

const outranks = (member: GuildMember, position: number) => isOwner(member) || member.roles.highest.position > position;

export const reasonOption = (opt: SlashCommandStringOption) => opt
    .setName("reason")
    .setDescription("Why, also shows in the audit log")
    .setMaxLength(400);

export const auditReason = (interaction: GuildInteraction, reason: string | null) => `${interaction.user.username}: ${reason ?? "no reason given"}`;

export function targetProblem(interaction: GuildInteraction | ButtonInteraction<"cached">, target: GuildMember, verb: string, canAct: boolean) {
    if(target.id === interaction.user.id) {
        return `You can't ${verb} yourself.`;
    }

    if(target.id === interaction.client.user.id) {
        return `I can't ${verb} myself.`;
    }

    if(isOwner(target)) {
        return `You can't ${verb} the server owner.`;
    }

    if(!outranks(interaction.member, target.roles.highest.position)) {
        return `${target} has a role equal to or higher than yours.`;
    }

    if(!canAct) {
        return `My role needs to be higher than ${target}'s to ${verb} them.`;
    }

    return null;
}

export function roleProblem(interaction: GuildInteraction, role: Role) {
    if(role.id === interaction.guild.id) {
        return "That's the @everyone role, everyone already has it.";
    }

    if(role.managed) {
        return `${role} is managed by a bot or integration, it can't be given out by hand.`;
    }

    if(!outranks(interaction.member, role.position)) {
        return `${role} is equal to or higher than your highest role.`;
    }

    if(interaction.guild.members.me!.roles.highest.position <= role.position) {
        return `My role needs to be higher than ${role} to manage it.`;
    }

    return null;
}

interface ResultOptions {
    title: string;
    caseId?: number;
    color: number;
    target: { id: string };
    moderator: User;
    reason: string | null;
    extra?: string[];
    dmed?: boolean;
}

function dmFooter(dmed?: boolean) {
    if(dmed === undefined) {
        return undefined;
    }

    return dmed ? "They were told by DM" : "Couldn't DM them";
}

export function modCard({ title, caseId, color, target, moderator, reason, extra = [], dmed }: ResultOptions): CardOptions {
    return {
        title: caseId ? `${title} · Case #${caseId}` : title,
        color,
        body: [
            `**User** <@${target.id}> \`${target.id}\``,
            ...extra,
            `**Reason** ${reason ?? "none given"}`,
            `**By** ${moderator}`
        ],
        footer: dmFooter(dmed)
    };
}

export async function fetchTarget(interaction: GuildInteraction) {
    const member = interaction.options.getMember("user");

    if(!member) {
        await replyNotice(interaction, "That user isn't in this server.");
    }

    return member;
}

export function previousState(overwrite: PermissionOverwrites | undefined, flag: bigint): LockedChannel["previous"] {
    if(overwrite?.allow.has(flag)) {
        return "allow";
    }

    return overwrite?.deny.has(flag) ? "deny" : "neutral";
}

export const restoreValue = { allow: true, deny: false, neutral: null };

const lockable = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice, ChannelType.GuildStageVoice] as const;

export async function lockChannel(interaction: GuildInteraction, locked: boolean) {
    const verb = locked ? "lock" : "unlock";
    const id = interaction.options.getChannel("channel")?.id ?? interaction.channelId;
    const channel = interaction.guild.channels.resolve(id);
    const reason = interaction.options.getString("reason");

    if(!channel || channel.isThread() || !(lockable as readonly ChannelType[]).includes(channel.type)) {
        await replyNotice(interaction, `That channel can't be ${verb}ed.`);
        return;
    }

    const { everyone } = interaction.guild.roles;
    const overwrite = channel.permissionOverwrites.cache.get(everyone.id);
    const saved = getLock(id);
    const lockdown = lockedChannels(interaction.guildId).find(row => row.channelId === id);
    const audit = { reason: auditReason(interaction, reason) };

    if(locked) {
        const stillLocked = saved && overwrite?.deny.has(PermissionFlagsBits.SendMessages);
        const before = stillLocked ? saved : {
            channelId: id,
            guildId: interaction.guildId,
            sendMessages: lockdown?.previous ?? previousState(overwrite, PermissionFlagsBits.SendMessages),
            sendInThreads: previousState(overwrite, PermissionFlagsBits.SendMessagesInThreads),
            createThreads: previousState(overwrite, PermissionFlagsBits.CreatePublicThreads)
        };

        await channel.permissionOverwrites.edit(everyone, { SendMessages: false, SendMessagesInThreads: false, CreatePublicThreads: false }, audit);
        saveLock(before);
        setLockdownPrevious(interaction.guildId, id, "deny");
    } else if(saved) {
        await channel.permissionOverwrites.edit(everyone, {
            SendMessages: restoreValue[saved.sendMessages],
            SendMessagesInThreads: restoreValue[saved.sendInThreads],
            CreatePublicThreads: restoreValue[saved.createThreads]
        }, audit);
        removeLock(id);
        setLockdownPrevious(interaction.guildId, id, saved.sendMessages);
    } else if(lockdown) {
        await channel.permissionOverwrites.edit(everyone, { SendMessages: restoreValue[lockdown.previous] }, audit);
    } else {
        await replyNotice(interaction, `I haven't locked ${channel}. If it's closed, open it in the channel's permission settings.`);
        return;
    }

    await report(interaction, {
        title: locked ? "🔒 Channel locked" : "🔓 Channel unlocked",
        color: locked ? RED : GREEN,
        body: [
            `**Channel** ${channel}`,
            `**Reason** ${reason ?? "none given"}`,
            ...(locked ? [] : ["-# It went back to how it was before the lock"]),
            `**By** ${interaction.user}`
        ]
    });
}

export function lockCommand(locked: boolean, server: (interaction: GuildInteraction) => Promise<void>) {
    const verb = locked ? "lock" : "unlock";

    return defineCommand({
        data: new SlashCommandBuilder()
            .setName(verb)
            .setDescription(locked ? "Stop everyone from sending messages in a channel or the whole server" : "Undo a channel lock or a server lockdown")
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
            .setContexts(InteractionContextType.Guild)
            .addChannelOption(opt => opt
                .setName("channel")
                .setDescription("Which channel, defaults to this one")
                .addChannelTypes(...lockable))
            .addBooleanOption(opt => opt
                .setName("server")
                .setDescription(locked ? "Lock every channel at once (lockdown)" : "Lift the server lockdown"))
            .addStringOption(reasonOption),
        cooldown: 3,

        async execute(interaction) {
            if(!interaction.inCachedGuild()) {
                await notInGuild(interaction);
                return;
            }

            if(interaction.options.getBoolean("server")) {
                await server(interaction);
                return;
            }

            await lockChannel(interaction, locked);
        }
    });
}
