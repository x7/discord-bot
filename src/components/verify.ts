import { finishVerify, startVerify } from "../services/roles.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "verify",
    type: "button",

    async execute(interaction, [action, key, picked]) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        if(action === "pick") {
            await finishVerify(interaction, key, picked);
            return;
        }

        await startVerify(interaction);
    }
});
