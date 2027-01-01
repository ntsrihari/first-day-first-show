import type { Mode } from '../types';
import { store } from '../core/store';
import { cash } from '../core/util';
import { INFO } from '../quiz/modes';
import { ART } from './art';

export function Posters({ id, modes, play }: { id?: string; modes: Mode[]; play: (m: Mode) => void }) {
  return <div id={id} className="posters">{modes.map(m => {
    const i = INFO[m], best = store.get('best:' + m, 0);
    return <button key={m} className="poster" style={{ ['--c' as string]: i.c }} onClick={() => play(m)}>
      <svg viewBox="0 0 150 106" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[m] }} />
      <div><strong>{i.n}</strong><span>{i.d}</span><em className="num">{best ? `Your best: ${cash(best)}` : 'Not played yet'}</em>{i.isNew && <i className="new">New</i>}</div>
    </button>;
  })}</div>;
}
export function Rank({ total }: { total?: { name: string; next: string; part: number } }) {
  if (!total) return null;
  return <div><div className="hud"><strong>{total.name}</strong><span className="dim num">{total.next}</span></div><div className="bar"><b style={{ width: total.part * 100 + '%' }} /></div></div>;
}
