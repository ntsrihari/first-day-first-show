export interface Film { id: string; t: string; y: number; d: string[]; s: string[]; m: string[]; clues: string[]; page: string; rev?: number; flags?: string[]; /** Day number it was approved. */ on?: number }
export type Tier = 1 | 2 | 3;
export interface Meme {
  id: string; tag: string; from: string; until: string | null; ask: string; lines: string[]; opts: string[]; ans: string; src: string[]; flags?: string[]; on?: number;
  /** The line as words in order. Present only on memes that can be caught in Dialogue Drop. */
  say?: string[]; use?: string; by?: string; tier?: Tier;
}
export type Line = Meme & Required<Pick<Meme, 'say' | 'use' | 'by' | 'tier'>>;
/** One film's songs. h: 1 hit, 2 deep cut, 3 ultra niche. */
export interface Album { id: string; f: string; y: number; m: string; d: string[]; s: string[]; tr: { t: string; by: string[] }[]; h: Tier; page: string; rev?: number; flags?: string[]; on?: number }
export type QuizMode = 'daily' | 'blast' | 'meme' | 'plot' | 'crew' | 'link' | 'odd' | 'first' | 'mix';
export type ArcadeMode = 'auto' | 'rush' | 'drop' | 'tower';
export type Mode = QuizMode | ArcadeMode;
export interface Subject { id: string; t: string; href?: string; film?: Film }
/** One answered question or arcade round: what it was, its kind, right or wrong, seconds taken. */
export type Move = [item: string, kind: string, ok: boolean, sec: number];
/** What every game hands over when it ends. */
export interface Result { mode: Mode; won: boolean; /** The player walked out before the end. */ left?: boolean; moves: Move[]; pot: number; keep: number; daily: boolean; log: { f: Subject; ok: boolean }[]; times: number[]; marks: string[]; title?: string; note?: string }
