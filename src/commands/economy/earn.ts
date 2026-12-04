import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import { addItem, itemCount } from "../../db/economy.js";
import { defineCommand } from "../../types.js";
import { claimReward, ClaimContext, ClaimResult, coins } from "../../utils/economy.js";
import { itemLabel, LootRoll, rollLoot } from "../../utils/items.js";
import { pick, randInt } from "../../utils/random.js";

const begReplies = [
    ["A stranger gave you", true],
    ["Your nan slipped you", true],
    ["A streamer felt bad and donated", true],
    ["Everyone walked past you", false],
    ["A pigeon stole your hat", false]
] as const;

const crimes = ["robbed a vending machine", "sold fake concert tickets", "hacked a smart fridge", "pickpocketed a tourist", "ran an illegal lemonade stand"];

const fishTable: LootRoll[] = [
    { itemId: "trash", weight: 25 },
    { itemId: "common_fish", weight: 55 },
    { itemId: "rare_fish", weight: 17 },
    { itemId: "legendary_fish", weight: 3 }
];

const huntTable: LootRoll[] = [
    { itemId: "rabbit", weight: 60 },
    { itemId: "deer", weight: 33 },
    { itemId: "bear", weight: 7 }
];

function beg({ guildId }: ClaimContext): ClaimResult {
    const [text, paid] = pick(begReplies);

    if(!paid) {
        return { amount: 0, text: `${text}. Nothing this time.` };
    }

    const amount = randInt(5, 40);

    return { amount, text: `${text} ${coins(guildId, amount)}.` };
}

export function crime({ guildId, userId }: ClaimContext, roll = Math.random()): ClaimResult {
    const lucky = itemCount(guildId, userId, "lucky_clover") > 0;

    if(lucky) {
        addItem(guildId, userId, "lucky_clover", -1);
    }

    if(lucky || roll < 0.55) {
        const amount = randInt(200, 600);

        return { amount, text: `You ${pick(crimes)} and got away with ${coins(guildId, amount)}.${lucky ? "\n-# Your lucky clover was used up" : ""}` };
    }

    const fine = randInt(100, 300);

    return { amount: -fine, title: "Busted", text: `You got caught and paid a ${coins(guildId, fine)} fine.` };
}

function gather(tool: string, table: LootRoll[], verb: string) {
    return ({ guildId, userId }: ClaimContext): ClaimResult | string => {
        if(!itemCount(guildId, userId, tool)) {
            return `You need a ${itemLabel(tool)} for that, buy one with \`/shop buy\`.`;
        }

        const itemId = rollLoot(table);
        addItem(guildId, userId, itemId, 1);

        return { amount: 0, text: `You ${verb} and got a ${itemLabel(itemId)}.\n-# Sell it with \`/shop sell\`` };
    };
}

const actions = {
    beg: { cooldown: 60_000, title: "Begging", run: beg },
    crime: { cooldown: 15 * 60_000, title: "Crime", run: crime },
    fish: { cooldown: 5 * 60_000, title: "Fishing", run: gather("fishing_rod", fishTable, "cast your line") },
    hunt: { cooldown: 10 * 60_000, title: "Hunting", run: gather("hunting_rifle", huntTable, "went hunting") }
};

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("earn")
        .setDescription("Other ways to make money")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub.setName("beg").setDescription("Beg for spare change, once a minute"))
        .addSubcommand(sub => sub.setName("crime").setDescription("Big money if it works, a fine if you get caught"))
        .addSubcommand(sub => sub.setName("fish").setDescription("Go fishing, needs a fishing rod"))
        .addSubcommand(sub => sub.setName("hunt").setDescription("Go hunting, needs a hunting rifle")),
    cooldown: 2,

    async execute(interaction) {
        const name = interaction.options.getSubcommand() as keyof typeof actions;

        await claimReward(interaction, { action: name, ...actions[name] });
    }
});
