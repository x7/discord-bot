import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { lookups } from "../../services/lookups.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { HttpError } from "../../utils/http.js";

const labels: Record<string, string> = {
    github: "GitHub user or owner/repo",
    npm: "npm package",
    wiki: "Wikipedia",
    movie: "Movie",
    show: "TV show",
    anime: "Anime",
    manga: "Manga",
    steam: "Steam game"
};

function notFound(err: unknown) {
    if(err instanceof HttpError && err.status === 404) {
        return null;
    }

    throw err;
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("lookup")
        .setDescription("Look something up online")
        .addStringOption(opt => opt
            .setName("site")
            .setDescription("Where to look")
            .setRequired(true)
            .addChoices(...Object.entries(labels).map(([value, name]) => ({ name, value }))))
        .addStringOption(opt => opt
            .setName("query")
            .setDescription("What to look for")
            .setRequired(true)
            .setMaxLength(100)),
    cooldown: 4,

    async execute(interaction) {
        const site = interaction.options.getString("site", true);
        const query = interaction.options.getString("query", true);

        await interaction.deferReply();

        const found = await lookups[site](query).catch(notFound);

        if(!found) {
            await replyNotice(interaction, `Nothing found on ${labels[site]} for **${query}**.`);
            return;
        }

        await interaction.editReply(cardMessage(found));
    }
});
