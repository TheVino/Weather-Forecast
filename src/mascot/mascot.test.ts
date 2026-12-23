import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Scheduler } from './scheduler';
import { createMascot } from './mascot';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/mascot/mascot.css', 'utf8') // vitest runs from the repo root;

beforeEach(() => {
  vi.useFakeTimers();
  (Element.prototype as any).animate = () => ({ onfinish: null });
});
afterEach(() => vi.useRealTimers());

describe('Scheduler', () => {
  it('every fires repeatedly with random delays', () => {
    const fn = vi.fn();
    new Scheduler(() => 0.5).every(100, 300, fn);
    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(5);
  });

  it('cancelAll stops everything', () => {
    const fn = vi.fn();
    const s = new Scheduler(() => 0.5);
    s.every(100, 300, fn);
    s.later(50, 60, fn);
    s.cancelAll();
    vi.advanceTimersByTime(10000);
    expect(fn).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    s.later(1, 2, fn);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('createMascot', () => {
  it('setMood cross-fades and cleans up', () => {
    const host = document.createElement('div');
    const m = createMascot(host);
    m.setMood('chuva');
    m.setMood('sol');
    vi.advanceTimersByTime(400);
    expect(host.querySelectorAll('svg').length).toBe(1);
    expect(m.mood).toBe('sol');
    m.stop();
  });

  it('same mood is a no-op', () => {
    const host = document.createElement('div');
    const m = createMascot(host);
    m.setMood('sol');
    const first = host.querySelector('svg');
    m.setMood('sol');
    expect(host.querySelector('svg')).toBe(first);
    m.stop();
  });

  it('ids are unique across mascots', () => {
    const a = document.createElement('div'), b = document.createElement('div');
    document.body.append(a, b);
    const ma = createMascot(a), mb = createMascot(b);
    ma.setMood('sol');
    mb.setMood('chuva');
    mb.setMood('noite'); // mid cross-fade: two layers alive
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    ma.stop(); mb.stop(); a.remove(); b.remove();
  });

  it('stop clears timers and DOM', () => {
    const host = document.createElement('div');
    const m = createMascot(host);
    m.setMood('chuva');
    m.setMood('noite');
    m.stop();
    expect(vi.getTimerCount()).toBe(0);
    expect(host.querySelector('svg')).toBeNull();
    m.setMood('noite');
    expect(host.querySelector('svg')).not.toBeNull();
    m.stop();
  });

  it('no looping CSS animation: a visible loop repaints every frame (~0.5 core in WebView2)', () => {
    expect(css).toContain('.eyes'); // guard: the raw import really loaded the file
    expect(css).not.toMatch(/infinite/);
  });

  it('the body floats now and then, one run at a time, never on a loop', () => {
    const animate = vi.fn(() => ({ onfinish: null }));
    (Element.prototype as any).animate = animate;
    const host = document.createElement('div');
    const m = createMascot(host);
    m.setMood('nublado');
    const body = host.querySelector('.body');
    const floats = () => animate.mock.contexts.filter(c => c === body).length;
    vi.advanceTimersByTime(7000);
    expect(floats()).toBe(0); // first float waits at least 8 s
    vi.advanceTimersByTime(60000);
    expect(floats()).toBeGreaterThanOrEqual(3);
    for (const call of animate.mock.calls.filter((_, i) => animate.mock.contexts[i] === body)) {
      expect((call as unknown[])[1]).not.toMatchObject({ iterations: Infinity });
    }
    m.stop();
  });

  it('ambient moves share one budget: one every 8-18 s, whatever the mood offers', () => {
    const animate = vi.fn(() => ({ onfinish: null }));
    (Element.prototype as any).animate = animate;
    for (const mood of ['sol', 'noite'] as const) {
      animate.mockClear();
      const host = document.createElement('div');
      const m = createMascot(host);
      m.setMood(mood);
      const body = host.querySelector('.body'), glow = host.querySelector('.glow');
      const rays = host.querySelector<SVGGElement>('.rays'), star = host.querySelector<SVGElement>('.star');
      let moves = 0, raysWas = '', starWas = '';
      for (let t = 0; t < 180000; t += 100) {
        vi.advanceTimersByTime(100);
        if (rays && rays.style.transform !== raysWas) { moves++; raysWas = rays.style.transform; }
        if (star && star.style.opacity !== starWas) { moves++; starWas = star.style.opacity; }
      }
      moves += animate.mock.contexts.filter(c => c === body || c === glow).length;
      expect(moves).toBeGreaterThanOrEqual(180 / 18 - 1);
      expect(moves).toBeLessThanOrEqual(180 / 8);
      m.stop();
    }
  });

  it('rain comes in showers with dry pauses of at least 4 s', () => {
    const host = document.createElement('div');
    const m = createMascot(host);
    m.setMood('chuva');
    const rain = host.querySelector('.rain')!; // drops stay: the animate stub never finishes
    let last = rain.childElementCount, quiet = 0, longest = 0;
    for (let t = 0; t < 30000; t += 100) {
      vi.advanceTimersByTime(100);
      quiet = rain.childElementCount === last ? quiet + 100 : 0;
      last = rain.childElementCount;
      longest = Math.max(longest, quiet);
    }
    expect(last).toBeGreaterThan(5);
    expect(longest).toBeGreaterThanOrEqual(3900);
    m.stop();
  });

  it('eyes follow the cursor anywhere in the document and stop after stop()', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const m = createMascot(host);
    m.setMood('sol');
    const eyes = host.querySelector<SVGGElement>('.eyes')!;
    document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 300, clientY: 10 }));
    expect(eyes.style.transform).not.toBe('');
    document.documentElement.dispatchEvent(new MouseEvent('mouseleave'));
    expect(eyes.style.transform).toBe('translate(0px)');
    m.stop();
    eyes.style.transform = '';
    document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 300, clientY: 10 }));
    expect(eyes.style.transform).toBe('');
    host.remove();
  });
});
