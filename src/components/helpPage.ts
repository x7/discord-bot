import { defineComponent } from "../types.js";
import { helpView } from "../views/help.js";

export default defineComponent({
    id: "help",
    type: "button",

    async execute(interaction, [category, page]) {
        await interaction.update({ components: [await helpView(interaction.client, category, Number(page))] });
    }
});
