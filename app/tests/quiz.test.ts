import { describe, expect, it } from 'vitest';
import type { QuizMode } from '../src/types';
import { rng } from '../src/core/util';
import { crew, make } from '../src/quiz/makers';
import { KINDS } from '../src/quiz/modes';
import { QuizRun, speed, type QuizEvent } from '../src/quiz/QuizRun';
import { content } from './helpers';

const c = content(), pool = c.pool(), memes = c.trends(), byId = new Map(pool.map(f => [f.id, f]));
describe('questions', () => {
  it.each(Object.keys(KINDS) as QuizMode[])('%s: 4 different options, exactly one right', mode => {
    for (let seed = 0; seed < 25; seed++) {
      const r = rng(seed), used = new Set<string>();
      for (let i = 0; i < 24; i++) {
        const q = make({ pool, memes, used, r }, i, mode)!;
        expect(q.opts.length).toBe(4); expect(new Set(q.opts.map(o => o.t)).size).toBe(4); expect(q.opts.filter(o => o.id === q.ans).length).toBe(1);
        if (q.kind === 'odd') { const star = q.ask.match(/star (.+)\. Which/)![1]; expect(q.opts.filter(o => !crew(byId.get(o.id)!).includes(star)).map(o => o.id)).toEqual([q.ans]); }
        if (q.kind === 'first') expect(Math.min(...q.opts.map(o => byId.get(o.id)!.y))).toBe(byId.get(q.ans)!.y);
      }
    }
  });
});
const start = (mode: QuizMode, seed = 7) => { const events: QuizEvent[] = [], run = new QuizRun(mode, pool, memes, e => events.push(e), seed); return { run, events, right: () => run.q.opts.findIndex(o => o.id === run.q.ans), wait: (ms: number) => { for (let t = 0; t < ms; t += 50) run.clock.tick(50); } }; };
describe('a quiz run', () => {
  it('pays more for faster answers', () => { expect([speed(0), speed(2), speed(5), speed(10), speed(30)]).toEqual([3, 3, 2.25, 1, 1]); });
  it('does not start the clock while the player is reading', () => { const { run, wait } = start('plot'); wait(600); expect(run.reading).toBe(true); expect(run.left).toBe(1); });
  it('stops completely while paused, even for answers', () => { const { run, wait, right } = start('crew'); run.clock.paused = true; wait(60000); run.answer(right()); expect(run.phase).toBe('ask'); expect(run.left).toBe(1); run.clock.paused = false; run.answer(right()); expect(run.phase).toBe('reveal'); });
  it('reaches the interval after 8 hits, then banks everything', () => { const { run, events, right, wait } = start('mix'); for (let i = 0; i < 8; i++) { run.answer(right()); wait(1100); } expect(run.phase).toBe('interval'); const pot = run.pot; run.bank(); const o = events.at(-1)!; expect(o.type === 'over' && [o.result.won, o.result.keep]).toEqual([true, pot]); });
  it('keeps a quarter after three misses', () => { const { run, events, right, wait } = start('mix'); run.answer(right()); wait(1100); const pot = run.pot; for (let i = 0; i < 3; i++) { run.answer((right() + 1) % 4); wait(1600); } const o = events.at(-1)!; expect(o.type === 'over' && [o.result.won, o.result.keep]).toEqual([false, Math.round(pot / 4)]); });
  it('a timeout costs a reel', () => { const { run, wait } = start('first'); wait(25000); expect(run.lives).toBeLessThan(3); });
  it('the blast ends after a minute', () => { const { events, wait } = start('blast'); wait(59000); expect(events.length).toBe(0); wait(1500); expect(events.at(-1)?.type).toBe('over'); });
  it('leaving while an answer is showing ends the run once', () => { const { run, events, right, wait } = start('mix'); run.answer(right()); run.leave(); run.leave(); wait(3000); expect(events.filter(e => e.type === 'over').length).toBe(1); });
  it('gives everyone the same daily show', () => { const a = new QuizRun('daily', pool, memes, () => {}), b = new QuizRun('daily', pool, memes, () => {}); expect(a.q).toEqual(b.q); });
});
