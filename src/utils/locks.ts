const chains = new Map<string, Promise<unknown>>();
const timers = new Map<string, NodeJS.Timeout>();

export function withLock<T>(key: string, fn: () => Promise<T>) {
    const prev = chains.get(key) ?? Promise.resolve();
    const next = prev.catch(() => null).then(fn);

    chains.set(key, next);
    void next.catch(() => null).finally(() => {
        if(chains.get(key) === next) {
            chains.delete(key);
        }
    });

    return next;
}

export function throttle(key: string, ms: number, fn: () => unknown) {
    if(timers.has(key)) {
        return;
    }

    timers.set(key, setTimeout(() => {
        timers.delete(key);
        fn();
    }, ms).unref());
}

export const lockCount = () => chains.size;
