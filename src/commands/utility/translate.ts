import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { languageName, languages, translate } from "../../services/translate.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("translate")
        .setDescription("Translate some text")
        .addStringOption(opt => opt
            .setName("text")
            .setDescription("What to translate")
            .setRequired(true)
            .setMaxLength(500))
        .addStringOption(opt => opt
            .setName("to")
            .setDescription("Language to translate into, defaults to English")
            .addChoices(...Object.entries(languages).map(([value, name]) => ({ name, value })))),
    cooldown: 4,

    async execute(interaction) {
        const text = interaction.options.getString("text", true);
        const to = interaction.options.getString("to") ?? "en";

        await interaction.deferReply();

        const out = await translate(text, to).catch(() => null);

        if(!out) {
            await replyNotice(interaction, "The translator didn't answer, try again in a bit.");
            return;
        }

        await interaction.editReply(cardMessage({ title: `${languageName(out.from)} → ${languageName(to)}`, body: out.text, footer: "MyMemory" }));
    }
});
