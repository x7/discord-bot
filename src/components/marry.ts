import { marry, partnerOf } from "../db/social.js";
import { replyNotice } from "../handlers/interactions.js";
import { defineComponent } from "../types.js";
import { card } from "../utils/card.js";
import { PINK } from "../utils/colors.js";

export default defineComponent({
    id: "marry",
    type: "button",

    async execute(interaction, [from, to, answer]) {
        if(!interaction.inCachedGuild()) {
            return;
        }

        if(interaction.user.id !== to) {
            await replyNotice(interaction, "This proposal isn't for you.");
            return;
        }

        if(answer === "no") {
            await interaction.update({ components: [card({ title: "💔 Declined", body: `<@${to}> said no to <@${from}>.` })] });
            return;
        }

        if(partnerOf(interaction.guildId, from) || partnerOf(interaction.guildId, to)) {
            await replyNotice(interaction, "One of you got married in the meantime.");
            return;
        }

        marry(interaction.guildId, from, to);
        await interaction.update({ components: [card({ title: "💒 Just married", color: PINK, body: `<@${from}> and <@${to}> are now married! 🎉` })] });
    }
});
