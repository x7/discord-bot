import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { listRewards, removeReward, setReward } from "../../db/levels.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { GuildInteraction, roleProblem } from "../../utils/moderation.js";

const MAX_LEVEL = 500;

async function add(interaction: GuildInteraction) {
    const level = interaction.options.getInteger("level", true);
    const role = interaction.options.getRole("role", true);
    const problem = roleProblem(interaction, role);

    if(problem) {
        await replyNotice(interaction, problem);
        return;
    }

    setReward(interaction.guildId, level, role.id);

    await interaction.reply(cardMessage({
        title: "Reward set",
        color: GREEN,
        body: `Members who reach **level ${level}** get ${role}.`,
        footer: "People already past that level get it the next time they level up"
    }, true));
}

async function remove(interaction: GuildInteraction) {
    const level = interaction.options.getInteger("level", true);

    if(!removeReward(interaction.guildId, level)) {
        await replyNotice(interaction, `There's no reward for level ${level}.`);
        return;
    }

    await interaction.reply(cardMessage({ title: "Reward removed", color: GREEN, body: `Level ${level} no longer gives a role.` }, true));
}

async function list(interaction: GuildInteraction) {
    const rewards = listRewards(interaction.guildId);
    const lines = rewards.map(r => `**Level ${r.level}** <@&${r.roleId}>`);

    await interaction.reply(cardMessage({
        title: "Level rewards",
        body: lines.join("\n") || "No rewards yet, add one with `/levelrewards add`.",
        footer: "Members keep earlier rewards when they get new ones"
    }, true));
}

const actions = { add, remove, list };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("levelrewards")
        .setDescription("Give roles to people when they reach a level")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("add")
            .setDescription("Give a role at a level")
            .addIntegerOption(opt => opt.setName("level").setDescription("Which level").setRequired(true).setMinValue(1).setMaxValue(MAX_LEVEL))
            .addRoleOption(opt => opt.setName("role").setDescription("The role they get").setRequired(true)))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Stop giving a role at a level")
            .addIntegerOption(opt => opt.setName("level").setDescription("Which level").setRequired(true).setMinValue(1).setMaxValue(MAX_LEVEL)))
        .addSubcommand(sub => sub
            .setName("list")
            .setDescription("See all level rewards")),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
