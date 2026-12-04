import { submitAppeal } from "../services/appeals.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "appeal",
    type: "modal",
    execute: (interaction, [, guildId]) => submitAppeal(interaction, guildId)
});
