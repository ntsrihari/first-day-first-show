import { useEffect, useRef, useState } from 'react';
import type { Mode, Result } from '../types';
import type { Content } from '../content/content';
import { heat, paper } from '../core/fx';
import { rank, settle } from '../core/progress';
import { say, SAY } from '../core/shouts';
import { sfx } from '../core/sound';
import { cash, mix } from '../core/util';
import { INFO, playable } from '../quiz/modes';
import type { Posted } from '../online/online';
import { RankCard } from './Board';
import { Money } from './Money';
import { Posters, Rank } from './Posters';

const settled = new WeakMap<Result, ReturnType<typeof settle>>();
/** Banks a result exactly once, however often the screen draws. */
const bank = (r: Result) => { let s = settled.get(r); if (!s) { s = settle(r); settled.set(r, s); } return s; };
export function End({ result: r, posted, content, play, home, board }: { result: Result; posted: Promise<Posted> | null; board: () => void; content: Content; play: (m: Mode) => void; home: () => void }) {
  const s = bank(r), title = r.title ?? (r.won ? 'Housefull!' : 'Show over'), again: Mode = r.daily ? 'mix' : r.mode, partied = useRef(false);
  const [line] = useState(() => say(r.won ? SAY.win : SAY.lose)), [others] = useState(() => mix(playable(content).filter(m => m !== again)).slice(0, 2)), [copied, setCopied] = useState('Copy result');
  useEffect(() => { heat(r.won ? 3 : 1); if (s.party && !partied.current) { partied.current = true; sfx.win(); paper(200, innerWidth / 2, innerHeight, 1.9); } }, [r, s]);
  const copy = async () => { try { await navigator.clipboard.writeText(`First Day First Show, ${INFO[r.mode].n}\n${r.marks.slice(-30).join('')}\n${title}: ${cash(r.keep)}`); setCopied('Copied'); } catch { setCopied('Copying is blocked here'); } };
  const avg = r.times.reduce((a, b) => a + b, 0) / r.times.length, log = r.log.filter((x, i) => r.log.findIndex(y => y.f.id === x.f.id) === i);
  return <section className="screen on" id="end">
    <h1 id="etitle">{title}</h1><Money id="escore" className="paint num" style={{ fontSize: '2.8rem' }} value={r.keep} />
    <p style={{ fontWeight: 700, fontSize: '1.2rem' }}>{line}</p><p>{s.line}</p>
    <p className="dim num">{r.times.length ? `Fastest hit ${Math.min(...r.times).toFixed(1)} s, average ${avg.toFixed(1)} s.` : r.note}</p>
    <RankCard result={r} posted={posted} board={board} />
    <Rank total={rank()} />
    <button className="big" id="bagain" onClick={() => play(again)}>{again === 'mix' ? 'Play a matinee' : 'Play again'}</button>
    <div className="row"><button onClick={copy}>{copied}</button><button className="quiet" id="bhome" onClick={home}>Theatre front</button></div>
    <h2>Try another</h2><Posters modes={others} play={play} />
    {log.length > 0 && <><ul className="reel">{log.map(({ f, ok }) => <li key={f.id}>{f.href ? <a href={f.href} target="_blank" rel="noreferrer">{f.t}</a> : <span>{f.t}</span>}<span>{ok ? 'Hit' : 'Missed'}</span></li>)}</ul>
      <p className="dim">Film facts and plot lines are adapted from Wikipedia, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p></>}
  </section>;
}
