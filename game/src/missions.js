// The sortie: three missions with different goals — a ring slalom, a timed
// sprint, then a judged landing — so throttle and turn discipline pay off.

import { makeRng, clamp } from './random.js';
import { RUNWAY, terrainHeight } from './world.js';

export function buildCourse(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const rings = [];
  // Phase 1: eight generous rings weaving down the valley.
  let x = 0, z = 900, heading = 0;
  for (let i = 0; i < 8; i++) {
    heading += (rng() - 0.5) * 0.85;
    heading = clamp(heading, -0.75, 0.75);
    const step = 780 + rng() * 260;
    x += Math.sin(heading) * step;
    z -= Math.cos(heading) * step;
    x = clamp(x, -1500, 1500);
    const ground = terrainHeight(x, z, seed);
    rings.push({ x, y: Math.max(ground + 190, 330 + rng() * 320), z, r: 105, phase: 1, taken: false });
  }
  // Phase 2: five tighter rings on the run home toward the runway.
  const home = { x: RUNWAY.x, z: RUNWAY.z + 1500 };
  for (let i = 0; i < 5; i++) {
    const t = (i + 1) / 6;
    const rx = x + (home.x - x) * t + (rng() - 0.5) * 700;
    const rz = z + (home.z - z) * t;
    const ground = terrainHeight(rx, rz, seed);
    rings.push({ x: rx, y: Math.max(ground + 170, 300 + rng() * 260), z: rz, r: 82, phase: 2, taken: false });
  }
  return rings;
}

export const PHASES = [
  { name: 'MISSION 1 · THREAD 8 GOLDEN RINGS', time: 150 },
  { name: 'MISSION 2 · SPRINT 5 RINGS HOME', time: 95 },
  { name: 'MISSION 3 · LAND ON THE RUNWAY', time: 120 },
];

export function gradeFor(score, won) {
  if (!won) return score > 2600 ? 'C' : 'D';
  if (score >= 5200) return 'S';
  if (score >= 4200) return 'A';
  if (score >= 3200) return 'B';
  return 'C';
}

export function verdictFor(grade, won, reason) {
  if (!won) return reason || 'The valley wins this round, pilot.';
  return {
    S: 'Textbook. The valley applauds.',
    A: 'Smooth hands, sharp eyes.',
    B: 'Home safe, with stories to tell.',
    C: 'Down in one piece. Mostly.',
  }[grade];
}
