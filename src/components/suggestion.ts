import { getSuggestion, vote } from "../db/suggestions.js";
import { replyNotice } from "../handlers/interactions.js";
import { suggestionCard } from "../services/suggestions.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "sg",
    type: "button",

    async execute(interaction, [id, dir]) {
        const suggestion = getSuggestion(Number(id));

        if(!suggestion || suggestion.status !== "pending") {
            await replyNotice(interaction, "Voting on this suggestion is closed.");
            return;
        }

        vote(suggestion.id, interaction.user.id, dir === "up" ? 1 : -1);
        await interaction.update({ components: [suggestionCard(suggestion)] });
    }
});
