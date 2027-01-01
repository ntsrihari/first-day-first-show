import type { Album, ArcadeMode, Line, Move, Result, Tier } from '../types';
import { GameClock } from '../core/clock';
import { Observable } from '../core/emitter';
import { paper, heat } from '../core/fx';
import { cash } from '../core/util';

export const TIER: Record<Tier, { name: string; pay: number; colour: string }> = { 1: { name: 'Mass', pay: 15, colour: '#ffe58a' }, 2: { name: 'Deep cut', pay: 50, colour: '#b9ecc3' }, 3: { name: 'Ultra niche', pay: 150, colour: '#ffc2d6' } };
/** Every ninth, sixth and third hit in a row raises the pay. */
export const arcadeMult = (streak: number) => (streak >= 9 ? 5 : streak >= 6 ? 3 : streak >= 3 ? 2 : 1);

/** Shared by all arcade games: money, lives, the clock and the stage. A game is a function that takes one of these. */
export class ArcadeRun extends Observable {
  pot = 0; lives = 3; streak = 0; n = 0; info = ''; command = '';
  /** Time bar, 0 to 1. Read every frame, so it does not redraw the page. */
  time = 1;
  marks: string[] = [];
  /** Every round played, so the leaderboard can work the score out for itself. */
  moves: Move[] = [];
  step: ((dt: number) => void) | null = null;
  /** What the space bar does, in one-button games. */
  key: (() => void) | null = null;
  clock = new GameClock(dt => this.step?.(dt));
  private done = false;
  constructor(readonly mode: ArcadeMode, readonly stage: HTMLElement, readonly lines: Line[], readonly albums: Album[], private onOver: (r: Result) => void) { super(); }
  say(command: string) { this.command = command; this.changed(); }
  status(info: string) { this.info = info; this.changed(); }
  earn(lakh: number, big = false) { const v = Math.round(lakh); this.pot += v; this.changed(); paper(big ? 90 : 24, innerWidth / 2, innerHeight / 2, big ? 1.5 : 1); return cash(v); }
  hit() { this.streak++; heat(arcadeMult(this.streak)); return arcadeMult(this.streak); }
  fail() { this.streak = 0; heat(1); this.lives--; this.changed(); }
  get takeHome() { return this.pot; }
  get played() { return this.pot > 0; }
  over(title: string, note: string, left = false) {
    if (this.done) return;
    this.done = true; this.step = null; this.clock.stop();
    this.onOver({ mode: this.mode, won: true, left, moves: this.moves, pot: this.pot, keep: this.pot, daily: false, log: [], times: [], marks: this.marks, title, note });
  }
  leave() { this.over('You left early', '', true); }
  /** Stops without a result, for when the screen goes away. */
  dispose() { this.done = true; this.step = null; this.clock.stop(); }
}

/* ---- small drawing helpers ---- */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
export function svg(w: number, h: number, inner: string) { const d = el('div'); d.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`; return d; }
/** Places something on the stage. All positions are percentages, so games fit any phone. */
export function put<T extends HTMLElement>(stage: HTMLElement, n: T, x: number, y: number, w?: number) { Object.assign(n.style, { position: 'absolute', left: x + '%', top: y + '%', ...(w ? { width: w + '%' } : {}) }); stage.append(n); return n; }
export function thing(label: string, art: HTMLElement) { const b = el('button', 'obj'); b.setAttribute('aria-label', label); b.append(art); return b; }
