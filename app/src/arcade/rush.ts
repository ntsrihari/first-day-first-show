import { ArcadeRun, el, put, svg, thing } from './ArcadeRun';
import { paper, shake, shout } from '../core/fx';
import { sfx } from '../core/sound';
import { mix } from '../core/util';

interface Kit { stage: HTMLElement; speed: number; win: () => void; lose: () => void }
export interface Micro { id: string; cmd: string; win: string; lose: string; hint?: string; /** Won by surviving until time runs out. */ hold?: boolean; extra?: number; play: (k: Kit) => void | ((dt: number) => void) }
const face = (skin = '#c98a5a', extra = '') => `<circle cx="50" cy="52" r="34" fill="${skin}"/><path d="M16 46q4-36 34-36t34 36q-14-14-34-14t-34 14z" fill="#1b1020"/><circle cx="38" cy="52" r="4" fill="#1b1020"/><circle cx="62" cy="52" r="4" fill="#1b1020"/><path d="M32 66q9-8 18 0 9-8 18 0-9 6-18 1-9 5-18-1z" fill="#1b1020"/>${extra}`;
const side = () => (Math.random() < 0.5 ? 1 : -1);

/** To add a micro-game, add an entry here. Nothing else needs to change. */
export const MICROS: Micro[] = [
  { id: 'vada', cmd: 'Save the vada!', win: 'Vada safe!', lose: 'Vada poche!', hint: 'Tap the crow away', play({ stage, speed, win, lose }) {
    put(stage, svg(100, 60, '<ellipse cx="50" cy="46" rx="48" ry="11" fill="#fff"/><ellipse cx="50" cy="34" rx="28" ry="17" fill="#c9791f"/><ellipse cx="50" cy="31" rx="8" ry="5" fill="#7a4210"/>'), 34, 62, 32);
    const crow = put(stage, thing('Crow', svg(100, 70, '<path d="M8 40q20-30 50-18 14-10 24-2l16 8-16 4q-4 22-34 22-22 0-40-14z" fill="#15101c"/><path d="M34 26Q40 0 62 4q-4 18-14 24z" fill="#2c2338"/><circle cx="76" cy="26" r="3" fill="#fff"/>')), 2, 4, 30);
    let x = 2, y = 4, hits = 0;
    crow.onpointerdown = () => { x = Math.max(-2, x - 22); y = Math.max(0, y - 24); sfx.tick(); if (++hits >= 4) win(); };
    return dt => { x += dt * 0.03 * speed; y += dt * 0.045 * speed; crow.style.left = x + '%'; crow.style.top = y + '%'; if (y > 52) lose(); };
  } },
  { id: 'kondai', cmd: 'Hide the kondai!', win: 'Nobody saw it', lose: 'Kondaya marandhutene!', hint: 'Drag the hat onto the bun', play({ stage, win }) {
    put(stage, svg(100, 100, `<circle cx="50" cy="13" r="12" fill="#1b1020"/>${face()}`), 28, 34, 44);
    const hat = put(stage, thing('Hat, drag it onto the bun', svg(100, 64, '<path d="M24 46V16q0-12 26-12t26 12v30z" fill="#c4162b"/><rect x="24" y="34" width="52" height="9" fill="#ffc81a"/><rect x="2" y="44" width="96" height="12" rx="6" fill="#8d0f1e"/>')), Math.random() < 0.5 ? 2 : 66, 72, 32);
    let grip: [number, number] | null = null;
    hat.onpointerdown = e => { const r = hat.getBoundingClientRect(); grip = [e.clientX - r.x, e.clientY - r.y]; hat.setPointerCapture(e.pointerId); };
    hat.onpointerup = () => { grip = null; };
    hat.onpointermove = e => {
      if (!grip) return;
      const s = stage.getBoundingClientRect();
      hat.style.left = ((e.clientX - grip[0] - s.x) / s.width) * 100 + '%'; hat.style.top = ((e.clientY - grip[1] - s.y) / s.height) * 100 + '%';
      const a = hat.getBoundingClientRect(), cx = (a.x + a.width / 2 - s.x) / s.width, cy = (a.y + a.height / 2 - s.y) / s.height;
      if (Math.abs(cx - 0.5) < 0.1 && cy > 0.26 && cy < 0.52) win();
    };
  } },
  { id: 'bus', cmd: 'Tap only the bus!', win: 'Vandhuruchu!', lose: 'Varum, aana varaadhu', extra: 500, play({ stage, speed, win, lose }) {
    const art: Record<string, string> = {
      bus: '<rect x="4" y="10" width="92" height="40" rx="5" fill="#0c8a4b"/><path d="M12 17h15v13H12zM32 17h15v13H32zM52 17h15v13H52zM72 17h18v13H72z" fill="#dff3ff"/><circle cx="24" cy="52" r="8"/><circle cx="76" cy="52" r="8"/>',
      auto: '<path d="M14 48V22q0-10 16-10h26q16 2 24 22l6 14z" fill="#ffc81a"/><path d="M34 18h20v16H34z" fill="#1b1020"/><circle cx="28" cy="52" r="8"/><circle cx="76" cy="52" r="8"/>',
      cow: '<rect x="18" y="20" width="54" height="24" rx="11" fill="#fff"/><circle cx="36" cy="30" r="8" fill="#5a3a2a"/><path d="M68 12h20v20H72zM24 42h6v16h-6zM60 42h6v16h-6z" fill="#fff"/><circle cx="82" cy="20" r="2"/>',
      lorry: '<rect x="4" y="8" width="60" height="40" fill="#c4162b"/><path d="M66 20h18l12 14v14H66z" fill="#2453d4"/><circle cx="22" cy="52" r="8"/><circle cx="80" cy="52" r="8"/>' };
    put(stage, svg(100, 12, '<rect width="100" height="12" fill="#2b2440"/><path d="M4 6h14M30 6h14M56 6h14M82 6h14" stroke="#fff" stroke-width="1.4"/>'), 0, 62, 100);
    const queue = [...mix(['auto', 'cow', 'lorry']).slice(0, 1 + Math.floor(Math.random() * 2)), 'bus'], pace = queue.length > 2 ? 1.25 : 1;
    let i = -1, x = 0, now: HTMLElement | undefined;
    const next = () => {
      now?.remove();
      if (++i >= queue.length) return lose();
      const k = queue[i]; x = -45;
      now = put(stage, thing(k, svg(100, 62, art[k])), x, 34, 44);
      now.onpointerdown = () => (k === 'bus' ? win() : lose());
    };
    next();
    return dt => { x += dt * 0.125 * speed * pace; now!.style.left = x + '%'; if (x > 102) next(); };
  } },
  { id: 'thappu', cmd: 'Wag the finger!', win: 'Thambi, thappu!', lose: 'Too polite', hint: 'Swipe left and right', play({ stage, win }) {
    const f = put(stage, svg(100, 120, '<rect x="26" y="66" width="48" height="50" rx="14" fill="#c98a5a"/><rect x="40" y="6" width="19" height="72" rx="9" fill="#c98a5a"/><path d="M26 84h48M28 98h44" stroke="#8a5530" stroke-width="3"/>'), 30, 24, 40), count = put(stage, el('strong', 'tally num', '0 / 7'), 0, 6, 100);
    f.style.transformOrigin = '50% 90%';
    let last: number | null = null, dir = 0, k = 0;
    const move = (x: number) => {
      if (last == null) { last = x; return; }
      if (Math.abs(x - last) <= 22) return;
      const d = Math.sign(x - last); last = x; f.style.transform = `rotate(${d * 24}deg)`;
      if (d !== dir) { dir = d; k++; sfx.tick(); count.textContent = `${Math.min(k, 7)} / 7`; if (k >= 7) win(); }
    };
    stage.onpointermove = e => move(e.clientX); stage.onpointerdown = e => { last = null; move(e.clientX); };
  } },
  { id: 'amukku', cmd: 'Amukku! Dumukku!', win: 'Amal dumal!', lose: 'Inna thala?', hint: 'One, then the other', play({ stage, win }) {
    let k = 0;
    const count = put(stage, el('strong', 'tally num', '0 / 10'), 0, 10, 100);
    const b = ['Amukku', 'Dumukku'].map((t, i) => {
      const e = put(stage, el('button', 'slab', t), i ? 52 : 4, 36, 44);
      e.onpointerdown = () => { if (k % 2 !== i) return shake(); k++; count.textContent = `${k} / 10`; sfx.hit(k); light(); if (k >= 10) win(); };
      return e;
    });
    const light = () => b.forEach((e, i) => e.classList.toggle('now', k % 2 === i));
    light();
  } },
  { id: 'buttons', cmd: 'Undo every button!', win: 'Evlo button!', lose: 'Sattai mela evlo button?', play({ stage, win }) {
    const shirt = el('div'); shirt.style.cssText = 'aspect-ratio:1;max-height:84%';
    shirt.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M30 6l20 12L70 6l26 16-10 24-12-6v56H26V40l-12 6L4 22z" fill="#2453d4"/><path d="M50 18v78" stroke="#173a9e" stroke-width="2"/></svg>';
    put(stage, shirt, 10, 8, 80); // buttons sit inside the shirt, so they stay on it at any size
    let left = 8;
    mix([...Array(16).keys()]).slice(0, 8).forEach(i => {
      const b = put(shirt, el('button', 'dot'), 34 + (i % 4) * 11, 30 + Math.floor(i / 4) * 17); b.setAttribute('aria-label', 'Shirt button');
      b.onpointerdown = () => { if (!b.isConnected) return; const r = b.getBoundingClientRect(); paper(5, r.x, r.y); b.remove(); sfx.hit(8 - left); if (!--left) win(); };
    });
  } },
  { id: 'hammer', cmd: 'Save Nesamani!', hold: true, win: 'Nesamani is safe!', lose: 'Pray for Nesamani', hint: 'Tap where he should stand', play({ stage, speed, lose }) {
    const man = put(stage, svg(100, 100, face('#b9784a', '<path d="M22 30q28-16 56 0" stroke="#fff" stroke-width="7" fill="none"/>')), 39, 70, 22);
    let lane = 1, t = 0;
    const place = () => { man.style.left = 7 + lane * 32 + '%'; }; place();
    stage.onpointerdown = e => { const r = stage.getBoundingClientRect(); lane = Math.max(0, Math.min(2, Math.floor(((e.clientX - r.x) / r.width) * 3))); place(); };
    const falling: { n: HTMLElement; lane: number; y: number }[] = [];
    return dt => {
      t -= dt * speed;
      if (t <= 0) { t = 560; const l = Math.random() < 0.55 ? lane : Math.floor(Math.random() * 3), n = put(stage, svg(60, 80, '<rect x="25" y="26" width="9" height="52" rx="3" fill="#a8672c"/><path d="M6 8h42l8 8v14H6z" fill="#8f97a8"/>'), 10 + l * 32, -18, 15); n.dataset.lane = String(l); falling.push({ n, lane: l, y: -18 }); }
      for (const o of falling) { o.y += dt * 0.062 * speed; o.n.style.top = o.y + '%'; if (o.y > 60 && o.y < 84 && o.lane === lane) return lose(); }
    };
  } },
  { id: 'pockets', cmd: 'Show empty pockets!', win: 'Onnu illa!', lose: 'They took the wallet', hint: 'Drag both pockets down', play({ stage, win }) {
    put(stage, svg(100, 90, '<path d="M14 0h72l6 90H56L50 30l-6 60H8z" fill="#6b4a2e"/><rect x="12" width="76" height="9" fill="#2a1a10"/>'), 12, 10, 76);
    let n = 0;
    [22, 60].forEach(x => {
      const b = put(stage, el('button', 'pocket', 'Pull'), x, 26, 18); let from: number | null = null, out = false;
      b.onpointerdown = e => { from = e.clientY; b.setPointerCapture(e.pointerId); };
      b.onpointermove = e => { if (from == null || out) return; const d = Math.max(0, Math.min(70, e.clientY - from)); b.style.paddingBottom = 14 + d + 'px'; if (d > 45) { out = true; b.classList.add('out'); b.textContent = 'Empty'; sfx.hit(n); if (++n === 2) win(); } };
      b.onpointerup = () => { from = null; if (!out) b.style.paddingBottom = ''; };
    });
  } },
  { id: 'sleep', cmd: 'Wake only on the alarm!', win: 'Sorry, naan thoongiten', lose: 'Wrong timing!', hint: 'Wait for it', play({ stage, speed, win, lose }) {
    const b = put(stage, thing('Alarm clock', svg(100, 100, '<circle cx="24" cy="22" r="14" fill="#c4162b"/><circle cx="76" cy="22" r="14" fill="#c4162b"/><circle cx="50" cy="56" r="38" fill="#ffc81a"/><circle cx="50" cy="56" r="29" fill="#fff"/><path d="M50 56V36M50 56l14 8" stroke="#1b1020" stroke-width="5" stroke-linecap="round"/>')), 28, 24, 44), z = put(stage, el('strong', 'tally', 'Zzz'), 0, 6, 100);
    let t = 700 + (Math.random() * 1100) / speed, ringing = false;
    b.onpointerdown = () => (ringing ? win() : lose());
    return dt => { t -= dt; if (t <= 0 && !ringing) { ringing = true; z.textContent = 'ட்ரிங்! Now!'; b.classList.add('ring'); sfx.whistle(); } if (t < -1150 / speed) lose(); };
  } },
  { id: 'mamitha', cmd: 'Matha, Pitha, Mamitha!', win: 'Mamitha deivam!', lose: 'Wrong order!', hint: 'Tap them in order', play({ stage, win, lose }) {
    let k = 0;
    mix([0, 1, 2]).forEach((w, i) => {
      const b = put(stage, el('button', 'slab', ['Matha', 'Pitha', 'Mamitha'][w]), 8 + Math.random() * 34, 8 + i * 30, 50);
      b.style.background = ['#ffc2d6', '#ffe58a', '#b9ecc3'][w];
      b.onpointerdown = () => { if (b.disabled) return; if (w !== k) return lose(); k++; b.disabled = true; b.style.opacity = '.3'; sfx.hit(k * 2); if (k === 3) win(); };
    });
  } },
  { id: 'topi', cmd: 'Grab the topi!', win: 'Topi topi!', lose: 'Topi pochu!', play({ stage, speed, win }) {
    let x = 10 + Math.random() * 50, y = 15 + Math.random() * 50, a = side(), b = side();
    const cap = put(stage, thing('Flying cap', svg(100, 50, '<path d="M10 40L26 8h50l14 32z" fill="#c4162b"/><path d="M10 40h80l-5-10H15z" fill="#ffc81a"/><path d="M34 14h32" stroke="#fff" stroke-width="5" stroke-linecap="round"/>')), x, y, 28);
    cap.onpointerdown = win;
    return dt => { x += a * dt * 0.075 * speed; y += b * dt * 0.066 * speed; if (x < 0 || x > 72) a = x < 0 ? 1 : -1; if (y < 0 || y > 82) b = y < 0 ? 1 : -1; cap.style.left = x + '%'; cap.style.top = y + '%'; };
  } },
  { id: 'blood', cmd: 'Find the same blood!', win: 'Same blood!', lose: 'Why blood?', hint: 'Tap the matching two', play({ stage, win, lose }) {
    const cut = ['M84 50v26', 'M16 50v26', 'M50 20v18'].map(d => `<path d="${d}" stroke="#e0112b" stroke-width="8" stroke-linecap="round"/>`), same = Math.floor(Math.random() * 3), rest = [0, 1, 2].filter(x => x !== same);
    let found = 0;
    mix([same, same, ...rest]).forEach((k, i) => {
      const b = put(stage, thing(['Bleeding from the right ear', 'Bleeding from the left ear', 'Bleeding from the forehead'][k], svg(100, 92, face(['#c98a5a', '#a86a3e', '#d9a172', '#b9784a'][i], cut[k]))), 8 + (i % 2) * 46, 6 + Math.floor(i / 2) * 46, 38);
      b.onpointerdown = () => { if (b.disabled) return; if (k !== same) return lose(); b.disabled = true; b.classList.add('ok'); sfx.hit(found * 3); if (++found === 2) win(); };
    });
  } },
];

export function rush(run: ArcadeRun) {
  const { stage, clock } = run;
  let bag: Micro[] = [], previous = '';
  const quiet = () => { run.step = null; stage.onpointerdown = stage.onpointermove = null; };
  const next = () => {
    if (!bag.length) bag = mix(MICROS.filter(g => g.id !== previous));
    const g = bag.pop()!, speed = Math.min(2.3, 1 + run.n * 0.055);
    previous = g.id; quiet(); run.time = 1; run.info = `Meme ${run.n + 1}`; run.say(g.cmd);
    stage.inert = false; stage.replaceChildren(el('div', 'ready', g.hint ?? 'Go!'));
    clock.after(Math.max(420, 850 - run.n * 25), () => {
      stage.replaceChildren();
      const total = 4600 / speed + 400 + (g.extra ?? 0);
      let t = total, done = false;
      const end = (ok: boolean) => {
        if (done) return;
        done = true; quiet(); stage.inert = true; run.n++; run.marks.push(ok ? '🟩' : '🟥'); run.moves.push(['rush-' + g.id, 'rush', ok, Math.max(0, total - t) / 1000]);
        if (ok) {
          const left = Math.max(0, t / total), close = !g.hold && left < 0.18, m = run.hit(), third = run.streak % 3 === 0;
          const got = run.earn((10 + run.n * 2) * (1 + (g.hold ? 0.5 : left)) * m * (close ? 1.5 : 1), third);
          if (third) sfx.whistle(); else sfx.hit(run.streak);
          shout(close ? 'Just miss!' : g.win); run.say(close ? `Last moment bonus! +${got}` : `${g.win} +${got}`);
        } else { run.fail(); sfx.miss(); shake(); shout(g.lose); run.say(g.lose); }
        clock.after(ok ? 750 : 1100, () => {
          if (run.lives > 0) return next();
          const k = run.marks.filter(x => x === '🟩').length;
          run.over(`${k} meme${k === 1 ? '' : 's'} survived!`, 'Every three in a row raises your whistle multiplier.');
        });
      };
      const tick = g.play({ stage, speed, win: () => end(true), lose: () => end(false) });
      if (!done) run.step = dt => { tick?.(dt); if (done) return; t -= dt; run.time = Math.max(0, t / total); if (t <= 0) end(!!g.hold); };
    });
  };
  next();
}
