import type { ChatInputCommandInteraction, Guild } from "discord.js";
import { getSettings } from "../db/settings.js";
import { cardMessage, CardOptions } from "./card.js";
import { sendToChannel } from "./channels.js";
import { timestamp } from "./time.js";

export async function sendModLog(guild: Guild, options: CardOptions, sourceChannelId: string) {
    const { modLogChannelId } = getSettings(guild.id);

    if(!modLogChannelId || modLogChannelId === sourceChannelId) {
        return;
    }

    const footer = `in <#${sourceChannelId}>  ·  ${timestamp(Date.now(), "f")}`;

    await sendToChannel(guild, modLogChannelId, cardMessage({ ...options, footer }), "Mod log");
}

export async function report(interaction: ChatInputCommandInteraction<"cached">, options: CardOptions) {
    const msg = cardMessage(options);

    await (interaction.deferred ? interaction.editReply(msg) : interaction.reply(msg));
    await sendModLog(interaction.guild, options, interaction.channelId);
}
