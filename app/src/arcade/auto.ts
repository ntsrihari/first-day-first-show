import type { Album, Tier } from '../types';
import { ArcadeRun, arcadeMult, el, svg } from './ArcadeRun';
import { shake, shout } from '../core/fx';
import { sfx } from '../core/sound';
import { store } from '../core/store';
import { mix, pick } from '../core/util';

/** The regulars. Their quirks come from how Tamil music fans tease each other. */
interface Fan { m: string; name: string; short: string; shirt: string; hair: string; /** Patience drain. */ drain: number; /** Songs until trance. */ need: number; happy: string[]; angry: string[]; gone: string }
export const FANS: Fan[] = [
  { m: 'Ilaiyaraaja', name: 'Raja uncle', short: 'Raja', shirt: '#ffffff', hair: 'bald', drain: 1, need: 3, happy: ['Raja Raja dhaan!', 'Idhu music!', 'One violin. Finished.'], angry: ['Raja yaaru nu theriyuma?!', 'This is noise. Raja podu!'], gone: 'Sun rises because of Raja. Bye!' },
  { m: 'A. R. Rahman', name: 'Rahman veriyan', short: 'ARR', shirt: '#1f9d8a', hair: 'curly', drain: 0.72, need: 3, happy: ['Goose bumps da!', 'Ninth layer kettiya?', 'Play it again! Again!'], angry: ['You need headphones for this!', 'Listen 9000 times, then talk!'], gone: 'I will walk to ECR and listen in the rain!' },
  { m: 'Yuvan Shankar Raja', name: 'U1 addict', short: 'Yuvan', shirt: '#1b1020', hair: 'spiky', drain: 1.3, need: 2, happy: ['Dose yeriduchu!', 'U1 drugs da!', 'Pain… but nice.'], angry: ['I need my dose!', 'Painkiller enga?!'], gone: 'No dose, no ride!' },
  { m: 'Harris Jayaraj', name: 'Humming akka', short: 'Harris', shirt: '#ff8fb3', hair: 'long', drain: 1, need: 3, happy: ['Ohmahaziya!', 'Randakka randakka!', 'What lyric? Who cares!'], angry: ['Where is the humming?!', 'No la la la? No fare.'], gone: 'I will hum my own way home!' },
  { m: 'Anirudh Ravichander', name: 'Rockstar thambi', short: 'Anirudh', shirt: '#c4162b', hair: 'spiky', drain: 1.1, need: 3, happy: ['ROCKSTAR!', 'Theatre will burst da!', 'Goat-u goat-u!'], angry: ['More bass da!', 'Is this a lullaby?!'], gone: 'Booking Hukum tickets. Bye!' },
  { m: 'Sai Abhyankkar', name: 'iSai kid', short: 'Sai', shirt: '#7a3ff2', hair: 'curly', drain: 1.15, need: 2, happy: ['Already in my reel!', 'iSai da iSai!', 'Hook step time!'], angry: ['Skip. Skip. Skip.', 'This was not on my reels!'], gone: 'Posting this auto. One star!' },
  { m: 'Santhosh Narayanan', name: 'SaNa thambi', short: 'SaNa', shirt: '#ff7a1a', hair: 'curly', drain: 1, need: 3, happy: ['Gaana plus jazz da!', 'Parai adi!', 'Vera level weird!'], angry: ['Too normal!', 'Play something strange!'], gone: 'I prefer walking in rhythm!' },
  { m: 'G. V. Prakash Kumar', name: 'GVP anna', short: 'GVP', shirt: '#2f6bff', hair: 'side', drain: 1, need: 3, happy: ['I have teleported!', 'Flute-u! Flute-u!', 'Which century is this?'], angry: ['I am still in this auto!', 'Take me to another world!'], gone: 'Teleporting to the next auto!' },
  { m: 'Deva', name: 'Gaana anna', short: 'Deva', shirt: '#ffc81a', hair: 'side', drain: 1, need: 3, happy: ['Kuthu da!', 'Lungi dance ready!', 'North Madras approves!'], angry: ['Where is the gaana?!', 'Deva podu pa!'], gone: 'This auto has no gaana!' },
  { m: 'D. Imman', name: 'Village machan', short: 'Imman', shirt: '#0c8a4b', hair: 'side', drain: 1, need: 3, happy: ['Oor thiruvizha feel!', 'Nadaswaram venum!', 'Full village dancing!'], angry: ['No village feel!', 'Imman illaya?'], gone: 'I will take the town bus!' },
  { m: 'Vidyasagar', name: 'Melody akka', short: 'Vidyasagar', shirt: '#b9ecc3', hair: 'long', drain: 0.9, need: 3, happy: ['So underrated!', 'Melody king!', 'Nobody talks about him!'], angry: ['You forgot Vidyasagar?!', 'Everyone forgets him!'], gone: 'Underrated, again!' },
  { m: 'Hiphop Tamizha', name: 'College gang', short: 'Hiphop Tamizha', shirt: '#1b1020', hair: 'side', drain: 1.1, need: 2, happy: ['Tamizhan da!', 'Culturals vibe!', 'Semester over!'], angry: ['Rap enga machi?', 'Boring like a lecture!'], gone: 'We are bunking this auto!' },
  { m: 'Vijay Antony', name: 'Kuthu master', short: 'Vijay Antony', shirt: '#d1122b', hair: 'bald', drain: 1.1, need: 2, happy: ['Kuthu confirmed!', 'Whole street awake!', 'Weird words, full energy!'], angry: ['Faster! Faster!', 'Where is the kuthu?'], gone: 'I will dance home!' },
  { m: 'M. S. Viswanathan', name: 'MSV thatha', short: 'MSV', shirt: '#ffe58a', hair: 'bald', drain: 0.8, need: 2, happy: ['Gold is gold, kanna!', 'Radio days!', 'Your Raja grew up on this!'], angry: ['All after MSV is remix!', 'Turn that down, kanna!'], gone: 'In my time the auto had taste!' },
];
export interface Song { t: string; a: Album }
export interface Want { text: string; ok: (s: Song) => boolean; deep: boolean }
export const PAY: Record<Tier, number> = { 1: 3, 2: 6, 3: 12 };
export const FARE = 15;
/** The ride ends at the first full vibe after this many songs. */
const LAST = 150;
/** What one correct song pays. The database repeats this sum, so change both together. */
export const songPay = (h: Tier, deep: boolean, streak: number) => PAY[h] * (deep ? 2 : 1) * arcadeMult(streak);

export const songsOf = (albums: Album[]): Song[] => albums.flatMap(a => a.tr.map(s => ({ t: s.t, a })));
const sungByComposer = (s: Song) => !!s.a.tr.find(x => x.t === s.t)?.by.includes(s.a.m);
/** The composers with enough songs to ride. */
export function riders(songs: Song[]) { const n = new Map<string, number>(); for (const s of songs) n.set(s.a.m, (n.get(s.a.m) ?? 0) + 1); return FANS.filter(f => (n.get(f.m) ?? 0) >= 8); }
/** A request that only a real fan can fill: the composer plus a director, a star, a decade or his own voice. Null when no such request has enough songs. */
export function deepWant(f: Fan, songs: Song[]): Want | null {
  const mine = songs.filter(s => s.a.m === f.m), groups: Want[] = [];
  const add = (text: string, test: (s: Song) => boolean) => { const n = mine.filter(test).length; if (n >= 4 && n <= mine.length * 0.7) groups.push({ text, deep: true, ok: s => s.a.m === f.m && test(s) }); };
  for (const d of new Set(mine.flatMap(s => s.a.d))) if (new Set(mine.filter(s => s.a.d.includes(d)).map(s => s.a.id)).size > 1) add(`${f.short} with director ${d}`, s => s.a.d.includes(d));
  for (const h of new Set(mine.flatMap(s => s.a.s.slice(0, 1)))) if (new Set(mine.filter(s => s.a.s[0] === h).map(s => s.a.id)).size > 1) add(`${f.short} in a film with ${h}`, s => s.a.s.includes(h));
  const decades = mix([...new Set(mine.map(s => Math.floor(s.a.y / 10) * 10))]).slice(0, 2);
  for (const y of decades) add(`${f.short}, ${y}s only`, s => s.a.y >= y && s.a.y < y + 10);
  // twice, so a fan's favourite flex comes up more often
  for (let i = 0; i < 2; i++) add(`${f.short}, sung by ${f.short}`, sungByComposer);
  return groups.length ? pick(groups) : null;
}
export const plainWant = (f: Fan): Want => ({ text: `${f.short} podu!`, deep: false, ok: s => s.a.m === f.m });
/** Four cassettes: always one for the passenger about to leave, one for someone else if there is anyone, and the rest fit nobody. */
export function deal(songs: Song[], wants: Want[], level: number, used: Set<string>, keep: Song[] = []): Song[] {
  const fresh = (l: Song[]) => { const a = l.filter(s => !used.has(s.t) && !keep.includes(s)); return a.length ? a : l.filter(s => !keep.includes(s)); };
  // hits first. Deep cuts creep in as the ride goes on
  const fit = (l: Song[]) => { const top = l.filter(s => s.a.h <= (level < 6 ? 1 : level < 18 ? 2 : 3)); return fresh(top.length >= 3 ? top : l); };
  const hand = [...keep];
  for (const w of wants.slice(0, 2)) if (hand.length < 4 && !hand.some(w.ok)) { const c = fit(songs.filter(w.ok)); if (c.length) hand.push(pick(c)); }
  const none = fit(songs.filter(s => !wants.some(w => w.ok(s))));
  while (hand.length < 4 && none.length) { const s = none.splice(Math.floor(Math.random() * none.length), 1)[0]; if (!hand.some(h => h.t === s.t)) hand.push(s); }
  return hand;
}

const SKIN = ['#c98a5a', '#a9693c', '#e0a878', '#8a5430'], INK = '#1b1020';
function face(f: Fan, n: number) {
  const hair = { bald: `<path d="M20 42q-4-10 2-16M80 42q4-10-2-16" stroke="#8b8b8b" stroke-width="6" fill="none"/>`, curly: `<g fill="${INK}"><circle cx="27" cy="26" r="13"/><circle cx="43" cy="16" r="14"/><circle cx="60" cy="16" r="14"/><circle cx="74" cy="27" r="13"/></g>`, spiky: `<path d="M17 40l2-26 12 9 6-18 13 15 11-16 6 18 14-7 2 25q-30-20-66 0z" fill="${INK}"/>`, long: `<path d="M14 84V40Q16 8 50 8t36 32v44l-14-4V40Q50 30 28 40v40z" fill="${INK}"/>`, side: `<path d="M17 42Q14 8 52 9q34 0 31 33-8-16-30-17-20 0-36 17z" fill="${INK}"/>` }[f.hair];
  const back = f.hair === 'long' ? hair : '', front = f.hair === 'long' ? `<path d="M18 42Q20 14 50 14t32 28Q66 24 50 25 30 26 18 42z" fill="${INK}"/>` : hair;
  return svg(100, 104, `<path d="M4 104q4-28 46-28t46 28z" fill="${f.shirt}" stroke="${INK}" stroke-width="2"/>${back}<circle cx="50" cy="46" r="31" fill="${SKIN[n % 4]}"/>${front}<g class="calm"><circle cx="39" cy="46" r="4" fill="${INK}"/><circle cx="61" cy="46" r="4" fill="${INK}"/><path d="M40 62q10 5 20 0" stroke="${INK}" stroke-width="3.5" fill="none"/></g><g class="joy"><path d="M33 47q6-8 12 0M55 47q6-8 12 0" stroke="${INK}" stroke-width="4" fill="none"/><path d="M37 58h26q-3 15-13 15t-13-15z" fill="#fff" stroke="${INK}" stroke-width="2"/></g><g class="mad"><path d="M31 37l14 6M69 37l-14 6" stroke="${INK}" stroke-width="5"/><circle cx="39" cy="48" r="4" fill="${INK}"/><circle cx="61" cy="48" r="4" fill="${INK}"/><path d="M39 68q11-11 22 0" stroke="${INK}" stroke-width="4" fill="none"/></g>`);
}
interface Seat { box: HTMLElement; fan: Fan | null; want: Want; left: number; vibe: number; bubble: HTMLElement; bar: HTMLElement; dots: HTMLElement; busy: boolean }

/** You run the stereo in a share auto full of fans. Play each one their composer before they jump out. */
export function auto(run: ArcadeRun) {
  const { stage, clock } = run, songs = songsOf(run.albums), fans = riders(songs), used = new Set<string>(), know: Record<string, [number, number]> = {};
  let hits = 0, vibed = 0, hand: Song[] = [], lock = false, since = 0, lastMiss = '', over = false;
  stage.replaceChildren();
  const cab = el('div', 'cab'), deck = el('div', 'deck'); stage.append(cab, deck);
  const seats: Seat[] = [0, 1, 2].map(() => {
    const box = el('div', 'seat empty'), bubble = el('p', 'say'), bar = el('b'), track = el('div', 'bar'), dots = el('div', 'dots');
    track.append(bar); cab.append(box); return { box, fan: null, want: null as unknown as Want, left: 1, vibe: 0, bubble, bar, dots, busy: false, track } as Seat & { track: HTMLElement };
  });
  const seated = () => seats.filter(s => s.fan && !s.busy).sort((a, b) => a.left - b.left);
  /** Seconds of patience. It shortens as the ride goes on, but never below what reading four titles takes. */
  const patience = () => Math.max(11, 21 - hits * 0.2);
  const room = () => (hits < 3 ? 1 : hits < 8 ? 2 : 3);
  const mood = (s: Seat, m: 'calm' | 'joy' | 'mad') => { s.box.dataset.mood = m; };
  const dots = (s: Seat) => s.dots.replaceChildren(...Array.from({ length: s.fan!.need }, (_, i) => el('i', i < s.vibe ? 'on' : '')));
  const ask = (s: Seat) => {
    const deep = hits >= 9 && Math.random() < Math.min(0.65, 0.25 + hits * 0.01) ? deepWant(s.fan!, songs) : null;
    s.want = deep ?? plainWant(s.fan!); s.bubble.textContent = s.want.text; s.box.classList.toggle('deep', s.want.deep); mood(s, 'calm');
  };
  const board = (s: Seat) => {
    // the first few are names everyone knows
    const free = fans.filter(f => !seats.some(x => x.fan === f)), easy = free.filter(f => FANS.indexOf(f) < 6), f = pick(hits < 8 && easy.length ? easy : free); if (!f) return;
    s.fan = f; s.left = 1; s.vibe = 0; s.busy = false; s.box.className = 'seat in'; s.box.dataset.fan = f.m;
    const art = face(f, FANS.indexOf(f)); art.className = 'face'; s.box.replaceChildren(s.bubble, art, el('strong', '', f.name), s.dots, (s as Seat & { track: HTMLElement }).track); dots(s); ask(s);
  };
  const fill = () => { for (const s of seats) if (!s.fan && seats.filter(x => x.fan).length < room()) board(s); };
  const lay = (keep: Song[] = []) => {
    hand = mix(deal(songs, seated().map(s => s.want), hits, used, keep)); since = 0; lock = false;
    deck.replaceChildren(...hand.map(s => {
      const b = el('button', 'tape h' + s.a.h); b.append(el('span', '', s.t), el('small', '', s.a.h === 1 ? 'Hit' : s.a.h === 2 ? 'Deep cut' : 'Ultra niche'));
      b.onpointerdown = () => play(s, b); b.onclick = e => { if (!e.detail) play(s, b); }; return b;
    }));
  };
  const empty = (s: Seat, cls: string, ms: number) => { s.busy = true; s.box.classList.add(cls); clock.after(ms, () => { s.fan = null; s.busy = false; s.box.className = 'seat empty'; s.box.replaceChildren(); fill(); if (!over) lay(); }); };
  const credit = (s: Song) => `${s.t}: ${s.a.m}, ${s.a.id === 'S-sai-singles' ? s.a.f : `${s.a.f} (${s.a.y})`}`;
  function play(s: Song, b: HTMLElement) {
    if (lock || over || clock.paused) return;
    lock = true; used.add(s.t); if (used.size > songs.length * 0.6) used.clear();
    const sec = Math.round(since / 100) / 10, who = seated().find(x => x.want.ok(s)), k = (know[s.a.m] ??= [0, 0]);
    if (who) {
      const m = run.hit(), got = run.earn(songPay(s.a.h, who.want.deep, run.streak), s.a.h === 3 || who.want.deep), f = who.fan!;
      hits++; run.n++; who.vibe++; who.left = 1; k[0]++; b.classList.add('good'); sfx.hit(run.streak); mood(who, 'joy'); dots(who);
      run.moves.push([s.a.id, (who.want.deep ? 'd' : 's') + s.a.h, true, sec]); run.marks.push(who.want.deep || s.a.h === 3 ? '🟪' : '🟩');
      run.say(`+${got}${m > 1 ? ` ×${m}` : ''}. ${credit(s)}`); who.bubble.textContent = pick(f.happy);
      // the Raja uncle takes every other composer personally
      for (const o of seats) if (o.fan?.m === 'Ilaiyaraaja' && o !== who && !o.busy) { o.left = Math.max(0.12, o.left - 0.06); o.bubble.textContent = f.m === 'Yuvan Shankar Raja' ? 'At least it is his son.' : pick(o.fan.angry); const u = o; clock.after(900, () => { if (u.fan && !u.busy) u.bubble.textContent = u.want.text; }); }
      if (who.vibe >= f.need) {
        vibed++; run.moves.push(['fare', 'fare', true, 0]); const fare = run.earn(FARE, true); sfx.whistle(); shout(vibed % 3 ? 'Full vibe!' : 'வேற லெவல்!'); run.say(`${f.name} is floating! Fare +${fare}`);
        if (hits >= LAST) { who.busy = true; who.box.classList.add('float'); finish(); } else empty(who, 'float', 1300);
      } else clock.after(850, () => { if (who.fan && !who.busy) ask(who); fill(); lay(); });
    } else {
      run.streak = 0; k[1]++; lastMiss = credit(s); b.classList.add('bad'); sfx.miss(); shake(); run.moves.push([s.a.id, 'wrong', false, sec]); run.marks.push('🟥');
      run.say(`Nobody asked! ${credit(s)}`);
      for (const o of seated()) { o.left = Math.max(0, o.left - 0.2); mood(o, 'mad'); o.bubble.textContent = pick(o.fan!.angry); }
      clock.after(1100, () => { for (const o of seats) if (o.fan && !o.busy) { o.bubble.textContent = o.want.text; mood(o, 'calm'); } if (!over) lay(hand.filter(x => x !== s)); });
    }
    run.changed();
  }
  const finish = () => {
    over = true; lock = true;
    const best = Object.entries(know).sort((a, b) => b[1][0] - b[1][1] - (a[1][0] - a[1][1]))[0], total = store.get<Record<string, number>>('music', {});
    for (const [m, [n]] of Object.entries(know)) total[m] = (total[m] ?? 0) + n; store.set('music', total);
    const f = best && best[1][0] > 0 ? FANS.find(x => x.m === best[0]) : null;
    const note = (f ? `Your diagnosis: ${f.name}. You got ${total[f.m]} ${f.short} song${total[f.m] === 1 ? '' : 's'} right so far.` : 'Your diagnosis: you listen to podcasts.') + (lastMiss ? ` One to hear again: ${lastMiss}.` : '');
    clock.after(1300, () => run.over(hits >= LAST ? 'Last stop! Legend DJ!' : `${vibed} passenger${vibed === 1 ? '' : 's'} vibed!`, note));
  };
  run.step = dt => {
    if (over) return;
    if (!lock) since += dt;
    for (const s of seats) {
      if (!s.fan || s.busy) continue;
      if (!lock) s.left -= (dt / 1000 / patience()) * s.fan.drain;
      s.bar.style.width = Math.max(0, s.left) * 100 + '%'; s.box.classList.toggle('hurry', s.left < 0.3);
      if (s.left <= 0 && !lock) {
        const f = s.fan; lock = true; mood(s, 'mad'); s.bubble.textContent = f.gone; run.moves.push(['left', 'left', false, 0]); run.marks.push('🚪'); run.fail(); sfx.miss(); shake(); shout('Erangiten!'); run.say(`${f.name} jumped out!`);
        if (run.lives <= 0) { s.busy = true; s.box.classList.add('jump'); finish(); } else empty(s, 'jump', 1300);
        break;
      }
    }
  };
  run.say('You run the stereo. Play each passenger their composer!'); fill(); lay();
}
