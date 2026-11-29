import { noise2, smoothstep } from './util.js';
import { waterAt, WATER, FORT_X, MARCH_X } from './constants.js';
import { fortGround } from './fortplan.js';
import { marchGround } from './marchplan.js';

// Battlefield heightmap. Only the field region (|x|,|z| < 400) has relief; elsewhere ground is y=0.
export const FIELD = { X: 190, Z: 212, PLAY_X: 182, PLAY_Z: 205 };

export const unionRidgeZ = (x) => -128 + 10 * Math.sin(x * 0.02);
export const confRidgeZ = (x) => 125 + 8 * Math.sin(x * 0.025 + 1);

export const HILLS = [
  { name: 'Round Top', x: 150, z: -55, r: 38, h: 20 },
  { name: 'Little Round Top', x: 108, z: -98, r: 22, h: 11 },
  { name: "Culp's Hill", x: -140, z: -100, r: 30, h: 11 },
  { name: 'Cemetery Hill', x: -85, z: -125, r: 22, h: 4 },
  { name: 'Oak Hill', x: -130, z: 112, r: 32, h: 9 },
  { name: 'Herbst Knoll', x: 110, z: 100, r: 22, h: 6 },
  { name: 'Center Rise', x: -20, z: 75, r: 25, h: 2.5 },
];

export function fieldHeight(x, z) {
  if (x < -400 || x > 400 || z < -400 || z > 400) return 0;
  let h = 0;
  const ur = unionRidgeZ(x);
  h += 6 * Math.exp(-(((z - ur) / 22) ** 2));
  const cr = confRidgeZ(x);
  h += 5.5 * Math.exp(-(((z - cr) / 20) ** 2));
  for (const k of HILLS) {
    const d2 = ((x - k.x) ** 2 + (z - k.z) ** 2) / (k.r * k.r);
    h += k.h * Math.exp(-d2 * 1.6);
  }
  h += noise2(x * 0.025 + 7.3, z * 0.025 - 3.1) * 1.8 + noise2(x * 0.09, z * 0.09) * 0.35;
  const az = Math.abs(z), ax = Math.abs(x);
  // Flatten near the rail lines / depots at the back of each side
  h *= 1 - smoothstep(168, 186, az);
  // Natural berms along the east/west edges (not over the track lanes)
  h += smoothstep(165, 186, ax) * 10 * (1 - smoothstep(184, 192, az));
  return h;
}

export function groundHeight(x, z) {
  // the Naval map: the harbour bed under the water (the quays stand at y = 0, as everywhere)
  // Fort Sumter: its island, the beach before it, and the harbour bed round it
  // the March: the river's bed, its banks, and the fields either side
  // the Convoy: the flat country the trains run across (drawn streaming past them; here it stands still)
  if (x > 20000) return 0;
  if (x > 17000) return marchGround(x - MARCH_X, z);
  if (x > 14000) return fortGround(x - FORT_X, z);
  if (x > 11000) return waterAt(x, z) > -Infinity ? WATER.bed : 0;
  return fieldHeight(x, z);
}
// what a ball, a shot or a ray strikes going down: the earth, or the water over it
export function floorHeight(x, z) {
  const g = groundHeight(x, z), w = waterAt(x, z);
  return w > g ? w : g;
}
