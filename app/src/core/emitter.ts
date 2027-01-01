/** Lets React follow a plain game object with useSyncExternalStore. */
export class Observable {
  version = 0;
  private subs = new Set<() => void>();
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  changed() { this.version++; this.subs.forEach(f => f()); }
}
