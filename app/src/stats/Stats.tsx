import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Mode } from '../types';
import { cash } from '../core/util';
import { INFO } from '../quiz/modes';
import { itemName, Review, type Item } from './Review';
import { ask, signedIn, signIn, signOut } from './session';

interface Back { of: number; back: number }
interface Day { day: string; new: number; back: number; runs: number }
interface Game { mode: Mode; plays: number; players: number; won: number; lost: number; left: number; vanished: number; playing: number; rejected: number; avg: number | null; median: number | null; best: number | null; secs: number | null }
interface Q { item: string; kind: string; seen: number; ok: number; sec: number | null }
interface Score { run: string; player: string; name: string; hidden: boolean; mode: Mode; score: number; at: string }
interface Data { players: { today: number; yesterday: number; week: number; total: number; newToday: number; named: number; next: Back; seven: Back }; days: Day[]; games: Game[]; questions: Q[]; quits: { at: number; quit: number }[]; quizRuns: number; latest: Score[] }
const KIND: Record<string, string> = { plot: 'Story', crew: 'Credits', link: 'Common factor', odd: 'Odd one out', first: 'Which came first', trend: 'Meme show', song: 'Share Auto DJ', rush: 'Meme Rush', t1: 'Dialogue, mass', t2: 'Dialogue, deep cut', t3: 'Dialogue, ultra niche' };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : 'No data');
const day = (s: string) => new Date(s + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const wait = (s: number | null) => (s == null ? '' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);

export function Stats() {
  const [inside, setInside] = useState(signedIn()), [admin, setAdmin] = useState<boolean | null>(null), [days, setDays] = useState(30), [data, setData] = useState<Data | null>(null), [err, setErr] = useState(''), [items, setItems] = useState<Item[] | null>(null), [view, setView] = useState<'censor' | 'stats'>('censor');
  const names = useMemo(() => Object.fromEntries((items ?? []).map(x => [x.id, itemName(x)])), [items]), waiting = (items ?? []).filter(x => x.status === 'waiting').length;
  const load = useCallback(async () => {
    setErr('');
    try { const a = await ask<boolean>('am_admin'); setAdmin(a); if (a) { const [i, d] = await Promise.all([ask<Item[]>('admin_content'), ask<Data>('admin_stats', { p_days: days })]); setItems(i); setData(d); } } catch (e) { if (!signedIn()) setInside(false); else setErr(e instanceof Error ? e.message : 'Could not load'); }
  }, [days]);
  useEffect(() => { if (inside) void load(); }, [inside, load]);
  const out = () => { signOut(); setInside(false); setData(null); setAdmin(null); };
  if (!inside) return <SignIn done={() => setInside(true)} />;
  return <main>
    <header><h1>First Day First Show</h1><div className="bar">{view === 'stats' && <label>Show <select id="days" value={days} onChange={e => setDays(+e.target.value)}><option value={7}>last 7 days</option><option value={30}>last 30 days</option><option value={90}>last 90 days</option><option value={365}>last year</option></select></label>}<button onClick={() => void load()}>Refresh</button><button onClick={out}>Sign out</button></div></header>
    {err && <p role="alert" className="alert">{err}</p>}
    {admin === false && <p>You are signed in, but this account is not an admin of the game yet. Tell Claude “I made my stats account” to switch it on, then refresh.</p>}
    {items && <nav className="bar views"><button aria-pressed={view === 'censor'} onClick={() => setView('censor')}>Censor board ({waiting} waiting)</button><button aria-pressed={view === 'stats'} onClick={() => setView('stats')}>Statistics</button></nav>}
    {items && view === 'censor' ? <Review items={items} change={c => { const m = new Map(c.map(x => [x.id, x])); setItems(l => l!.map(x => { const n = m.get(x.id); return n ? { ...x, status: n.status, clues: n.clues ?? x.clues } : x; })); }} /> : data ? <Report d={data} days={days} names={names} reload={load} /> : admin !== false && !err && <p>Loading…</p>}
  </main>;
}
function SignIn({ done }: { done: () => void }) {
  const [email, setEmail] = useState(''), [pass, setPass] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  return <main className="door"><h1>Admin</h1><p>For the owner of First Day First Show.</p><form onSubmit={async e => { e.preventDefault(); setBusy(true); setMsg(''); try { await signIn(email.trim(), pass); done(); } catch (x) { setMsg(x instanceof Error ? x.message : 'Sign-in failed'); } setBusy(false); }}>
    <label>Email<input id="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label><label>Password<input id="password" type="password" autoComplete="current-password" required value={pass} onChange={e => setPass(e.target.value)} /></label><button className="go" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>{msg && <p role="alert" className="alert">{msg}</p>}</form><p><a href="../">Back to the game</a></p></main>;
}
const Tile = ({ n, t, s }: { n: string | number; t: string; s?: string }) => <div className="tile"><span>{t}</span><b>{typeof n === 'number' ? n.toLocaleString('en-IN') : n}</b>{s && <small>{s}</small>}</div>;

function Report({ d, days, names, reload }: { d: Data; days: number; names: Record<string, string>; reload: () => Promise<void> }) {
  const p = d.players;
  if (!p.total) return <p>No games recorded yet. Play one on the public site and refresh.</p>;
  return <>
    <section className="tiles"><Tile t="Players today" n={p.today} s={`${p.newToday} new, ${p.today - p.newToday} returning`} /><Tile t="Players, last 7 days" n={p.week} s={`${p.yesterday} yesterday`} /><Tile t="Players ever" n={p.total} s={`${p.named} picked a name`} /><Tile t="Came back the next day" n={pct(p.next.back, p.next.of)} s={`${p.next.back} of ${p.next.of} new players`} /><Tile t="Came back within 7 days" n={pct(p.seven.back, p.seven.of)} s={p.seven.of ? `${p.seven.back} of ${p.seven.of} new players` : 'Needs a week of players'} /></section>
    <Daily days={d.days} />
    <section><h2>Games</h2><div className="scroll"><table><thead><tr><th>Game</th><th>Plays</th><th>Players</th><th>Finished or banked</th><th>Lost all reels</th><th>Quit</th><th>Typical score</th><th>Best</th><th>Typical length</th></tr></thead>
      <tbody>{[...d.games].sort((a, b) => b.plays - a.plays).map(g => <tr key={g.mode}><th>{INFO[g.mode].n}</th><td>{g.plays}</td><td>{g.players}</td><td>{pct(g.won, g.plays)}</td><td>{pct(g.lost, g.plays)}</td><td>{pct(g.left + g.vanished, g.plays)}</td><td>{g.median == null ? '' : cash(g.median)}</td><td>{g.best == null ? '' : cash(g.best)}</td><td>{wait(g.secs)}</td></tr>)}</tbody></table></div>
      <p className="note">Quit means they tapped Leave or closed the page. Meme Rush, Dialogue Drop, Cut-out Tower and the blast always count as finished unless they quit.{d.games.some(g => g.rejected) && ` ${d.games.reduce((a, g) => a + g.rejected, 0)} scores were refused because they did not add up.`}</p></section>
    <Quits d={d} />
    <Questions qs={d.questions} names={names} />
    <Scores rows={d.latest} reload={reload} />
    <p className="note">Days run midnight to midnight, India time. {days === 365 ? 'Last year' : `Last ${days} days`}, except where a tile says otherwise. A player is one browser, so one person on two phones counts twice.</p>
  </>;
}
/** New and returning players per day, stacked. Every value is also in the table below it. */
function Daily({ days }: { days: Day[] }) {
  const [on, setOn] = useState<number | null>(null), max = Math.max(4, ...days.map(x => x.new + x.back)), d = on == null ? null : days[on];
  return <section><h2>Players each day</h2><div className="legend"><span><i className="s1" />New</span><span><i className="s2" />Returning</span></div>
    <div className="chart" onPointerLeave={() => setOn(null)}><div className="grid"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div>
      <div className="bars">{days.map((x, i) => <button key={x.day} className="col" aria-label={`${day(x.day)}: ${x.new} new, ${x.back} returning, ${x.runs} games`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>{x.back > 0 && <i className="s2" style={{ height: (x.back / max) * 100 + '%' }} />}{x.new > 0 && <i className="s1" style={{ height: (x.new / max) * 100 + '%' }} />}</button>)}
        {d && <div className="tip" style={{ left: Math.min(78, Math.max(2, (on! / days.length) * 100 - 8)) + '%' }}><strong>{day(d.day)}</strong><span><b>{d.new}</b> new</span><span><b>{d.back}</b> returning</span><span><b>{d.runs}</b> games played</span></div>}</div></div>
    <div className="ends"><span>{day(days[0].day)}</span><span>{day(days[days.length - 1].day)}</span></div>
    <details><summary>See the numbers</summary><table><thead><tr><th>Day</th><th>New</th><th>Returning</th><th>Games</th></tr></thead><tbody>{[...days].reverse().map(x => <tr key={x.day}><th>{day(x.day)}</th><td>{x.new}</td><td>{x.back}</td><td>{x.runs}</td></tr>)}</tbody></table></details></section>;
}
function Quits({ d }: { d: Data }) {
  const total = d.quits.reduce((a, q) => a + q.quit, 0), max = Math.max(1, ...d.quits.map(q => q.quit));
  return <section><h2>Where people quit a quiz</h2>{!total ? <p>Nobody has quit a quiz in this period.</p> : <><p>{total} of {d.quizRuns} quiz games were left early.</p><div className="hbars">{d.quits.map(q => <div key={q.at}><span>{q.at === 0 ? 'Before answering' : q.at === 24 ? 'After 24 or more' : `After ${q.at} answer${q.at === 1 ? '' : 's'}`}</span><i><u className="s1" style={{ width: (q.quit / max) * 100 + '%' }} /></i><b>{q.quit}</b></div>)}</div></>}</section>;
}
type Sort = 'seen' | 'hard' | 'easy' | 'slow';
const rate = (q: Q) => q.ok / q.seen;
const flag = (q: Q) => (q.seen < 10 ? '' : rate(q) < 0.25 ? 'Worse than guessing. Check the answer' : rate(q) > 0.95 ? 'Too easy' : '');
function Questions({ qs, names }: { qs: Q[]; names: Record<string, string> }) {
  const [sort, setSort] = useState<Sort>('seen'), [kind, setKind] = useState(''), [all, setAll] = useState(false);
  const list = useMemo(() => qs.filter(q => (!kind || q.kind === kind) && (sort === 'seen' || q.seen >= 5)).sort((a, b) => (sort === 'hard' ? rate(a) - rate(b) : sort === 'easy' ? rate(b) - rate(a) : sort === 'slow' ? (b.sec ?? 0) - (a.sec ?? 0) : b.seen - a.seen)), [qs, sort, kind]);
  const title = (q: Q) => names[q.item] ?? (q.item.startsWith('rush-') ? q.item.slice(5)[0].toUpperCase() + q.item.slice(6) : q.item);
  return <section><h2>Questions</h2><div className="bar"><label>Sort by <select id="sort" value={sort} onChange={e => setSort(e.target.value as Sort)}><option value="seen">most asked</option><option value="hard">hardest</option><option value="easy">easiest</option><option value="slow">slowest</option></select></label><label>Type <select id="kind" value={kind} onChange={e => setKind(e.target.value)}><option value="">all</option>{[...new Set(qs.map(q => q.kind))].map(k => <option key={k} value={k}>{KIND[k] ?? k}</option>)}</select></label></div>
    {!list.length ? <p>{sort === 'seen' ? 'No questions answered yet.' : 'Nothing has been asked 5 times yet.'}</p> : <div className="scroll"><table><thead><tr><th>Question</th><th>Type</th><th>Asked</th><th>Right</th><th>Seconds when right</th><th>Look at</th></tr></thead><tbody>{list.slice(0, all ? 1500 : 25).map(q => <tr key={q.item + q.kind}><th>{title(q)}</th><td>{KIND[q.kind] ?? q.kind}</td><td>{q.seen}</td><td>{pct(q.ok, q.seen)}</td><td>{q.sec ?? ''}</td><td>{flag(q)}</td></tr>)}</tbody></table></div>}
    {list.length > 25 && !all && <button onClick={() => setAll(true)}>Show all {list.length}</button>}<p className="note">A guess is right 25% of the time in quizzes. Suggestions appear once something has been asked 10 times.</p></section>;
}
function Scores({ rows, reload }: { rows: Score[]; reload: () => Promise<void> }) {
  const [sure, setSure] = useState(''), [msg, setMsg] = useState('');
  const act = async (key: string, action: string, id: string) => { if (action !== 'show' && sure !== key) { setSure(key); return; } setSure(''); try { await ask('admin_moderate', { p_action: action, p_id: id }); setMsg(''); await reload(); } catch (e) { setMsg(e instanceof Error ? e.message : 'That did not work'); } };
  const B = ({ k, a, id, t }: { k: string; a: string; id: string; t: string }) => <button className={sure === k ? 'sure' : ''} onClick={() => void act(k, a, id)}>{sure === k ? 'Tap again to confirm' : t}</button>;
  return <section><h2>Top scores and names</h2>{msg && <p role="alert" className="alert">{msg}</p>}{!rows.length ? <p>Nobody has picked a name yet.</p> : <div className="scroll"><table><thead><tr><th>Name</th><th>Game</th><th>Score</th><th>When</th><th>Fix</th></tr></thead><tbody>{rows.map(r => <tr key={r.run}><th>{r.name}{r.hidden && ' (hidden)'}</th><td>{INFO[r.mode].n}</td><td>{cash(r.score)}</td><td>{new Date(r.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td className="acts"><B k={r.run + 'd'} a="drop" id={r.run} t="Remove score" /><B k={r.run + 'c'} a="clear" id={r.player} t="Remove name" />{r.hidden ? <B k={r.run + 's'} a="show" id={r.player} t="Unhide" /> : <B k={r.run + 'h'} a="hide" id={r.player} t="Hide player" />}</td></tr>)}</tbody></table></div>}</section>;
}
