import { InteractionContextType, SlashCommandBuilder, SlashCommandIntegerOption, SlashCommandSubcommandBuilder } from "discord.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { blackjackCard, blackjackGames, dealBlackjack, finishBlackjack } from "../../games/blackjack.js";
import { handValue } from "../../games/cards.js";
import { MAX_BET, MIN_BET, outcome, payout, takeBet } from "../../games/casino.js";
import { rollCrashPoint, runCrash } from "../../games/crash.js";
import { drawRank, highLowCard, highLowGames } from "../../games/highlow.js";
import { minesCard, minesGames, placeMines } from "../../games/mines.js";
import { defineCommand } from "../../types.js";
import { asMessage } from "../../utils/card.js";
import { GuildInteraction } from "../../utils/moderation.js";
import { pick, randInt } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

const reels = ["🍒", "🍋", "🍇", "🔔", "💎"];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

const betOption = (opt: SlashCommandIntegerOption) => opt
    .setName("bet")
    .setDescription("How much to bet")
    .setRequired(true)
    .setMinValue(MIN_BET)
    .setMaxValue(MAX_BET);

export function slotsMultiplier(spin: string[]) {
    const unique = new Set(spin).size;

    if(unique === 1) {
        return spin[0] === "💎" ? 10 : 5;
    }

    return unique === 2 ? 1.5 : 0;
}

function rouletteColor(n: number) {
    if(n === 0) {
        return "green";
    }

    return REDS.has(n) ? "red" : "black";
}

const DICE = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const DICE_PAYS: Record<string, { pays: number; wins: (total: number) => boolean }> = {
    under: { pays: 2.3, wins: total => total < 7 },
    seven: { pays: 5.8, wins: total => total === 7 },
    over: { pays: 2.3, wins: total => total > 7 }
};

export function dicePays(call: string, total: number) {
    const rule = DICE_PAYS[call];

    return rule && rule.wins(total) ? rule.pays : 0;
}

const ROULETTE_WORDS = ["red", "black", "green", "odd", "even"];

export function validRouletteCall(call: string) {
    return ROULETTE_WORDS.includes(call) || (/^\d+$/.test(call) && Number(call) <= 36);
}

export function roulettePays(call: string, n: number) {
    const color = rouletteColor(n);
    const rules: Record<string, () => number> = {
        red: () => color === "red" ? 2 : 0,
        black: () => color === "black" ? 2 : 0,
        green: () => n === 0 ? 14 : 0,
        even: () => n !== 0 && n % 2 === 0 ? 2 : 0,
        odd: () => n % 2 === 1 ? 2 : 0
    };

    if(rules[call]) {
        return rules[call]();
    }

    return /^\d+$/.test(call) && Number(call) === n ? 36 : 0;
}

async function coinflip(interaction: GuildInteraction, bet: number) {
    const call = interaction.options.getString("side", true);
    const side = pick(["Heads", "Tails"]);
    const won = side === call ? bet * 2 : 0;
    const total = payout(interaction.guildId, interaction.user.id, won);
    const pending = `🪙 *you bet ${bet.toLocaleString("en-US")} on ${call}, flipping...*`;

    await reveal(interaction, pending, `${pending} **${side}**. ${outcome(interaction.guildId, bet, won, total)}`);
}

async function slots(interaction: GuildInteraction, bet: number) {
    const spin = [pick(reels), pick(reels), pick(reels)];
    const won = Math.floor(bet * slotsMultiplier(spin));
    const total = payout(interaction.guildId, interaction.user.id, won);

    await reveal(interaction, "🎰 *spinning...*", `🎰 ${spin.join(" ")}  ${outcome(interaction.guildId, bet, won, total)}`);
}

async function roulette(interaction: GuildInteraction, bet: number) {
    const call = interaction.options.getString("on", true).toLowerCase().trim();
    const n = randInt(0, 36);
    const won = bet * roulettePays(call, n);
    const total = payout(interaction.guildId, interaction.user.id, won);
    const dot = { red: "🔴", black: "⚫", green: "🟢" }[rouletteColor(n)];
    const pending = `🎡 *you bet ${bet.toLocaleString("en-US")} on ${call}, the wheel spins...*`;

    await reveal(interaction, pending, `${pending} ${dot} **${n}**. ${outcome(interaction.guildId, bet, won, total)}`);
}

async function dice(interaction: GuildInteraction, bet: number) {
    const call = interaction.options.getString("pick", true);
    const rolls = [randInt(1, 6), randInt(1, 6)];
    const total = rolls[0] + rolls[1];
    const won = Math.floor(bet * dicePays(call, total));
    const balance = payout(interaction.guildId, interaction.user.id, won);
    const pending = `🎲 *you bet ${bet.toLocaleString("en-US")} on ${call === "seven" ? "exactly 7" : `${call} 7`}, rolling...*`;

    await reveal(interaction, pending, `${pending} ${DICE[rolls[0] - 1]} ${DICE[rolls[1] - 1]} **${total}**. ${outcome(interaction.guildId, bet, won, balance)}`);
}

async function blackjack(interaction: GuildInteraction, bet: number) {
    const game = dealBlackjack(interaction.guildId, interaction.user.id, bet);
    const key = blackjackGames.create(game);
    const view = handValue(game.player) === 21 ? finishBlackjack(game, key) : blackjackCard(game, key);

    await interaction.reply(asMessage(view));
}

async function crash(interaction: GuildInteraction, bet: number) {
    await runCrash(interaction, { guildId: interaction.guildId, userId: interaction.user.id, bet, crashAt: rollCrashPoint(), multiplier: 1, cashedOut: false });
}

async function highlow(interaction: GuildInteraction, bet: number) {
    const game = { guildId: interaction.guildId, userId: interaction.user.id, bet, current: drawRank(), streak: 0, multiplier: 1 };

    await interaction.reply(asMessage(highLowCard(game, highLowGames.create(game))));
}

async function mines(interaction: GuildInteraction, bet: number) {
    const game = { guildId: interaction.guildId, userId: interaction.user.id, bet, mines: placeMines(interaction.options.getInteger("mines") ?? 3), revealed: new Set<number>() };

    await interaction.reply(asMessage(minesCard(game, minesGames.create(game))));
}

const games = { coinflip, slots, roulette, dice, blackjack, crash, highlow, mines };

const game = (name: string, description: string, extra?: (sub: SlashCommandSubcommandBuilder) => SlashCommandSubcommandBuilder) => (sub: SlashCommandSubcommandBuilder) => {
    sub.setName(name).setDescription(description).addIntegerOption(betOption);

    return extra ? extra(sub) : sub;
};

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("gamble")
        .setDescription("Bet your coins")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(game("coinflip", "Double or nothing on a coin flip", sub => sub
            .addStringOption(opt => opt.setName("side").setDescription("Heads or tails").setRequired(true).addChoices({ name: "Heads", value: "Heads" }, { name: "Tails", value: "Tails" }))))
        .addSubcommand(game("slots", "Spin the slots, 3 of a kind pays 5x and 💎💎💎 pays 10x"))
        .addSubcommand(game("roulette", "Bet on a colour, odd or even, or a number", sub => sub
            .addStringOption(opt => opt.setName("on").setDescription("red, black, green, odd, even, or a number 0-36").setRequired(true).setAutocomplete(true))))
        .addSubcommand(game("dice", "Roll two dice, under or over 7 pays 2.3x and exactly 7 pays 5.8x", sub => sub
            .addStringOption(opt => opt.setName("pick").setDescription("What the total will be").setRequired(true).addChoices(
                { name: "Under 7", value: "under" },
                { name: "Exactly 7", value: "seven" },
                { name: "Over 7", value: "over" }
            ))))
        .addSubcommand(game("blackjack", "Beat the dealer without going over 21"))
        .addSubcommand(game("crash", "Cash out before the multiplier crashes"))
        .addSubcommand(game("highlow", "Guess if the next card is higher or lower"))
        .addSubcommand(game("mines", "Find gems, avoid the mines", sub => sub
            .addIntegerOption(opt => opt.setName("mines").setDescription("How many mines, more means bigger payouts").setMinValue(1).setMaxValue(15)))),
    cooldown: 4,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const bet = interaction.options.getInteger("bet", true);
        const call = interaction.options.getString("on")?.toLowerCase().trim();

        if(call !== undefined && !validRouletteCall(call)) {
            await replyNotice(interaction, "Bet on red, black, green, odd, even, or a number from 0 to 36.");
            return;
        }

        if(!(await takeBet(interaction, bet))) {
            return;
        }

        await games[interaction.options.getSubcommand() as keyof typeof games](interaction, bet);
    },

    async autocomplete(interaction) {
        const typed = String(interaction.options.getFocused()).toLowerCase();
        const choices = [...ROULETTE_WORDS, ...Array.from({ length: 37 }, (_, i) => String(i))];

        await interaction.respond(choices.filter(c => c.startsWith(typed)).slice(0, 25).map(c => ({ name: c, value: c })));
    }
});
