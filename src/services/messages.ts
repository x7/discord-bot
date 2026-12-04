import type { Message } from "discord.js";
import { countMessage } from "../db/activity.js";
import { handleAfk } from "./afk.js";
import { runAutomod } from "./automod.js";
import { playChannelGame } from "./channelGames.js";
import { runChannelTools } from "./channelTools.js";
import { onMessage } from "./leveling.js";
import { onDirectMessage, relayStaffReply } from "./modmail.js";
import { runPrefixCommand } from "./prefix.js";
import { runOwnerCommand } from "./owner.js";

export async function handleMessage(message: Message) {
    if(message.author.bot || message.webhookId) {
        return;
    }

    if(!message.inGuild()) {
        if(!(await runOwnerCommand(message))) {
            await onDirectMessage(message);
        }

        return;
    }

    if(await runAutomod(message)) {
        return;
    }

    if(await relayStaffReply(message) || await runOwnerCommand(message) || await runPrefixCommand(message)) {
        return;
    }

    countMessage(message.guildId, message.channelId);
    await runChannelTools(message);

    if(await playChannelGame(message)) {
        return;
    }

    await handleAfk(message);
    await onMessage(message);
}
