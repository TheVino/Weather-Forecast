import type { Mood } from '../weather/types';
import { Scheduler } from './scheduler';
import { EL, ER, EY, MOODS, svgFor } from './svg';

export interface Mascot {
  readonly mood: Mood | null;
  setMood(m: Mood): void;
  stop(): void;
}

const NS = 'http://www.w3.org/2000/svg';
const FADE_MS = 400;
let seq = 0; // module-level: svg ids must be unique across all mascots in the document
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const chance = (p: number) => Math.random() < p;

interface Layer { svg: SVGSVGElement; dispose(): void; removal?: ReturnType<typeof setTimeout> }

/** Wire random behaviour onto one svg. Returns a dispose that stops everything it started. */
function behave(svg: SVGSVGElement, mood: Mood, sched: Scheduler): () => void {
  const m = MOODS[mood];
  const q = <T extends Element>(s: string) => svg.querySelector<T>(s)!;
  const eyes = q<SVGGElement>('.eyes'), face = q<SVGGElement>('.face'), mouth = q<SVGGElement>('.mouth');
  const eyeEls = [...svg.querySelectorAll<SVGGElement>('.eye')];
  const anims = new Set<Animation>();
  let busy = false, hovering = false;

  const setLids = (s: number) => eyeEls.forEach(e => (e.style.transform = `scaleY(${s})`));
  const look = (dx: number, dy: number) => {
    eyes.style.transform = `translate(${dx}px,${dy}px)`;
    face.style.transform = `translate(${dx * .45}px,${dy * .4}px)`;
  };
  // Web Animations may be missing (old webview); skip the effect then.
  const fly = (el: Element, frames: Keyframe[], duration: number) => {
    if (typeof el.animate !== 'function') { el.remove(); return; }
    const a = el.animate(frames, { duration, easing: 'ease-in' });
    anims.add(a);
    a.onfinish = () => { anims.delete(a); el.remove(); };
  };

  // One-shot moves at random moments, never CSS loops: a looping animation repaints the
  // window every frame while it is visible (about half a CPU core in WebView2).
  const once = (el: Element | null, frames: Keyframe[], duration: number) => {
    if (!el || typeof el.animate !== 'function') return;
    const a = el.animate(frames, { duration, easing: 'ease-in-out' });
    anims.add(a);
    a.onfinish = () => anims.delete(a);
  };
  // Motion budget: ambient moves share ONE random slot every 8-18 s, so a mood with more
  // effects (sun: float, glow, rays; night: float, stars) moves no more often than the cloud.
  // Character beats (blink, glance, mood reactions) stay on their own timers.
  const body = svg.querySelector('.body'), shadow = svg.querySelector('.shadow');
  const glow = svg.querySelector('.glow'), rays = svg.querySelector<SVGGElement>('.rays');
  const stars = [...svg.querySelectorAll<SVGElement>('.star')];
  let turn = 0;
  const ambient: (() => void)[] = [() => {
    const d = rand(2800, 3600);
    once(body, [{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }], d);
    once(shadow, [{ transform: 'scaleX(1)', opacity: .18 }, { transform: 'scaleX(.85)', opacity: .11 }, { transform: 'scaleX(1)', opacity: .18 }], d);
  }];
  if (glow) ambient.push(() =>
    once(glow, [{ transform: 'scale(1)', opacity: .9 }, { transform: 'scale(1.12)', opacity: .6 }, { transform: 'scale(1)', opacity: .9 }], rand(2500, 4000)));
  if (rays) ambient.push(() => { rays.style.transform = `rotate(${(turn += rand(20, 50)).toFixed(1)}deg)`; });
  if (stars.length) ambient.push(() => stars.forEach(s => { s.style.opacity = rand(.2, 1).toFixed(2); }));
  sched.every(8000, 18000, () => ambient[Math.floor(Math.random() * ambient.length)]());

  const blink = () => {
    if (busy) return;
    setLids(.08);
    sched.later(90, 140, () => !busy && setLids(1));
  };
  sched.every(m.blink[0], m.blink[1], () => { blink(); if (chance(.2)) sched.later(220, 320, blink); });

  sched.every(2500, 7000, () => { // each glance repaints for .38 s: keep them sparse
    if (hovering || busy) return;
    if (chance(.4)) return look(0, 0);
    look(rand(-m.look, m.look), rand(-1.6, 1.4));
  });

  const react: Record<Mood, () => void> = {
    sol: () => {
      busy = true; eyes.classList.add('happy'); mouth.style.transform = 'scale(1.08,1.2)';
      sched.later(900, 1800, () => { eyes.classList.remove('happy'); mouth.style.transform = ''; busy = false; });
    },
    nublado: () => {
      busy = true; const s = chance(.5) ? 1 : -1;
      look(2.8 * s, 0); mouth.style.transform = `translateX(${2 * s}px) rotate(${-6 * s}deg)`;
      sched.later(1500, 3000, () => { mouth.style.transform = ''; look(0, 0); busy = false; });
    },
    chuva: () => {
      const x = chance(.5) ? EL - 1 : ER + 1;
      const t = document.createElementNS(NS, 'path');
      t.setAttribute('d', `M${x} ${EY + 5} q2 3.6 0 5 q-2 -1.4 0 -5z`);
      t.setAttribute('fill', '#bfdbfe');
      q('.tears').appendChild(t);
      fly(t, [{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'translateY(13px)', opacity: 0 }], rand(1400, 2200));
    },
    noite: () => {
      busy = true; const zz = q<SVGTextElement>('.zz');
      if (chance(.5)) { // yawn
        setLids(.08); mouth.style.transform = 'scale(2,2.6)';
        sched.later(1200, 1900, () => { mouth.style.transform = ''; setLids(1); busy = false; });
      } else {          // doze
        setLids(.08); zz.style.opacity = '.9';
        sched.later(2000, 4200, () => { setLids(1); zz.style.opacity = '0'; busy = false; });
      }
    },
  };
  sched.every(4000, 11000, () => { if (!busy && !hovering && chance(.55)) react[mood](); });

  const onMove = (e: MouseEvent) => {
    if (busy) return;
    hovering = true;
    const r = svg.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 120 - 60;
    const y = (e.clientY - r.top) / r.height * 110 - 58;
    look(Math.max(-3.5, Math.min(3.5, x / 12)), Math.max(-2, Math.min(2, y / 14)));
  };
  const onLeave = () => { hovering = false; look(0, 0); };
  document.addEventListener('mousemove', onMove); // eyes follow while the cursor is anywhere over the widget
  document.documentElement.addEventListener('mouseleave', onLeave);

  if (m.rain) {
    // Showers of 2-5 s with 4-12 s dry pauses: continuous drops kept the window repainting.
    const rain = q('.rain');
    let until = 0;
    const shower = () => { until = Date.now() + rand(2000, 5000); drop(); };
    const drop = () => {
      const l = document.createElementNS(NS, 'path');
      const x = rand(34, 86), y = rand(74, 80);
      l.setAttribute('d', `M${x} ${y} q2.6 4.5 0 6.2 q-2.6 -1.7 0 -6.2z`);
      l.setAttribute('fill', '#3b82f6');
      rain.appendChild(l);
      fly(l, [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${rand(18, 26)}px)`, opacity: 0 }], rand(450, 800));
      if (Date.now() < until) sched.later(90, 380, drop);
      else sched.later(4000, 12000, shower);
    };
    shower();
  }

  return () => {
    sched.cancelAll();
    document.removeEventListener('mousemove', onMove);
    document.documentElement.removeEventListener('mouseleave', onLeave);
    anims.forEach(a => a.cancel?.());
    anims.clear();
  };
}

export function createMascot(host: HTMLElement): Mascot {
  host.classList.add('mascot-host');
  let current: Layer | null = null;
  let mood: Mood | null = null;
  const layers = new Set<Layer>();

  const destroy = (l: Layer) => {
    clearTimeout(l.removal);
    l.dispose();
    l.svg.remove();
    layers.delete(l);
  };

  return {
    get mood() { return mood; },
    setMood(next) {
      if (next === mood) return;
      const old = current;
      const uid = `m${++seq}`;
      const tpl = document.createElement('template');
      tpl.innerHTML = svgFor(next, uid).trim(); // trusted constant SVG
      const svg = tpl.content.firstElementChild as SVGSVGElement;
      if (old) svg.style.opacity = '0';
      host.appendChild(svg);
      const layer: Layer = { svg, dispose: behave(svg, next, new Scheduler()) };
      layers.add(layer);
      current = layer; mood = next;
      if (old) {
        void svg.getBoundingClientRect(); // commit opacity 0 before fading
        svg.style.opacity = '1';
        old.svg.style.opacity = '0';
        old.removal = setTimeout(() => destroy(old), FADE_MS);
      }
    },
    stop() {
      layers.forEach(destroy);
      current = null; mood = null;
    },
  };
}
