/** Saved on the player's device. Keys are unchanged from the first version, so nobody loses progress. */
const P = 'fdfs:';
export const store = {
  get<T>(k: string, d: T): T { try { return (JSON.parse(localStorage.getItem(P + k) ?? 'null') as T | null) ?? d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
  remove(k: string) { try { localStorage.removeItem(P + k); } catch { /* same */ } },
};
/** Adds to a saved set. True when it was not there before. */
export function collect(k: 'wall' | 'vault', id: string) {
  const a = store.get<string[]>(k, []);
  if (a.includes(id)) return false;
  store.set(k, [...a, id]);
  return true;
}
