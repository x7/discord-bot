import { ticketActions } from "../services/tickets.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "ticket",
    type: "button",

    async execute(interaction, [action]) {
        if(!interaction.inCachedGuild() || !ticketActions[action]) {
            return;
        }

        await ticketActions[action](interaction);
    }
});
