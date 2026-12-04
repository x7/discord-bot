const levels = {
    info: { color: 36, write: console.log },
    warn: { color: 33, write: console.warn },
    error: { color: 31, write: console.error }
};

type Level = keyof typeof levels;

function log(level: Level, args: unknown[]) {
    const { color, write } = levels[level];
    const time = new Date().toTimeString().slice(0, 8);

    write(`\x1b[90m${time}\x1b[0m \x1b[${color}m${level.toUpperCase().padEnd(5)}\x1b[0m`, ...args);
}

export const logger = {
    info: (...args: unknown[]) => log("info", args),
    warn: (...args: unknown[]) => log("warn", args),
    error: (...args: unknown[]) => log("error", args)
};
