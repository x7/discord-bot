import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { snipe } from "../../services/snipe.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { timestamp } from "../../utils/time.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("snipe")
        .setDescription("See the last deleted or edited message in this channel")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setContexts(InteractionContextType.Guild)
        .addStringOption(opt => opt
            .setName("kind")
            .setDescription("Deleted or edited, defaults to deleted")
            .addChoices({ name: "deleted", value: "deleted" }, { name: "edited", value: "edited" })),
    cooldown: 3,

    async execute(interaction) {
        const kind = (interaction.options.getString("kind") ?? "deleted") as "deleted" | "edited";
        const found = snipe(interaction.channelId, kind);

        if(!found) {
            await replyNotice(interaction, `Nothing ${kind} here in the last hour.`);
            return;
        }

        const body = found.before !== undefined ? [`**Before** ${found.before || "*empty*"}`, `**After** ${found.content || "*empty*"}`] : [found.content || "*no text*"];

        await interaction.reply(cardMessage({
            title: `${found.authorName} · ${kind} ${timestamp(found.at)}`,
            thumbnail: found.avatar,
            body,
            image: found.image
        }));
    }
});
