import { handleVoiceModal } from "../services/tempvoice.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "tv",
    type: "modal",

    async execute(interaction, [action, channelId]) {
        if(interaction.inCachedGuild()) {
            await handleVoiceModal(interaction, action, channelId);
        }
    }
});
