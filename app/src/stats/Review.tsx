import { useEffect, useRef, useState } from 'react';
import type { Album, Film, Meme } from '../types';
import { filmName } from '../core/util';
import { ask } from './session';

type Status = 'waiting' | 'approved' | 'rejected';
interface Base { id: string; flags: string[]; status: Status; clues: string[] | null }
export type Item = Base & ({ kind: 'film'; data: Film } | { kind: 'meme'; data: Meme } | { kind: 'song'; data: Album });
export const itemName = (x: Item) => (x.kind === 'film' ? filmName(x.data) : x.kind === 'meme' ? x.data.say?.join(' ') ?? x.data.ask : `Songs of ${x.data.f} (${x.data.m})`);
type Tab = 'film' | 'meme' | 'song' | 'look' | 'approved' | 'rejected';
const TABS: Record<Tab, [string, (x: Item) => boolean]> = {
  film: ['Films', x => x.kind === 'film' && x.status === 'waiting' && !x.flags.length], meme: ['Memes', x => x.kind === 'meme' && x.status === 'waiting' && !x.flags.length], song: ['Songs', x => x.kind === 'song' && x.status === 'waiting' && !x.flags.length],
  look: ['Needs a look', x => x.status === 'waiting' && x.flags.length > 0], approved: ['Approved', x => x.status === 'approved'], rejected: ['Rejected', x => x.status === 'rejected'],
};
type Change = Pick<Item, 'id' | 'status' | 'clues'>;

/** The censor board. A decision shows in the game the next time somebody opens it. */
export function Review({ items, change }: { items: Item[]; change: (c: Change[]) => void }) {
  const first = (Object.keys(TABS) as Tab[]).find(t => items.some(TABS[t][1])) ?? 'approved';
  const [tab, setTab] = useState<Tab>(first), [skip, setSkip] = useState<string[]>([]), [undo, setUndo] = useState<Change[] | null>(null), [note, setNote] = useState(''), [bad, setBad] = useState(false), [find, setFind] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const q = find.trim().toLowerCase(), list = items.filter(x => TABS[tab][1](x) && (!q || itemName(x).toLowerCase().includes(q))), item = list.find(x => !skip.includes(x.id)) ?? list[0];
  const save = async (next: Change[], back: Change[] | null) => {
    if (busy) return; setBusy(true); setNote('Saving…'); setBad(false);
    try {
      // undo can carry different states, so each group goes in its own call
      for (const s of ['approved', 'rejected', 'waiting'] as Status[]) { const plain = next.filter(c => c.status === s && !c.clues).map(c => c.id); if (plain.length) await ask('admin_review', { p_ids: plain, p_status: s }); for (const c of next.filter(c => c.status === s && c.clues)) await ask('admin_review', { p_ids: [c.id], p_status: s, p_clues: c.clues }); }
      change(next); setUndo(back); setNote(`Saved. ${next.length === 1 ? 'It is' : `All ${next.length} are`} ${next[0].status === 'approved' ? 'in the game now.' : next[0].status === 'rejected' ? 'out of the game.' : 'waiting again.'}`);
    } catch (e) { setBad(true); setNote(`Not saved: ${e instanceof Error ? e.message : 'no connection'}. Try again.`); }
    setBusy(false);
  };
  const decide = (xs: Item[], status: Status, clues: string[] | null = null) => save(xs.map(x => ({ id: x.id, status, clues })), xs.map(x => ({ id: x.id, status: x.status, clues: x.clues ?? (x.kind === 'film' && clues ? x.data.clues : null) })));
  const word = { film: 'films', meme: 'memes', song: 'albums', look: 'with warnings' }[tab as 'film'];
  const all = () => { if (tab === 'look' && !sure) return setSure(true); setSure(false); void decide(list, 'approved'); };
  return <section id="censor">
    <div className="bar tabs">{(Object.keys(TABS) as Tab[]).map(t => <button key={t} aria-pressed={t === tab} onClick={() => { setTab(t); setSkip([]); setFind(''); setSure(false); }}>{TABS[t][0]} {items.filter(TABS[t][1]).length}</button>)}</div>
    <div className="bar">{word && list.length > 1 && <button id="ball" className="go" disabled={busy} onClick={all}>{sure ? `Yes, approve all ${list.length}` : `Approve all ${list.length} ${word}`}</button>}{sure && <button onClick={() => setSure(false)}>Cancel</button>}{undo && <button disabled={busy} onClick={() => void save(undo, null)}>Undo</button>}{(tab === 'approved' || tab === 'rejected' || tab === 'look') && <input id="find" aria-label="Find by name" placeholder="Find by name" value={find} onChange={e => { setFind(e.target.value); setSure(false); }} />}</div>
    {sure && <p>These {list.length} items have warnings you may not have read, such as song names that might not be Tamil. They go into the game straight away. You can undo it.</p>}
    <p id="bstatus" role="status" className={bad ? 'alert' : ''}>{note}</p>
    {!item ? <p>{q ? 'Nothing by that name here.' : 'Nothing waiting here.'}</p> : <Card key={item.id + item.status} item={item} busy={busy} decide={(s, c) => void decide([item], s, c)} skip={list.length > 1 ? () => setSkip(skip.length + 1 >= list.length ? [] : [...skip, item.id]) : null} />}
  </section>;
}
function Card({ item, busy, decide, skip }: { item: Item; busy: boolean; decide: (s: Status, c?: string[] | null) => void; skip: (() => void) | null }) {
  const was = item.kind === 'film' ? item.clues ?? item.data.clues : [], [clues, setClues] = useState(was);
  const approve = () => { const c = clues.map(x => x.trim()).filter(Boolean); if (item.kind === 'film' && !c.length) return; decide('approved', item.kind === 'film' && c.join('\n') !== was.join('\n') ? c : null); };
  const act = useRef({ approve, decide, busy }); act.current = { approve, decide, busy };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/TEXTAREA|INPUT|SELECT/.test((e.target as HTMLElement).tagName) || e.ctrlKey || e.metaKey || e.altKey || e.repeat || act.current.busy) return; if (e.key === 'a') act.current.approve(); if (e.key === 'r') act.current.decide('rejected'); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  const wiki = (page: string, rev?: number) => <a href={rev ? 'https://en.wikipedia.org/w/index.php?oldid=' + rev : 'https://en.wikipedia.org/wiki/' + encodeURIComponent(page)} target="_blank" rel="noreferrer">Check the Wikipedia source</a>;
  return <article className="cert">
    {item.kind === 'meme' && <p className="note">{item.data.tag}. {item.data.until ? `Plays until ${item.data.until}` : 'Always plays'}</p>}
    {item.kind === 'song' && <p className="note">{['', 'Hit album', 'Deep cut', 'Ultra niche'][item.data.h]}. Plays in Share Auto DJ</p>}
    <h2>{item.kind === 'film' ? filmName(item.data) : item.kind === 'meme' ? item.data.ask : `${item.data.f} (${item.data.y}): ${item.data.m}`}</h2>
    {item.flags.map(f => <p key={f} className="flag">{f}</p>)}
    {item.kind === 'meme' && <>{item.data.lines.map(l => <p key={l}>{l}</p>)}{item.data.opts.map(o => <div key={o} className={'opt' + (o === item.data.ans ? ' a' : '')}>{o}{o === item.data.ans ? ' (answer)' : ''}</div>)}
      {item.data.say && <p>Also in Dialogue Drop as {['', 'a mass line', 'a deep cut', 'ultra niche'][item.data.tier ?? 1]}: “{item.data.say.join(' ')}” ({item.data.by})</p>}
      {item.data.src.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer">Check source {i + 1}: {new URL(u).hostname.replace('www.', '')}</a>)}</>}
    {item.kind === 'song' && <><p>Each of these songs must be composed by {item.data.m}.</p>{item.data.tr.map(t => <div key={t.t} className="opt">{t.t}</div>)}{wiki(item.data.page, item.data.rev)}</>}
    {item.kind === 'film' && <><dl>{([['Director', item.data.d], ['Stars', item.data.s], ['Music', item.data.m]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.join(', ') || 'Not listed'}</dd></div>)}</dl>
      <strong>Story clues, hardest first</strong>{clues.map((c, i) => <textarea key={i} aria-label={`Clue ${i + 1}`} value={c} onChange={e => setClues(clues.map((x, j) => (j === i ? e.target.value : x)))} />)}{wiki(item.data.page, item.data.rev)}</>}
    <div className="bar">{item.status !== 'rejected' && <button className="no" disabled={busy} onClick={() => decide('rejected')}>Reject</button>}{skip && <button onClick={skip}>Skip</button>}{(item.status !== 'approved' || item.kind === 'film') && <button className="yes" disabled={busy} onClick={approve}>{item.status === 'approved' ? 'Save clues' : 'Approve'}</button>}</div>
  </article>;
}
