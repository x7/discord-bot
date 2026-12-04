import { defineComponent } from "../types.js";
import { helpView } from "../views/help.js";

export default defineComponent({
    id: "help",
    type: "select",

    async execute(interaction) {
        await interaction.update({ components: [await helpView(interaction.client, interaction.values[0])] });
    }
});
