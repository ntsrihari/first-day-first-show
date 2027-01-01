import type { Film } from '../types';
export type Rng = () => number;
export const rng = (seed: number): Rng => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const mix = <T,>(list: readonly T[], r: Rng = Math.random): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const pick = <T,>(a: readonly T[], r: Rng = Math.random) => a[Math.floor(r() * a.length)];
/** Money is kept in lakhs. */
export const cash = (l: number) => (l >= 100 ? `₹${(l / 100).toFixed(2)} crore` : `₹${Math.round(l)} lakh`);
export const filmName = (f: Pick<Film, 't' | 'y'>) => (/\(\d{4}\)$/.test(f.t) ? f.t : `${f.t} (${f.y})`);
export const dayNumber = (n = new Date()) => Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5);
export const isoDay = (n = new Date()) => n.toLocaleDateString('en-CA');
/** Three hits in a row double the pay, six triple it, ten pay five times. */
export const multiplier = (streak: number) => (streak >= 10 ? 5 : streak >= 6 ? 3 : streak >= 3 ? 2 : 1);
