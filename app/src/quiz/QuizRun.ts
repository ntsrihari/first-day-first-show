import type { Film, Meme, Move, QuizMode, Result } from '../types';
import { GameClock } from '../core/clock';
import { Observable } from '../core/emitter';
import { dayNumber, multiplier, rng, type Rng } from '../core/util';
import { make, type Question } from './makers';

/** Speed pays: ×3 within 2 seconds of the clock starting, sliding to ×1 at 10 seconds. */
export const speed = (sec: number) => Math.round(Math.max(1, Math.min(3, 3 - (sec - 2) * 0.25)) * 100) / 100;
export type QuizEvent =
  | { type: 'hit'; i: number; gain: number; sec: number; streak: number; raised: boolean }
  | { type: 'miss'; late: boolean }
  | { type: 'interval' }
  | { type: 'over'; result: Result };
const BLAST = 60000;

/** All the rules of a quiz game, with no screen attached. */
export class QuizRun extends Observable {
  clock = new GameClock(() => this.tick());
  phase: 'ask' | 'reveal' | 'interval' | 'over' = 'ask';
  q!: Question;
  i = 0; pot = 0; lives = 3; streak = 0; mult = 1; show = 1;
  picked = -1;
  message = '';
  readonly blast: boolean;
  private startsAt = 0;
  private limit = 0;
  private endsAt = BLAST;
  private used = new Set<string>();
  private r: Rng;
  private log: Result['log'] = [];
  private times: number[] = [];
  private marks: string[] = [];
  private moves: Move[] = [];
  constructor(readonly mode: QuizMode, private pool: Film[], private memes: Meme[], private emit: (e: QuizEvent) => void, seed?: number) {
    super();
    this.blast = mode === 'blast';
    this.r = rng(seed ?? (mode === 'daily' ? dayNumber() * 7919 + 13 : Date.now()));
    this.ask();
  }
  get hits() { return this.log.filter(x => x.ok).length; }
  get played() { return this.log.length > 0; }
  /** Seconds since the clock started, after the reading pause. */
  get sec() { return Math.max(0, (this.clock.t - this.startsAt) / 1000); }
  get reading() { return this.clock.t < this.startsAt; }
  /** Share of the time left, 1 to 0. */
  get left() { return Math.max(0, this.blast ? (this.endsAt - this.clock.t) / BLAST : 1 - (this.sec * 1000) / this.limit); }
  offer(mult = this.mult) { return Math.round(this.q.base * speed(this.sec) * mult * this.show); }

  private ask() {
    const q = make({ pool: this.pool, memes: this.memes, used: this.used, r: this.r }, this.i, this.mode);
    if (!q) return this.end(true);
    this.q = q; this.picked = -1; this.message = ''; this.phase = 'ask';
    this.limit = Math.max(6000, q.time * 1000 * (1 - 0.13 * (this.show - 1)));
    // the whole question is up before the clock starts, and longer ones get longer to read
    const words = [q.ask, ...q.lines.map(l => l.text), ...q.opts.map(o => o.t)].join(' ').split(/\s+/).length;
    this.startsAt = this.clock.t + (this.blast ? 0 : Math.min(9000, 700 + words * 130));
    this.changed();
  }
  private tick() {
    if (this.phase !== 'ask' || this.left > 0) return;
    if (this.blast) this.end(true); else this.answer(-1);
  }
  answer(i: number) {
    if (this.phase !== 'ask' || this.clock.paused) return;
    const sec = this.sec, ok = i >= 0 && this.q.opts[i]?.id === this.q.ans;
    this.phase = 'reveal'; this.picked = i; this.log.push({ f: this.q.f, ok }); this.marks.push(ok ? '🟩' : '🟥');
    this.moves.push([this.q.f.id, this.q.kind, ok, sec]);
    let wait: number;
    if (ok) {
      const was = this.mult;
      this.mult = multiplier(++this.streak);
      const gain = this.offer(), raised = this.mult > was;
      this.pot += gain; this.times.push(sec);
      this.message = `hit:${gain}`;
      wait = this.blast ? 450 : raised ? 1000 : 800;
      this.emit({ type: 'hit', i, gain, sec, streak: this.streak, raised });
    } else {
      this.streak = 0; this.mult = 1;
      if (this.blast) this.endsAt -= 3000; else this.lives--;
      wait = this.blast ? 800 : 1500;
      this.emit({ type: 'miss', late: i < 0 });
    }
    this.i++;
    if (this.blast) this.endsAt += wait;
    this.changed();
    this.clock.after(wait, () => {
      if (this.lives <= 0) this.end(false);
      else if (this.i % 8 === 0 && !this.blast) { this.phase = 'interval'; this.emit({ type: 'interval' }); this.changed(); }
      else this.ask();
    });
  }
  /** At the interval: risk it on a faster show that pays more. */
  next() { if (this.phase !== 'interval') return; this.show++; if (this.lives < 3) this.lives++; this.marks.push('\n'); this.ask(); }
  bank() { if (this.phase === 'interval') this.end(true); }
  /** What leaving now would pay. Mid-show it is a quarter, like losing all reels. */
  get takeHome() { return this.phase === 'interval' ? this.pot : Math.round(this.pot / 4); }
  leave() { if (this.phase !== 'over') { const banked = this.phase === 'interval'; this.end(banked, !banked); } }
  private end(won: boolean, left = false) {
    if (this.phase === 'over') return;
    this.phase = 'over'; this.clock.clear();
    this.emit({ type: 'over', result: { mode: this.mode, won, left, moves: this.moves, pot: this.pot, keep: won ? this.pot : Math.round(this.pot / 4), daily: this.mode === 'daily', log: this.log, times: this.times, marks: this.marks, title: this.blast ? `${this.hits} hits!` : undefined } });
    this.changed();
  }
}
