import type { Message } from "discord.js";
import { ChannelGame, getChannelGame, updateChannelGame } from "../db/channels.js";
import { logger } from "../utils/logger.js";

export function judgeCount(game: Pick<ChannelGame, "count" | "lastUserId">, content: string, userId: string) {
    const first = content.trim().split(/\s/)[0];
    const n = Number(first);

    if(!first || !Number.isInteger(n)) {
        return null;
    }

    if(userId === game.lastUserId) {
        return { ok: false, reason: "you can't count twice in a row", word: null };
    }

    return n === game.count + 1 ? { ok: true, reason: "", word: null } : { ok: false, reason: `the next number was **${game.count + 1}**`, word: null };
}

export function judgeWord(game: Pick<ChannelGame, "lastWord" | "lastUserId">, content: string, userId: string) {
    const word = content.trim().toLowerCase();

    if(!/^\p{L}{2,}$/u.test(word)) {
        return null;
    }

    if(userId === game.lastUserId) {
        return { ok: false, reason: "you can't go twice in a row", word };
    }

    const needed = game.lastWord?.at(-1);

    return !needed || word.startsWith(needed) ? { ok: true, reason: "", word } : { ok: false, reason: `the word had to start with **${needed}**`, word };
}

async function fail(message: Message<true>, game: ChannelGame, reason: string) {
    updateChannelGame(message.channelId, { count: 0, lastUserId: null, lastWord: null, best: Math.max(game.best, game.count) });

    await message.react("❌").catch(() => null);
    await message.reply({ content: `💥 ${message.author} ruined it at **${game.count}**, ${reason}. Start again from ${game.kind === "counting" ? "**1**" : "any word"}. Best: **${Math.max(game.best, game.count)}**`, allowedMentions: { parse: [] } }).catch(() => null);
}

export async function playChannelGame(message: Message<true>) {
    const game = getChannelGame(message.channelId);

    if(!game) {
        return false;
    }

    const verdict = game.kind === "counting" ? judgeCount(game, message.content, message.author.id) : judgeWord(game, message.content, message.author.id);

    if(!verdict) {
        return true;
    }

    if(!verdict.ok) {
        await fail(message, game, verdict.reason);
        return true;
    }

    updateChannelGame(message.channelId, { count: game.count + 1, lastUserId: message.author.id, lastWord: verdict.word, best: Math.max(game.best, game.count + 1) });
    await message.react(game.count + 1 > game.best && game.best > 0 ? "🏆" : "✅").catch(err => logger.warn(err.message));

    return true;
}
