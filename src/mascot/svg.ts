import type { Mood } from '../weather/types';

const NS = 'http://www.w3.org/2000/svg';
export const EY = 58, EL = 52.5, ER = 67.5; // eye centre y, left x, right x

export interface MoodDef {
  g: [string, string, string];
  lid: number;
  blush: boolean;
  look: number;
  blink: [number, number];
  rain?: boolean;
  brows: string;
}

export const MOODS: Record<Mood, MoodDef> = {
  sol:     { g: ['#ffffff', '#fdf7ee', '#e4d3bd'], lid: 0,   blush: true,  look: 3.2, blink: [1800, 5500],
             brows: 'M48 48.5 Q52.5 45.6 57 47.6 M63 47.6 Q67.5 45.6 72 48.5' },
  nublado: { g: ['#f8fafc', '#dde3ea', '#a3afbd'], lid: 4.3, blush: false, look: 2.4, blink: [2500, 7000],
             brows: 'M48.5 49.6 L57 49 M63 49 L71.5 49.6' },
  chuva:   { g: ['#e5eaf1', '#a3b3c6', '#5f7189'], lid: 0,   blush: false, look: 2.6, blink: [1500, 4500], rain: true,
             brows: 'M46.5 50.5 L55.5 47 M73.5 50.5 L64.5 47' },
  noite:   { g: ['#f1f3ff', '#c3cbf7', '#7c86d8'], lid: 5.2, blush: true,  look: 1.8, blink: [3000, 8000],
             brows: 'M48.5 50.2 Q52.5 49 56.5 50.2 M63.5 50.2 Q67.5 49 71.5 50.2' },
};

const MOUTHS: Record<Mood, (u: string) => string> = {
  // open smile with tongue
  sol: u => `
      <clipPath id="mc-${u}"><path d="M55.2 66.6 Q60 67.6 64.8 66.6 Q64.2 71.6 60 71.6 Q55.8 71.6 55.2 66.6Z"/></clipPath>
      <path d="M55.2 66.6 Q60 67.6 64.8 66.6 Q64.2 71.6 60 71.6 Q55.8 71.6 55.2 66.6Z" fill="url(#mg-${u})"/>
      <ellipse cx="60" cy="71.4" rx="2.6" ry="1.5" fill="#f472b6" clip-path="url(#mc-${u})"/>
      <path d="M56.2 67.1 Q60 67.9 63.8 67.1" stroke="#fff" stroke-width=".5" opacity=".5" fill="none"/>`,
  // soft closed smile (thick crescent)
  nublado: () => `<path d="M55.5 67.2 Q60 69.8 64.5 67.2 Q64.9 68 64.3 68.7 Q60 72.2 55.7 68.7 Q55.1 68 55.5 67.2Z" fill="#334155"/>`,
  // small trembling frown
  chuva: u => `<path d="M55.5 71.5 Q60 65.8 64.5 71.5 Q64.6 72.6 63.6 72.4 Q60 69.4 56.4 72.4 Q55.4 72.6 55.5 71.5Z" fill="url(#mg-${u})"/>`,
  // small round sleepy mouth (yawns)
  noite: u => `<ellipse cx="60" cy="68.8" rx="2" ry="1.6" fill="url(#mg-${u})"/>`,
};

function eye(u: string, cx: number, side: string, m: MoodDef): string {
  const top = EY - 6.2, edge = top + m.lid;
  return `
      <g class="eye">
        <clipPath id="ec-${u}-${side}"><ellipse cx="${cx}" cy="${EY}" rx="4.6" ry="5.8"/></clipPath>
        <g class="open">
          <ellipse cx="${cx}" cy="${EY}" rx="4.4" ry="5.6" fill="url(#eg-${u})"/>
          <circle cx="${cx + 1.5}" cy="${EY - 2.1}" r="1.6" fill="#fff"/>
          <circle cx="${cx - 1.3}" cy="${EY + 2.2}" r=".75" fill="#fff" opacity=".85"/>
          ${m.lid ? `<g clip-path="url(#ec-${u}-${side})">
            <path d="M${cx - 5} ${top} V${edge} Q${cx} ${edge + 1.8} ${cx + 5} ${edge} V${top}Z" fill="url(#g-${u})"/>
            <path d="M${cx - 5} ${edge} Q${cx} ${edge + 1.8} ${cx + 5} ${edge}" stroke="#334155" stroke-width="1" fill="none"/>
          </g>` : ''}
        </g>
        <path class="joy" d="M${cx - 4.4} ${EY + 1.2} Q${cx} ${EY - 5.5} ${cx + 4.4} ${EY + 1.2} Q${cx} ${EY - 2.6} ${cx - 4.4} ${EY + 1.2}Z" fill="#1e293b"/>
      </g>`;
}

export function svgFor(mood: Mood, uid: string): string {
  const m = MOODS[mood], u = uid;
  const sun = `
      <circle class="glow" cx="94" cy="26" r="24" fill="url(#glow-${u})"/>
      <g class="rays" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round">
        ${[0, 45, 90, 135, 180, 225, 270, 315].map(a => {
          const r = a * Math.PI / 180;
          return `<line x1="${94 + Math.cos(r) * 16}" y1="${26 + Math.sin(r) * 16}" x2="${94 + Math.cos(r) * 21}" y2="${26 + Math.sin(r) * 21}"/>`;
        }).join('')}
      </g>
      <circle cx="94" cy="26" r="12" fill="url(#sun-${u})"/>`;
  const moon = `
      <mask id="mm-${u}"><rect width="120" height="110" fill="#fff"/><circle cx="99" cy="20" r="10" fill="#000"/></mask>
      <circle cx="94" cy="24" r="11" fill="#fef3c7" mask="url(#mm-${u})"/>
      ${[[14, 14], [30, 8], [52, 12], [22, 30], [108, 48]].map(([x, y]) => `<circle class="star" cx="${x}" cy="${y}" r="1.3" fill="#fff"/>`).join('')}`;
  return `
    <svg viewBox="0 0 120 110" xmlns="${NS}">
      <defs>
        <radialGradient id="g-${u}" gradientUnits="userSpaceOnUse" cx="46" cy="26" r="68" fx="44" fy="24">
          <stop offset="0" stop-color="${m.g[0]}"/><stop offset=".55" stop-color="${m.g[1]}"/><stop offset="1" stop-color="${m.g[2]}"/>
        </radialGradient>
        <radialGradient id="eg-${u}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#0b1220"/></radialGradient>
        <radialGradient id="mg-${u}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#7f1d3a"/><stop offset="1" stop-color="#2a0f18"/></radialGradient>
        <radialGradient id="sun-${u}"><stop offset="0" stop-color="#fef08a"/><stop offset="1" stop-color="#f59e0b"/></radialGradient>
        <radialGradient id="glow-${u}"><stop offset="0" stop-color="#fde047" stop-opacity=".55"/><stop offset="1" stop-color="#fde047" stop-opacity="0"/></radialGradient>
      </defs>
      ${mood === 'sol' ? sun : ''}${mood === 'noite' ? moon : ''}
      <g class="rain"></g>
      <ellipse class="shadow" cx="60" cy="102" rx="30" ry="4" fill="#0f172a"/>
      <g class="body">
        <g fill="url(#g-${u})">
          <circle cx="38" cy="60" r="18"/><circle cx="60" cy="46" r="24"/><circle cx="83" cy="58" r="17"/>
          <rect x="36" y="52" width="49" height="26" rx="12"/>
        </g>
        <ellipse cx="49" cy="32" rx="9" ry="4" fill="#fff" opacity=".75" transform="rotate(-28 49 32)"/>
        <ellipse cx="30" cy="54" rx="4" ry="2.2" fill="#fff" opacity=".55" transform="rotate(-40 30 54)"/>
        <g class="face">
          ${m.blush ? `<ellipse cx="45" cy="66" rx="4.2" ry="2.5" fill="#fb7185" opacity=".35"/><ellipse cx="75" cy="66" rx="4.2" ry="2.5" fill="#fb7185" opacity=".35"/>` : ''}
          <path d="${m.brows}" stroke="#334155" stroke-width="2" stroke-linecap="round" fill="none"/>
          <g class="mouth">${MOUTHS[mood](u)}</g>
          <text class="zz" x="80" y="38" font-size="9" font-weight="700" fill="#e0e7ff" opacity="0">z</text>
        </g>
        <g class="tears"></g>
        <g class="eyes">${eye(u, EL, 'L', m)}${eye(u, ER, 'R', m)}</g>
      </g>
    </svg>`;
}
