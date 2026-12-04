import type { Client } from "discord.js";
import { logger } from "../utils/logger.js";
import { dailyBackup } from "./backup.js";
import { celebrateBirthdays } from "./birthdays.js";
import { sweepAutoDelete } from "./channelTools.js";
import { checkFeeds } from "./feeds.js";
import { endDueGiveaways } from "./giveaways.js";
import { awardVoiceXp } from "./leveling.js";
import { drawDueLotteries } from "./lottery.js";
import { expireTempBans } from "./moderation.js";
import { refreshPhishingList } from "./phishing.js";
import { rotatePresence } from "./presence.js";
import { deliverDueReminders } from "./reminders.js";
import { sendDueScheduled } from "./scheduled.js";
import { refreshStats } from "./stats.js";
import { isMainShard } from "../utils/shards.js";

const TICK_MS = 10_000;
const MINUTE = 60_000;

interface Job {
    name: string;
    every: number;
    run: (client: Client) => Promise<unknown> | unknown;
    mainOnly?: boolean;
}

export const jobs: Job[] = [
    { name: "reminders", every: TICK_MS, run: deliverDueReminders, mainOnly: true },
    { name: "giveaways", every: TICK_MS, run: endDueGiveaways },
    { name: "temp bans", every: TICK_MS, run: expireTempBans },
    { name: "scheduled messages", every: TICK_MS, run: sendDueScheduled },
    { name: "lotteries", every: MINUTE, run: drawDueLotteries },
    { name: "voice xp", every: MINUTE, run: awardVoiceXp },
    { name: "auto delete", every: MINUTE, run: sweepAutoDelete },
    { name: "presence", every: MINUTE / 2, run: rotatePresence },
    { name: "feeds", every: 5 * MINUTE, run: checkFeeds },
    { name: "stats channels", every: 10 * MINUTE, run: refreshStats },
    { name: "birthdays", every: 10 * MINUTE, run: celebrateBirthdays },
    { name: "phishing list", every: 60 * MINUTE, run: () => refreshPhishingList() },
    { name: "backup", every: 60 * MINUTE, run: () => dailyBackup(), mainOnly: true }
];

const lastRun = new Map<string, number>();
const running = new Set<string>();

export function dueJobs(now: number, main = true) {
    return jobs.filter(job => (main || !job.mainOnly) && !running.has(job.name) && now - (lastRun.get(job.name) ?? 0) >= job.every);
}

async function runJob(client: Client, job: Job) {
    running.add(job.name);
    lastRun.set(job.name, Date.now());

    try {
        await job.run(client);
    } catch(err) {
        logger.error(`Scheduled job "${job.name}" failed:`, err);
    }

    running.delete(job.name);
}

function tick(client: Client) {
    for(const job of dueJobs(Date.now(), isMainShard(client))) {
        void runJob(client, job);
    }
}

export function startScheduler(client: Client) {
    setInterval(() => tick(client), TICK_MS).unref();
    tick(client);
}
