import { ArcadeRun, el } from './ArcadeRun';
import { heat, shake, shout } from '../core/fx';
import { sfx } from '../core/sound';

export interface Panel { x: number; w: number }
export type Landing = { kind: 'perfect'; panel: Panel } | { kind: 'cut'; panel: Panel; offcut: Panel; near: boolean } | { kind: 'miss' };
/** Where a dropped panel lands. Three perfect drops in a row start widening the cut-out again. */
export function land(top: Panel, moving: Panel, perfects: number): Landing {
  const off = moving.x - top.x;
  if (Math.abs(off) < 5) { const w = Math.min(200, top.w + (perfects + 1 >= 3 ? 10 : 0)); return { kind: 'perfect', panel: { x: Math.max(0, top.x - (w - top.w) / 2), w } }; }
  const a = Math.max(moving.x, top.x), b = Math.min(moving.x + moving.w, top.x + top.w);
  if (b - a <= 3) return { kind: 'miss' };
  return { kind: 'cut', panel: { x: a, w: b - a }, offcut: off > 0 ? { x: b, w: moving.x + moving.w - b } : { x: moving.x, w: a - moving.x }, near: Math.abs(off) < 10 };
}
const W = 360, H = 480, BH = 30, COLOURS = ['#ffc81a', '#c4162b', '#ffffff', '#0c8a4b', '#ff8fb3', '#2f6bff'];

export function tower(run: ArcadeRun) {
  const { stage, clock } = run, cv = el('canvas'), g = cv.getContext('2d')!;
  cv.width = W * 2; cv.height = H * 2; g.scale(2, 2); stage.replaceChildren(cv);
  const stack: Panel[] = [{ x: 80, w: 200 }], bits: (Panel & { n: number; y: number; v: number })[] = [];
  let cur: (Panel & { d: number; v: number }) | null = null, cam = 0, milk = 0, perfects = 0, dead = false, headY = -200;
  const top = () => stack[stack.length - 1], floors = (n: number) => `${n} floor${n === 1 ? '' : 's'}`;
  const fresh = () => { const w = top().w, left = Math.random() < 0.5; cur = { w, x: left ? -w : W, d: left ? 1 : -1, v: 0.13 + Math.min(0.24, stack.length * 0.0062) }; };
  run.time = 0; run.info = floors(0); run.say('Tap to drop. Build the biggest cut-out in Tamil Nadu!'); fresh();
  const dropIt = () => {
    if (clock.paused || !cur || dead) return;
    const n = stack.length, l = land(top(), cur, perfects), base = 8 + n * 1.5;
    if (l.kind === 'miss') {
      bits.push({ x: cur.x, w: cur.w, n, y: 0, v: 0 }); cur = null; dead = true; sfx.miss(); shake(); shout('Poche!');
      clock.after(1900, () => run.over(`${floors(stack.length - 1)} high!`, 'Three perfect drops in a row pour the milk and widen the cut-out.'));
      return;
    }
    stack.push(l.panel);
    run.moves.push(['tower', l.kind, l.kind === 'perfect', 0]);
    if (l.kind === 'perfect') {
      perfects++; milk = 1; const m = Math.min(5, 1 + perfects), got = run.earn(base * m);
      sfx.hit(perfects + 2); if (perfects % 3 === 0) sfx.whistle();
      shout(perfects >= 5 ? 'தலைவா!' : perfects >= 3 ? 'பால் அபிஷேகம்!' : 'Perfect!'); run.say(`Perfect ×${m}: +${got}${perfects >= 3 ? ', and the cut-out grows back' : ''}`);
    } else { perfects = 0; bits.push({ ...l.offcut, n, y: 0, v: 0 }); const got = run.earn(base); sfx.hit(1); run.say(l.near ? `So close to perfect! +${got}` : `+${got}`); }
    run.n = stack.length - 1; run.status(floors(run.n)); const h = Math.max(perfects * 2, Math.floor(run.n / 6)); heat(h >= 9 ? 5 : h >= 6 ? 3 : h >= 3 ? 2 : 1); fresh();
  };
  stage.onpointerdown = dropIt; run.key = dropIt;
  const panel = (x: number, y: number, w: number, n: number) => {
    g.fillStyle = COLOURS[n % 6]; g.fillRect(x, y, w, BH - 2); g.fillStyle = '#0003'; g.fillRect(x, y + BH - 7, w, 5);
    g.fillStyle = n % 6 === 2 ? '#c4162b' : '#fff'; for (let i = x + 9; i < x + w - 4; i += 18) { g.beginPath(); g.arc(i, y + 10, 2.6, 0, 7); g.fill(); }
  };
  run.step = dt => {
    if (cur) { cur.x += cur.d * cur.v * dt; if (cur.x > W - cur.w * 0.4) cur.d = -1; if (cur.x < -cur.w * 0.6) cur.d = 1; }
    cam += (Math.max(0, stack.length * BH - 230) - cam) * Math.min(1, dt * 0.006); milk = Math.max(0, milk - dt * 0.0012);
    const Y = (n: number) => H - 50 - n * BH + cam, t = top(), sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#142a78'); sky.addColorStop(1, stack.length > 25 ? '#62105f' : '#3d63d8'); g.clearRect(0, 0, W, H); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff55'; for (let i = 0; i < 26; i++) g.fillRect((i * 53) % W, (i * 97 + cam * 0.3) % H, 2, 2);
    g.fillStyle = '#1b1020'; g.fillRect(0, H - 20 + cam, W, 60); for (let i = 0; i < 15; i++) { g.beginPath(); g.arc(12 + i * 25, H - 24 + cam + Math.sin(clock.t / 130 + i) * 3, 10, 0, 7); g.fill(); }
    stack.forEach((b, n) => panel(b.x, Y(n), b.w, n));
    if (milk > 0) { g.globalAlpha = milk; g.fillStyle = '#fff'; for (let x = t.x + 4; x < t.x + t.w; x += 13) g.fillRect(x, Y(stack.length - 1), 6, (1 - milk) * 90 + 12 + ((x * 7) % 23)); g.globalAlpha = 1; }
    if (cur) panel(cur.x, Y(stack.length), cur.w, stack.length);
    for (const b of bits) { b.v += dt * 0.0016; b.y += b.v * dt; panel(b.x, Y(b.n) + b.y, b.w, b.n); }
    if (!dead) return;
    // the hero's head lands on whatever was built
    headY = Math.min(Y(stack.length - 1) - 62, headY + dt * 0.5);
    g.save(); g.translate(t.x + t.w / 2 - 50, headY - 20); g.fillStyle = '#c98a5a'; g.beginPath(); g.arc(50, 46, 34, 0, 7); g.fill();
    g.fillStyle = '#1b1020'; g.beginPath(); g.moveTo(14, 42); g.quadraticCurveTo(18, 2, 52, 4); g.quadraticCurveTo(88, 2, 86, 42); g.quadraticCurveTo(66, 20, 14, 42); g.fill();
    g.fillRect(20, 40, 26, 13); g.fillRect(54, 40, 26, 13); g.fillRect(44, 43, 12, 4); g.fillRect(34, 62, 32, 6);
    g.strokeStyle = '#ffc81a'; g.lineWidth = 8; g.beginPath(); g.arc(50, 70, 26, 0.1, 3.04); g.stroke(); g.restore();
  };
}
