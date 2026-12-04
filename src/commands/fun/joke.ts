import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { sayings } from "../../services/fun.js";
import { defineCommand } from "../../types.js";

const labels: Record<string, string> = { joke: "Joke", dad: "Dad joke", fact: "Useless fact", quote: "Quote" };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("joke")
        .setDescription("A joke, dad joke, random fact or quote")
        .addStringOption(opt => opt
            .setName("kind")
            .setDescription("Defaults to a joke")
            .addChoices(...Object.entries(labels).map(([value, name]) => ({ name, value })))),
    cooldown: 3,

    async execute(interaction) {
        const kind = interaction.options.getString("kind") ?? "joke";

        await interaction.deferReply();

        const text = await sayings[kind]().catch(() => null);

        if(!text) {
            await replyNotice(interaction, "Couldn't get one right now, try again.");
            return;
        }

        await interaction.editReply({ content: text, allowedMentions: { parse: [] } });
    }
});
