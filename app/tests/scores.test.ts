import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { arcadeMult } from '../src/arcade/ArcadeRun';
import { FARE, songPay } from '../src/arcade/auto';
import { rng } from '../src/core/util';
import { KINDS } from '../src/quiz/modes';
import { QuizRun } from '../src/quiz/QuizRun';
import type { Move, QuizMode, Result } from '../src/types';
import { content } from './helpers';

/** Plays random games. With FIXTURE set, saves them so db/test.sh can check that the database scores them the same. */
it('every game hands over the moves behind its score', () => {
  const c = content(), pool = c.pool(), memes = c.trends(), out: { mode: string; score: number; pot: number; how: string; moves: Move[] }[] = [];
  for (const mode of Object.keys(KINDS) as QuizMode[]) for (let seed = 0; seed < 30; seed++) {
    let res: Result | undefined; const r = rng(seed * 31 + 7), run = new QuizRun(mode, pool, memes, e => { if (e.type === 'over') res = e.result; }, seed), skill = 0.7 + r() * 0.3;
    for (let g = 0; !res && g < 400; g++) {
      if (run.phase === 'interval') { if (r() < 0.4) run.bank(); else run.next(); continue; }
      if (run.phase === 'ask') { for (let t = r() * 9000; t > 0 && run.phase === 'ask'; t -= 16.7) run.clock.tick(16.7); const ok = run.q.opts.findIndex(o => o.id === run.q.ans); run.answer(r() < skill ? ok : (ok + 1) % 4); if (r() < 0.01) run.leave(); }
      else run.clock.tick(100);
    }
    if (!res) { run.leave(); }
    const x = res!; expect(x.moves.length).toBe(x.log.length);
    out.push({ mode, score: x.keep, pot: x.pot, how: x.left ? 'left' : x.won ? 'won' : 'lost', moves: x.moves });
  }
  const r = rng(5); // the tower's pay rule, as written in tower.ts
  for (let k = 0; k < 30; k++) { let p = 0, pot = 0; const moves: Move[] = []; for (let n = 1; n <= 5 + r() * 40; n++) { const ok = r() < 0.5; p = ok ? p + 1 : 0; pot += Math.round((8 + n * 1.5) * (ok ? Math.min(5, 1 + p) : 1)); moves.push(['tower', ok ? 'perfect' : 'cut', ok, 0]); } out.push({ mode: 'tower', score: pot, pot, how: 'won', moves }); }
  for (let k = 0; k < 30; k++) { let st = 0, pot = 0, miss = 0; const moves: Move[] = []; for (let n = 1; miss < 3; n++) { const ok = r() < 0.85, left = r(); if (ok) { st++; pot += Math.round((10 + n * 2) * (1 + left) * arcadeMult(st) * (left < 0.18 ? 1.5 : 1)); } else { st = 0; miss++; } moves.push(['rush-bus', 'rush', ok, 2]); } out.push({ mode: 'rush', score: pot, pot, how: 'won', moves }); }
  for (let k = 0; k < 40; k++) { let st = 0, pot = 0, miss = 0, hits = 0, fares = 0; const moves: Move[] = []; while (miss < 3 && hits < 150) { const x = r(); if (x < 0.8) { const h = (1 + Math.floor(r() * 3)) as 1 | 2 | 3, deep = r() < 0.4; pot += songPay(h, deep, ++st); hits++; moves.push(['S-x-2001', (deep ? 'd' : 's') + h, true, 2.5]); if (hits >= (fares + 1) * 2 && r() < 0.5) { fares++; pot += FARE; moves.push(['fare', 'fare', true, 0]); } } else if (x < 0.93) { st = 0; moves.push(['S-x-2001', 'wrong', false, 1]); } else { st = 0; miss++; moves.push(['left', 'left', false, 0]); } } out.push({ mode: 'auto', score: pot, pot, how: 'won', moves }); }
  if (process.env.FIXTURE) writeFileSync(process.env.FIXTURE, out.map(x => JSON.stringify(x)).join('\n'));
});
