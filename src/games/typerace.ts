export const normalize = (text: string) => text.trim().replace(/\s+/g, " ").replace(/[‘’]/g, "'");

export const wpm = (sentence: string, ms: number) => Math.round((sentence.length / 5) / (ms / 60_000));

export function accuracy(typed: string, sentence: string) {
    const a = normalize(typed);
    const b = normalize(sentence);
    let same = 0;

    for(let i = 0; i < Math.min(a.length, b.length); i++) {
        if(a[i] === b[i]) {
            same++;
        }
    }

    return Math.round(same / Math.max(a.length, b.length) * 100);
}
