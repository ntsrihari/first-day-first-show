import { readFileSync } from 'node:fs';
import { Content } from '../src/content/content';
import type { Album, Film, Meme } from '../src/types';
/** The pipeline's working files stand in for the database. Flagged items are left out, as if only the rest were approved. */
const read = (f: string) => (JSON.parse(readFileSync(new URL('../../' + f, import.meta.url), 'utf8')) as { flags?: string[] }[]).filter(x => !x.flags?.length) as never;
export const films: Film[] = read('films.json'), memes: Meme[] = read('trends.json'), albums: Album[] = read('songs.json');
export const content = () => new Content(films, memes, albums);
export function fakeStorage() {
  const m = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  return m;
}
