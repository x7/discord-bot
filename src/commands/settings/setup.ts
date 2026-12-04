import { ChatInputCommandInteraction, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { getSettings } from "../../db/settings.js";
import { notInGuild } from "../../handlers/interactions.js";
import { commandsGroup, prefixGroup } from "../../setup/bot.js";
import { autoDeleteGroup, channelGameGroup, statsGroup, tempVoiceGroup } from "../../setup/channels.js";
import { punishmentsGroup } from "../../setup/punishments.js";
import { doubleXpGroup, multiplierGroup } from "../../setup/xp.js";
import { defineCommand } from "../../types.js";

export const groups = [punishmentsGroup, autoDeleteGroup, statsGroup, tempVoiceGroup, channelGameGroup, multiplierGroup, doubleXpGroup, prefixGroup, commandsGroup];

const builder = new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Set up server features")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setContexts(InteractionContextType.Guild);

for(const group of groups) {
    builder.addSubcommandGroup(g => group.build(g));
}

export default defineCommand({
    data: builder,
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        const group = groups.find(g => g.name === interaction.options.getSubcommandGroup());

        await group?.actions[interaction.options.getSubcommand()](interaction);
    },

    async autocomplete(interaction) {
        const typed = String(interaction.options.getFocused()).toLowerCase();
        const disabled = interaction.guildId ? getSettings(interaction.guildId).disabledCommands : [];
        const enabling = interaction.options.getSubcommand() === "enable";
        const commands = interaction.client.commands.filter(c => "description" in c.data);
        const categories = [...new Set(commands.map(c => `category:${c.category}`))];
        const pool = enabling ? disabled : [...commands.map(c => c.data.name), ...categories].filter(n => !disabled.includes(n));

        await interaction.respond(pool.filter(n => n.includes(typed)).slice(0, 25).map(n => ({ name: n, value: n })));
    }
});
