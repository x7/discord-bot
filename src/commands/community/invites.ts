import { ChatInputCommandInteraction, InteractionContextType, SlashCommandBuilder } from "discord.js";
import { invitedBy, inviteStats, topInviters } from "../../db/invites.js";
import { notInGuild } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { placeLabel } from "../../utils/text.js";

type Guild = ChatInputCommandInteraction<"cached">;

async function show(interaction: Guild) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const stats = inviteStats(interaction.guildId, user.id);
    const by = invitedBy(interaction.guildId, user.id);

    await interaction.reply(cardMessage({
        title: `${user.username}'s invites`,
        thumbnail: user.displayAvatarURL({ size: 128 }),
        body: [
            `**${stats.active}** still here  ·  ${stats.left} left  ·  ${stats.total} total`,
            by?.inviterId ? `Invited by <@${by.inviterId}>${by.code ? ` with \`${by.code}\`` : ""}` : ""
        ].filter(Boolean),
        footer: "Counted since the bot joined"
    }));
}

async function leaderboard(interaction: Guild) {
    const rows = topInviters(interaction.guildId, 10).filter(r => r.active > 0);
    const lines = rows.map((r, idx) => `${placeLabel(idx)} <@${r.inviterId}>  **${r.active}**`);

    await interaction.reply(cardMessage({ title: "Top inviters", body: lines.join("\n") || "No invites tracked yet." }));
}

const actions: Record<string, (i: Guild) => Promise<void>> = { show, leaderboard };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("invites")
        .setDescription("Who invited who")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("show")
            .setDescription("See someone's invites")
            .addUserOption(opt => opt.setName("user").setDescription("Who, defaults to you")))
        .addSubcommand(sub => sub.setName("leaderboard").setDescription("Who brought in the most people")),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
