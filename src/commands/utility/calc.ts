import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { evaluate } from "../../utils/math.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("calc")
        .setDescription("Do some math")
        .addStringOption(opt => opt
            .setName("expression")
            .setDescription("Like 2^10, (5+3)*2 or sqrt(144)")
            .setRequired(true)
            .setMaxLength(200)),
    cooldown: 2,

    async execute(interaction) {
        const expr = interaction.options.getString("expression", true);
        let result: number;

        try {
            result = evaluate(expr);
        } catch(err) {
            await replyNotice(interaction, `Couldn't work that out. ${(err as Error).message}.`);
            return;
        }

        await interaction.reply(`🧮 \`${expr.replace(/`/g, "")}\` = **${result.toLocaleString("en-US", { maximumFractionDigits: 10 })}**`);
    }
});
