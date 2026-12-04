import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { actionGif } from "../../services/fun.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";

export const actions: Record<string, string> = {
    hug: "hugs",
    pat: "pats",
    cuddle: "cuddles",
    poke: "pokes",
    slap: "slaps",
    highfive: "high fives",
    wave: "waves at",
    bite: "bites",
    kick: "kicks",
    tickle: "tickles"
};

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("action")
        .setDescription("Hug, pat, slap and more with a gif")
        .addStringOption(opt => opt
            .setName("action")
            .setDescription("What to do")
            .setRequired(true)
            .addChoices(...Object.keys(actions).map(k => ({ name: k, value: k }))))
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Who to do it to")
            .setRequired(true)),
    cooldown: 3,

    async execute(interaction) {
        const action = interaction.options.getString("action", true);
        const target = interaction.options.getUser("user", true);

        await interaction.deferReply();

        const gif = await actionGif(action).catch(() => null);

        if(!gif) {
            await replyNotice(interaction, "The gif site didn't answer, try again.");
            return;
        }

        const who = target.id === interaction.user.id ? "themselves" : `${target}`;

        await interaction.editReply({
            ...cardMessage({ body: `${interaction.user} ${actions[action]} ${who}`, image: gif.url, footer: gif.anime_name }),
            allowedMentions: { users: [target.id] }
        });
    }
});
