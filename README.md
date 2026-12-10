# 👑 MEME ROYALE

> **Create memes. Destroy egos. Become the Meme King.**

MEME ROYALE is a real-time multiplayer meme battle. Players join a room from their phones (room code or QR), get the same painfully relatable developer challenge, build a meme from original templates before the timer runs out, vote anonymously for the funniest one, and climb a live leaderboard until one player is crowned **MEME ROYALE CHAMPION**.

Built for a Supabase hackathon: **Supabase Anonymous Auth + Postgres (RLS + RPC functions) + Realtime** do all the backend work. There is no other server.

---

## Features

- **Instant entry:** anonymous Supabase sessions. No email, no password. Refreshing the page keeps your seat.
- **Rooms:** 6-character codes, QR invites, host controls, 2–20 players, case-insensitive unique nicknames.
- **Live lobby:** players appear in real time, with Presence showing who is online.
- **Meme studio:** 8 original SVG templates, top/bottom captions (100 chars max), live preview, auto-save of drafts, last-second auto-submit, and edits allowed until voting starts.
- **Shared timers:** deadlines are stored in Postgres and corrected for each browser's clock skew.
- **Anonymous voting:** authors stay hidden, cards are shuffled per player, one vote per round, no self-votes.
- **Results:** podium, winner glow, confetti, and points calculated server-side exactly once per round.
- **Final leaderboard:** champion, podium, stats, achievements (MEME LORD, COMEDY LEGEND, CHAOS MASTER, BUG DESTROYER, DEPLOY SURVIVOR, PROFESSIONAL TROLL), play again, share.
- **Projector mode** (`/room/CODE/screen`): a big-screen view for the event, with a small host control strip.
- **PNG export** of any meme (Canvas, entirely in the browser).

## Tech stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, React Router, lucide-react, sonner, canvas-confetti, qrcode.react |
| Backend | Supabase Postgres, Row Level Security, SECURITY DEFINER RPC functions |
| Auth | Supabase Anonymous Sign-Ins |
| Realtime | Supabase Realtime: Postgres Changes (filtered by room) + Presence |

---

## Setup (step by step)

### 1. Install

```bash
git clone https://github.com/Maxi70/MemeRoyale.git
cd MemeRoyale
npm install
```

Requires Node.js 20 or newer.

### 2. Create a Supabase project

1. Go to <https://supabase.com/dashboard> and click **New project**.
2. Choose a name, a database password and a region close to your players. Wait for it to finish provisioning.

### 3. Enable anonymous sign-ins

**Authentication → Sign In / Providers → Anonymous Sign-Ins → Enable → Save.**

> At an event, many phones share the same Wi-Fi IP. Supabase limits anonymous sign-ins per IP per hour. Before the demo, raise it in **Authentication → Rate Limits** ("Anonymous users" / sign-ups per hour).

### 4. Run the SQL migration

1. Open **SQL Editor → New query**.
2. Paste the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) and click **Run**.

It creates:

- **Tables:** `challenges` (28 seeded prompts), `rooms`, `room_players`, `rounds`, `memes`, `votes`, plus constraints and indexes.
- **RLS:** room members can read their own room. Memes and votes from other players are only readable after a round reaches *results*. Clients have **no** insert/update/delete privileges.
- **RPC functions:** `create_room`, `join_room`, `leave_room`, `peek_room`, `start_game`, `submit_meme`, `start_voting`, `get_voting_memes`, `cast_vote`, `finish_round`, `start_next_round`, `reset_room`, `server_now`, `public_stats`.
- **Realtime:** adds `rooms`, `room_players`, `rounds`, `memes`, `votes` to the `supabase_realtime` publication.

> The migration is meant to run **once** on a fresh project. If you run it again you get "relation already exists". That is harmless: nothing is modified.

**Check:** in **Database → Publications → supabase_realtime**, the five tables above should be enabled. If one is missing, run:

```sql
alter publication supabase_realtime add table public.rooms, public.room_players, public.rounds, public.memes, public.votes;
```

### 5. Environment variables

In **Project Settings → API Keys**, copy the **Project URL** and the **Publishable key** (`sb_publishable_…`). The legacy `anon` key also works.

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

> ⚠️ Never put the **secret** / **service_role** key in the frontend. The publishable key is safe in the browser because every table is protected by RLS and every write goes through validated functions.

### 6. Run

```bash
npm run dev          # http://localhost:5173
npm run dev:lan      # also exposes the app on your LAN, so phones on the same Wi-Fi can join
```

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`, `npm run preview`.

### 7. Deploy (Vercel)

1. Import the GitHub repo in Vercel. It detects Vite automatically: build `npm run build`, output `dist`.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Settings → Environment Variables**.
3. Deploy. `vercel.json` already rewrites every route to `index.html`, so `/join/CODE` and `/room/CODE` links work. (`public/_redirects` does the same on Netlify.)

QR codes use `window.location.origin`, so they point at whatever domain the host opened.

---

## Testing multiplayer

1. Open the app in **browser A** (normal window). Enter a nickname and click **Create a game**.
2. Open **browser B** (incognito, or another browser, so it gets a different anonymous user). Click **Join a game**, enter another nickname and the code, or scan the QR with a phone.
3. Both lobbies update instantly. In A (host), click **Start game**.
4. Both browsers show the same challenge and countdown. Create and submit a meme in each one. The "memes submitted" counter updates live.
5. When everyone has submitted, or the timer expires, voting opens automatically. Your own meme is marked and cannot be selected.
6. Vote in both browsers. Results appear automatically: the winner gets confetti, and each player gets +100 per vote and +25 per meme.
7. Host clicks **Next round**, and so on. After the last round, the final leaderboard appears.
8. Refresh any tab mid-game: you return to the same state with the same identity, memes and votes.
9. Host only: open **Projector mode** in a new tab for the big screen.

### Security checks you can try

With the publishable key and a player's access token, the REST API rejects direct writes. For example, `PATCH /rest/v1/room_players` returns *permission denied*. Calling `cast_vote` on your own meme fails with "You cannot vote for your own meme", and a second vote fails with "You already voted this round". A trigger also blocks score changes from any client role, even if a future grant or policy accidentally allowed updates.

## How it works

```
LOBBY → START GAME → [CREATING → VOTING → RESULTS] × N rounds → FINISHED (→ PLAY AGAIN → LOBBY)
```

- **State machine in Postgres.** Every transition is a function that locks the room/round row (`SELECT … FOR UPDATE`), validates the caller and the phase, then updates the state atomically. Repeated calls are idempotent, so if two clients close the same round, points are still awarded once (`points_awarded` flag inside the lock).
- **Who advances the game?** The host's browser calls `start_voting` / `finish_round` when the deadline passes or when everyone is done. If the host's tab disappears, any player can trigger the transition a few seconds after the deadline, and the server allows non-hosts **only** after the deadline.
- **Hidden authors.** During voting, memes come from `get_voting_memes()`, which never returns `user_id`. RLS hides other players' rows in `memes` and `votes` until the round's phase is `results`. Vote totals are computed by `finish_round`.
- **Sync strategy.** One Realtime channel per room (Postgres Changes filtered by `room_id`, plus Presence). The database is the source of truth: full reload on (re)subscribe, on tab focus, and on a safety poll. A merge step prevents out-of-order events from moving the UI backwards.

## Project structure

```
src/
  components/{common,layout,game,meme,leaderboard}/
  pages/        HomePage, RoomPage, LobbyPage, GamePage, VotingPage, ResultsPage, LeaderboardPage, ScreenPage
  hooks/        useAuth, useRoom, useRealtime, useGame (+ auto-advance), useCountdown, usePhaseToasts
  services/     roomService, gameService, memeService, voteService, rpc (error mapping)
  lib/          supabase, constants, time (server clock), merge, memeExport, achievements, utils
  data/         templates, challenges (landing samples), messages
  types/        database, game
public/meme-templates/   8 original SVG templates
supabase/migrations/001_initial_schema.sql
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Connect Supabase" screen | `.env.local` is missing or wrong. Restart `npm run dev` after editing it. |
| "Anonymous sign-ins are disabled" | Enable them (step 3). |
| "The database is not set up yet" | Run the migration (step 4). |
| Lobby doesn't update until refresh / badge says *Reconnecting* | Check the Realtime publication (step 4). The app still resyncs on its own every 30 seconds. |
| Phones can't open `localhost` | Use `npm run dev:lan` and the LAN URL, or deploy to Vercel. |
| Many players can't sign in at the venue | Raise the anonymous sign-in rate limit (step 3). |
