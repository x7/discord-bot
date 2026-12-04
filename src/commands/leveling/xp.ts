import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, SlashCommandSubcommandBuilder } from "discord.js";
import { addXp, getLevelRow, resetXp, setXp } from "../../db/levels.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { GREEN } from "../../utils/colors.js";
import { levelFromXp, xpForNext } from "../../utils/levels.js";
import { GuildInteraction } from "../../utils/moderation.js";

export const totalXpFor = (level: number) => Array.from({ length: level }, (_, i) => xpForNext(i)).reduce((a, b) => a + b, 0);

function summary(guildId: string, userId: string) {
    const xp = getLevelRow(guildId, userId)?.xp ?? 0;

    return `<@${userId}> now has **${xp.toLocaleString("en-US")} XP**, level ${levelFromXp(xp).level}.`;
}

const done = (interaction: GuildInteraction, userId: string) => interaction.reply(cardMessage({ title: "XP updated", color: GREEN, body: summary(interaction.guildId, userId), footer: "Level rewards update the next time they level up" }, true));

async function change(interaction: GuildInteraction, sign: 1 | -1) {
    const user = interaction.options.getUser("user", true);

    addXp(interaction.guildId, user.id, interaction.options.getInteger("amount", true) * sign, false);
    await done(interaction, user.id);
}

async function set(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user", true);
    const level = interaction.options.getInteger("level");
    const amount = interaction.options.getInteger("amount");

    if(level === null && amount === null) {
        await replyNotice(interaction, "Give either an XP amount or a level.");
        return;
    }

    setXp(interaction.guildId, user.id, level !== null ? totalXpFor(level) : amount!);
    await done(interaction, user.id);
}

async function reset(interaction: GuildInteraction) {
    const user = interaction.options.getUser("user");

    if(!user && interaction.options.getString("confirm") !== "RESET") {
        await replyNotice(interaction, "To reset everyone, type `RESET` in the confirm box. To reset one person, pick them.");
        return;
    }

    const removed = resetXp(interaction.guildId, user?.id);

    await interaction.reply(cardMessage({ title: "XP reset", color: GREEN, body: user ? `${user}'s XP was wiped.` : `Wiped XP for ${removed} members.` }, true));
}

const actions = {
    give: (i: GuildInteraction) => change(i, 1),
    take: (i: GuildInteraction) => change(i, -1),
    set,
    reset
};

const userAmount = (sub: SlashCommandSubcommandBuilder, required = true) => sub
    .addUserOption(opt => opt.setName("user").setDescription("Who").setRequired(true))
    .addIntegerOption(opt => opt.setName("amount").setDescription("How much XP").setRequired(required).setMinValue(0).setMaxValue(10_000_000));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("xp")
        .setDescription("Change people's XP")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => userAmount(sub.setName("give").setDescription("Give someone XP")))
        .addSubcommand(sub => userAmount(sub.setName("take").setDescription("Take XP from someone")))
        .addSubcommand(sub => userAmount(sub.setName("set").setDescription("Set someone's XP or level exactly"), false)
            .addIntegerOption(opt => opt.setName("level").setDescription("Set them to the start of this level instead").setMinValue(0).setMaxValue(500)))
        .addSubcommand(sub => sub
            .setName("reset")
            .setDescription("Wipe XP for one person or everyone")
            .addUserOption(opt => opt.setName("user").setDescription("Who, leave empty for everyone"))
            .addStringOption(opt => opt.setName("confirm").setDescription("Type RESET to wipe everyone"))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    }
});
