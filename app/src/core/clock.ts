/**
 * One clock per game. Time only moves through tick(), so pausing, leaving the tab and testing all work the same way:
 * no game reads the real time itself.
 */
export class GameClock {
  t = 0;
  paused = false;
  private jobs: { at: number; f: () => void }[] = [];
  private raf = 0;
  private last = 0;
  constructor(public onTick: (dt: number) => void = () => {}) {}
  after(ms: number, f: () => void) { this.jobs.push({ at: this.t + ms, f }); }
  tick(dt: number) {
    if (this.paused) return;
    this.t += dt;
    for (const j of this.jobs.filter(j => j.at <= this.t).sort((a, b) => a.at - b.at)) {
      const i = this.jobs.indexOf(j);
      if (i < 0) continue; // cleared by an earlier job
      this.jobs.splice(i, 1);
      j.f();
    }
    this.onTick(dt);
  }
  clear() { this.jobs = []; }
  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(100, now - this.last)); // a hidden tab comes back as one short step, not a lost round
      this.last = now;
      this.tick(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.clear(); }
}
