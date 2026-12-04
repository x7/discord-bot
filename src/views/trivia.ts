import { randomUUID } from "node:crypto";
import { ButtonBuilder, ButtonStyle, User } from "discord.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { shuffle } from "../utils/random.js";
import { capitalize, compact } from "../utils/text.js";

const API = "https://opentdb.com/api.php?amount=1&type=multiple&encode=url3986";
const LETTERS = ["A", "B", "C", "D"];
const EXPIRES = 10 * 60_000;

export interface Question {
    key: string;
    category: string;
    difficulty: string;
    question: string;
    answers: string[];
    correct: number;
}

export interface Answer {
    picked: number;
    user: User;
}

interface ApiQuestion {
    category: string;
    difficulty: string;
    question: string;
    correct_answer: string;
    incorrect_answers: string[];
}

const active = new Map<string, Question>();

export class TriviaError extends Error {}

export const triviaCategories: Record<string, number> = {
    "General knowledge": 9,
    Books: 10,
    Film: 11,
    Music: 12,
    Television: 14,
    "Video games": 15,
    Science: 17,
    Computers: 18,
    Maths: 19,
    Sports: 21,
    Geography: 22,
    History: 23,
    Animals: 27,
    Anime: 31
};

export async function fetchQuestion(difficulty?: string | null, category?: number | null) {
    const params = compact([difficulty ? `difficulty=${difficulty}` : null, category ? `category=${category}` : null]);
    const url = [API, ...params].join("&");
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    const json = await res.json() as { response_code: number; results: ApiQuestion[] };

    if(json.response_code === 5) {
        throw new TriviaError("Trivia is getting too many requests, try again in a few seconds.");
    }

    if(json.response_code !== 0 || !json.results.length) {
        throw new TriviaError("Couldn't get a question right now, try again in a bit.");
    }

    const raw = json.results[0];
    const decode = (text: string) => decodeURIComponent(text).trim();
    const correct = decode(raw.correct_answer);
    const answers = shuffle([correct, ...raw.incorrect_answers.map(decode)]);
    const question: Question = {
        key: randomUUID().slice(0, 8),
        category: decode(raw.category),
        difficulty: decode(raw.difficulty),
        question: decode(raw.question),
        answers,
        correct: answers.indexOf(correct)
    };

    active.set(question.key, question);
    setTimeout(() => active.delete(question.key), EXPIRES).unref();

    return question;
}

export function claimQuestion(key: string) {
    const question = active.get(key);
    active.delete(key);

    return question;
}

function buttonStyle(idx: number, question: Question, answer?: Answer) {
    if(!answer) {
        return ButtonStyle.Secondary;
    }

    if(idx === question.correct) {
        return ButtonStyle.Success;
    }

    return idx === answer.picked ? ButtonStyle.Danger : ButtonStyle.Secondary;
}

function outcome(question: Question, answer?: Answer) {
    if(!answer) {
        return null;
    }

    if(answer.picked === question.correct) {
        return `✅ ${answer.user} got it right!`;
    }

    return `❌ ${answer.user} picked **${LETTERS[answer.picked]}**, the answer was **${LETTERS[question.correct]}**`;
}

export function triviaCard(question: Question, answer?: Answer) {
    const lines = question.answers.map((text, idx) => `**${LETTERS[idx]}**  ${text}`);
    const result = outcome(question, answer);
    const buttons = question.answers.map((_, idx) => new ButtonBuilder()
        .setCustomId(customId("trivia", question.key, idx))
        .setLabel(LETTERS[idx])
        .setStyle(buttonStyle(idx, question, answer))
        .setDisabled(Boolean(answer)));

    return card({
        title: question.question,
        body: compact([lines.join("\n"), result ? "" : null, result]),
        footer: `${question.category}  ·  ${capitalize(question.difficulty)}`,
        rows: [buttons]
    });
}
