import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { addNote, deleteNote, userNotes } from "../../db/notes.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { GuildInteraction } from "../../utils/moderation.js";
import { timestamp } from "../../utils/time.js";

async function add(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user", true);
    const note = addNote(interaction.guildId, user.id, interaction.user.id, interaction.options.getString("text", true));

    await interaction.reply(cardMessage({ title: `Note #${note.id} saved`, color: GREEN, body: `Only staff can see notes on ${user}.` }, true));
}

async function list(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user", true);
    const notes = userNotes(interaction.guildId, user.id);
    const lines = notes.slice(0, 15).map(n => `**#${n.id}** ${n.text}\n-# by <@${n.authorId}> ${timestamp(n.createdAt.getTime())}`);

    await interaction.reply(cardMessage({
        title: `Staff notes on ${user.displayName}`,
        thumbnail: user.displayAvatarURL({ size: 128 }),
        body: lines.join("\n") || "No notes yet.",
        footer: notes.length > 15 ? `Showing 15 of ${notes.length}` : undefined
    }, true));
}

async function remove(interaction: GuildInteraction) {
    const id = interaction.options.getInteger("id", true);

    if(!deleteNote(interaction.guildId, id)) {
        await replyNotice(interaction, `There's no note #${id}.`);
        return;
    }

    await interaction.reply(cardMessage({ title: "Note deleted", color: GREEN, body: `Note #${id} is gone.` }, true));
}

const actions = { add, list, delete: remove };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("note")
        .setDescription("Private staff notes about members")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("add")
            .setDescription("Write a note about someone")
            .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true))
            .addStringOption(opt => opt.setName("text").setDescription("The note").setRequired(true).setMaxLength(1000)))
        .addSubcommand(sub => sub
            .setName("list")
            .setDescription("Read the notes on someone")
            .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true)))
        .addSubcommand(sub => sub
            .setName("delete")
            .setDescription("Delete a note")
            .addIntegerOption(opt => opt.setName("id").setDescription("Note number").setRequired(true).setMinValue(1))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
