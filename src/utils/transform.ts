import figlet from "figlet";

export const mock = (text: string) => [...text.toLowerCase()].map((ch, idx) => idx % 2 ? ch.toUpperCase() : ch).join("");

export const reverse = (text: string) => [...text].reverse().join("");

const owoFaces = ["owo", "UwU", ">w<", "^w^", ":3"];

export function owoify(text: string) {
    const body = text
        .replace(/[rl]/g, "w")
        .replace(/[RL]/g, "W")
        .replace(/n([aeiou])/g, "ny$1")
        .replace(/N([aeiouAEIOU])/g, "Ny$1")
        .replace(/ove/g, "uv");

    return `${body} ${owoFaces[text.length % owoFaces.length]}`;
}

export const clap = (text: string) => text.trim().split(/\s+/).join(" 👏 ");

export const vaporwave = (text: string) => [...text].map(ch => {
    const code = ch.charCodeAt(0);

    if(ch === " ") {
        return "　";
    }

    return code >= 33 && code <= 126 ? String.fromCharCode(code + 0xfee0) : ch;
}).join("");

export function ascii(text: string) {
    const art = figlet.textSync(text.slice(0, 20), { font: "Standard" });

    return `\`\`\`\n${art.replace(/`/g, "'").trimEnd()}\n\`\`\``;
}

export const transforms: Record<string, (text: string) => string> = { mock, reverse, owoify, clap, vaporwave, ascii };
