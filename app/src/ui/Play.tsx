import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { QuizMode, Result } from '../types';
import type { Content } from '../content/content';
import { heat, paper, shake, shout } from '../core/fx';
import { cheer, say, SAY } from '../core/shouts';
import { beat, sfx } from '../core/sound';
import { collect } from '../core/store';
import { cash } from '../core/util';
import { QuizRun, speed, type QuizEvent } from '../quiz/QuizRun';
import type { BackGuard, Progress } from './App';
import { LeaveDialog, Reels, useLeave } from './Leave';
import { Money } from './Money';

const BULBS = 22;
interface Props { mode: QuizMode; content: Content; over: (r: Result) => void; home: () => void; guard: BackGuard; progress: Progress }
export function Play({ mode, content, over, home, guard, progress }: Props) {
  const left = useRef(false), opts = useRef<HTMLDivElement>(null), onEvent = useRef<(e: QuizEvent) => void>(() => {});
  const source = mode === 'daily' ? content.settled() : content;
  const [run] = useState(() => new QuizRun(mode, source.pool(), source.trends(), e => onEvent.current(e)));
  useSyncExternalStore(run.subscribe, run.snapshot);
  const clock = useCallback(() => run.clock, [run]), exit = useLeave(clock, guard), q = run.q;

  onEvent.current = e => {
    if (e.type === 'hit') {
      if (q.f.film) collect('wall', q.f.id);
      const b = opts.current?.children[e.i].getBoundingClientRect(); if (b) paper(14 + run.mult * 12, b.x + b.width / 2, b.y);
      sfx.hit(e.streak);
      if (e.raised) { sfx.whistle(); shout({ 2: 'விசில்!', 3: 'தெறி!', 5: 'மாஸ்!' }[run.mult] ?? ''); paper(80, innerWidth / 2, innerHeight, 1.6); } else shout(cheer(q.f.film ?? { t: q.f.t }));
    } else if (e.type === 'miss') { sfx.miss(); shake(); shout(say(e.late ? SAY.late : SAY.flop)); }
    else if (e.type === 'interval') { sfx.win(); paper(140, innerWidth / 2, innerHeight, 1.7); }
    else if (e.type === 'over') over(e.result);
    if (e.type !== 'over') heat(run.mult);
  };
  useEffect(() => { progress.current = () => run.i; return () => { progress.current = null; }; }, [run, progress]);
  useEffect(() => { run.clock.start(); return () => run.clock.stop(); }, [run]);

  // bulbs, the falling offer and the drums move every frame, so they bypass React
  const bulbs = useRef<HTMLDivElement>(null), pay = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let raf = 0, lit = -1, nextBeat = 0, step = 0;
    const f = () => {
      raf = requestAnimationFrame(f);
      if (run.phase !== 'ask' || run.clock.paused || !bulbs.current || !pay.current) return;
      const n = Math.ceil(run.left * BULBS), low = run.left < 0.3;
      if (n !== lit) { [...bulbs.current.children].forEach((b, i) => b.classList.toggle('lit', i < n)); if (low && lit >= 0) sfx.tick(); lit = n; }
      bulbs.current.classList.toggle('low', low); bulbs.current.classList.toggle('read', run.reading);
      pay.current.textContent = (run.reading ? 'Read it. Answer now for ' : 'Answer now for ') + cash(run.offer());
      if (run.clock.t >= nextBeat) { beat(step++); nextBeat = run.clock.t + (150 - run.mult * 9) * (low ? 0.72 : 1); }
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-4]$/.test(e.key)) run.answer(+e.key - 1); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [run]);

  const leave = () => { left.current = true; exit.stay(); if (run.played || mode === 'daily') run.leave(); else home(); };
  const last = run.phase === 'reveal' ? run : null, [hit, gain] = run.message.split(':');
  const dialog = <LeaveDialog open={exit.open} stay={exit.stay} leave={leave} note={run.pot ? `You take home ${cash(run.takeHome)}.${run.phase === 'interval' ? '' : ' Leaving mid-show keeps a quarter, like losing your reels.'}` : 'You have not collected anything yet.'} />;
  if (run.phase === 'interval') return <section className="screen on" id="interval">
    <button className="quiet leave" data-leave style={{ alignSelf: 'flex-start' }} onClick={exit.ask}>Leave</button>
    <h1 lang="ta" style={{ fontSize: 'clamp(2rem,11.5vw,3.6rem)', fontStretch: '88%', lineHeight: 1.25 }}>இடைவேளை</h1><h2>Interval</h2>
    <p>Your collection so far</p><Money value={run.pot} className="paint num" style={{ fontSize: '3rem' }} />
    <button className="big" id="bnext" onClick={() => run.next()}>Go for show {run.show + 1}: every hit pays ×{run.show + 1}</button>
    <button id="bbank" onClick={() => run.bank()}>Take {cash(run.pot)} home</button>
    <p className="dim">The bulbs run faster next show. You have {run.lives} reel{run.lives === 1 ? '' : 's'} left. Lose them all and you keep only a quarter.</p>{dialog}
  </section>;
  const next = ({ 1: 3, 2: 6, 3: 10, 5: 10 } as Record<number, number>)[run.mult], prev = ({ 1: 0, 2: 3, 3: 6, 5: 0 } as Record<number, number>)[run.mult];
  return <section className="screen on" id="play">
    <div id="bulbs" ref={bulbs} role="timer" aria-label="Time left">{Array.from({ length: BULBS }, (_, i) => <i key={i} />)}</div>
    <div className="hud"><button className="quiet leave" data-leave onClick={exit.ask}>Leave</button><Money id="money" className="num" value={run.pot} />
      <span className="dim" id="showno">{run.blast ? `${run.hits} hits` : `Show ${run.show}, ${Math.min(8, (last ? run.i - 1 : run.i) % 8 + 1)} of 8`}</span>{!run.blast && <Reels id="lives" n={run.lives} />}</div>
    <div id="whistle"><span>Whistles</span><div id="meter"><b style={{ width: (run.mult === 5 ? 100 : ((run.streak - prev) / (next - prev)) * 100) + '%' }} /></div><span id="mult" className="paint">×{run.mult}</span></div>
    {last ? <p key="done" id="pay" className={'num' + (hit === 'hit' ? ' fast' : '')}>{hit === 'hit' ? <>Speed ×{speed(run.sec)}: +{cash(+gain)}</> : run.picked < 0 ? 'Out of time' : 'No collection'}</p> : <p key="live" id="pay" className="num" ref={pay} />}
    <div id="board"><div id="ask">{q.ask}</div><div id="clues" aria-live="polite">{q.lines.map((l, i) => <p key={q.f.id + i} className="clue">{l.label == null ? l.text : <>{l.label}<b>{l.text}</b></>}</p>)}</div></div>
    <div id="opts" ref={opts}>{q.opts.map((o, i) => {
      const right = o.id === q.ans;
      return <button key={q.f.id + o.id} className={'ticket' + (last ? (right ? ' right' : i === run.picked ? ' wrong' : ' fade') : '')} disabled={!!last} onClick={() => run.answer(i)}>{o.t}{o.sub && <small>{o.sub}</small>}{last && o.after && <small>{o.after}</small>}</button>;
    })}</div>{dialog}
  </section>;
}
