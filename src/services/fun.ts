import { fetchJson } from "../utils/http.js";

export interface Picture {
    title: string;
    image: string;
    source: string;
}

interface Meme {
    title: string;
    url: string;
    postLink: string;
    nsfw: boolean;
    subreddit: string;
}

async function meme(): Promise<Picture> {
    for(let tries = 0; tries < 3; tries++) {
        const m = await fetchJson<Meme>("https://meme-api.com/gimme/memes");

        if(!m.nsfw) {
            return { title: m.title, image: m.url, source: m.postLink };
        }
    }

    throw new Error("Only got NSFW memes");
}

export const pictures: Record<string, () => Promise<Picture>> = {
    meme,
    cat: async () => {
        const [cat] = await fetchJson<{ url: string }[]>("https://api.thecatapi.com/v1/images/search");

        return { title: "🐱 Cat", image: cat.url, source: cat.url };
    },
    dog: async () => {
        const dog = await fetchJson<{ message: string }>("https://dog.ceo/api/breeds/image/random");

        return { title: "🐶 Dog", image: dog.message, source: dog.message };
    },
    fox: async () => {
        const fox = await fetchJson<{ image: string; link: string }>("https://randomfox.ca/floof/");

        return { title: "🦊 Fox", image: fox.image, source: fox.link };
    }
};

interface JokeApi {
    type: "single" | "twopart";
    joke?: string;
    setup?: string;
    delivery?: string;
}

export const sayings: Record<string, () => Promise<string>> = {
    joke: async () => {
        const j = await fetchJson<JokeApi>("https://v2.jokeapi.dev/joke/Misc,Programming,Pun,Spooky,Christmas?safe-mode");

        return j.type === "single" ? j.joke! : `${j.setup}\n||${j.delivery}||`;
    },
    dad: async () => (await fetchJson<{ joke: string }>("https://icanhazdadjoke.com/")).joke,
    fact: async () => (await fetchJson<{ text: string }>("https://uselessfacts.jsph.pl/api/v2/facts/random?language=en")).text,
    quote: async () => {
        const [q] = await fetchJson<{ q: string; a: string }[]>("https://zenquotes.io/api/random");

        return `*"${q.q}"*\n— ${q.a}`;
    }
};

export async function actionGif(action: string) {
    const res = await fetchJson<{ results: { url: string; anime_name: string }[] }>(`https://nekos.best/api/v2/${action}`);

    return res.results[0];
}
