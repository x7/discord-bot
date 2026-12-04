import { ActivityType, Client } from "discord.js";
import { totalUses } from "../db/bot.js";
import { botTotals } from "../utils/shards.js";

type Totals = Awaited<ReturnType<typeof botTotals>>;

const statuses = [
    (t: Totals) => `${t.guilds.toLocaleString("en-US")} servers`,
    (t: Totals) => `${t.users.toLocaleString("en-US")} members`,
    () => "/help",
    () => `${totalUses().toLocaleString("en-US")} commands run`
];

let idx = 0;

export async function rotatePresence(client: Client) {
    const name = statuses[idx % statuses.length](await botTotals(client));

    idx++;
    client.user?.setActivity({ name, type: ActivityType.Watching });

    return name;
}
