import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArcadeMode, Result } from '../types';
import type { Content } from '../content/content';
import { ArcadeRun } from '../arcade/ArcadeRun';
import { auto } from '../arcade/auto';
import { drop } from '../arcade/drop';
import { rush } from '../arcade/rush';
import { tower } from '../arcade/tower';
import { heat } from '../core/fx';
import { cash } from '../core/util';
import type { BackGuard, Progress } from './App';
import { LeaveDialog, Reels, useLeave } from './Leave';
import { Money } from './Money';

const GAMES = { auto, rush, drop, tower };
interface Props { mode: ArcadeMode; content: Content; over: (r: Result) => void; home: () => void; guard: BackGuard; progress: Progress }
/** The cabinet: money, lives, time bar and exit. The game itself draws on the stage. */
export function Arcade({ mode, content, over, home, guard, progress }: Props) {
  const stage = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), run = useRef<ArcadeRun>(undefined), [, redraw] = useState(0);
  const exit = useLeave(useCallback(() => run.current?.clock, []), guard);
  useEffect(() => {
    heat(1);
    const r = new ArcadeRun(mode, stage.current!, content.lines(), content.music(), over); run.current = r; progress.current = () => r.n;
    const off = r.subscribe(() => redraw(v => v + 1));
    GAMES[mode](r); r.clock.start();
    let raf = requestAnimationFrame(function f() { if (bar.current) bar.current.style.width = r.time * 100 + '%'; raf = requestAnimationFrame(f); });
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' && r.key && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) r.key(); } };
    addEventListener('keydown', key);
    return () => { progress.current = null; off(); r.dispose(); cancelAnimationFrame(raf); removeEventListener('keydown', key); };
  }, [mode]); // the game keeps the content it started with
  const r = run.current;
  return <section className="screen on" id="arcade" data-game={mode}>
    <div className="hud"><button className="quiet leave" data-leave onClick={exit.ask}>Leave</button><Money id="amoney" className="num" value={r?.pot ?? 0} /><span className="dim num">{r?.info}</span>{mode !== 'tower' && <Reels id="alives" n={r?.lives ?? 3} />}</div>
    {mode !== 'tower' && mode !== 'auto' && <div className="bar"><b ref={bar} /></div>}
    <p id="acmd" aria-live="polite">{r?.command}</p>
    <div id="stage" className={mode} ref={stage} />
    <LeaveDialog open={exit.open} stay={exit.stay} leave={() => { exit.stay(); if (r?.played) r.leave(); else home(); }} note={r?.pot ? `You take home ${cash(r.takeHome)}.` : 'You have not collected anything yet.'} />
  </section>;
}
