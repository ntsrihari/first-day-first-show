/** Effects that sit above the page: thrown paper, the big shouts, the shake and the wall colour. */
interface Bit { x: number; y: number; vx: number; vy: number; r: number; w: number; h: number; c: string; l: number }
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const COLOURS = ['#ffc2d6', '#ffe58a', '#b9ecc3', '#bfe0ff', '#fff', '#ffc81a'];
let bits: Bit[] = [], raf = 0;
const canvas = () => document.getElementById('fx') as HTMLCanvasElement;
export function paper(n: number, x = innerWidth / 2, y = innerHeight * 0.55, power = 1) {
  if (calm) n = Math.min(n, 12);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, s = (5 + Math.random() * 13) * power;
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 6, w: 5 + Math.random() * 9, h: 3 + Math.random() * 6, c: COLOURS[i % 6], l: 110 + Math.random() * 50 });
  }
  if (!raf) raf = requestAnimationFrame(draw);
}
function draw() {
  const cv = canvas(), g = cv.getContext('2d')!, r = devicePixelRatio || 1, W = Math.round(innerWidth * r), H = Math.round(innerHeight * r);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter(b => --b.l > 0 && b.y < innerHeight + 20);
  for (const b of bits) {
    b.vy += 0.32; b.vx *= 0.97; b.vy *= 0.97; b.x += b.vx + Math.sin(b.l / 9); b.y += b.vy; b.r += 0.12;
    g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.globalAlpha = Math.min(1, b.l / 25); g.fillRect(-b.w / 2, (-b.h / 2) * Math.cos(b.r * 2), b.w, b.h); g.restore();
  }
  raf = bits.length ? requestAnimationFrame(draw) : 0;
  if (!raf) g.clearRect(0, 0, innerWidth, innerHeight);
}
const replay = (n: HTMLElement, c: string) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };
export function shout(t: string) {
  const s = document.getElementById('shout')!;
  s.textContent = t; s.style.fontSize = t.length > 9 ? `min(${Math.max(7, 130 / t.length)}vw,4rem)` : ''; replay(s, 'go');
}
export const hush = () => document.getElementById('shout')?.classList.remove('go');
export const shake = () => { const s = document.querySelector<HTMLElement>('.screen.on'); if (s) replay(s, 'shake'); };
export const heat = (n: number) => { document.body.dataset.heat = String(n); };
