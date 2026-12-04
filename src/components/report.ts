import { handleReportButton } from "../services/reports.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "report",
    type: "button",

    async execute(interaction, [action, channelId, messageId, userId]) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        await handleReportButton(interaction, action, channelId, messageId, userId);
    }
});
