import "dotenv/config";
import { Client, Collection, GatewayIntentBits, Partials } from "discord.js";
import { prepareDb } from "./db/startup.js";
import { loadCommands } from "./handlers/commands.js";
import { loadComponents } from "./handlers/components.js";
import { loadEvents } from "./handlers/events.js";
import { registerProcessHandlers } from "./handlers/process.js";

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildInvites,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.DirectMessages
    ],
    partials: [Partials.GuildMember, Partials.Message, Partials.Reaction, Partials.User, Partials.Channel]
});
client.commands = new Collection();
client.components = new Collection();

registerProcessHandlers(client);

if(!process.env.SHARDING_MANAGER) {
    prepareDb();
}

await loadCommands(client);
await loadComponents(client);
await loadEvents(client);

await client.login(process.env.DISCORD_TOKEN);
