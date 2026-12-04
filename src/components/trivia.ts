import { recordTrivia } from "../db/social.js";
import { replyNotice } from "../handlers/interactions.js";
import { defineComponent } from "../types.js";
import { claimQuestion, triviaCard } from "../views/trivia.js";

export default defineComponent({
    id: "trivia",
    type: "button",

    async execute(interaction, [key, picked]) {
        const question = claimQuestion(key);

        if(!question) {
            await replyNotice(interaction, "This question already got answered or expired, run `/trivia` for a new one.");
            return;
        }

        if(interaction.guildId) {
            recordTrivia(interaction.guildId, interaction.user.id, Number(picked) === question.correct);
        }

        await interaction.update({ components: [triviaCard(question, { picked: Number(picked), user: interaction.user })] });
    }
});
