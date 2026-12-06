# G-CalBot

A Discord bot and embedded Activity that sends calendar reminders, merges multiple calendars, and lets you share your schedule in chat.

[![CI](https://github.com/Carson-Cheung/G-CalBot/actions/workflows/ci.yml/badge.svg)](https://github.com/Carson-Cheung/G-CalBot/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?logo=typescript&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?logo=discord&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-green?logo=node.js&logoColor=white)

## Overview

G-CalBot links your Discord account to Google Calendar, university feeds such as D2L or Canvas, or any `.ics` feed. It uses each calendar's secret iCal address, so there's no OAuth consent screen and your email is never shown to other members.

It has two parts:

- **Bot**: checks your feeds in the background and sends reminders to your DMs before events start.
- **Activity**: a dashboard that runs inside Discord, where you manage calendars, browse upcoming events and change reminder settings.

## Features

- **Private by default.** Linking commands and the dashboard are visible only to you. Feed URLs and your email are never shared. Event details (titles, locations, descriptions) *are* shown when you use public commands like `/share`.
- **Multiple calendars.** Link up to 10 feeds. Their events are merged and tagged by calendar.
- **Schedule sharing.** `/share` posts your upcoming events in chat with Discord timestamps. Ranges: `tdy`, `tmr`, `3d`, `2w` and so on.
- **Paged views.** Schedules show one day per page, with « ‹ › » buttons and a dropdown to filter by calendar.
- **DM reminders.** Choose exactly how early reminders arrive, from the start time up to 7 days before (`45m`, `2h`, `1d`, ...). Recurring events, exceptions and time zones are supported.
- **Daily digest.** An optional morning summary of your day, sent at a time you choose in your time zone.
- **PostgreSQL or local JSON.** Data is stored in PostgreSQL when `DATABASE_URL` is set, or in a local JSON file when it isn't.
- **User-installable.** Add it to your own account and use it in any server, DM or group chat.
- **No native dependencies.** Deploys to free hosting such as Render, Railway or Fly.io without build tools.

## Commands

| Command | Description | Visibility |
| :--- | :--- | :--- |
| `/view` | Browse the next 7 days, one day per page, one coloured card per calendar | Private |
| `/share [until]` | Post your upcoming schedule (`tdy`, `tmr`, `3d`, `week`, `2w`, ...) | **Public** |
| `/link <url> [name]` | Connect a Google Calendar or `.ics` feed | Private |
| `/guide` | Step-by-step walkthrough for finding your secret iCal address | Private |
| `/calendars list` | List connected calendars | Private |
| `/calendars unlink [calendar]` | Remove one calendar, or all of them | Private |
| `/calendars colour <calendar> <colour>` | Set a calendar's Google colour (shown in schedules, reminders and the dashboard) | Private |
| `/calendars top <calendar>` | Show a calendar's group first | Private |
| `/daily status` | View daily digest status, delivery time and quick toggle/test buttons | Private |
| `/daily time <time>` | Set the daily digest time (`HH:MM`, also turns it on) | Private |
| `/daily toggle <enabled>` | Turn the daily digest on or off | Private |
| `/daily test` | Send today's daily digest DM now | Private |
| `/settings view` | View your reminder lead time, time zone and daily digest summary | Private |
| `/settings reminder <before>` | Set the reminder lead time (`45m`, `2h`, `1d`, up to 7 days) | Private |
| `/settings timezone <zone>` | Set your time zone (used by reminders, `/daily`, `/view` and `/share`) | Private |
| `/settings test` | Send a test reminder DM | Private |
| `/settings deletedata` | Permanently delete everything the bot stores about you | Private |
| `/dashboard` | Launch the Activity dashboard | Private |
| `/help` | List every command and link to Google Calendar | Private |

## Connecting a Google Calendar

1. Open [Google Calendar](https://calendar.google.com).
2. Under **My calendars**, hover over the calendar, click **⋮**, then **Settings and sharing**.
3. Scroll to **Integrate calendar**.
4. Copy the **Secret address in iCal format**, not the public address.
5. In Discord, run `/link url:<secret address> name:Primary`.

You can also paste the address into the dashboard: run `/dashboard` and open the Activity.

## Self-hosting

Requires Node.js 20 or newer.

```bash
git clone https://github.com/Carson-Cheung/G-CalBot.git
cd G-CalBot
npm install
cp .env.example .env   # then fill in your values
```

`.env.example` lists every setting. The required ones are `DISCORD_TOKEN`, `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`. For local dev testing, optionally set `DISCORD_GUILD_ID` to register slash commands to a test server instantly instead of waiting on global propagation (leave it unset in production). In production, also set `SESSION_SECRET` (32+ characters) and `DATABASE_URL`.

```bash
npm run dev         # development, restarts on change
npm run build       # bundle the dashboard and type-check
npm start           # production
npm run deploy      # register slash commands
npm run db:migrate  # check the database and copy local JSON data into PostgreSQL
npm test            # run the unit tests
```

When `DATABASE_URL` is set, the schema is created on startup and any data in `data/database.json` is copied over automatically.

### Docker

With Docker installed, this starts the bot and a local PostgreSQL database:

```bash
cp .env.example .env   # then fill in your values
docker compose up --build
```

The dashboard is served at http://localhost:3000. Database data is kept in the `pgdata` volume between runs.

### Continuous integration

Every push to `main` and every pull request runs [GitHub Actions](.github/workflows/ci.yml). It type-checks the code, builds the dashboard and runs the tests on Node 20 and 24, then checks that the Docker image builds.

## Project structure

```text
public/                  Static files served for the Activity
  index.html
  css/styles.css
  js/app.js              Bundled dashboard (built from src/web)
src/
  index.ts               Startup and shutdown for the bot and the web server
  config.ts              Environment settings and validation
  types.ts               Shared data types
  bot/                   discord.js client, slash commands and handlers
  calendar/
    syncService.ts       iCal fetching (with SSRF protection) and recurrence expansion
    reminderEngine.ts    Reminder and daily digest loop
  db/                    Storage layer (PostgreSQL and local JSON), migrations
  server/                Express app, rate limiting, auth and API routes
  utils/                 Sessions, time zone helpers, activity log
  web/                   React dashboard: components, hooks, API client
```

## Security and privacy

- No Google password or OAuth access is ever requested.
- Calendar feeds are fetched only from public hosts. Private and internal addresses are blocked, including through DNS tricks and redirects. Requests have a size limit and a timeout.
- Dashboard sessions are signed tokens. Discord access tokens never reach the browser.
- API routes are rate limited, and every route checks that you own the data you're reading or changing.
- Feed URLs are stored in your database, or in `data/` locally, which is never committed.
- Users can delete everything stored about them with `/settings deletedata`.

See the [Privacy Policy](https://g-calbot-prod.onrender.com/privacy) and [Terms of Service](https://g-calbot-prod.onrender.com/terms).
