import { ButtonBuilder, ButtonInteraction, ButtonStyle, ChatInputCommandInteraction, Client, SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { card, cardMessage } from "../../utils/card.js";
import { GREY } from "../../utils/colors.js";
import { customId } from "../../utils/customId.js";
import { formatDuration } from "../../utils/time.js";

function result(client: Client, roundtrip: number) {
    const ws = client.ws.ping;
    const gateway = ws < 0 ? "n/a" : `${ws}ms`;
    const again = new ButtonBuilder()
        .setCustomId(customId("ping"))
        .setLabel("Ping again")
        .setStyle(ButtonStyle.Secondary);

    return card({
        title: "Pong!",
        body: `**Roundtrip** \`${roundtrip}ms\`\n**Gateway** \`${gateway}\``,
        footer: `Up for ${formatDuration(client.uptime ?? 0)}`,
        rows: [[again]]
    });
}

async function showPending(interaction: ChatInputCommandInteraction | ButtonInteraction) {
    const pending = { title: "Pinging...", color: GREY };

    if(interaction.isButton()) {
        await interaction.update({ components: [card(pending)] });
        return;
    }

    await interaction.reply(cardMessage(pending));
}

export async function runPing(interaction: ChatInputCommandInteraction | ButtonInteraction) {
    const start = Date.now();
    await showPending(interaction);
    const roundtrip = Date.now() - start;

    await interaction.editReply({ components: [result(interaction.client, roundtrip)] });
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("ping")
        .setDescription("Check the bot's latency"),
    cooldown: 3,
    execute: runPing
});
