import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Mode, QuizMode, Result } from '../types';
import { Content, loadContent } from '../content/content';
import { heat, hush } from '../core/fx';
import { wake } from '../core/sound';
import { isArcade } from '../quiz/modes';
import { dayNumber } from '../core/util';
import { ONLINE, OnlineRun, type Posted } from '../online/online';
import { Arcade } from './Arcade';
import { Board } from './Board';
import { End } from './End';
import { Home } from './Home';
import { Play } from './Play';
import { Vault, Wall } from './Collections';

export type Screen = { at: 'home' | 'vault' | 'wall' | 'board' } | { at: 'play'; mode: Mode; run: number } | { at: 'end'; result: Result; posted: Promise<Posted> | null };
/** A running game sets this so that the back button asks first. Returns true when it handled the press. */
export type BackGuard = { current: (() => void) | null };
/** How many rounds the running game has got through. */
export type Progress = { current: (() => number) | null };

export function App() {
  const [content, setContent] = useState(() => new Content());
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<Screen>({ at: 'home' });
  const guard: BackGuard = useRef<(() => void) | null>(null);
  const progress: Progress = useRef<(() => number) | null>(null), online = useRef<OnlineRun | null>(null);
  const at = useRef(screen.at); at.current = screen.at;

  const load = useCallback(() => { setFailed(false); loadContent(setContent).catch(() => setFailed(true)); }, []);
  useEffect(load, [load]);
  const go = useCallback((s: Screen) => {
    if (s.at === 'home') { hush(); heat(1); }
    else try { if (!history.state?.in) history.pushState({ in: 1 }, ''); } catch { /* some viewers block history: the on-screen buttons still work */ }
    setScreen(s); scrollTo(0, 0);
  }, []);
  const home = useCallback(() => go({ at: 'home' }), [go]);
  useEffect(() => {
    const back = () => {
      if (guard.current) { try { history.pushState({ in: 1 }, ''); } catch { /* same */ } guard.current(); } else if (at.current !== 'home') home();
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, [home]);
  // phones often close a tab without warning, so note how far the player got whenever the page is hidden
  useEffect(() => {
    const note = () => { if (document.visibilityState === 'hidden' && progress.current) online.current?.progress(progress.current()); };
    document.addEventListener('visibilitychange', note);
    return () => document.removeEventListener('visibilitychange', note);
  }, []);
  const play = useCallback((mode: Mode) => { wake(); online.current = ONLINE ? new OnlineRun(mode, mode === 'daily' ? dayNumber() : null) : null; go({ at: 'play', mode, run: Date.now() }); }, [go]);
  const over = useCallback((result: Result) => { go({ at: 'end', result, posted: online.current?.finish(result) ?? null }); online.current = null; }, [go]);
  const quit = useCallback(() => { online.current?.quit(); online.current = null; home(); }, [home]);

  return (
    <Guarded onReset={home}>
      {screen.at === 'home' && <Home content={content} failed={failed} retry={load} play={play} open={p => go({ at: p })} />}
      {screen.at === 'play' && (isArcade(screen.mode)
        ? <Arcade key={screen.run} mode={screen.mode} content={content} over={over} home={quit} guard={guard} progress={progress} />
        : <Play key={screen.run} mode={screen.mode as QuizMode} content={content} over={over} home={quit} guard={guard} progress={progress} />)}
      {screen.at === 'end' && <End result={screen.result} posted={screen.posted} content={content} play={play} home={home} board={() => go({ at: 'board' })} />}
      {screen.at === 'vault' && <Vault content={content} home={home} />}
      {screen.at === 'board' && <Board home={home} />}
      {screen.at === 'wall' && <Wall content={content} home={home} />}
    </Guarded>
  );
}

/** If one screen breaks, the player gets a way home instead of a blank page. */
class Guarded extends Component<{ children: ReactNode; onReset: () => void }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.broken) return this.props.children;
    return <section className="screen on"><h1>Reel cut!</h1><p>Something went wrong in that game. Your saved progress is safe.</p><button className="big" onClick={() => { this.props.onReset(); this.setState({ broken: false }); }}>Back to the theatre</button></section>;
  }
}
