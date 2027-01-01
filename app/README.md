# First Day First Show: source

React + TypeScript, built with Vite, tested with Vitest and a real browser.

| Folder | What it holds |
|---|---|
| `src/core` | clock, saving, sound, effects, ranks |
| `src/content` | films and memes, and which ones are approved |
| `src/quiz` | question makers, scoring and the rules of a show |
| `src/arcade` | Meme Rush, Dialogue Drop, Cut-out Tower. A new micro-game is one entry in `rush.ts` |
| `src/ui` | screens |
| `src/online` | calls to the database |
| `src/stats` | the owner's admin page: censor board and statistics, served at `admin/` |

Films, memes and songs live in the Supabase database (`../db`), not in the build. `../pipeline/db.mjs` copies them to and from working files. New items wait on the censor board, and approving one puts it in the game without a deploy.

Setup: `npm ci`, then `node ../pipeline/db.mjs pull` for the test data. Then `npm run dev`, `npm run check`, `npm test`.
The site comes from `node ../pipeline/build-public.mjs`, which checks and tests first.
Browser test: serve a build, then `GAME=http://localhost:8140/ node e2e/play.cjs`. `LIVE=1` uses the real approved content.
