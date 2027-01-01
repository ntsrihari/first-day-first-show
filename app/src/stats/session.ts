import { auth, rpc } from '../online/online';
/** The owner's sign-in. Kept for this tab only, so closing it signs out. */
const K = 'fdfs:stats';
interface Session { access: string; refresh: string; until: number }
const read = (): Session | null => { try { return JSON.parse(sessionStorage.getItem(K) ?? 'null'); } catch { return null; } };
const keep = (d: Awaited<ReturnType<typeof auth>>) => { const s = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in - 60) * 1000 }; try { sessionStorage.setItem(K, JSON.stringify(s)); } catch { /* signed in until reload */ } return s; };
let now = read();
export const signedIn = () => !!now;
export const signOut = () => { now = null; try { sessionStorage.removeItem(K); } catch { /* same */ } };
export async function signIn(email: string, password: string) { now = keep(await auth('password', { email, password })); }
export async function ask<T>(fn: string, args: object = {}): Promise<T> {
  if (!now) throw new Error('Sign in first');
  if (Date.now() > now.until) try { now = keep(await auth('refresh_token', { refresh_token: now.refresh })); } catch (e) { signOut(); throw e; }
  return rpc<T>(fn, args, now.access);
}
