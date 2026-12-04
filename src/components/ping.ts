import { runPing } from "../commands/utility/ping.js";
import { defineComponent } from "../types.js";

export default defineComponent({
    id: "ping",
    type: "button",
    execute: interaction => runPing(interaction)
});
