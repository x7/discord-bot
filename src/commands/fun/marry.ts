import { ButtonBuilder, ButtonStyle, ChatInputCommandInteraction, InteractionContextType, SlashCommandBuilder } from "discord.js";
import { divorce, partnerOf } from "../../db/social.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { PINK } from "../../utils/colors.js";
import { customId } from "../../utils/customId.js";
import { fullDate } from "../../utils/time.js";

export function marriageProblem(guildId: string, from: string, to: { id: string; bot: boolean }) {
    if(to.id === from) {
        return "You can't marry yourself.";
    }

    if(to.bot) {
        return "Bots can't get married, sorry.";
    }

    if(partnerOf(guildId, from)) {
        return "You're already married. `/marry divorce` first.";
    }

    return partnerOf(guildId, to.id) ? "They're already married to someone else." : null;
}

async function propose(interaction: ChatInputCommandInteraction<"cached">) {
    const target = interaction.options.getUser("user", true);
    const problem = marriageProblem(interaction.guildId, interaction.user.id, target);

    if(problem) {
        await replyNotice(interaction, problem);
        return;
    }

    const yes = new ButtonBuilder().setCustomId(customId("marry", interaction.user.id, target.id, "yes")).setLabel("Say yes").setEmoji("💍").setStyle(ButtonStyle.Success);
    const no = new ButtonBuilder().setCustomId(customId("marry", interaction.user.id, target.id, "no")).setLabel("Decline").setStyle(ButtonStyle.Secondary);

    await interaction.reply({
        ...cardMessage({ title: "💍 A proposal", color: PINK, body: `${target}, ${interaction.user} wants to marry you!`, rows: [[yes, no]] }),
        allowedMentions: { users: [target.id] }
    });
}

async function status(interaction: ChatInputCommandInteraction<"cached">) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const row = partnerOf(interaction.guildId, user.id);
    const body = row ? `${user} is married to <@${row.partnerId}> since ${fullDate(row.since.getTime())}.` : `${user} isn't married.`;

    await interaction.reply(cardMessage({ title: "💞 Marriage", color: PINK, body }));
}

async function split(interaction: ChatInputCommandInteraction<"cached">) {
    const row = partnerOf(interaction.guildId, interaction.user.id);

    if(!row) {
        await replyNotice(interaction, "You're not married.");
        return;
    }

    divorce(interaction.guildId, interaction.user.id);
    await interaction.reply({ content: `💔 ${interaction.user} and <@${row.partnerId}> are divorced.`, allowedMentions: { parse: [] } });
}

const actions = { propose, status, divorce: split };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("marry")
        .setDescription("Get married in this server")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("propose")
            .setDescription("Propose to someone")
            .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true)))
        .addSubcommand(sub => sub
            .setName("status")
            .setDescription("See who someone is married to")
            .addUserOption(opt => opt.setName("user").setDescription("Who, defaults to you")))
        .addSubcommand(sub => sub.setName("divorce").setDescription("End your marriage")),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
