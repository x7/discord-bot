import { logger } from "../utils/logger.js";

const LIST_URL = "https://raw.githubusercontent.com/Discord-AntiScam/scam-links/main/list.txt";
const REFRESH_MS = 6 * 3_600_000;

let domains = new Set<string>();
let loadedAt = 0;

export async function refreshPhishingList(force = false) {
    if(!force && Date.now() - loadedAt < REFRESH_MS) {
        return domains.size;
    }

    loadedAt = Date.now();

    const res = await fetch(LIST_URL, { signal: AbortSignal.timeout(10_000) }).catch(() => null);

    if(!res?.ok) {
        logger.warn("Couldn't refresh the phishing domain list, keeping the old one");
        return domains.size;
    }

    const lines = (await res.text()).split("\n").map(line => line.trim().toLowerCase()).filter(line => line && !line.startsWith("#"));
    domains = new Set(lines);

    return domains.size;
}

export function setPhishingDomains(list: string[]) {
    domains = new Set(list);
    loadedAt = Date.now();
}

const URL_AUTHORITY = /https?:\/\/([^\s/\\?#]*)/gi;

function linkHost(authority: string) {
    const host = authority.slice(authority.lastIndexOf("@") + 1).toLowerCase();

    return host.match(/^[a-z0-9.-]*/)![0].replace(/\.+$/, "");
}

export function findPhishing(content: string) {
    for(const [, authority] of content.matchAll(URL_AUTHORITY)) {
        const parts = linkHost(authority).split(".");

        for(let i = 0; i < parts.length - 1; i++) {
            const candidate = parts.slice(i).join(".");

            if(domains.has(candidate)) {
                return candidate;
            }
        }
    }

    return null;
}
