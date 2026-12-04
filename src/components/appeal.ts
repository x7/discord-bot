import { decideAppeal, showAppealForm } from "../services/appeals.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "appeal",
    type: "button",

    async execute(interaction, [action, arg]) {
        if(action === "open") {
            await showAppealForm(interaction, arg);
            return;
        }

        if(interaction.inCachedGuild()) {
            await decideAppeal(interaction, action as "accept" | "deny", Number(arg));
        }
    }
});
