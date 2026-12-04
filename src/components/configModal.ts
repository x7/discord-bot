import { defineComponent } from "../types.js";
import { handleConfig } from "../views/config.js";

export default defineComponent({
    id: "config",
    type: "modal",
    execute: (interaction, [page, key]) => handleConfig(interaction, page, key, [interaction.fields.getTextInputValue("text").trim()])
});
