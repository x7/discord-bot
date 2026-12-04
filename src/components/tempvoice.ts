import { handleVoiceButton } from "../services/tempvoice.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "tv",
    type: "button",

    async execute(interaction, [action, channelId]) {
        if(interaction.inCachedGuild()) {
            await handleVoiceButton(interaction, action, channelId);
        }
    }
});
