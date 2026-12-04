import { PermissionFlagsBits } from "discord.js";
import { lockedChannels } from "../db/lockdown.js";
import { replyNotice } from "../handlers/interactions.js";
import { GREEN, RED } from "../utils/colors.js";
import { auditReason, GuildInteraction } from "../utils/moderation.js";
import { report } from "../utils/modlog.js";
import { lockServer, unlockServer } from "./moderation.js";

async function needsAdmin(interaction: GuildInteraction) {
    if(interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
        return false;
    }

    await replyNotice(interaction, "Server lockdowns need the Manage Server permission.");

    return true;
}

export async function startLockdown(interaction: GuildInteraction) {
    if(await needsAdmin(interaction)) {
        return;
    }

    if(lockedChannels(interaction.guildId).length) {
        await replyNotice(interaction, "The server is already locked down, use `/unlock server:true` to lift it.");
        return;
    }

    const reason = interaction.options.getString("reason");

    await interaction.deferReply();

    const { locked, total } = await lockServer(interaction.guild, auditReason(interaction, reason));

    await report(interaction, {
        title: "🚨 Server locked down",
        color: RED,
        body: [`**Channels locked** ${locked} of ${total}`, `**Reason** ${reason ?? "none given"}`, `**By** ${interaction.user}`]
    });
}

export async function endLockdown(interaction: GuildInteraction) {
    if(await needsAdmin(interaction)) {
        return;
    }

    if(!lockedChannels(interaction.guildId).length) {
        await replyNotice(interaction, "The server isn't locked down.");
        return;
    }

    const reason = interaction.options.getString("reason");

    await interaction.deferReply();

    const { restored, total } = await unlockServer(interaction.guild, auditReason(interaction, reason));

    await report(interaction, {
        title: "✅ Lockdown lifted",
        color: GREEN,
        body: [`**Channels restored** ${restored} of ${total}`, "-# Each channel went back to exactly how it was before", `**By** ${interaction.user}`]
    });
}
