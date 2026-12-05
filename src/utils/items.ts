import { addCoins, addItem } from "../db/economy.js";
import { addXp } from "../db/levels.js";
import { pick, randInt } from "./random.js";

export interface UseContext {
    guildId: string;
    userId: string;
}

export interface Item {
    id: string;
    name: string;
    emoji: string;
    description: string;
    price?: number;
    sell: number;
    use?: (ctx: UseContext) => string;
}

const mysteryPrizes = ["coins", "coins", "coins", "rare_fish", "deer", "xp_potion"];

export const items: Item[] = [
    { id: "fishing_rod", name: "Fishing rod", emoji: "🎣", description: "Lets you `/earn fish`", price: 500, sell: 150 },
    { id: "hunting_rifle", name: "Hunting rifle", emoji: "🏹", description: "Lets you `/earn hunt`", price: 750, sell: 250 },
    { id: "padlock", name: "Padlock", emoji: "🔒", description: "Stops the next person who tries to rob you, then breaks", price: 400, sell: 100 },
    { id: "lucky_clover", name: "Lucky clover", emoji: "🍀", description: "Your next `/earn crime` can't fail", price: 600, sell: 150 },
    {
        id: "xp_potion",
        name: "XP potion",
        emoji: "🧪",
        description: "Use it for 150 XP",
        price: 800,
        sell: 200,
        use: ({ guildId, userId }) => {
            addXp(guildId, userId, 150, false);

            return "You drank the potion and gained **150 XP**.";
        }
    },
    {
        id: "mystery_box",
        name: "Mystery box",
        emoji: "🎁",
        description: "Could be coins, could be loot",
        price: 350,
        sell: 50,
        use: ({ guildId, userId }) => {
            const prize = pick(mysteryPrizes);

            if(prize !== "coins") {
                addItem(guildId, userId, prize, 1);

                return `The box had a ${itemLabel(prize)} inside!`;
            }

            const amount = randInt(100, 700);
            addCoins(guildId, userId, amount);

            return `The box had **${amount}** coins inside!`;
        }
    },
    { id: "cookie", name: "Cookie", emoji: "🍪", description: "Feed it to your pet with `/pet feed`", price: 30, sell: 10 },
    { id: "trash", name: "Old boot", emoji: "🥾", description: "Someone threw this in the lake", sell: 5 },
    { id: "common_fish", name: "Common fish", emoji: "🐟", description: "Caught while fishing", sell: 30 },
    { id: "rare_fish", name: "Rare fish", emoji: "🐠", description: "Caught while fishing", sell: 120 },
    { id: "legendary_fish", name: "Golden fish", emoji: "🐡", description: "Caught while fishing, very rare", sell: 600 },
    { id: "rabbit", name: "Rabbit", emoji: "🐇", description: "Caught while hunting", sell: 50 },
    { id: "deer", name: "Deer", emoji: "🦌", description: "Caught while hunting", sell: 180 },
    { id: "bear", name: "Bear", emoji: "🐻", description: "Caught while hunting, very rare", sell: 700 }
];

const byId = new Map(items.map(item => [item.id, item]));

export const getItem = (id: string) => byId.get(id);

export function findItem(input: string) {
    const wanted = input.replace(/^item:/, "").trim().toLowerCase();

    return byId.get(wanted) ?? items.find(item => item.name.toLowerCase() === wanted || item.id === wanted.replace(/\s+/g, "_"));
}

export const itemLabel = (id: string) => {
    const item = byId.get(id);

    return item ? `${item.emoji} **${item.name}**` : id;
};

export interface LootRoll {
    itemId: string;
    weight: number;
}

export function rollLoot(table: LootRoll[]) {
    const total = table.reduce((sum, row) => sum + row.weight, 0);
    let roll = Math.random() * total;

    for(const row of table) {
        roll -= row.weight;

        if(roll < 0) {
            return row.itemId;
        }
    }

    return table[table.length - 1].itemId;
}
