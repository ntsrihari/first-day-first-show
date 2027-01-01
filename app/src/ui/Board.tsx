import { useCallback, useEffect, useState } from 'react';
import type { Mode, Result } from '../types';
import { paper } from '../core/fx';
import { cash, dayNumber } from '../core/util';
import { leaders, ONLINE, setName, type Leaders, type Posted, type Scope } from '../online/online';
import { INFO } from '../quiz/modes';

const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'));
function useLeaders(scope: Scope, mode: Mode | null, on = true) {
  const [data, setData] = useState<Leaders | 'wait' | 'fail'>('wait'), [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!on) return; let live = true; setData('wait');
    leaders(scope, mode, dayNumber()).then(d => live && setData(d), () => live && setData('fail'));
    return () => { live = false; };
  }, [scope, mode, on, turn]);
  return [data, useCallback(() => setTurn(t => t + 1), [])] as const;
}
function NameForm({ current, done }: { current: string | null; done: () => void }) {
  const [v, setV] = useState(current ?? ''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { const r = await setName(v); if (r.error) setMsg(r.error); else { paper(60); done(); } } catch (x) { setMsg(x instanceof Error && /Too many/.test(x.message) ? x.message : 'That did not save. Check your connection and try again.'); }
    setBusy(false);
  };
  return <form className="name" onSubmit={save}><label htmlFor="nick">{current ? 'Change your name' : 'Your name on the board'}</label><div className="row"><input id="nick" value={v} maxLength={16} autoComplete="off" placeholder="Nickname, not your real name" onChange={e => setV(e.target.value)} /><button disabled={busy || !v.trim()}>{busy ? 'Saving…' : 'Save'}</button></div>{msg && <p role="alert">{msg}</p>}</form>;
}
function Rows({ data, showMode }: { data: Leaders; showMode: boolean }) {
  const mine = data.top.some(r => r.me);
  return <ol className="leaders">{data.top.map(r => <li key={r.rank + r.name} className={r.me ? 'me' : ''}><b className="num">{r.rank}</b><span>{r.name}{r.me && ' (you)'}{showMode && <small>{INFO[r.mode].n}</small>}</span><strong className="num">{cash(r.score)}</strong></li>)}
    {data.me && !mine && <li className="me"><b className="num">{data.me.rank}</b><span>{data.name ?? 'You, no name yet'}{showMode && <small>{INFO[data.me.mode].n}</small>}</span><strong className="num">{cash(data.me.score)}</strong></li>}</ol>;
}
const SCOPES: [Scope, string][] = [['daily', "Today's show"], ['week', 'This week'], ['all', 'All time']];
export function Board({ home }: { home: () => void }) {
  const [scope, setScope] = useState<Scope>('week'), [mode, setMode] = useState<Mode | null>(null), [edit, setEdit] = useState(false);
  const [data, again] = useLeaders(scope, scope === 'daily' ? null : mode), ok = typeof data === 'object';
  return <section className="screen on" id="board-screen">
    <div className="hud"><h2>Leaderboard</h2><button className="quiet" data-home onClick={home}>Back</button></div>
    <div className="tabs">{SCOPES.map(([s, n]) => <button key={s} aria-pressed={s === scope} onClick={() => setScope(s)}>{n}</button>)}</div>
    {scope === 'daily' ? <p>Same questions for everyone. Your first try counts.</p> : <label className="pick">Game <select id="bmode" value={mode ?? ''} onChange={e => setMode((e.target.value || null) as Mode | null)}><option value="">All games</option>{(Object.keys(INFO) as Mode[]).map(m => <option key={m} value={m}>{INFO[m].n}</option>)}</select></label>}
    {data === 'wait' && <p className="dim">Loading the board…</p>}
    {data === 'fail' && <div><p>The board did not load. Your scores on this phone are safe.</p><button style={{ marginTop: 12 }} onClick={again}>Try again</button></div>}
    {ok && (data.top.length || data.me ? <Rows data={data} showMode={scope !== 'daily' && !mode} /> : <p>Nobody is on this board yet. Play now and take first place.</p>)}
    {ok && (!data.name || edit ? <NameForm key={data.name} current={data.name} done={() => { setEdit(false); again(); }} /> : <button className="quiet" onClick={() => setEdit(true)}>Playing as {data.name}. Change name</button>)}
    <p className="dim">Each player's best single collection. Scores and play counts are saved under a random number for this browser, with no email or real name.</p>
  </section>;
}
export function Toppers({ open }: { open: () => void }) {
  const [d] = useLeaders('week', null), top = typeof d === 'object' ? d.top.slice(0, 3) : [];
  return <button id="bboard-open" className="toppers" onClick={open}><strong>This week's toppers</strong>{top.length ? top.map(r => <span key={r.name}><b className="num">{r.rank}</b> {r.name} <em className="num">{cash(r.score)}</em></span>) : <span>{d === 'wait' ? 'Loading…' : d === 'fail' ? 'Open the leaderboard' : 'Nobody yet. First place is open.'}</span>}</button>;
}
/** After a game: where that score stands. */
export function RankCard({ result, posted, board }: { result: Result; posted: Promise<Posted> | null; board: () => void }) {
  const [state, setState] = useState<'wait' | 'ok' | 'no' | 'bad'>('wait'), scope: Scope = result.daily ? 'daily' : 'week';
  useEffect(() => { let live = true; void posted?.then(p => live && setState(!p ? 'no' : p.ok ? 'ok' : 'bad')); return () => { live = false; }; }, [posted]);
  const [d, again] = useLeaders(scope, result.daily ? null : result.mode, state === 'ok');
  if (!ONLINE || !posted || !result.keep) return null;
  const where = result.daily ? "today's show" : `${INFO[result.mode].n} this week`;
  return <div className="rankcard" id="rankcard">{state === 'no' || d === 'fail' ? <p>This score did not reach the leaderboard. It is still saved on this phone.</p> : state === 'bad' ? <p>This score could not be checked, so it is not on the leaderboard.</p> : typeof d !== 'object' ? <p className="dim">Checking the leaderboard…</p>
    : <>{d.me && <p><strong>{nth(d.me.rank)} in {where}</strong>{d.me.score > result.keep && `, with your best of ${cash(d.me.score)}`}</p>}{!d.name && <NameForm current={null} done={again} />}<button className="quiet" onClick={board}>See the leaderboard</button></>}</div>;
}
