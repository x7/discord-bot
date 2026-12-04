import type { Message } from "discord.js";
import { addPing, afkAmong, clearAfk } from "../db/afk.js";
import { sendTemp } from "../utils/channels.js";
import { timestamp } from "../utils/time.js";

export function welcomeBack(author: string, pings: { userId: string; url: string; at: number }[]) {
    if(!pings.length) {
        return `👋 Welcome back ${author}, I removed your AFK.`;
    }

    const lines = pings.slice(-5).map(p => `<@${p.userId}> ${timestamp(p.at)} [jump](${p.url})`);
    const more = pings.length > 5 ? `\n-# and ${pings.length - 5} more` : "";

    return `👋 Welcome back ${author}, you got **${pings.length}** ping${pings.length === 1 ? "" : "s"} while you were away:\n${lines.join("\n")}${more}`;
}

export async function handleAfk(message: Message<true>) {
    const back = clearAfk(message.guildId, message.author.id);

    if(back) {
        await sendTemp(message.channel, { content: welcomeBack(`${message.author}`, back.pings), allowedMentions: { parse: [] } }, back.pings.length ? 30_000 : 6000);
    }

    const mentioned = [...message.mentions.users.keys()].filter(id => id !== message.author.id);
    const away = afkAmong(message.guildId, mentioned);

    if(!away.length) {
        return;
    }

    for(const row of away) {
        addPing(row, { userId: message.author.id, url: message.url, at: Date.now() });
    }

    const lines = away.map(a => `💤 <@${a.userId}> is AFK${a.reason ? `: ${a.reason}` : ""} (${timestamp(a.since.getTime())})`);

    await message.reply({ content: lines.join("\n"), allowedMentions: { parse: [] } }).catch(() => null);
}
