# First Day First Show

A fast Tamil cinema arcade: meme micro-games, a cut-out tower and film quizzes. Play it at **https://ntsrihari.github.io/first-day-first-show/**

Play before the marquee bulbs go out, build a whistle streak, and at the interval choose to bank your collection or risk it on the next show.

## What is where

| Folder | What it holds |
|---|---|
| `app/` | the game and its admin page: React, TypeScript, Vite, Vitest |
| `pipeline/` | the weekly pull from Wikipedia, and the build script |
| `db/` | the database tables, functions and their tests |
| `index.html`, `assets/`, `admin/`, `stats/`, `sw.js` | the built site, which GitHub Pages serves. Do not edit these by hand |

To change the game, edit `app/`, run `node pipeline/build-public.mjs`, then commit and push. See [app/README.md](app/README.md) for setup and [DESIGN.md](DESIGN.md) for the design language.

Films, memes and songs are not in this repository. The game loads them from a database, so new ones appear without a deploy.

Film facts and story clues are adapted from [Wikipedia](https://en.wikipedia.org/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each film links to its article in the game.

Leaderboard scores and play counts are stored in Supabase under a random number for each browser, with no email or real name.
