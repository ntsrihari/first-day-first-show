import type { ArcadeMode, Mode, QuizMode } from '../types';
import type { Content } from '../content/content';
import { riders, songsOf } from '../arcade/auto';
export type Kind = 'plot' | 'crew' | 'link' | 'odd' | 'trend' | 'first';
/** Eight questions a show. The plot question is the climax. */
export const ORDER: Kind[] = ['crew', 'odd', 'link', 'first', 'trend', 'link', 'odd', 'plot'];
export const KINDS: Record<QuizMode, Kind[]> = { daily: ORDER, mix: ORDER, blast: ['first', 'crew', 'odd', 'trend', 'link'], meme: ['trend'], plot: ['plot'], crew: ['crew'], link: ['link'], odd: ['odd'], first: ['first'] };
export const INFO: Record<Mode, { n: string; d: string; c: string; isNew?: boolean }> = {
  auto: { n: 'Share Auto DJ', d: 'Crazy fans, one stereo. Play each their composer.', c: '#0a7a3c', isNew: true },
  rush: { n: 'Meme Rush', d: 'Tiny memes, 4 seconds each. Faster and faster.', c: '#d1122b', isNew: true },
  drop: { n: 'Dialogue Drop', d: 'Catch falling words. Niche memes pay 10 times more.', c: '#7a1fa2', isNew: true },
  tower: { n: 'Cut-out Tower', d: 'Stack your hero to the sky. One thumb.', c: '#0a5fb4', isNew: true },
  daily: { n: "Today's show", d: '', c: '#c4162b' },
  blast: { n: '60-second blast', d: 'One minute. As many hits as you can.', c: '#c2410c' },
  meme: { n: 'Meme show', d: 'Right meme, right moment.', c: '#c0267a' },
  plot: { n: 'Kadhai sollu', d: 'Read the story. Name the film.', c: '#5b2a9d' },
  crew: { n: 'Title card', d: 'Year, music, director, star. Which film?', c: '#0a6b52' },
  link: { n: 'Common factor', d: 'Two films, one person in both.', c: '#0b6d86' },
  odd: { n: 'Odd one out', d: 'Three share a star. Catch the fourth.', c: '#a3152a' },
  first: { n: 'Which came first?', d: 'Four films. Pick the oldest.', c: '#8a5a00' },
  mix: { n: 'Matinee', d: 'All the games mixed, never the same.', c: '#3b2fb0' },
};
export const isArcade = (m: Mode): m is ArcadeMode => m === 'auto' || m === 'rush' || m === 'drop' || m === 'tower';
const WALL: Mode[] = ['auto', 'rush', 'drop', 'tower', 'blast', 'meme', 'plot', 'crew', 'link', 'odd', 'first', 'mix'];
/** A game with nothing to play yet is not shown. */
export const playable = (c: Content) => WALL.filter(m => (m === 'auto' ? riders(songsOf(c.music())).length >= 5 : m === 'meme' ? c.trends().length >= 8 : m === 'drop' ? c.lines().length >= 6 : isArcade(m) || c.pool().length >= 12));
