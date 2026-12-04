import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { claimReward, coins } from "../../utils/economy.js";
import { pick, randInt } from "../../utils/random.js";

const jobs = [
    "walked some dogs",
    "fixed a printer nobody else could",
    "delivered pizzas in the rain",
    "moderated a very angry chat",
    "debugged someone's code",
    "washed cars at the gas station",
    "streamed for 3 viewers",
    "sold lemonade",
    "mowed the neighbour's lawn",
    "flipped burgers"
];

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("work")
        .setDescription("Work a shift for some coins, once an hour")
        .setContexts(InteractionContextType.Guild),
    cooldown: 3,

    execute: interaction => claimReward(interaction, {
        action: "work",
        cooldown: 3_600_000,
        title: "Shift done",
        run: ({ guildId }) => {
            const amount = randInt(50, 150);

            return { amount, text: `You ${pick(jobs)} and earned ${coins(guildId, amount)}.` };
        }
    })
});
