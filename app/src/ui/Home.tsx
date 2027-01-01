import { useState } from 'react';
import type { Mode } from '../types';
import type { Content } from '../content/content';
import { dailyScore, days, rank } from '../core/progress';
import { soundOn, toggleSound } from '../core/sound';
import { store } from '../core/store';
import { cash, dayNumber } from '../core/util';
import { playable } from '../quiz/modes';
import { ONLINE } from '../online/online';
import { HERO } from './art';
import { Toppers } from './Board';
import { Posters, Rank } from './Posters';

interface Props { content: Content; failed: boolean; retry: () => void; play: (m: Mode) => void; open: (s: 'vault' | 'wall' | 'board') => void }
export function Home({ content, failed, retry, play, open }: Props) {
  const [sound, setSound] = useState(soundOn());
  const modes = content.ready ? playable(content) : [], played = dailyScore(), d = days(), today = dayNumber();
  const hours = Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 36e5);
  const hot = [...new Set(content.trends().filter(m => m.until).sort((a, b) => (a.until! < b.until! ? -1 : 1)).map(m => m.tag))].slice(0, 5);
  const again = played != null;
  return <section className="screen on" id="home">
    <header className="front"><div><h1>First Day<br />First Show</h1><p>Tamil cinema, at full volume.</p></div><div id="hero" dangerouslySetInnerHTML={{ __html: HERO }} /></header>
    <button id="bdaily" className="feature" disabled={!content.ready} onClick={() => play(again ? 'mix' : 'daily')}>
      <span className="lamps" aria-hidden="true" /><span className="kick">{again ? `You made ${cash(played)} today` : 'Same questions for everyone, today only'}</span>
      <strong>{again ? 'Play a matinee' : "Play today's show"}</strong>
      <span>{again ? `Next daily show in ${hours} hour${hours === 1 ? '' : 's'}.` : d.last === today - 1 && d.n ? `Keep your ${d.n}-day run going.` : 'Start a daily run.'}</span>
    </button>
    <Rank total={rank()} />
    {ONLINE && <Toppers open={() => open('board')} />}
    <div className="hud"><h2>Now showing</h2>{modes.length > 0 && <span className="dim">{modes.length} games</span>}</div>
    {failed ? <div><p>The film list did not load. Check your connection.</p><button style={{ marginTop: 12 }} onClick={retry}>Try again</button></div> : !content.ready && <p className="dim">Loading films…</p>}
    <Posters id="posters" modes={modes} play={play} />
    {hot.length > 0 && <div><strong>Trending this week</strong><p className="hot">{hot.map(t => <span key={t}>{t}</span>)}</p></div>}
    <div className="stats">
      <div><b className="num">{cash(store.get('best', 0))}</b><span>Best collection</span></div>
      <div><b className="num">{d.last >= today - 1 ? d.n : 0}</b><span>Days in a row</span></div>
      <div><b className="num">{store.get<string[]>('wall', []).length} / {content.pool().length}</b><span>Films on wall</span></div>
    </div>
    <div className="row">
      {modes.includes('drop') && <button className="quiet" id="bvault" onClick={() => open('vault')}>Meme vault</button>}
      <button className="quiet" id="bwall" onClick={() => open('wall')}>Film wall</button>
      <button className="quiet" onClick={() => { toggleSound(); setSound(soundOn()); }}>{sound ? 'Sound on' : 'Sound off'}</button>
    </div>
  </section>;
}
