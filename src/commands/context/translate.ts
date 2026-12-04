import { ApplicationCommandType, ContextMenuCommandBuilder, MessageFlags } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { languageName, translate } from "../../services/translate.js";
import { defineContextMenu } from "../../types.js";
import { cardMessage } from "../../utils/card.js";

const target = (locale: string) => locale.split("-")[0] || "en";

export default defineContextMenu({
    data: new ContextMenuCommandBuilder()
        .setName("Translate")
        .setType(ApplicationCommandType.Message),
    cooldown: 5,

    async execute(interaction) {
        if(!interaction.isMessageContextMenuCommand()) {
            return;
        }

        const text = interaction.targetMessage.content.trim();

        if(!text) {
            await replyNotice(interaction, "That message has no text to translate.");
            return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const to = target(interaction.locale);
        const out = await translate(text, to).catch(() => null);

        if(!out) {
            await replyNotice(interaction, "The translator didn't answer, try again in a bit.");
            return;
        }

        await interaction.editReply(cardMessage({ title: `${languageName(out.from)} → ${languageName(to)}`, body: out.text }));
    }
});
