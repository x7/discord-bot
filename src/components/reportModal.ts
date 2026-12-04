import { submitReport } from "../services/reports.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "report",
    type: "modal",

    async execute(interaction, [, channelId, messageId]) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        await submitReport(interaction, channelId, messageId);
    }
});
