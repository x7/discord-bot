import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, SlashCommandStringOption } from "discord.js";
import { createTag, deleteTag, editTag, getTag, guildTags, useTag } from "../../db/tags.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { GuildInteraction } from "../../utils/moderation.js";

const MAX_TAGS = 200;

const nameOption = (autocomplete: boolean) => (opt: SlashCommandStringOption) => opt
    .setName("name")
    .setDescription("Tag name")
    .setRequired(true)
    .setMaxLength(32)
    .setAutocomplete(autocomplete);

const contentOption = (opt: SlashCommandStringOption) => opt
    .setName("content")
    .setDescription("What the tag says")
    .setRequired(true)
    .setMaxLength(2000);

const tagName = (interaction: GuildInteraction) => interaction.options.getString("name", true).toLowerCase().trim().replace(/\s+/g, "-");

const done = (interaction: GuildInteraction, title: string, body: string) => interaction.reply(cardMessage({ title, body, color: GREEN }, true));

async function show(interaction: GuildInteraction) {
    const name = tagName(interaction);
    const tag = getTag(interaction.guildId, name);

    if(!tag) {
        await replyNotice(interaction, `There's no tag called \`${name}\`.`);
        return;
    }

    useTag(interaction.guildId, name);
    await interaction.reply({ content: tag.content, allowedMentions: { parse: [] } });
}

async function list(interaction: GuildInteraction) {
    const tags = guildTags(interaction.guildId);
    const names = tags.map(t => `\`${t.name}\``).join("  ");

    await interaction.reply(cardMessage({
        title: `Tags (${tags.length})`,
        body: names.slice(0, 3800) || "No tags yet. Staff can make one with `/tag create`.",
        footer: "Use one with /tag show"
    }, true));
}

async function create(interaction: GuildInteraction) {
    const name = tagName(interaction);

    if(guildTags(interaction.guildId).length >= MAX_TAGS) {
        await replyNotice(interaction, `This server has hit the limit of ${MAX_TAGS} tags.`);
        return;
    }

    if(!createTag(interaction.guildId, name, interaction.options.getString("content", true), interaction.user.id)) {
        await replyNotice(interaction, `A tag called \`${name}\` already exists, use \`/tag edit\`.`);
        return;
    }

    await done(interaction, "Tag created", `Use it with \`/tag show ${name}\`.`);
}

async function edit(interaction: GuildInteraction) {
    const name = tagName(interaction);

    if(!editTag(interaction.guildId, name, interaction.options.getString("content", true))) {
        await replyNotice(interaction, `There's no tag called \`${name}\`.`);
        return;
    }

    await done(interaction, "Tag updated", `\`${name}\` has the new text now.`);
}

async function remove(interaction: GuildInteraction) {
    const name = tagName(interaction);

    if(!deleteTag(interaction.guildId, name)) {
        await replyNotice(interaction, `There's no tag called \`${name}\`.`);
        return;
    }

    await done(interaction, "Tag deleted", `\`${name}\` is gone.`);
}

const actions = { show, list, create, edit, delete: remove };
const staffOnly = new Set(["create", "edit", "delete"]);

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("tag")
        .setDescription("Saved replies for your server")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("show").setDescription("Post a tag").addStringOption(nameOption(true)))
        .addSubcommand(sub => sub.setName("list").setDescription("See every tag"))
        .addSubcommand(sub => sub.setName("create").setDescription("Make a new tag (staff)").addStringOption(nameOption(false)).addStringOption(contentOption))
        .addSubcommand(sub => sub.setName("edit").setDescription("Change a tag (staff)").addStringOption(nameOption(true)).addStringOption(contentOption))
        .addSubcommand(sub => sub.setName("delete").setDescription("Delete a tag (staff)").addStringOption(nameOption(true))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const sub = interaction.options.getSubcommand() as keyof typeof actions;

        if(staffOnly.has(sub) && !interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
            await replyNotice(interaction, "You need the Manage Messages permission to change tags.");
            return;
        }

        await actions[sub](interaction);
    },

    async autocomplete(interaction) {
        if(!interaction.guildId) {
            return;
        }

        const typed = String(interaction.options.getFocused()).toLowerCase();
        const matches = guildTags(interaction.guildId).filter(t => t.name.includes(typed)).slice(0, 25);

        await interaction.respond(matches.map(t => ({ name: t.name, value: t.name })));
    }
});
