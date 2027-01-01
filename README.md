# First Day First Show

A fast Tamil cinema arcade: meme micro-games, a cut-out tower and film quizzes. Play it at **https://ntsrihari.github.io/first-day-first-show/**

Play before the marquee bulbs go out, build a whistle streak, and at the interval choose to bank your collection or risk it on the next show.

The site is served by GitHub Pages from the root of `main`. It is the compiled output of a React and TypeScript app, and works offline after the first visit: changes made here by hand are overwritten by the next deploy.

Films, memes and songs are not in this repository. The game loads them from a database, so new ones appear without a deploy.

Film facts and story clues are adapted from [Wikipedia](https://en.wikipedia.org/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each film links to its article in the game.

Leaderboard scores and play counts are stored in Supabase under a random number for each browser, with no email or real name.
