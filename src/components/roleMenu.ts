import { syncMenuRoles } from "../services/roles.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "rpm",
    type: "select",

    async execute(interaction) {
        if(interaction.isStringSelectMenu() && interaction.inCachedGuild()) {
            await syncMenuRoles(interaction);
        }
    }
});
