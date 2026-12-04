import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { asMessage } from "../../utils/card.js";
import { commandDetail, findCommand, helpView, slashCommands } from "../../views/help.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("help")
        .setDescription("Browse commands or look one up")
        .addStringOption(opt => opt
            .setName("command")
            .setDescription("Command to look up")
            .setAutocomplete(true)),
    cooldown: 3,

    async execute(interaction) {
        const name = interaction.options.getString("command");

        if(!name) {
            await interaction.reply(asMessage(await helpView(interaction.client)));
            return;
        }

        const cmd = findCommand(interaction.client, name);

        if(!cmd) {
            await replyNotice(interaction, `There's no command called \`${name}\`.`);
            return;
        }

        await interaction.reply(asMessage(await commandDetail(interaction.client, cmd)));
    },

    async autocomplete(interaction) {
        const typed = interaction.options.getFocused().toLowerCase().replace(/^\//, "");
        const matches = slashCommands(interaction.client)
            .filter(cmd => cmd.data.name.includes(typed))
            .slice(0, 25);

        await interaction.respond(matches.map(cmd => ({
            name: `/${cmd.data.name}, ${cmd.data.description}`.slice(0, 100),
            value: cmd.data.name
        })));
    }
});
