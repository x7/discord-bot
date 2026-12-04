import { fetchJson } from "../utils/http.js";

export const languages: Record<string, string> = {
    en: "English",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    nl: "Dutch",
    pl: "Polish",
    ru: "Russian",
    uk: "Ukrainian",
    tr: "Turkish",
    ar: "Arabic",
    hi: "Hindi",
    ja: "Japanese",
    ko: "Korean",
    zh: "Chinese",
    sv: "Swedish",
    el: "Greek",
    ro: "Romanian",
    id: "Indonesian",
    vi: "Vietnamese",
    th: "Thai",
    he: "Hebrew",
    fil: "Filipino"
};

interface MyMemory {
    responseStatus: number;
    responseData: { translatedText: string; detectedLanguage?: string };
}

export const languageName = (code: string) => languages[code.toLowerCase().slice(0, 2)] ?? code;

export async function translate(text: string, to: string, from = "autodetect") {
    const res = await fetchJson<MyMemory>(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${from}|${to}`);

    if(res.responseStatus !== 200) {
        return null;
    }

    return { text: res.responseData.translatedText, from: res.responseData.detectedLanguage ?? from };
}
