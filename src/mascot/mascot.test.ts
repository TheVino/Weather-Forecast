import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Scheduler } from './scheduler';
import { createMascot } from './mascot';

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
