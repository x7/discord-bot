export const capitalize = (str: string) => str[0].toUpperCase() + str.slice(1);

export const spaceCamel = (str: string) => str.replace(/([a-z0-9])([A-Z])/g, "$1 $2");

export const compact = (lines: (string | null | undefined)[]) => lines.filter((line): line is string => line !== null && line !== undefined);

export const yesNo = (value: boolean) => value ? "Yes" : "No";

export function splitOptions(input: string) {
    const sep = input.includes("|") ? "|" : ",";

    return input.split(sep).map(opt => opt.trim()).filter(Boolean);
}

const medals = ["🥇", "🥈", "🥉"];

export const placeLabel = (idx: number) => medals[idx] ?? `**${idx + 1}.**`;
