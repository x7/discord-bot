const SEP = ":";

export const customId = (id: string, ...args: (string | number)[]) => [id, ...args].join(SEP);

export const parseId = (raw: string) => raw.split(SEP);
