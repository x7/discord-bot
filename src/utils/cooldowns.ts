const expires = new Map<string, number>();

export function cooldownUntil(key: string, seconds: number) {
    const until = expires.get(key);

    if(until && until > Date.now()) {
        return until;
    }

    expires.set(key, Date.now() + seconds * 1000);
    setTimeout(() => expires.delete(key), seconds * 1000).unref();

    return 0;
}
