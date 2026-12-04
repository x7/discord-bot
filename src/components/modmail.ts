import { pickModmailServer } from "../services/modmail.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "modmail",
    type: "select",

    async execute(interaction, [key]) {
        if(!interaction.isStringSelectMenu()) {
            return;
        }

        await pickModmailServer(interaction, key);
    }
});
