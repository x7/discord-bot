import { listPunishments, Punishment, removePunishment, setPunishment } from "../db/punishments.js";
import { replyNotice } from "../handlers/interactions.js";
import { formatDuration } from "../utils/time.js";
import { done, listing, SetupGroup } from "./shared.js";

export const describeStep = (p: Pick<Punishment, "warns" | "action" | "minutes">) => {
    const length = p.action === "timeout" && p.minutes ? ` for ${formatDuration(p.minutes * 60_000)}` : "";

    return `**${p.warns} warns** → ${p.action}${length}`;
};

export const punishmentsGroup: SetupGroup = {
    name: "punishments",
    build: g => g
        .setName("punishments")
        .setDescription("What happens automatically at a number of warnings")
        .addSubcommand(sub => sub
            .setName("add")
            .setDescription("Add or change a step")
            .addIntegerOption(opt => opt.setName("warns").setDescription("At this many warnings").setRequired(true).setMinValue(1).setMaxValue(50))
            .addStringOption(opt => opt.setName("action").setDescription("What to do").setRequired(true).addChoices({ name: "timeout", value: "timeout" }, { name: "kick", value: "kick" }, { name: "ban", value: "ban" }))
            .addIntegerOption(opt => opt.setName("minutes").setDescription("Timeout length in minutes").setMinValue(1).setMaxValue(40320)))
        .addSubcommand(sub => sub
            .setName("remove")
            .setDescription("Remove a step")
            .addIntegerOption(opt => opt.setName("warns").setDescription("The step's warning count").setRequired(true).setMinValue(1)))
        .addSubcommand(sub => sub.setName("list").setDescription("See all steps")),
    actions: {
        async add(interaction) {
            const step = {
                guildId: interaction.guildId,
                warns: interaction.options.getInteger("warns", true),
                action: interaction.options.getString("action", true) as Punishment["action"],
                minutes: interaction.options.getInteger("minutes")
            };

            if(step.action === "timeout" && !step.minutes) {
                await replyNotice(interaction, "Timeouts need a length, set `minutes`.");
                return;
            }

            setPunishment(step);
            await done(interaction, describeStep(step), "Punishment saved");
        },

        async remove(interaction) {
            const warns = interaction.options.getInteger("warns", true);

            if(!removePunishment(interaction.guildId, warns)) {
                await replyNotice(interaction, `There's no step at ${warns} warns.`);
                return;
            }

            await done(interaction, `Removed the step at ${warns} warns.`);
        },

        list: interaction => listing(interaction, "Warning punishments", listPunishments(interaction.guildId).map(describeStep), "No automatic punishments. Add one with `/setup punishments add`.")
    }
};
