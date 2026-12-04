import { ChatInputCommandInteraction, InteractionContextType, SlashCommandBuilder, SlashCommandStringOption } from "discord.js";
import { adoptPet, getPet, Pet, releasePet, updatePet } from "../../db/social.js";
import { notInGuild, replyNotice } from "../../handlers/interactions.js";
import { FEED_COOLDOWN, meter, PET_KINDS, petStats, PLAY_COOLDOWN } from "../../services/pets.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { pick } from "../../utils/random.js";
import { timestamp } from "../../utils/time.js";

type Guild = ChatInputCommandInteraction<"cached">;

function petCard(pet: Pet, note?: string) {
    const { hunger, fun, mood, level } = petStats(pet);

    return cardMessage({
        title: `${PET_KINDS[pet.kind]} ${pet.name}`,
        body: [
            `**Level ${level}**  ·  ${mood}`,
            `**Fed** \`${meter(hunger)}\``,
            `**Fun** \`${meter(fun)}\``,
            note ? `\n${note}` : ""
        ].filter(Boolean),
        footer: `Adopted ${pet.adoptedAt.toLocaleDateString("en-US")}`
    });
}

async function needPet(interaction: Guild) {
    const pet = getPet(interaction.guildId, interaction.user.id);

    if(!pet) {
        await replyNotice(interaction, "You don't have a pet. `/pet adopt` one first.");
    }

    return pet;
}

async function adopt(interaction: Guild) {
    if(getPet(interaction.guildId, interaction.user.id)) {
        await replyNotice(interaction, "You already have a pet. Release it first if you want a new one.");
        return;
    }

    const kind = interaction.options.getString("kind", true);
    const pet = adoptPet(interaction.guildId, interaction.user.id, interaction.options.getString("name", true), kind);

    await interaction.reply(petCard(pet, `Welcome home, ${pet.name}!`));
}

const careLines = {
    feed: ["munches happily", "eats everything in seconds", "wants seconds already"],
    play: ["zooms around the room", "brings the toy back again", "is out of breath but happy"]
};

const careRules = {
    feed: { field: "fedAt", wait: FEED_COOLDOWN, notYet: "isn't hungry" },
    play: { field: "playedAt", wait: PLAY_COOLDOWN, notYet: "isn't in the mood" }
} as const;

async function care(interaction: Guild, what: "feed" | "play") {
    const pet = await needPet(interaction);

    if(!pet) {
        return;
    }

    const rule = careRules[what];
    const ready = pet[rule.field].getTime() + rule.wait;

    if(ready > Date.now()) {
        await replyNotice(interaction, `${pet.name} ${rule.notYet} yet, try ${timestamp(ready)}.`);
        return;
    }

    const updated = updatePet(interaction.guildId, interaction.user.id, { [rule.field]: new Date(), xp: pet.xp + 15 });

    await interaction.reply(petCard(updated, `${pet.name} ${pick(careLines[what])}. +15 XP`));
}

async function status(interaction: Guild) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const pet = getPet(interaction.guildId, user.id);

    if(!pet) {
        await replyNotice(interaction, `${user.id === interaction.user.id ? "You don't" : `${user.username} doesn't`} have a pet.`);
        return;
    }

    await interaction.reply(petCard(pet));
}

async function rename(interaction: Guild) {
    const pet = await needPet(interaction);

    if(!pet) {
        return;
    }

    const updated = updatePet(interaction.guildId, interaction.user.id, { name: interaction.options.getString("name", true) });
    await interaction.reply(petCard(updated, `Now called ${updated.name}.`));
}

async function release(interaction: Guild) {
    const pet = await needPet(interaction);

    if(!pet) {
        return;
    }

    releasePet(interaction.guildId, interaction.user.id);
    await interaction.reply({ content: `👋 ${pet.name} went off to live on a farm.`, allowedMentions: { parse: [] } });
}

const actions: Record<string, (i: Guild) => Promise<void>> = {
    adopt,
    feed: i => care(i, "feed"),
    play: i => care(i, "play"),
    status,
    rename,
    release
};

const nameOption = (desc: string) => (opt: SlashCommandStringOption) => opt.setName("name").setDescription(desc).setRequired(true).setMaxLength(32);

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("pet")
        .setDescription("Adopt and look after a virtual pet")
        .setContexts(InteractionContextType.Guild)
        .addSubcommand(sub => sub
            .setName("adopt")
            .setDescription("Adopt a pet")
            .addStringOption(opt => opt.setName("kind").setDescription("What animal").setRequired(true).addChoices(...Object.entries(PET_KINDS).map(([k, e]) => ({ name: `${e} ${k}`, value: k }))))
            .addStringOption(nameOption("What to call it")))
        .addSubcommand(sub => sub.setName("feed").setDescription("Feed your pet"))
        .addSubcommand(sub => sub.setName("play").setDescription("Play with your pet"))
        .addSubcommand(sub => sub
            .setName("status")
            .setDescription("Check on a pet")
            .addUserOption(opt => opt.setName("user").setDescription("Whose pet, defaults to yours")))
        .addSubcommand(sub => sub.setName("rename").setDescription("Rename your pet").addStringOption(nameOption("New name")))
        .addSubcommand(sub => sub.setName("release").setDescription("Let your pet go")),
    cooldown: 3,

    async execute(interaction) {
        if(!interaction.inCachedGuild()) {
            await notInGuild(interaction);
            return;
        }

        await actions[interaction.options.getSubcommand()](interaction);
    }
});
