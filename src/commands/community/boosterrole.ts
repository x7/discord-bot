import { ChatInputCommandInteraction, GuildMember, InteractionContextType, SlashCommandBuilder } from "discord.js";
import { getBoosterRole, removeBoosterRole, setBoosterRole } from "../../db/members.js";
import { getSettings } from "../../db/settings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { parseColor } from "../../utils/colors.js";

type Guild = ChatInputCommandInteraction<"cached">;

function boosterProblem(member: GuildMember) {
    if(!getSettings(member.guild.id).boosterRoles) {
        return "Custom booster roles are turned off here. An admin can turn them on in `/config`.";
    }

    return member.premiumSince ? null : "Custom roles are a perk for server boosters. Boost the server to get one!";
}

async function upsertRole(member: GuildMember, name: string, color: number) {
    const existing = getBoosterRole(member.guild.id, member.id);
    const role = existing ? member.guild.roles.cache.get(existing.roleId) : null;

    if(role) {
        return role.edit({ name, colors: { primaryColor: color }, reason: "Booster role update" });
    }

    const me = member.guild.members.me!;
    const created = await member.guild.roles.create({ name, colors: { primaryColor: color }, position: me.roles.highest.position, reason: `Booster role for ${member.user.username}` });

    setBoosterRole(member.guild.id, member.id, created.id);
    await member.roles.add(created, "Booster role");

    return created;
}

async function set(interaction: Guild) {
    const problem = boosterProblem(interaction.member);
    const color = parseColor(interaction.options.getString("color", true));

    if(problem) {
        await replyNotice(interaction, problem);
        return;
    }

    if(color === null) {
        await replyNotice(interaction, "Give the color as hex like `#ff5a1f`.");
        return;
    }

    const role = await upsertRole(interaction.member, interaction.options.getString("name", true), color);

    await interaction.reply(cardMessage({ body: `Your role is now ${role}.`, color }, true));
}

async function remove(interaction: Guild) {
    const row = removeBoosterRole(interaction.guildId, interaction.user.id);

    if(!row) {
        await replyNotice(interaction, "You don't have a custom role.");
        return;
    }

    await interaction.guild.roles.cache.get(row.roleId)?.delete("Booster removed their role").catch(() => null);
    await interaction.reply(cardMessage({ body: "Removed your custom role." }, true));
}

const actions: Record<string, (i: Guild) => Promise<void>> = { set, remove };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("boosterrole")
        .setDescription("Your own role with a custom name and color, for boosters")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("set")
            .setDescription("Create or change your role")
            .addStringOption(opt => opt.setName("name").setDescription("Role name").setRequired(true).setMaxLength(32))
            .addStringOption(opt => opt.setName("color").setDescription("Hex color like #ff5a1f").setRequired(true).setMaxLength(10)))
        .addSubcommand(sub => sub.setName("remove").setDescription("Delete your role")),
    cooldown: 10,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
