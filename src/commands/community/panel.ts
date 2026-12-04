import {
    ButtonBuilder,
    ButtonStyle,
    InteractionContextType,
    MessageFlags,
    PermissionFlagsBits,
    Role,
    SlashCommandBuilder,
    SlashCommandSubcommandBuilder
} from "discord.js";
import { guildReactionRoles, removeReactionRole, setReactionRole } from "../../db/reactionRoles.js";
import { updateSettings } from "../../db/settings.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { roleButton, roleMenu } from "../../services/roles.js";
import { openButton } from "../../services/tickets.js";
import { defineCommand } from "../../types.js";
import { asMessage, card, CardOptions, cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { customId } from "../../utils/customId.js";
import { GuildInteraction, roleProblem } from "../../utils/moderation.js";

const MAX_ROLES = 10;
const PER_ROW = 5;
const MESSAGE_LINK = /channels\/(\d+)\/(\d+)\/(\d+)/;
const CUSTOM_EMOJI = /<a?:\w+:(\d+)>/;

function chunk<T>(items: T[], size: number) {
    const ret: T[][] = [];

    for(let i = 0; i < items.length; i += size) {
        ret.push(items.slice(i, i + size));
    }

    return ret;
}

function pickedRoles(interaction: GuildInteraction) {
    const picked = Array.from({ length: MAX_ROLES }, (_, i) => interaction.options.getRole(`role${i + 1}`)).filter(r => r !== null);

    return [...new Map(picked.map(r => [r.id, r])).values()];
}

async function post(interaction: GuildInteraction, options: CardOptions) {
    if(!interaction.channel?.isSendable()) {
        await replyNotice(interaction, "I can't post in this channel.");
        return;
    }

    await interaction.channel.send(asMessage(card(options)));
    await interaction.reply({ content: "Posted.", flags: MessageFlags.Ephemeral });
}

async function checkRoles(interaction: GuildInteraction, roles: Role[]) {
    const problem = roles.map(role => roleProblem(interaction, role)).find(Boolean);

    if(problem) {
        await replyNotice(interaction, problem);
        return false;
    }

    return true;
}

const text = (interaction: GuildInteraction, fallbackTitle: string, fallbackBody: string) => ({
    title: interaction.options.getString("title") ?? fallbackTitle,
    body: interaction.options.getString("description") ?? fallbackBody
});

async function buttons(interaction: GuildInteraction) {
    const roles = pickedRoles(interaction);

    if(await checkRoles(interaction, roles)) {
        await post(interaction, { ...text(interaction, "Pick your roles", "Click a button to get the role, click it again to remove it."), rows: chunk(roles.map(roleButton), PER_ROW) });
    }
}

async function dropdown(interaction: GuildInteraction) {
    const roles = pickedRoles(interaction);

    if(await checkRoles(interaction, roles)) {
        await post(interaction, { ...text(interaction, "Pick your roles", "Choose as many as you like from the menu, untick one to remove it."), rows: [[roleMenu(roles)]] });
    }
}

async function tickets(interaction: GuildInteraction) {
    await post(interaction, { ...text(interaction, "🎫 Need help?", "Click the button below to open a private ticket with the staff team."), rows: [[openButton()]] });
}

async function verify(interaction: GuildInteraction) {
    const role = interaction.options.getRole("role", true);

    if(!(await checkRoles(interaction, [role]))) {
        return;
    }

    updateSettings(interaction.guildId, { verifiedRoleId: role.id });

    const button = new ButtonBuilder().setCustomId(customId("verify", "start")).setLabel("Verify").setEmoji("✅").setStyle(ButtonStyle.Success);

    await post(interaction, { ...text(interaction, "Welcome!", `Click below to prove you're not a bot and get access to the server.`), rows: [[button]] });
}

async function fetchLinked(interaction: GuildInteraction) {
    const match = interaction.options.getString("message", true).match(MESSAGE_LINK);
    const channel = match && match[1] === interaction.guildId ? interaction.guild.channels.cache.get(match[2]) : null;

    return channel?.isTextBased() ? channel.messages.fetch(match![3]).catch(() => null) : null;
}

async function reactionAdd(interaction: GuildInteraction) {
    const role = interaction.options.getRole("role", true);
    const raw = interaction.options.getString("emoji", true).trim();
    const emoji = raw.match(CUSTOM_EMOJI)?.[1] ?? raw;
    const message = await fetchLinked(interaction);

    if(!message) {
        await replyNotice(interaction, "Right click a message, pick **Copy Message Link** and paste that in. It has to be in this server.");
        return;
    }

    if(!(await checkRoles(interaction, [role]))) {
        return;
    }

    const reacted = await message.react(raw).then(() => true).catch(() => false);

    if(!reacted) {
        await replyNotice(interaction, "I couldn't react with that emoji. Use a normal emoji or one from this server.");
        return;
    }

    setReactionRole(interaction.guildId, message.id, emoji, role.id);

    await interaction.reply(cardMessage({ title: "Reaction role added", color: GREEN, body: `Reacting with ${raw} on [that message](${message.url}) now gives ${role}.` }, true));
}

async function reactionRemove(interaction: GuildInteraction) {
    const message = await fetchLinked(interaction);
    const raw = interaction.options.getString("emoji", true).trim();
    const emoji = raw.match(CUSTOM_EMOJI)?.[1] ?? raw;

    if(!message || !removeReactionRole(message.id, emoji)) {
        await replyNotice(interaction, "There's no reaction role with that emoji on that message.");
        return;
    }

    await message.reactions.cache.get(emoji)?.users.remove(interaction.client.user.id).catch(() => null);

    await interaction.reply(cardMessage({ title: "Reaction role removed", color: GREEN, body: `${raw} doesn't give a role on that message anymore.` }, true));
}

async function reactionList(interaction: GuildInteraction) {
    const rows = guildReactionRoles(interaction.guildId);
    const lines = rows.map(r => `${/^\d+$/.test(r.emoji) ? `<:e:${r.emoji}>` : r.emoji} → <@&${r.roleId}>  ·  message \`${r.messageId}\``);

    await interaction.reply(cardMessage({ title: "Reaction roles", body: lines.join("\n") || "None yet, add one with `/panel reaction add`." }, true));
}

const actions: Record<string, (interaction: GuildInteraction) => Promise<void>> = {
    buttons,
    dropdown,
    tickets,
    verify,
    "reaction:add": reactionAdd,
    "reaction:remove": reactionRemove,
    "reaction:list": reactionList
};

const titled = (sub: SlashCommandSubcommandBuilder) => sub
    .addStringOption(opt => opt.setName("title").setDescription("Panel title").setMaxLength(100))
    .addStringOption(opt => opt.setName("description").setDescription("Text under the title").setMaxLength(1000));

function withRoles(sub: SlashCommandSubcommandBuilder) {
    sub.addRoleOption(opt => opt.setName("role1").setDescription("A role people can pick").setRequired(true));

    for(let i = 2; i <= MAX_ROLES; i++) {
        sub.addRoleOption(opt => opt.setName(`role${i}`).setDescription("Another role people can pick"));
    }

    return titled(sub);
}

const linkAndEmoji = (sub: SlashCommandSubcommandBuilder) => sub
    .addStringOption(opt => opt.setName("message").setDescription("Link to the message (right click → Copy Message Link)").setRequired(true))
    .addStringOption(opt => opt.setName("emoji").setDescription("The emoji").setRequired(true));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("panel")
        .setDescription("Post role pickers, ticket buttons and verification")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => withRoles(sub.setName("buttons").setDescription("Role buttons, click to toggle")))
        .addSubcommand(sub => withRoles(sub.setName("dropdown").setDescription("A dropdown menu of roles")))
        .addSubcommand(sub => titled(sub.setName("tickets").setDescription("A button that opens a private ticket")))
        .addSubcommand(sub => titled(sub
            .setName("verify")
            .setDescription("A verify button with a quick captcha")
            .addRoleOption(opt => opt.setName("role").setDescription("Role people get after verifying").setRequired(true))))
        .addSubcommandGroup(group => group
            .setName("reaction")
            .setDescription("Classic emoji reaction roles")
            .addSubcommand(sub => linkAndEmoji(sub.setName("add").setDescription("React on a message to give a role")).addRoleOption(opt => opt.setName("role").setDescription("The role").setRequired(true)))
            .addSubcommand(sub => linkAndEmoji(sub.setName("remove").setDescription("Stop a reaction from giving a role")))
            .addSubcommand(sub => sub.setName("list").setDescription("See every reaction role"))),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const group = interaction.options.getSubcommandGroup();
        const sub = interaction.options.getSubcommand();

        await actions[group ? `${group}:${sub}` : sub](interaction);
    }
});
