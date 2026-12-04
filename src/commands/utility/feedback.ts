import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { ownerIds } from "../../services/owner.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";

const kinds: Record<string, string> = { bug: "🐛 Bug report", idea: "💡 Idea", other: "💬 Feedback" };

async function deliver(interaction: ChatInputCommandInteraction, payload: ReturnType<typeof cardMessage>) {
    const channelId = process.env.FEEDBACK_CHANNEL_ID;
    const channel = channelId ? await interaction.client.channels.fetch(channelId).catch(() => null) : null;

    if(channel?.isSendable()) {
        await channel.send(payload);
        return true;
    }

    const [owner] = ownerIds();
    const user = owner ? await interaction.client.users.fetch(owner).catch(() => null) : null;

    return Boolean(await user?.send(payload).catch(() => null));
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("feedback")
        .setDescription("Send a bug report or idea to the bot's developer")
        .addStringOption(opt => opt
            .setName("kind")
            .setDescription("What it is")
            .setRequired(true)
            .addChoices(...Object.entries(kinds).map(([value, name]) => ({ name, value }))))
        .addStringOption(opt => opt
            .setName("message")
            .setDescription("Tell us what happened or what you'd like")
            .setRequired(true)
            .setMinLength(10)
            .setMaxLength(1500)),
    cooldown: 120,

    async execute(interaction) {
        const kind = interaction.options.getString("kind", true);
        const where = interaction.guild ? `${interaction.guild.name} (\`${interaction.guildId}\`)` : "DMs";
        const sent = await deliver(interaction, cardMessage({
            title: kinds[kind],
            body: [interaction.options.getString("message", true), "", `-# From ${interaction.user.username} (\`${interaction.user.id}\`) in ${where}`]
        }));

        if(!sent) {
            await replyNotice(interaction, "Feedback isn't set up on this bot yet, sorry.");
            return;
        }

        await interaction.reply(cardMessage({ body: "Thanks! Your feedback was sent.", color: GREEN }, true));
    }
});
