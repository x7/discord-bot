import { randomUUID } from "node:crypto";

interface Entry<T> {
    data: T;
    timer: NodeJS.Timeout;
}

export class SessionStore<T> {
    private entries = new Map<string, Entry<T>>();

    constructor(private ttl: number, private onExpire?: (data: T, key: string) => void) {}

    create(data: T) {
        const key = randomUUID().slice(0, 8);

        this.entries.set(key, { data, timer: this.timer(key) });

        return key;
    }

    get(key: string) {
        const entry = this.entries.get(key);

        if(!entry) {
            return undefined;
        }

        clearTimeout(entry.timer);
        entry.timer = this.timer(key);

        return entry.data;
    }

    end(key: string) {
        const entry = this.entries.get(key);

        if(entry) {
            clearTimeout(entry.timer);
            this.entries.delete(key);
        }

        return entry?.data;
    }

    get size() {
        return this.entries.size;
    }

    private timer(key: string) {
        return setTimeout(() => {
            const data = this.end(key);

            if(data !== undefined) {
                this.onExpire?.(data, key);
            }
        }, this.ttl).unref();
    }
}
