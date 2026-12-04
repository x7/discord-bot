import { InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, SlashCommandIntegerOption } from "discord.js";
import { createGiveaway, getGiveaway, guildGiveaways, setGiveawayMessage } from "../../db/giveaways.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { announceWinners, endGiveaway, giveawayCard, pickWinners } from "../../services/giveaways.js";
import { defineCommand } from "../../types.js";
import { asMessage } from "../../utils/card.js";
import { GuildInteraction } from "../../utils/moderation.js";
import { parseDuration } from "../../utils/time.js";

const MIN = 10_000;
const MAX = 30 * 86_400_000;

async function start(interaction: GuildInteraction) {
    const duration = parseDuration(interaction.options.getString("duration", true));

    if(!duration || duration < MIN || duration > MAX) {
        await replyNotice(interaction, "Use a duration between `10s` and `30d`, like `1h` or `2d`.");
        return;
    }

    const giveaway = createGiveaway({
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        hostId: interaction.user.id,
        prize: interaction.options.getString("prize", true),
        winners: interaction.options.getInteger("winners") ?? 1,
        endsAt: new Date(Date.now() + duration)
    });

    const res = await interaction.reply({ ...asMessage(giveawayCard(giveaway)), withResponse: true });

    setGiveawayMessage(giveaway.id, res.resource!.message!.id);
}

async function findGiveaway(interaction: GuildInteraction, wantEnded: boolean) {
    const giveaway = getGiveaway(interaction.options.getInteger("giveaway", true));

    if(!giveaway || giveaway.guildId !== interaction.guildId) {
        await replyNotice(interaction, "Couldn't find that giveaway.");
        return null;
    }

    if(giveaway.ended !== wantEnded) {
        await replyNotice(interaction, wantEnded ? "That giveaway hasn't ended yet." : "That giveaway already ended.");
        return null;
    }

    return giveaway;
}

async function end(interaction: GuildInteraction) {
    const giveaway = await findGiveaway(interaction, false);

    if(!giveaway) {
        return;
    }

    await interaction.reply({ content: `Ending giveaway #${giveaway.id}...`, flags: MessageFlags.Ephemeral });
    await endGiveaway(interaction.client, giveaway);
}

async function reroll(interaction: GuildInteraction) {
    const giveaway = await findGiveaway(interaction, true);

    if(!giveaway) {
        return;
    }

    await interaction.reply({ content: `Rerolling giveaway #${giveaway.id}...`, flags: MessageFlags.Ephemeral });
    await announceWinners(interaction.client, giveaway, pickWinners(giveaway), true);
}

const actions = { start, end, reroll };

const giveawayOption = (desc: string) => (opt: SlashCommandIntegerOption) => opt
    .setName("giveaway")
    .setDescription(desc)
    .setRequired(true)
    .setAutocomplete(true);

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("giveaway")
        .setDescription("Run giveaways")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("start")
            .setDescription("Start a giveaway in this channel")
            .addStringOption(opt => opt.setName("prize").setDescription("What they win").setRequired(true).setMaxLength(200))
            .addStringOption(opt => opt.setName("duration").setDescription("How long, like 1h or 2d").setRequired(true))
            .addIntegerOption(opt => opt.setName("winners").setDescription("How many winners, defaults to 1").setMinValue(1).setMaxValue(20)))
        .addSubcommand(sub => sub
            .setName("end")
            .setDescription("End a giveaway early")
            .addIntegerOption(giveawayOption("Which giveaway")))
        .addSubcommand(sub => sub
            .setName("reroll")
            .setDescription("Pick new winners for an ended giveaway")
            .addIntegerOption(giveawayOption("Which giveaway"))),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand() as keyof typeof actions](interaction);
    },

    async autocomplete(interaction) {
        if(!interaction.guildId) {
            return;
        }

        const wantEnded = interaction.options.getSubcommand() === "reroll";
        const typed = String(interaction.options.getFocused()).toLowerCase();
        const matches = guildGiveaways(interaction.guildId)
            .filter(g => g.ended === wantEnded && (String(g.id).startsWith(typed) || g.prize.toLowerCase().includes(typed)))
            .slice(-25)
            .reverse();

        await interaction.respond(matches.map(g => ({ name: `#${g.id} ${g.prize}`.slice(0, 100), value: g.id })));
    }
});
