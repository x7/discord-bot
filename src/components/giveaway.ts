import { getGiveaway, toggleEntry } from "../db/giveaways.js";
import { replyNotice } from "../handlers/interactions.js";
import { giveawayCard } from "../services/giveaways.js";
import { defineComponent } from "../types.js";
import { GREEN, GREY } from "../utils/colors.js";
import { throttle } from "../utils/locks.js";
import { logger } from "../utils/logger.js";

const REFRESH_MS = 3000;

export default defineComponent({
    id: "gw",
    type: "button",

    async execute(interaction, [id]) {
        const giveaway = getGiveaway(Number(id));

        if(!giveaway || giveaway.ended) {
            await replyNotice(interaction, "This giveaway already ended.");
            return;
        }

        const entered = toggleEntry(giveaway.id, interaction.user.id);
        const message = interaction.message;

        await replyNotice(interaction, entered ? "🎉 You're in! Click again to leave." : "You left the giveaway.", entered ? GREEN : GREY);

        throttle(`gw:${giveaway.id}`, REFRESH_MS, () => {
            const fresh = getGiveaway(giveaway.id);

            if(fresh && !fresh.ended) {
                message.edit({ components: [giveawayCard(fresh)] }).catch(err => logger.warn(`Giveaway ${giveaway.id} refresh failed:`, err.message));
            }
        });
    }
});
