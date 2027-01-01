import type { Line } from '../types';
import { ArcadeRun, TIER, el, put } from './ArcadeRun';
import { paper, shake, shout } from '../core/fx';
import { sfx } from '../core/sound';
import { collect } from '../core/store';
import { mix, pick } from '../core/util';

export const plain = (w: string) => w.toLowerCase().replace(/[^a-z]/g, '');
interface Word { b: HTMLButtonElement; w: string; y: number; gone?: boolean }

/** Words fall. Catch them in order to finish the dialogue before time runs out. Nicher lines pay far more. */
export function drop(run: ArcadeRun) {
  const { stage, clock, lines } = run, words = lines.flatMap(c => c.say);
  let bag: Line[] = [], niche = 0;
  const next = () => {
    // mass lines tend to come first, so a run warms up before the deep cuts
    if (!bag.length) bag = mix(lines).map(c => [c, c.tier + Math.random() * 2.4] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const c = bag.pop()!, need = c.say, tier = TIER[c.tier], total = (7000 + need.length * 2300) * Math.max(0.55, 1 - run.n * 0.03), speed = 1 + run.n * 0.06;
    let k = 0, spawnIn = 0, since = 0, lane = -1, left = total, falling: Word[] = [];
    run.time = 1; run.info = `Line ${run.n + 1}`; run.say(c.use);
    stage.replaceChildren(); stage.style.setProperty('--tc', tier.colour);
    const strip = put(stage, el('div', 'line'), 0, 0, 100);
    strip.append(el('small', '', `${tier.name}: ₹${tier.pay} lakh`));
    const slots = need.map(() => { const s = el('span', '', '?'); strip.append(s); return s; });
    const kill = (o: Word) => { o.b.remove(); falling = falling.filter(x => x !== o); };
    const spawn = () => {
      const want = need[k], visible = falling.some(o => plain(o.w) === plain(want));
      let w: string;
      if (!visible && (since >= 1 || Math.random() < 0.6)) { w = want; since = 0; } else { since++; w = pick(Math.random() < 0.4 && need.length > k + 1 ? need.slice(k + 1) : words); }
      lane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
      const b = put(stage, el('button', 'word', w), 1.5 + lane * 33, 14, 31), o: Word = { b, w, y: 14 };
      b.style.background = `var(--t${1 + Math.floor(Math.random() * 4)})`; falling.push(o);
      b.onpointerdown = () => {
        if (o.gone || k >= need.length || !run.step) return;
        o.gone = true;
        if (plain(w) === plain(need[k])) {
          const r = b.getBoundingClientRect(); paper(8, r.x + r.width / 2, r.y);
          slots[k].textContent = need[k]; slots[k].classList.add('in'); k++; sfx.hit(k + 2); kill(o);
          if (k === need.length) finish(true);
        } else { left -= 2200; b.classList.add('bad'); sfx.miss(); shake(); clock.after(160, () => kill(o)); }
      };
    };
    const finish = (ok: boolean) => {
      run.step = null; run.n++; run.marks.push(ok ? ['', '🟨', '🟩', '🟪'][c.tier] : '🟥'); run.moves.push([c.id, 't' + c.tier, ok, Math.max(0, total - left) / 1000]);
      falling.slice().forEach(kill); slots.forEach((s, i) => { s.textContent = need[i]; s.classList.add('in'); });
      const by = put(stage, el('p', 'by', c.by), 0, 40, 100); by.append(el('b', '', need.join(' ')));
      if (ok) {
        const m = run.hit(), got = run.earn(tier.pay * (1 + Math.max(0, left / total)) * m, c.tier > 1), fresh = collect('vault', c.id);
        if (c.tier === 3) { niche++; sfx.win(); } else if (c.tier === 2) sfx.whistle(); else sfx.hit(8);
        shout(c.tier === 3 ? 'Ultra niche!' : c.tier === 2 ? 'Deep cut!' : 'Mass!'); run.say(`+${got}${fresh ? ', new in your meme vault' : ''}`);
      } else { run.fail(); sfx.miss(); shake(); shout('Theriyadha?'); run.say('Now you know this one'); }
      clock.after(ok ? 1500 : 2400, () => {
        if (run.lives > 0) return next();
        const done = run.marks.filter(x => x !== '🟥').length;
        run.over(`${done} dialogue${done === 1 ? '' : 's'}!`, niche ? `You knew ${niche} ultra niche line${niche > 1 ? 's' : ''}. Very few people do.` : 'Ultra niche lines pay ten times a mass one.');
      });
    };
    run.step = dt => {
      left -= dt; run.time = Math.max(0, left / total); spawnIn -= dt;
      if (spawnIn <= 0) { spawn(); spawnIn = 760 / speed; }
      for (const o of [...falling]) { o.y += dt * 0.021 * speed; o.b.style.top = o.y + '%'; if (o.y > 100) kill(o); }
      if (left <= 0) finish(false);
    };
  };
  next();
}
