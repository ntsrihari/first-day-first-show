import { useEffect, useRef } from 'react';
import { cash } from '../core/util';
/** An amount that rolls up to its new value. */
export function Money({ value, ...rest }: { value: number } & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null), from = useRef(0);
  useEffect(() => {
    const a = from.current, t0 = performance.now(); let raf = 0; from.current = value;
    const f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 450)); if (ref.current) ref.current.textContent = cash(a + (value - a) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <strong ref={ref} {...rest}>{cash(0)}</strong>;
}
