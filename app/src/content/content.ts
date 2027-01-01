import type { Album, Film, Line, Meme } from '../types';
import { dayNumber, isoDay } from '../core/util';
import { store } from '../core/store';
import { rpc } from '../online/online';

/** Everything playable. The database only sends what the owner approved. */
export class Content {
  constructor(public films: Film[] = [], public memes: Meme[] = [], public albums: Album[] = [], private today = isoDay()) {}
  get ready() { return this.films.length > 0; }
  pool(): Film[] { return this.films; }
  trends(): Meme[] { return this.memes.filter(m => !m.until || m.until >= this.today); }
  music(): Album[] { return this.albums; }
  lines(): Line[] { return this.trends().filter((m): m is Line => !!m.say && !!m.use && !!m.by && !!m.tier); }
  /** For today's show: only what was approved before today, so a new approval does not change the questions halfway through the day. */
  settled(day = dayNumber()): Content {
    const old = <T extends { on?: number }>(a: T[]) => a.filter(x => x.on == null || x.on < day), films = old(this.films);
    return films.length >= 30 ? new Content(films, old(this.memes), this.albums, this.today) : this;
  }
}
interface Packet { version: number; films?: Film[]; memes?: Meme[]; songs?: Album[] }
const build = (p: Packet) => new Content(p.films, p.memes, p.songs);
/** Shows what this browser already has at once, then asks the database whether anything changed. Throws only when there is nothing at all to play. */
export async function loadContent(show: (c: Content) => void, ask: (version: number) => Promise<Packet> = v => rpc<Packet>('game_content', { p_version: v })) {
  const had = store.get<Packet | null>('content', null), usable = !!had?.films?.length;
  if (usable) show(build(had!));
  try { const now = await ask(usable ? had!.version : 0); if (now.films) { store.set('content', now); show(build(now)); } } catch (e) { if (!usable) throw e; }
}
