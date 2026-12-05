# discord-bot

One Discord bot that covers the stuff servers usually need five bots for: moderation, leveling, an economy, tickets, music, games and a web panel to manage it all. You host it yourself, everything is stored in a single SQLite file, and nothing is locked behind a premium tier.

Built with [discord.js](https://discord.js.org) v14 and TypeScript.

## What it does

89 slash commands plus 3 right-click actions (make a quote, report a message, translate). Every command also works with a text prefix if you turn one on.

- **Moderation**: ban, temp ban, kick, timeout, warn and purge with filters. Warnings escalate on their own, and every action gets a numbered case. Also mod notes, lockdowns, mass bans and ban appeals.
- **Protection**: automod for invites, spam, scam links, caps, zalgo and copy-paste floods, plus anti-raid, a minimum account age, verification and nickname cleanup
- **Leveling**: XP for chatting and voice time, rank cards, all-time/weekly/monthly leaderboards, role rewards, XP multipliers and double XP events
- **Economy**: wallet and bank, daily rewards, jobs, a shop with items and roles, a weekly lottery, and blackjack, slots, roulette, dice, crash, mines and more
- **Community**: tickets, modmail, giveaways, suggestions, starboard, role panels, reaction roles, birthdays, invite tracking, booster roles, tags and AFK
- **Fun**: Connect 4, Wordle, hangman, battleship, memory, minesweeper, tic-tac-toe, type racing, trivia, pets, marriages, party games and text toys
- **Utility**: reminders, todo lists, weather, translate, unit and currency conversion, lookups (GitHub, npm, Wikipedia, anime, Steam and more), QR codes, snipe and server stats
- **Server tools**: welcome and goodbye messages with image cards, server and mod logs, scheduled announcements, YouTube/Twitch/Reddit/free games feeds, temp voice channels, stat channels and auto-delete channels
- **Music**: play, queue, skip, loop, shuffle and volume through a Lavalink node
- **Panel**: a small web panel to change each server's settings and see its leaderboard

## Requirements

- Node.js 20.11 or newer
- A Discord application with a bot user ([Developer Portal](https://discord.com/developers/applications))
- Java 17+ only if you want music

## Setup

1. Clone the repo and install dependencies

   ```bash
   git clone https://github.com/x7/discord-bot.git
   cd discord-bot
   npm install
   ```

2. Copy `.env.example` to `.env` and fill it in

   ```bash
   cp .env.example .env
   ```

   | Variable        | Where to find it                                                        |
   | --------------- | ----------------------------------------------------------------------- |
   | `DISCORD_TOKEN` | Developer Portal → your app → **Bot** → Reset Token                     |
   | `CLIENT_ID`     | Developer Portal → your app → **General Information** → Application ID  |
   | `DATABASE_PATH` | Optional, where the SQLite file goes. Defaults to `data/bot.db`          |

   The rest of `.env.example` is optional and explained inside the file.

3. Turn on all three privileged intents under Developer Portal → your app → **Bot** → Privileged Gateway Intents: **Presence**, **Server Members** and **Message Content**. The bot won't log in without them.

4. Invite the bot to your server

   Developer Portal → your app → **OAuth2** → URL Generator, tick `bot` and `applications.commands`, then open the generated link.

5. Register the slash commands and start the bot

   ```bash
   npm run deploy
   npm run dev
   ```

   Commands are registered globally, so new or changed ones can take a few minutes to show up.

6. Run `/config` in your server to set things up, and `/setup` for the deeper stuff.

## Panel

The `web/` folder is a small Next.js panel for your bot. Pick a server to change its channels, leveling, automod, messages and commands, or to see its leaderboard. It reads the same `.env` and database as the bot, so run it on the same machine.

```bash
cd web
npm install
npm run build
npm start
```

Open http://localhost:3000 and sign in with `admin` / `admin`. A banner reminds you to change the password until you do. Locked out? `npm run panel:reset` puts the login back to `admin` / `admin`.

## Music

Music runs through [Lavalink](https://lavalink.dev). Download `Lavalink.jar` from its releases page into `lavalink/`, set `LAVALINK_PASSWORD` in `.env`, then run `npm run lavalink` next to the bot. Leave `LAVALINK_HOST` empty to turn music off.

SoundCloud search is currently broken on SoundCloud's side, so searches go to YouTube when `YOUTUBE_ENABLED=true`. That uses the community YouTube plugin, which Lavalink downloads on first start. Playing from YouTube is against YouTube's terms, so it's off by default and up to you.

## Docker

```bash
docker compose up -d
```

Starts the bot and Lavalink together. The database lives in `./data`. Run `npm run deploy` once from your machine first.

## Sharding

Under ~2,000 servers you don't need it. Past that, build and run `npm run start:sharded`. `SHARDS` in `.env` sets the count, empty means Discord picks.

## Scripts

| Command                   | What it does                                             |
| ------------------------- | -------------------------------------------------------- |
| `npm run dev`             | Runs the bot and restarts on file changes                |
| `npm run deploy`          | Registers slash commands with Discord                    |
| `npm run build`           | Compiles TypeScript to `dist/`                           |
| `npm start`               | Runs the compiled bot from `dist/`                       |
| `npm run start:sharded`   | Runs the compiled bot with sharding                      |
| `npm run lavalink`        | Starts the music server                                  |
| `npm run typecheck`       | Checks types without building                            |
| `npm run panel:reset`     | Resets the panel login to admin / admin                  |
| `npm run export:commands` | Refreshes the command list the panel uses                |
| `npm run db:generate`     | Creates a migration after you change `src/db/schema.ts`  |

## Adding a command

Create a file anywhere inside `src/commands/`. The folder name becomes its category, and it gets picked up automatically:

```ts
import { SlashCommandBuilder } from "discord.js";
import { defineCommand } from "../../types.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("hello")
        .setDescription("Says hello"),
    cooldown: 5,

    async execute(interaction) {
        await interaction.reply("Hello!");
    }
});
```

Run `npm run deploy` after adding or changing a command so Discord picks it up. Buttons, select menus and modals go in `src/components/`, events in `src/events/`.

## Database

SQLite through Drizzle. The file is created on first start, migrations run automatically, and a backup is made every day (the last 7 are kept in `data/backups`). After changing `src/db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.
