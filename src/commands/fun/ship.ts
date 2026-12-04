import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";
import { hashPercent } from "../../utils/random.js";
import { reveal } from "../../utils/reveal.js";

const verdicts: [number, string][] = [
    [20, "not happening"],
    [40, "eh, maybe as friends"],
    [60, "could work"],
    [80, "pretty cute"],
    [99, "match made in heaven"],
    [100, "soulmates"]
];

const verdictFor = (percent: number) => verdicts.find(([max]) => percent <= max)![1];

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("ship")
        .setDescription("Check how compatible two people are")
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("First person")
            .setRequired(true))
        .addUserOption(opt => opt
            .setName("with")
            .setDescription("Second person, defaults to you")),
    cooldown: 2,

    async execute(interaction) {
        const a = interaction.options.getUser("user", true);
        const b = interaction.options.getUser("with") ?? interaction.user;
        const percent = hashPercent(`ship:${[a.id, b.id].sort().join(":")}`);
        const pending = `💘 *shipping ${a.displayName} and ${b.displayName}...*`;

        await reveal(interaction, pending, `${pending} **${percent}%**, ${verdictFor(percent)}`);
    }
});
