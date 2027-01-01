import { describe, expect, it } from 'vitest';
import { deal, deepWant, FANS, plainWant, riders, songsOf } from '../src/arcade/auto';
import { Content } from '../src/content/content';
import { albums } from './helpers';

const songs = songsOf(new Content([], [], albums).music()), fans = riders(songs);
describe('Share Auto DJ', () => {
  it('has a passenger for each of the big names', () => { for (const m of ['Ilaiyaraaja', 'Yuvan Shankar Raja', 'Anirudh Ravichander', 'Sai Abhyankkar', 'A. R. Rahman']) expect(fans.map(f => f.m)).toContain(m); expect(FANS.map(f => f.m)).toEqual(expect.arrayContaining([...new Set(albums.map(a => a.m))])); });
  it('never gives one song name to two composers', () => { const by = new Map<string, string>(); for (const s of songs) { const k = s.t.toLowerCase().replace(/[^a-z]/g, ''); expect(by.get(k) ?? s.a.m, s.t).toBe(s.a.m); by.set(k, s.a.m); } });
  it('always deals a song for the passenger about to leave, and something that fits nobody', () => {
    for (let i = 0; i < 3000; i++) {
      const seats = [...fans].sort(() => Math.random() - 0.5).slice(0, 1 + (i % 3)), wants = seats.map(f => (i % 2 ? deepWant(f, songs) : null) ?? plainWant(f)), used = new Set<string>(), hand = deal(songs, wants, i % 40, used);
      expect(hand).toHaveLength(4); expect(new Set(hand.map(s => s.t)).size).toBe(4); expect(hand.some(wants[0].ok), wants[0].text).toBe(true); expect(hand.filter(s => !wants.some(w => w.ok(s))).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('makes deep requests that are true', () => { const seen = new Set<string>(); for (let i = 0; i < 400; i++) for (const f of fans) { const w = deepWant(f, songs); if (!w) continue; seen.add(w.text); const fit = songs.filter(w.ok); expect(fit.length).toBeGreaterThanOrEqual(4); expect(fit.every(s => s.a.m === f.m)).toBe(true); } expect(seen.size).toBeGreaterThan(60); if (process.env.SHOW) console.log([...seen].join('\n')); });
});
