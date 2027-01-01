import { beforeEach, describe, expect, it } from 'vitest';
import { land } from '../src/arcade/tower';
import { plain } from '../src/arcade/drop';
import { Content, loadContent } from '../src/content/content';
import { GameClock } from '../src/core/clock';
import { settle } from '../src/core/progress';
import { store } from '../src/core/store';
import { playable } from '../src/quiz/modes';
import type { Result } from '../src/types';
import { content, fakeStorage, films, memes } from './helpers';

beforeEach(() => { fakeStorage(); });
describe('clock', () => {
  it('runs jobs in order, and not while paused', () => { const c = new GameClock(), seen: number[] = []; c.after(200, () => seen.push(2)); c.after(100, () => seen.push(1)); c.paused = true; c.tick(500); expect(seen).toEqual([]); c.paused = false; c.tick(500); expect(seen).toEqual([1, 2]); });
  it('a job can clear the rest', () => { const c = new GameClock(), seen: number[] = []; c.after(1, () => { seen.push(1); c.clear(); }); c.after(2, () => seen.push(2)); c.tick(50); expect(seen).toEqual([1]); });
});
describe('tower', () => {
  const top = { x: 80, w: 200 };
  it('cuts the overhang', () => { expect(land(top, { x: 110, w: 200 }, 0)).toMatchObject({ kind: 'cut', panel: { x: 110, w: 170 }, offcut: { x: 280, w: 30 } }); expect(land(top, { x: 50, w: 200 }, 0)).toMatchObject({ kind: 'cut', panel: { x: 80, w: 170 }, offcut: { x: 50, w: 30 } }); });
  it('is forgiving when almost exact, and grows back on the third', () => { expect(land({ x: 100, w: 100 }, { x: 103, w: 100 }, 0)).toEqual({ kind: 'perfect', panel: { x: 100, w: 100 } }); expect(land({ x: 100, w: 100 }, { x: 103, w: 100 }, 2)).toEqual({ kind: 'perfect', panel: { x: 95, w: 110 } }); });
  it('misses', () => { expect(land(top, { x: 300, w: 200 }, 0).kind).toBe('miss'); });
});
describe('content', () => {
  it('hides expired memes', () => { expect(new Content([], memes, [], '2030-01-01').trends().every(m => m.until === null)).toBe(true); });
  it('hides meme games that have nothing to play', () => { expect(playable(new Content(films, memes.slice(0, 2)))).not.toContain('drop'); expect(playable(content())).toContain('drop'); });
  it('every line can be caught: no word is empty once cleaned', () => { for (const l of content().lines()) for (const w of l.say) expect(plain(w)).not.toBe(''); });
});
describe('progress', () => {
  it('banks money, streak and daily score', () => { const r: Result = { mode: 'mix', won: true, moves: [], pot: 400, keep: 400, daily: true, log: [], times: [], marks: [] }; expect(settle(r).line).toMatch(/Promoted/); expect(store.get('total', 0)).toBe(400); expect(store.get('days', { n: 0 }).n).toBe(1); settle({ ...r, keep: 900 }); expect(store.get('days', { n: 0 }).n).toBe(1); });
});
describe('loading', () => {
  const films5 = films.slice(0, 5), pack = (version: number, n = 5) => ({ version, films: films5.slice(0, n), memes: [], songs: [] });
  it('asks for everything once, then only for changes', async () => { const asked: number[] = [], shown: number[] = []; const ask = (v: number) => async (w: number) => { asked.push(w); return w === v ? { version: v } : pack(v); }; await loadContent(c => shown.push(c.films.length), ask(7)); await loadContent(c => shown.push(c.films.length), ask(7)); expect(asked).toEqual([0, 7]); expect(shown).toEqual([5, 5]); });
  it('shows the saved copy first, then the new one', async () => { await loadContent(() => {}, async () => pack(1, 3)); const shown: number[] = []; await loadContent(c => shown.push(c.films.length), async () => pack(2, 5)); expect(shown).toEqual([3, 5]); });
  it('plays on without the database once it has a copy, and fails only when it has none', async () => { const down = async () => { throw new Error('down'); }; await expect(loadContent(() => {}, down)).rejects.toThrow(); await loadContent(() => {}, async () => pack(1)); let n = 0; await loadContent(c => { n = c.films.length; }, down); expect(n).toBe(5); });
  it("keeps today's show the same when something is approved today", () => { const f = films.slice(0, 40).map((x, i) => ({ ...x, on: i < 35 ? 9 : 10 })); expect(new Content(f).settled(10).pool()).toHaveLength(35); expect(new Content(f).settled(11).pool()).toHaveLength(40); expect(new Content(f.slice(0, 20)).settled(10).pool()).toHaveLength(20); });
});
