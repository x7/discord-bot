export const USER_AGENT = "Mozilla/5.0 (compatible; discord-bot/1.0)";

export class HttpError extends Error {
    constructor(public status: number, url: string) {
        super(`${url} answered ${status}`);
    }
}

export async function fetchText(url: string, init: RequestInit = {}, timeout = 8000) {
    const res = await fetch(url, { ...init, headers: { "User-Agent": USER_AGENT, ...init.headers }, signal: AbortSignal.timeout(timeout) });

    if(!res.ok) {
        throw new HttpError(res.status, url);
    }

    return res.text();
}

export async function fetchJson<T>(url: string, init: RequestInit = {}, timeout = 8000) {
    return JSON.parse(await fetchText(url, { ...init, headers: { Accept: "application/json", ...init.headers } }, timeout)) as T;
}
