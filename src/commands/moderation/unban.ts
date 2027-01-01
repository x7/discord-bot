import { DiscordAPIError, InteractionContextType, PermissionFlagsBits, RESTJSONErrorCodes, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { GREEN } from "../../utils/colors.js";
import { auditReason, modCard, reasonOption } from "../../utils/moderation.js";
import { report } from "../../utils/modlog.js";
import { resolveCases } from "../../db/cases.js";
import { recordCase } from "../../services/moderation.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("unban")
        .setDescription("Unban someone")
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("user")
            .setDescription("Start typing a name from the ban list, or paste their ID")
            .setRequired(true)
            .setAutocomplete(true))
        .addStringOption(reasonOption),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const id = interaction.options.getString("user", true).trim();
        const reason = interaction.options.getString("reason");

        if(!/^\d{17,20}$/.test(id)) {
            await replyNotice(interaction, "Pick someone from the list or paste their user ID.");
            return;
        }

        // unban() gives back null for people the bot hasn't loaded, so only the error says they weren't banned
        const unbanned = await interaction.guild.members.unban(id, auditReason(interaction, reason)).then(() => true).catch(err => {
            if(err instanceof DiscordAPIError && err.code === RESTJSONErrorCodes.UnknownBan) {
                return false;
            }

            throw err;
        });

        if(!unbanned) {
            await replyNotice(interaction, "That user isn't banned.");
            return;
        }

        resolveCases(interaction.guildId, id, "ban");
        const entry = recordCase(interaction.guild, { id }, interaction.user, "unban", reason);

        await report(interaction, modCard({ title: "Unbanned", caseId: entry.id, color: GREEN, target: { id }, moderator: interaction.user, reason }));
    },

    async autocomplete(interaction) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        const typed = interaction.options.getFocused().toLowerCase();
        const bans = await interaction.guild.bans.fetch({ limit: 1000 });
        const matches = bans
            .filter(ban => ban.user.username.toLowerCase().includes(typed) || ban.user.id.startsWith(typed))
            .first(25);

        await interaction.respond(matches.map(ban => ({ name: `${ban.user.username} (${ban.user.id})`, value: ban.user.id })));
    }
});
