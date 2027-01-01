import type { Mode, Result } from '../types';
import { store } from '../core/store';

/** Both values are public by design. The database only answers the few functions in db/schema.sql. */
const API = 'https://ezhyedotbyqrooiqffkq.supabase.co', KEY = 'sb_publishable_XJlFV095xh2JNqomJcVF4g_NCq13Gh1';
const local = typeof location !== 'undefined' && /^(localhost|127\.)/.test(location.hostname);
/** Off while developing, so test games never reach the real boards. */
export const ONLINE = !local || store.get('online', false);

export async function rpc<T>(fn: string, args: object, token?: string, keepalive = false): Promise<T> {
  const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, signal: AbortSignal.timeout(9000), body: JSON.stringify(args), headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) } });
  const body = await r.text(), data = body ? JSON.parse(body) : null;
  if (!r.ok) throw new Error(data?.message ?? `Error ${r.status}`);
  return data as T;
}
export async function auth(grant: 'password' | 'refresh_token', body: object) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=${grant}`, { method: 'POST', signal: AbortSignal.timeout(9000), headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), data = await r.json();
  if (!r.ok) throw new Error(data.error_description ?? data.msg ?? 'Sign-in failed');
  return data as { access_token: string; refresh_token: string; expires_in: number };
}
/** A random id for this browser. It is also the key to this player's scores, so it is never shown. */
const player = () => { let id = store.get('player', ''); if (!id) { id = crypto.randomUUID(); store.set('player', id); } return id; };

export type Posted = { score: number | null; ok: boolean } | null;
/** One game, as the database sees it. Anything that fails is dropped quietly: the game never waits for the network. */
export class OnlineRun {
  private id = crypto.randomUUID();
  private started: Promise<boolean>;
  constructor(mode: Mode, daily: number | null) { this.started = rpc('start_run', { p_player: player(), p_run: this.id, p_mode: mode, p_daily: daily }).then(() => true, () => false); }
  progress(n: number) { void this.started.then(ok => ok && rpc('save_progress', { p_player: player(), p_run: this.id, p_n: n }, undefined, true)).catch(() => {}); }
  async finish(r: Result): Promise<Posted> {
    if (!(await this.started)) return null;
    const args = { p_player: player(), p_run: this.id, p_how: r.left ? 'left' : r.won ? 'won' : 'lost', p_score: r.keep, p_log: r.moves };
    for (let n = 1; n <= 3; n++) try { return await rpc<Posted>('finish_run', args); } catch { await new Promise(d => setTimeout(d, 1500 * n)); }
    return null;
  }
  /** Left before anything happened. */
  quit() { void this.started.then(ok => ok && rpc('finish_run', { p_player: player(), p_run: this.id, p_how: 'left', p_score: 0, p_log: [] })).catch(() => {}); }
}
export interface Row { rank: number; name: string; score: number; mode: Mode; me: boolean }
export interface Leaders { top: Row[]; me: Omit<Row, 'name' | 'me'> | null; players: number; name: string | null }
export type Scope = 'daily' | 'week' | 'all';
export const leaders = (scope: Scope, mode: Mode | null, daily: number) => rpc<Leaders>('leaderboard', { p_player: player(), p_scope: scope, p_mode: mode, p_daily: daily });
export const setName = (name: string) => rpc<{ name?: string; error?: string }>('set_name', { p_player: player(), p_name: name });
