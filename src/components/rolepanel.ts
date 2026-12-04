import { toggleRole } from "../services/roles.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "rp",
    type: "button",

    async execute(interaction, [roleId]) {
        if(interaction.inCachedGuild()) {
            await toggleRole(interaction, roleId);
        }
    }
});
