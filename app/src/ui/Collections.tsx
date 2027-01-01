import type { Content } from '../content/content';
import { TIER } from '../arcade/ArcadeRun';
import { store } from '../core/store';

const Top = ({ title, home }: { title: string; home: () => void }) => <div className="hud"><h2>{title}</h2><button className="quiet" data-home onClick={home}>Back</button></div>;
export function Vault({ content, home }: { content: Content; home: () => void }) {
  const have = new Set(store.get<string[]>('vault', [])), all = content.lines().sort((a, b) => b.tier - a.tier);
  return <section className="screen on" id="vault"><Top title="Meme vault" home={home} />
    <p><strong id="vcount">{all.filter(c => have.has(c.id)).length} of {all.length}</strong> dialogues caught. Complete one in Dialogue Drop to keep it here. The ultra niche ones are the real flex.</p>
    <ul id="vgrid">{all.map(c => have.has(c.id)
      ? <li key={c.id} className="got" style={{ background: TIER[c.tier].colour }}><small>{TIER[c.tier].name}</small><b>{c.say.join(' ')}</b><span>{c.by}</span></li>
      : <li key={c.id}><small>{TIER[c.tier].name}</small><b>{'?'.repeat(c.say.length)}</b></li>)}</ul></section>;
}
export function Wall({ content, home }: { content: Content; home: () => void }) {
  const have = new Set(store.get<string[]>('wall', []));
  return <section className="screen on" id="wall"><Top title="Film wall" home={home} /><p>Name a film correctly and its ticket goes up here.</p>
    <ul id="wallgrid">{content.pool().map(f => <li key={f.id} className={have.has(f.id) ? 'got' : ''}>{have.has(f.id) ? f.t : f.y}</li>)}</ul></section>;
}
