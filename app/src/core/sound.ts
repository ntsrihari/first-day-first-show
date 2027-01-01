import { store } from './store';
/** Everything is synthesised, so there are no samples to load. */
let ac: AudioContext | undefined;
let on = store.get('sound', true);
export const soundOn = () => on;
export function toggleSound() { on = !on; store.set('sound', on); wake(); }
/** Browsers allow sound only after a tap, so every start button calls this. */
export function wake() { if (!ac) { try { ac = new AudioContext(); } catch { return; } } void ac.resume(); }
const now = () => ac?.currentTime ?? 0;
function tone(f: number, t: number, d: number, type: OscillatorType = 'sine', v = 0.2, to?: number) {
  if (!on || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function slap(t: number, v = 0.12, hz = 1800) {
  if (!on || !ac) return;
  const n = ac.createBufferSource(), b = ac.createBuffer(1, 2400, ac.sampleRate), d = b.getChannelData(0), f = ac.createBiquadFilter(), g = ac.createGain();
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  f.type = 'bandpass'; f.frequency.value = hz; g.gain.value = v * 3; n.buffer = b;
  n.connect(f).connect(g).connect(ac.destination); n.start(t);
}
const thud = (t: number, v = 0.4) => tone(150, t, 0.16, 'sine', v, 48);
export const sfx = {
  hit(n: number) { const t = now(); thud(t); slap(t); const f = 440 * 2 ** (Math.min(n, 14) / 12); tone(f, t + 0.03, 0.12, 'square', 0.07); tone(f * 1.5, t + 0.1, 0.18, 'square', 0.07); },
  whistle() { const t = now(); tone(1500, t, 0.14, 'sine', 0.12, 2600); tone(2600, t + 0.15, 0.3, 'sine', 0.12, 1700); },
  miss() { const t = now(); tone(200, t, 0.4, 'sawtooth', 0.12, 60); thud(t, 0.5); navigator.vibrate?.(80); },
  tick() { tone(1200, now(), 0.04, 'square', 0.04); },
  win() { const t = now(); [0, 4, 7, 12, 16, 19].forEach((s, i) => { tone(392 * 2 ** (s / 12), t + i * 0.09, 0.35, 'square', 0.07); thud(t + i * 0.09, 0.3); }); [0.6, 0.75, 0.9].forEach(x => { slap(t + x, 0.2); thud(t + x); }); },
};
/** A 6/8 street-drum pattern. The caller sets the pace: it quickens with the streak and as time runs out. */
const PATTERN = ['T', '', 's', 'T', 's', 's'];
export function beat(step: number) { const p = PATTERN[step % 6]; if (p === 'T') thud(now(), 0.22); else if (p) slap(now(), 0.05, 2600); }
