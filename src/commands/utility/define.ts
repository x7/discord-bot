import { SlashCommandBuilder } from "discord.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { logger } from "../../utils/logger.js";

const API = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const MAX_MEANINGS = 3;
const MAX_DEFS = 3;

interface Meaning {
    partOfSpeech: string;
    definitions: { definition: string; example?: string }[];
}

interface Entry {
    word: string;
    phonetic?: string;
    phonetics?: { text?: string }[];
    meanings: Meaning[];
}

async function lookup(word: string): Promise<Entry | null> {
    const res = await fetch(API + encodeURIComponent(word), { signal: AbortSignal.timeout(2500) });

    if(res.status === 404) {
        return null;
    }

    if(!res.ok) {
        throw new Error(`Dictionary API returned ${res.status}`);
    }

    const entries = await res.json() as Entry[];

    return entries[0];
}

function formatMeaning(meaning: Meaning) {
    const defs = meaning.definitions.slice(0, MAX_DEFS).map((def, idx) => {
        const example = def.example ? `\n-# "${def.example}"` : "";

        return `${idx + 1}. ${def.definition}${example}`;
    });

    return `**${meaning.partOfSpeech}**\n${defs.join("\n")}`;
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("define")
        .setDescription("Look up a word in the dictionary")
        .addStringOption(opt => opt
            .setName("word")
            .setDescription("The word to look up")
            .setRequired(true)
            .setMaxLength(50)),
    cooldown: 5,

    async execute(interaction) {
        const word = interaction.options.getString("word", true).trim();
        const entry = await lookup(word).catch(err => {
            logger.warn("Dictionary lookup failed:", err.message);
            return undefined;
        });

        if(entry === undefined) {
            await replyNotice(interaction, "The dictionary isn't answering right now, try again in a bit.");
            return;
        }

        if(!entry) {
            await replyNotice(interaction, `Couldn't find a definition for **${word}**.`);
            return;
        }

        const phonetic = entry.phonetic ?? entry.phonetics?.find(p => p.text)?.text;

        await interaction.reply(cardMessage({
            title: entry.word,
            body: [
                phonetic ? `*${phonetic}*` : "",
                entry.meanings.slice(0, MAX_MEANINGS).map(formatMeaning).join("\n\n")
            ].filter(Boolean).join("\n\n").slice(0, 3800)
        }));
    }
});
