import type { Client } from "discord.js";
import { XMLParser } from "fast-xml-parser";
import { allFeeds, Feed, setFeedSeen } from "../db/feeds.js";
import { cardMessage } from "../utils/card.js";
import { fetchJson, fetchText } from "../utils/http.js";
import { logger } from "../utils/logger.js";
import { ownsGuild } from "../utils/shards.js";

export interface FeedItem {
    id: string;
    title: string;
    url: string;
    image?: string;
    extra?: string;
}

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" });
const list = <T>(value: T | T[] | undefined) => value === undefined ? [] : [value].flat() as T[];
const textOf = (value: unknown) => typeof value === "object" && value !== null ? String((value as Record<string, unknown>)["#text"] ?? "") : String(value ?? "");

export function parseFeed(body: string): FeedItem[] {
    const doc = xml.parse(body);
    const atom = list<Record<string, unknown>>(doc.feed?.entry);

    if(atom.length) {
        return atom.map(e => {
            const links = list<Record<string, string>>(e.link as never);
            const media = (e["media:group"] as Record<string, Record<string, string>> | undefined)?.["media:thumbnail"]?.url;

            return { id: textOf(e.id), title: textOf(e.title), url: links.find(l => l.rel !== "self")?.href ?? links[0]?.href ?? "", image: media };
        });
    }

    return list<Record<string, unknown>>(doc.rss?.channel?.item).map(i => ({
        id: textOf(i.guid) || textOf(i.link),
        title: textOf(i.title),
        url: textOf(i.link),
        image: (i.enclosure as Record<string, string> | undefined)?.url
    }));
}

export async function resolveYoutube(input: string) {
    const direct = input.match(/UC[A-Za-z0-9_-]{22}/)?.[0];

    if(direct) {
        return direct;
    }

    const handle = input.replace(/^.*youtube\.com\//, "").replace(/^@?/, "@").split(/[/?]/)[0];
    const page = await fetchText(`https://www.youtube.com/${handle}`, { headers: { Cookie: "CONSENT=YES+1; SOCS=CAI", "Accept-Language": "en-US" } }).catch(() => "");

    return page.match(/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1] ?? null;
}

let redditToken: { value: string; expires: number } | null = null;

async function redditAuth() {
    const { REDDIT_CLIENT_ID: id, REDDIT_CLIENT_SECRET: secret } = process.env;

    if(!id || !secret) {
        return null;
    }

    if(redditToken && redditToken.expires > Date.now()) {
        return redditToken.value;
    }

    const res = await fetchJson<{ access_token: string; expires_in: number }>("https://www.reddit.com/api/v1/access_token", {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=client_credentials"
    });

    redditToken = { value: res.access_token, expires: Date.now() + (res.expires_in - 60) * 1000 };

    return redditToken.value;
}

interface RedditPost {
    data: { id: string; title: string; permalink: string; url: string; over_18: boolean; post_hint?: string };
}

export async function redditPosts(sub: string, sort = "new") {
    const token = await redditAuth();

    if(!token) {
        return parseFeed(await fetchText(`https://www.reddit.com/r/${sub}/${sort}/.rss`)).map(i => ({ ...i, id: i.id.replace(/^t3_/, "") }));
    }

    const res = await fetchJson<{ data: { children: RedditPost[] } }>(`https://oauth.reddit.com/r/${sub}/${sort}?limit=25&raw_json=1`, { headers: { Authorization: `Bearer ${token}` } });

    return res.data.children.filter(p => !p.data.over_18).map(p => ({
        id: p.data.id,
        title: p.data.title,
        url: `https://reddit.com${p.data.permalink}`,
        image: p.data.post_hint === "image" ? p.data.url : undefined
    }));
}

interface Giveaway {
    id: number;
    title: string;
    worth: string;
    image: string;
    open_giveaway_url: string;
    end_date: string;
    platforms: string;
}

async function freeGames(): Promise<FeedItem[]> {
    const games = await fetchJson<Giveaway[]>("https://www.gamerpower.com/api/giveaways?platform=epic-games-store.steam&type=game&sort-by=date")
        .catch(() => fetchJson<Giveaway[]>("https://www.gamerpower.com/api/giveaways?platform=epic-games-store&type=game"));

    return games.map(g => ({ id: String(g.id), title: g.title, url: g.open_giveaway_url, image: g.image, extra: `Worth ${g.worth}, ${g.platforms}${g.end_date !== "N/A" ? `, ends ${g.end_date}` : ""}` }));
}

async function twitchStatus(user: string): Promise<FeedItem[]> {
    const uptime = (await fetchText(`https://decapi.me/twitch/uptime/${encodeURIComponent(user)}`)).trim();
    const live = !/offline|not found|error/i.test(uptime);

    if(!live) {
        return [];
    }

    const title = (await fetchText(`https://decapi.me/twitch/title/${encodeURIComponent(user)}`).catch(() => "")).trim();
    const game = (await fetchText(`https://decapi.me/twitch/game/${encodeURIComponent(user)}`).catch(() => "")).trim();

    return [{ id: "live", title: title || `${user} is live`, url: `https://twitch.tv/${user}`, extra: game ? `Playing ${game}` : undefined }];
}

export const sources: Record<Feed["kind"], (target: string) => Promise<FeedItem[]>> = {
    youtube: async target => parseFeed(await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${target}`)),
    rss: async target => parseFeed(await fetchText(target)),
    reddit: target => redditPosts(target),
    freegames: () => freeGames(),
    twitch: target => twitchStatus(target)
};

const headline: Record<Feed["kind"], (feed: Feed) => string> = {
    youtube: () => "📺 New video",
    rss: () => "📰 New post",
    reddit: feed => `👽 New post in r/${feed.target}`,
    freegames: () => "🎮 Free game",
    twitch: feed => `🔴 ${feed.target} is live`
};

const SEEN_LIMIT = 100;

const seenKey = (id: string) => id.replace(/\s+/g, " ").trim();

const seenIds = (lastSeen: string | null) => lastSeen?.split("\n") ?? [];

export function unseen(items: FeedItem[], lastSeen: string | null, kind: Feed["kind"]) {
    if(kind === "twitch") {
        return items.length && lastSeen !== "live" ? items : [];
    }

    if(!lastSeen) {
        return [];
    }

    const seen = new Set(seenIds(lastSeen));
    const idx = items.findIndex(i => seen.has(seenKey(i.id)));

    return (idx === -1 ? items.slice(0, 1) : items.slice(0, idx)).reverse();
}

export function seenMarker(kind: Feed["kind"], items: FeedItem[], lastSeen: string | null = null) {
    if(kind === "twitch") {
        return items.length ? "live" : "offline";
    }

    if(!items.length) {
        return null;
    }

    const ids = new Set([...items.map(i => seenKey(i.id)), ...seenIds(lastSeen)]);

    return [...ids].filter(Boolean).slice(0, SEEN_LIMIT).join("\n");
}

async function checkFeed(client: Client, feed: Feed) {
    const items = await sources[feed.kind](feed.target);
    const fresh = unseen(items, feed.lastSeen, feed.kind).slice(-3);

    const seen = seenMarker(feed.kind, items, feed.lastSeen);

    if(seen) {
        setFeedSeen(feed.id, seen);
    }

    const channel = fresh.length ? await client.channels.fetch(feed.channelId).catch(() => null) : null;

    if(!channel?.isSendable()) {
        return;
    }

    for(const item of fresh) {
        const ping = feed.roleId ? `<@&${feed.roleId}> ` : "";
        await channel.send({
            content: ping || undefined,
            ...cardMessage({ title: headline[feed.kind](feed), body: [`**[${item.title.slice(0, 200)}](${item.url})**`, item.extra ?? ""].filter(Boolean), image: item.image }),
            allowedMentions: { roles: feed.roleId ? [feed.roleId] : [] }
        });
    }
}

export async function checkFeeds(client: Client) {
    for(const feed of allFeeds().filter(f => ownsGuild(client, f.guildId))) {
        await checkFeed(client, feed).catch(err => logger.warn(`Feed ${feed.id} (${feed.kind} ${feed.target}) failed:`, err.message));
    }
}
