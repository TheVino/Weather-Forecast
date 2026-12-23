import { describe, it, expect } from 'vitest';
import { coalesce } from './coalesce';

describe('coalesce', () => {
  it('requests during an in-flight run trigger exactly one follow-up', async () => {
    let runs = 0;
    let release!: () => void;
    const run = coalesce(() => { runs++; return new Promise<void>(r => (release = r)); });
    const first = run();
    void run(); void run();
    expect(runs).toBe(1);
    release();
    await new Promise(r => setTimeout(r, 0));
    expect(runs).toBe(2);
    release();
    await first;
    expect(runs).toBe(2);
  });
});
