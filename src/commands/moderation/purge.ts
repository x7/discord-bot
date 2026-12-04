import { InteractionContextType, Message, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { RED } from "../../utils/colors.js";
import { sendModLog } from "../../utils/modlog.js";
import { compact } from "../../utils/text.js";

const LINK = /https?:\/\/\S+/i;

export const filters = {
    bots: (m: Message) => m.author.bot,
    humans: (m: Message) => !m.author.bot,
    links: (m: Message) => LINK.test(m.content),
    files: (m: Message) => m.attachments.size > 0,
    embeds: (m: Message) => m.embeds.length > 0
};

const filterLabels: Record<keyof typeof filters, string> = { bots: "Bots", humans: "Humans", links: "Has a link", files: "Has a file", embeds: "Has an embed" };

export function matches(m: Message, userId: string | undefined, only: keyof typeof filters | null, contains: string | undefined) {
    if(m.pinned || (userId && m.author.id !== userId)) {
        return false;
    }

    if(only && !filters[only](m)) {
        return false;
    }

    return !contains || m.content.toLowerCase().includes(contains);
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("purge")
        .setDescription("Bulk delete recent messages in this channel")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setContexts(InteractionContextType.Guild)
        .addIntegerOption(opt => opt
            .setName("amount")
            .setDescription("How many messages, up to 100")
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(100))
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Only delete messages from this person"))
        .addStringOption(opt => opt
            .setName("only")
            .setDescription("Only delete a kind of message")
            .addChoices(...Object.entries(filterLabels).map(([value, name]) => ({ name, value }))))
        .addStringOption(opt => opt
            .setName("contains")
            .setDescription("Only delete messages with this text")
            .setMaxLength(100)),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const channel = interaction.channel;

        if(!channel || !("bulkDelete" in channel)) {
            await replyNotice(interaction, "Messages can't be bulk deleted here.");
            return;
        }

        const amount = interaction.options.getInteger("amount", true);
        const user = interaction.options.getUser("user");

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const only = interaction.options.getString("only") as keyof typeof filters | null;
        const contains = interaction.options.getString("contains")?.toLowerCase();
        const recent = await channel.messages.fetch({ limit: 100, before: interaction.id });
        const targets = recent.filter(msg => matches(msg, user?.id, only, contains)).first(amount);
        const deleted = await channel.bulkDelete(targets, true);
        const skipped = targets.length - deleted.size;
        const from = user ? ` from ${user}` : "";
        const note = skipped ? ` ${skipped} were older than 14 days and Discord doesn't allow bulk deleting those.` : "";

        await interaction.editReply(`🧹 Deleted **${deleted.size}** message${deleted.size === 1 ? "" : "s"}${from}.${note}`);

        if(deleted.size) {
            await sendModLog(interaction.guild, {
                title: "🧹 Messages purged",
                color: RED,
                body: compact([`**Deleted** ${deleted.size}`, `**Channel** ${channel}`, user ? `**From** ${user}` : null, only ? `**Only** ${filterLabels[only]}` : null, contains ? `**Containing** ${contains}` : null, `**By** ${interaction.user}`])
            }, interaction.channelId);
        }
    }
});
