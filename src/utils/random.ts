export const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

export const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

export function shuffle<T>(items: readonly T[]) {
    const ret = [...items];

    for(let i = ret.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [ret[i], ret[j]] = [ret[j], ret[i]];
    }

    return ret;
}

export function hashPercent(input: string) {
    let hash = 0x811c9dc5;

    for(const ch of input) {
        hash ^= ch.codePointAt(0)!;
        hash = Math.imul(hash, 0x01000193);
    }

    return (hash >>> 0) % 101;
}
