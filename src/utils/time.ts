const units: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000
};

export function parseDuration(input: string) {
    const cleaned = input.toLowerCase().replace(/\s+/g, "");
    const parts = [...cleaned.matchAll(/(\d+)([smhdw])/g)];

    if(!parts.length || parts.map(p => p[0]).join("") !== cleaned) {
        return null;
    }

    return parts.reduce((sum, [, n, unit]) => sum + Number(n) * units[unit], 0);
}

export function formatDuration(ms: number) {
    const s = Math.floor(ms / 1000);
    const parts = [[Math.floor(s / 86400), "d"], [Math.floor(s / 3600) % 24, "h"], [Math.floor(s / 60) % 60, "m"], [s % 60, "s"]] as const;
    const shown = parts.filter(([n]) => n > 0).slice(0, 2);

    return shown.map(([n, unit]) => `${n}${unit}`).join(" ") || "0s";
}

export const timestamp = (ms: number, style = "R") => `<t:${Math.floor(ms / 1000)}:${style}>`;

export const fullDate = (ms: number) => `${timestamp(ms, "D")} (${timestamp(ms)})`;
