import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameClock } from '../core/clock';
import type { BackGuard } from './App';

/** Leaving a game: the clock stops and the question is covered, so the pause cannot be used to think. */
export function useLeave(clock: () => GameClock | undefined, guard: BackGuard) {
  const [open, setOpen] = useState(false), isOpen = useRef(false);
  const set = useCallback((v: boolean) => { isOpen.current = v; const c = clock(); if (c) c.paused = v; setOpen(v); }, [clock]);
  useEffect(() => { guard.current = () => set(!isOpen.current); return () => { guard.current = null; }; }, [guard, set]);
  return { open, ask: () => set(true), stay: () => set(false) };
}
export function LeaveDialog({ open, note, stay, leave }: { open: boolean; note: string; stay: () => void; leave: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && d && !d.open) d.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return <dialog id="quit" ref={ref} onCancel={e => { e.preventDefault(); stay(); }}>
    <h2>Leave the show?</h2><p>{note}</p>
    <div className="row"><button id="bstay" autoFocus onClick={stay}>Keep playing</button><button id="bleave" className="quiet" onClick={leave}>Leave</button></div>
  </dialog>;
}
export const Reels = ({ n, id }: { n: number; id: string }) => <span id={id} role="img" aria-label={`${n} reels left`}>{[0, 1, 2].map(i => <i key={i} className={i < n ? '' : 'gone'} />)}</span>;
