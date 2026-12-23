import '../mascot/mascot.css';
import { createMascot } from '../mascot/mascot';
import type { Mood } from '../weather/types';

const LABELS: Record<Mood, string> = { sol: 'Sol', nublado: 'Nublado', chuva: 'Chuva', noite: 'Noite' };
const grid = document.getElementById('grid')!;
(Object.keys(LABELS) as Mood[]).forEach(mood => {
  const scene = document.createElement('div');
  scene.className = `scene ${mood}`;
  const host = document.createElement('div');
  const lbl = document.createElement('div');
  lbl.className = 'lbl';
  lbl.textContent = LABELS[mood];
  scene.append(host, lbl);
  grid.appendChild(scene);
  createMascot(host).setMood(mood);
});
