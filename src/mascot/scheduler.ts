/** Random-delay timers that can all be cancelled at once. */
export class Scheduler {
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private dead = false;

  constructor(private rand: () => number = Math.random) {}

  private delay(min: number, max: number): number {
    return min + this.rand() * (max - min);
  }

  later(minMs: number, maxMs: number, fn: () => void): void {
    if (this.dead) return;
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, this.delay(minMs, maxMs));
    this.timers.add(t);
  }

  every(minMs: number, maxMs: number, fn: () => void): void {
    const tick = () => {
      fn();
      this.later(minMs, maxMs, tick);
    };
    this.later(minMs, maxMs, tick);
  }

  cancelAll(): void {
    this.dead = true;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
  }
}
