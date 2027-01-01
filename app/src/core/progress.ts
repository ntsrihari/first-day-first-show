import type { Result } from '../types';
import { store } from './store';
import { cash, dayNumber } from './util';

export const RANKS: [number, string][] = [[0, 'Background dancer'], [300, 'Hero’s friend'], [1200, 'Second hero'], [3500, 'Hero'], [9000, 'Mass hero'], [20000, 'Silver jubilee star'], [50000, 'Box office legend']];
export const rankOf = (total: number) => RANKS.findLastIndex(r => total >= r[0]);
export function rank(total = store.get('total', 0)) {
  const k = rankOf(total), n = RANKS[k + 1];
  return { name: RANKS[k][1], next: n ? `${cash(n[0] - total)} to ${n[1]}` : 'Top rank', part: n ? (total - RANKS[k][0]) / (n[0] - RANKS[k][0]) : 1 };
}
export const days = () => store.get('days', { n: 0, last: 0 });
export const dailyScore = () => store.get<number | null>('daily:' + dayNumber(), null);

/** Banks a finished game and says what was special about it. Called once per game. */
export function settle(r: Result) {
  const today = dayNumber(), total = store.get('total', 0), best = store.get('best', 0), was = rankOf(total), now = rankOf(total + r.keep);
  store.set('total', total + r.keep);
  if (r.keep > store.get('best:' + r.mode, 0)) store.set('best:' + r.mode, r.keep);
  if (r.keep > best) store.set('best', r.keep);
  const d = days();
  if (d.last !== today) store.set('days', { n: d.last === today - 1 ? d.n + 1 : 1, last: today });
  if (r.daily && dailyScore() == null) store.set('daily:' + today, r.keep);
  const line = now > was ? `Promoted. You are now: ${RANKS[now][1]}.`
    : r.keep > best ? 'That is your best collection yet.'
    : !r.won && r.pot > best ? `You had ${cash(r.pot)} on the table. Banking it would have been your best.`
    : `${cash(best - r.keep + 1)} more would beat your best.`;
  return { line, party: r.won || r.keep > best || now > was };
}
