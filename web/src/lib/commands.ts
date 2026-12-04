import data from "../../data/commands.json";

export const commandNames = (data as { name: string }[]).map(c => c.name).sort();
