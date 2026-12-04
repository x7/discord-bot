import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, GuildMember, MessageFlags, MessageReaction, PartialMessageReaction, PartialUser, Role, StringSelectMenuBuilder, StringSelectMenuInteraction, User } from "discord.js";
import { reactionRole } from "../db/reactionRoles.js";
import { getSettings } from "../db/settings.js";
import { replyNotice } from "../handlers/interactions.js";
import { customId } from "../utils/customId.js";
import { logger } from "../utils/logger.js";
import { shuffle } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";

export const roleButton = (role: Role) => new ButtonBuilder()
    .setCustomId(customId("rp", role.id))
    .setLabel(role.name.slice(0, 80))
    .setStyle(ButtonStyle.Secondary);

export const roleMenu = (roles: Role[]) => new StringSelectMenuBuilder()
    .setCustomId(customId("rpm"))
    .setPlaceholder("Pick your roles")
    .setMinValues(0)
    .setMaxValues(roles.length)
    .addOptions(roles.map(role => ({ label: role.name.slice(0, 100), value: role.id })));

export async function toggleRole(interaction: ButtonInteraction<"cached">, roleId: string) {
    const role = interaction.guild.roles.cache.get(roleId);

    if(!role || !role.editable) {
        await replyNotice(interaction, role ? `I can't give out ${role} anymore, my role needs to be above it.` : "That role doesn't exist anymore, ask a mod to update this panel.");
        return;
    }

    const has = interaction.member.roles.cache.has(role.id);

    await interaction.member.roles[has ? "remove" : "add"](role, "Role panel");
    await interaction.reply({ content: has ? `Removed ${role}.` : `Gave you ${role}.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
}

export function menuChanges(member: GuildMember, offered: string[], picked: string[]) {
    const add = picked.filter(id => !member.roles.cache.has(id));
    const remove = offered.filter(id => !picked.includes(id) && member.roles.cache.has(id));

    return { add, remove };
}

export async function syncMenuRoles(interaction: StringSelectMenuInteraction<"cached">) {
    const offered = interaction.component.options.map(o => o.value).filter(id => interaction.guild.roles.cache.get(id)?.editable);
    const { add, remove } = menuChanges(interaction.member, offered, interaction.values.filter(id => offered.includes(id)));

    if(add.length) {
        await interaction.member.roles.add(add, "Role menu");
    }

    if(remove.length) {
        await interaction.member.roles.remove(remove, "Role menu");
    }

    const parts = [add.length ? `added ${add.map(id => `<@&${id}>`).join(" ")}` : null, remove.length ? `removed ${remove.map(id => `<@&${id}>`).join(" ")}` : null].filter(Boolean);

    await interaction.reply({ content: parts.length ? `Done, ${parts.join(" and ")}.` : "Nothing changed.", flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
}

export const emojiKey = (emoji: { id: string | null; name: string | null }) => emoji.id ?? emoji.name ?? "";

export async function handleReactionRole(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser, adding: boolean) {
    const guild = reaction.message.guild;
    const row = guild ? reactionRole(reaction.message.id, emojiKey(reaction.emoji)) : null;

    if(!guild || !row || user.bot) {
        return;
    }

    const member = await guild.members.fetch(user.id).catch(() => null);
    const role = guild.roles.cache.get(row.roleId);

    if(!member || !role?.editable) {
        return;
    }

    await member.roles[adding ? "add" : "remove"](role, "Reaction role").catch(err => logger.warn(`Reaction role in ${guild.id} failed:`, err.message));
}

const fruits = ["🍎", "🍌", "🍇", "🍉", "🍒", "🍍", "🥝", "🍑"];

const captchas = new SessionStore<{ userId: string; answer: string }>(2 * 60_000);

export async function startVerify(interaction: ButtonInteraction<"cached">) {
    const { verifiedRoleId } = getSettings(interaction.guildId);
    const role = verifiedRoleId ? interaction.guild.roles.cache.get(verifiedRoleId) : null;

    if(!role?.editable) {
        await replyNotice(interaction, "Verification isn't set up right, ask a mod to post the panel again.");
        return;
    }

    if(interaction.member.roles.cache.has(role.id)) {
        await replyNotice(interaction, "You're already verified.");
        return;
    }

    const options = shuffle(fruits).slice(0, 4);
    const answer = options[Math.floor(Math.random() * options.length)];
    const key = captchas.create({ userId: interaction.user.id, answer });
    const buttons = options.map(emoji => new ButtonBuilder().setCustomId(customId("verify", "pick", key, emoji)).setEmoji(emoji).setStyle(ButtonStyle.Secondary));

    await interaction.reply({ content: `Quick check, click the ${answer}`, components: [new ActionRowBuilder<ButtonBuilder>().addComponents(buttons)], flags: MessageFlags.Ephemeral });
}

export async function finishVerify(interaction: ButtonInteraction<"cached">, key: string, picked: string) {
    const captcha = captchas.end(key);
    const { verifiedRoleId } = getSettings(interaction.guildId);

    if(!captcha || captcha.userId !== interaction.user.id) {
        await interaction.update({ content: "That expired, click Verify again.", components: [] });
        return;
    }

    if(picked !== captcha.answer || !verifiedRoleId) {
        await interaction.update({ content: "Wrong one, click Verify to try again.", components: [] });
        return;
    }

    await interaction.member.roles.add(verifiedRoleId, "Passed verification");
    await interaction.update({ content: "✅ You're verified, welcome in!", components: [] });
}
