import type { Film, Meme, QuizMode, Subject } from '../types';
import { filmName, mix, type Rng } from '../core/util';
import { KINDS, ORDER, type Kind } from './modes';

export interface Option { t: string; id: string; sub?: string; after?: string }
export interface Question { kind: Kind; f: Subject; ask: string; lines: { label?: string; text: string }[]; opts: Option[]; ans: string; time: number; base: number }
type Draft = Omit<Question, 'kind'> | undefined;
interface Source { pool: Film[]; memes: Meme[]; used: Set<string>; r: Rng }

export const crew = (f: Film) => [...new Set([...f.d, ...f.s, ...f.m])];
const stem = (t: string) => t.toLowerCase().split(/[\s:]/)[0];
const subject = (f: Film): Subject => ({ id: f.id, t: filmName(f), film: f, href: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(f.page.replace(/ /g, '_')) });
/** Believable wrong answers: shared people and nearby years first. */
function rivals(f: Film, pool: Film[], r: Rng, bad: (x: Film) => boolean = () => false) {
  const c = crew(f);
  return pool.filter(x => x.id !== f.id && stem(x.t) !== stem(f.t) && !bad(x))
    .map(x => [x, crew(x).filter(p => c.includes(p)).length * 3 - Math.abs(x.y - f.y) * 0.2 + r() * 4] as const)
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
}
const films = (list: Film[], r: Rng): Option[] => mix(list, r).map(x => ({ t: x.t, id: x.id }));

const MAKERS: Record<Kind, (s: Source) => Draft> = {
  plot({ pool, r }) {
    const f = mix(pool, r)[0], w = rivals(f, pool, r);
    if (w.length < 3) return;
    return { f: subject(f), ask: 'Name the film from its story', lines: f.clues.map(text => ({ text })), opts: films([f, ...w], r), ans: f.id, time: 21, base: 14 };
  },
  crew({ pool, r }) {
    const f = mix(pool.filter(x => x.m.length), r)[0];
    if (!f) return;
    const w = rivals(f, pool, r, x => x.d[0] === f.d[0] && x.s.includes(f.s[0]));
    if (w.length < 3) return;
    return { f: subject(f), ask: 'Whose credits are these?', lines: [['Year ', String(f.y)], ['Music ', f.m[0]], ['Director ', f.d[0]], ['Star ', f.s[0]]].map(([label, text]) => ({ label, text })), opts: films([f, ...w], r), ans: f.id, time: 13, base: 10 };
  },
  link({ pool, r }) {
    for (const a of mix(pool, r).slice(0, 12)) for (const b of mix(pool, r)) {
      if (a.id === b.id || stem(a.t) === stem(b.t)) continue;
      const shared = crew(a).filter(p => crew(b).includes(p));
      if (shared.length !== 1) continue;
      const no = mix([...new Set([...rivals(a, pool, r), ...rivals(b, pool, r), ...pool].flatMap(x => x.s.slice(0, 2)))].filter(p => !crew(a).includes(p) && !crew(b).includes(p)).slice(0, 8), r).slice(0, 3);
      if (no.length < 3) continue;
      return { f: subject(a), ask: 'Who connects these two films?', lines: [{ label: '', text: filmName(a) }, { label: '', text: filmName(b) }], opts: mix([shared[0], ...no], r).map(t => ({ t, id: t })), ans: shared[0], time: 11, base: 12 };
    }
  },
  odd({ pool, r }) {
    const by: Record<string, Film[]> = {};
    pool.forEach(f => f.s.slice(0, 3).forEach(p => (by[p] ??= []).push(f)));
    const c = mix(Object.entries(by).filter(e => e[1].length >= 3), r)[0];
    if (!c) return;
    const [star, list] = c, three = mix(list, r).slice(0, 3), o = rivals(three[0], pool, r, x => crew(x).includes(star))[0];
    if (!o) return;
    return { f: subject(o), ask: `Three of these star ${star}. Which one doesn't?`, lines: [], opts: mix([...three, o], r).map(x => ({ t: x.t, id: x.id, sub: String(x.y) })), ans: o.id, time: 10, base: 11 };
  },
  trend({ memes, used, r }) {
    const c = mix(memes.filter(x => !used.has(x.id)), r)[0];
    if (!c) return;
    return { f: { id: c.id, t: c.tag, href: c.src[0] }, ask: c.ask, lines: c.lines.map(text => ({ text })), opts: mix(c.opts, r).map(t => ({ t, id: t })), ans: c.ans, time: 12, base: 13 };
  },
  first({ pool, r }) {
    const s = mix(pool, r)[0], four = [s];
    for (const x of mix(pool.filter(x => x.id !== s.id && Math.abs(x.y - s.y) < 15), r)) if (four.length < 4 && four.every(p => Math.abs(p.y - x.y) >= 2)) four.push(x);
    if (four.length < 4) return;
    const f = [...four].sort((a, b) => a.y - b.y)[0];
    return { f: subject(f), ask: 'Which of these released first?', lines: [], opts: mix(four, r).map(x => ({ t: x.t, id: x.id, after: String(x.y) })), ans: f.id, time: 9, base: 11 };
  },
};
/** The next question for a mode. Early questions use the best known films; the circle widens as the run goes on. */
export function make(s: Source, i: number, mode: QuizMode): Question | undefined {
  const ks = KINDS[mode], memeOnly = ks[0] === 'trend', top = s.pool.slice(0, Math.min(s.pool.length, Math.max(40, 30 + i * 6)));
  for (let k = 0; k < 30; k++) {
    const kind: Kind = k < 5 ? ks[i % ks.length] : k < 15 ? (memeOnly ? ORDER[i % 8] : ks[i % ks.length]) : k < 26 && ks.length === 1 && !memeOnly ? ks[0] : 'crew';
    const q = MAKERS[kind]({ ...s, pool: top });
    if (q && (k > 25 || !s.used.has(q.f.id))) { s.used.add(q.f.id); return { ...q, kind }; }
  }
}
