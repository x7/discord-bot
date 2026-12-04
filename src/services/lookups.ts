import type { CardOptions } from "../utils/card.js";
import { fetchJson } from "../utils/http.js";

type Lookup = (query: string) => Promise<CardOptions | null>;

const count = (n: number) => n.toLocaleString("en-US");
const clip = (text: string, max = 600) => text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
const stripHtml = (text: string) => text.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim();

interface GithubUser {
    login: string;
    name: string | null;
    bio: string | null;
    html_url: string;
    avatar_url: string;
    public_repos: number;
    followers: number;
    created_at: string;
}

interface GithubRepo {
    full_name: string;
    description: string | null;
    html_url: string;
    stargazers_count: number;
    forks_count: number;
    open_issues_count: number;
    language: string | null;
    license: { spdx_id: string } | null;
    pushed_at: string;
    owner: { avatar_url: string };
}

async function githubRepo(path: string): Promise<CardOptions> {
    const r = await fetchJson<GithubRepo>(`https://api.github.com/repos/${path}`);

    return {
        title: `[${r.full_name}](${r.html_url})`,
        body: [
            r.description ?? "No description.",
            "",
            `⭐ ${count(r.stargazers_count)}  ·  🍴 ${count(r.forks_count)}  ·  ${count(r.open_issues_count)} open issues`,
            [r.language, r.license?.spdx_id].filter(Boolean).join("  ·  ")
        ],
        thumbnail: r.owner.avatar_url,
        footer: `Last push ${r.pushed_at.slice(0, 10)}`
    };
}

const github: Lookup = async query => {
    const path = query.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");

    if(path.includes("/")) {
        return githubRepo(path);
    }

    const u = await fetchJson<GithubUser>(`https://api.github.com/users/${path}`);

    return {
        title: `[${u.name ?? u.login}](${u.html_url})`,
        body: [u.bio ?? "", `${count(u.public_repos)} repos  ·  ${count(u.followers)} followers`].filter(Boolean),
        thumbnail: u.avatar_url,
        footer: `Joined ${u.created_at.slice(0, 10)}`
    };
};

interface NpmPackage {
    name: string;
    version: string;
    description?: string;
    license?: string;
}

const npm: Lookup = async query => {
    const name = encodeURIComponent(query.trim().toLowerCase()).replace("%40", "@");
    const p = await fetchJson<NpmPackage>(`https://registry.npmjs.org/${name}/latest`);
    const weekly = await fetchJson<{ downloads: number }>(`https://api.npmjs.org/downloads/point/last-week/${p.name}`).catch(() => null);

    return {
        title: `[${p.name}](https://www.npmjs.com/package/${p.name})`,
        body: [
            p.description ?? "No description.",
            "",
            `**Version** ${p.version}  ·  **License** ${p.license ?? "none"}`,
            weekly ? `**Weekly downloads** ${count(weekly.downloads)}` : ""
        ].filter(Boolean),
        footer: `npm i ${p.name}`
    };
};

interface WikiSearch {
    pages: { key: string; description: string | null }[];
}

interface WikiSummary {
    title: string;
    description?: string;
    extract: string;
    thumbnail?: { source: string };
    content_urls: { desktop: { page: string } };
}

async function wikiPage(query: string, match: (description: string) => boolean = () => true) {
    const search = await fetchJson<WikiSearch>(`https://en.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(query)}&limit=5`);
    const page = search.pages.find(p => match(p.description ?? ""));

    if(!page) {
        return null;
    }

    return fetchJson<WikiSummary>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.key)}`);
}

const wikiCard = (w: WikiSummary): CardOptions => ({
    title: `[${w.title}](${w.content_urls.desktop.page})`,
    body: [w.description ? `*${w.description}*` : "", clip(w.extract)].filter(Boolean),
    thumbnail: w.thumbnail?.source,
    footer: "Wikipedia"
});

const wikiLookup = (suffix: string, match?: (description: string) => boolean): Lookup => async query => {
    const page = await wikiPage(`${query}${suffix}`, match);

    return page ? wikiCard(page) : null;
};

interface TvShow {
    name: string;
    url: string;
    genres: string[];
    status: string;
    premiered: string | null;
    rating: { average: number | null };
    network: { name: string } | null;
    webChannel: { name: string } | null;
    summary: string | null;
    image: { original: string } | null;
}

const show: Lookup = async query => {
    const s = await fetchJson<TvShow>(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(query)}`);
    const facts = [s.status, s.premiered?.slice(0, 4), s.network?.name ?? s.webChannel?.name, s.rating.average ? `⭐ ${s.rating.average}` : null];

    return {
        title: `[${s.name}](${s.url})`,
        body: [clip(stripHtml(s.summary ?? "No summary.")), "", facts.filter(Boolean).join("  ·  "), s.genres.join(", ")],
        thumbnail: s.image?.original,
        footer: "TVmaze"
    };
};

interface AnilistMedia {
    title: { romaji: string; english: string | null };
    siteUrl: string;
    episodes: number | null;
    chapters: number | null;
    averageScore: number | null;
    status: string;
    genres: string[];
    description: string | null;
    coverImage: { large: string };
    isAdult: boolean;
}

const ANILIST_QUERY = "query($s:String,$t:MediaType){Media(search:$s,type:$t){title{romaji english} siteUrl episodes chapters averageScore status genres description(asHtml:false) coverImage{large} isAdult}}";

function mediaLength(m: AnilistMedia) {
    if(m.episodes) {
        return `${m.episodes} episodes`;
    }

    return m.chapters ? `${m.chapters} chapters` : null;
}

const anilist = (type: "ANIME" | "MANGA"): Lookup => async query => {
    const res = await fetchJson<{ data: { Media: AnilistMedia | null } }>("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: ANILIST_QUERY, variables: { s: query, t: type } })
    });
    const m = res.data.Media;

    if(!m || m.isAdult) {
        return null;
    }

    const facts = [m.status.replace(/_/g, " ").toLowerCase(), mediaLength(m), m.averageScore ? `⭐ ${m.averageScore}%` : null];

    return {
        title: `[${m.title.english ?? m.title.romaji}](${m.siteUrl})`,
        body: [clip(stripHtml(m.description ?? "No description.")), "", facts.filter(Boolean).join("  ·  "), m.genres.join(", ")],
        thumbnail: m.coverImage.large,
        footer: "AniList"
    };
};

interface SteamSearch {
    items: { id: number; name: string; metascore: string; price?: { final: number } }[];
}

const steam: Lookup = async query => {
    const res = await fetchJson<SteamSearch>(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&cc=us&l=en`);
    const game = res.items[0];

    if(!game) {
        return null;
    }

    const price = game.price ? `$${(game.price.final / 100).toFixed(2)}` : "Free";

    return {
        title: `[${game.name}](https://store.steampowered.com/app/${game.id})`,
        body: [`**Price** ${price}`, game.metascore ? `**Metascore** ${game.metascore}` : ""].filter(Boolean),
        image: `https://cdn.akamai.steamstatic.com/steam/apps/${game.id}/header.jpg`,
        footer: "Steam store, US prices"
    };
};

export const lookups: Record<string, Lookup> = {
    github,
    npm,
    wiki: wikiLookup(""),
    movie: wikiLookup(" film", d => /film|movie/i.test(d)),
    show,
    anime: anilist("ANIME"),
    manga: anilist("MANGA"),
    steam
};
