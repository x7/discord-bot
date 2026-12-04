import { setTimeout as wait } from "node:timers/promises";
import type { ChatInputCommandInteraction } from "discord.js";

export async function reveal(interaction: ChatInputCommandInteraction, pending: string, result: string, delay = 1500) {
    const allowedMentions = { parse: [] };

    await interaction.reply({ content: pending, allowedMentions });
    await wait(delay);
    await interaction.editReply({ content: result, allowedMentions });
}
