import { Guild, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { recordCase } from "../../services/moderation.js";
import { defineCommand } from "../../types.js";
import { RED } from "../../utils/colors.js";
import { auditReason, reasonOption, targetProblem } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { compact } from "../../utils/text.js";

const MAX = 200;
const LOOKUP_SIZE = 100;
const LOOKUP_TIMEOUT = 15_000;

export const parseIds = (input: string) => [...new Set(input.match(/\d{17,20}/g) ?? [])];

async function fetchMembers(guild: Guild, ids: string[]) {
    const chunks = Array.from({ length: Math.ceil(ids.length / LOOKUP_SIZE) }, (_, i) => ids.slice(i * LOOKUP_SIZE, (i + 1) * LOOKUP_SIZE));
    const found = await Promise.all(chunks.map(user => guild.members.fetch({ user, time: LOOKUP_TIMEOUT })));

    return new Map(found.flatMap(members => [...members]));
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("massban")
        .setDescription("Ban a list of user IDs at once, for raids")
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("ids")
            .setDescription("User IDs separated by spaces or commas")
            .setRequired(true)
            .setMaxLength(6000))
        .addStringOption(reasonOption),
    cooldown: 30,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const ids = parseIds(interaction.options.getString("ids", true)).filter(id => id !== interaction.user.id && id !== interaction.client.user.id);
        const reason = interaction.options.getString("reason") ?? "Mass ban";

        if(!ids.length || ids.length > MAX) {
            await replyNotice(interaction, ids.length ? `You can ban ${MAX} users at most per run.` : "I couldn't find any user IDs in that.");
            return;
        }

        await interaction.deferReply();

        const members = await fetchMembers(interaction.guild, ids).catch(() => null);

        if(!members) {
            await replyNotice(interaction, "I couldn't check who those users are, so nobody was banned. Try again in a moment.");
            return;
        }

        const protectedIds = ids.filter(id => {
            const member = members.get(id);

            return member && targetProblem(interaction, member, "ban", member.bannable);
        });
        const targets = ids.filter(id => !protectedIds.includes(id));

        const result = await interaction.guild.members.bulkBan(targets, { reason: auditReason(interaction, reason) }).catch(() => null);
        const banned = result?.bannedUsers ?? [];

        for(const id of banned) {
            recordCase(interaction.guild, { id }, interaction.user, "ban", `${reason} (mass ban)`);
        }

        await report(interaction, {
            title: "🔨 Mass ban",
            color: RED,
            body: compact([
                `**Banned** ${banned.length} of ${ids.length}`,
                protectedIds.length ? `**Skipped** ${protectedIds.length}, they rank too high` : null,
                result?.failedUsers.length ? `**Failed** ${result.failedUsers.length}, probably already banned or not real accounts` : null,
                `**Reason** ${reason}`,
                `**By** ${interaction.user}`
            ])
        });
    }
});
