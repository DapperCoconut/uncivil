// Engineer structures, shared by the server (rules, damage) and the client (drawing, collision, its own movement).
//   barricade  a wall of logs and planks. Solid; stops the enemy's bullets (and only the enemy's). Short enough to
//              shoot over standing, tall enough to hide a crouching soldier. Slowest to build.
//   stakes     a row of sharpened stakes. Solid, but bullets fly between them. Bites whoever touches it, or hacks at it.
//   caltrops   iron spikes scattered over a square. Enemies crossing it are slowed, and wear it away as they go.
//   sandbags   the trowel's wall (laid in place of the barricade): weaker, but `proof` against balls and fire. Only
//              blades, blasts and cannon shot wear it down.
// A Flame Trap (Ignis + Stick) cast onto one of your side's finished barricades, stakes or caltrops melts into it
// instead of being laid: the work turns molten for the rest of its life (see MOLTEN).
// A structure is laid out as a frame, then hammered up: it is solid (and does its work) only once finished.
import { groundHeight } from './terrain.js';
import { regionOf, viewRegion, fieldOX, WATER } from './constants.js';
import { TRAIN_EXTENT } from './train.js';

export const STRUCTS = {
  // w: width (across the view when placed), d: depth, h: height; hp; strikes: hammer blows to build it
  barricade: { key: 'barricade', name: 'Barricade', w: 3.0, d: 0.5, h: 1.42, hp: 320, strikes: 14, max: 2, shots: true },
  stakes: { key: 'stakes', name: 'Stakes', w: 3.0, d: 1.1, h: 1.25, hp: 160, strikes: 7, max: 3 },
  caltrops: { key: 'caltrops', name: 'Caltrops', w: 2.6, d: 2.6, h: 0.12, hp: 100, strikes: 3, max: 3 },
  sandbags: { key: 'sandbags', name: 'Sandbags', w: 3.0, d: 0.9, h: 1.3, hp: 150, strikes: 11, max: 2, shots: true, proof: true },
};
// the kind of work Q lays out: a barricade, or sandbags with the trowel
export const wallKind = (trowel) => (trowel ? 'sandbags' : 'barricade');
export const STRUCT_KEYS = ['barricade', 'stakes', 'caltrops', 'sandbags'];
// how close you must be to place or hammer; how often the hammer falls (s); the solid height that can't be jumped
export const BUILD = { reach: 6.5, hammerReach: 3.4, rate: 0.36, wall: 2.4 };
// stakes: damage on a touch (and to a blade that hacks at them), and how often one soldier can be bitten (ms)
export const STAKE = { touch: 7, bleed: 3, hack: 10, every: 750 };
// a sapper's spade banks earth against a finished barricade or stakes (not caltrops): `hp` x the strength, and it takes
// `armor` x the damage. Once per structure. `reach`: how near its edge you must stand.
export const REINFORCE = { hp: 1.5, armor: 0.65, reach: 3.2, rate: 1 };
export const canReinforce = (s) => !!s && s.done && !s.rf && s.kind !== 'caltrops';
// the most hit points a structure can have (more once reinforced)
export const structMax = (s) => STRUCTS[s.kind].hp * (s.rf ? REINFORCE.hp : 1);
// caltrops: the speed of an enemy crossing them, and the wear they take a second for each enemy walking on them
export const CALTROP = { slow: 0.42, wear: 7 };
// Molten works (a Flame Trap cast onto them). All are proof against fire.
//   barricade: a comrade shooting across it from behind (within `cover` m of its face, `side` m past its ends) fires
//              hotshot, every round
//   stakes:    bite for `touch` (a blade hacking at them takes `hack`), and set a little fire on whoever they bite
//   caltrops:  `burn` damage a second to an enemy standing on them, dealt every `tick` ms
// `reach`: how far from your feet (or the trap's spot) a work can be to take the flame
export const MOLTEN = { kinds: ['barricade', 'stakes', 'caltrops'], reach: 1.4, cover: 2.2, side: 0.5, touch: 11, hack: 15, burn: 4, tick: 500 };
export const canMelt = (s) => !!s && s.done && !s.molten && MOLTEN.kinds.includes(s.kind);
// The molten barricade of `team` a soldier at (x,y,z), looking along (fx,fz), is shooting across from behind, if any
export function moltenCover(structs, team, x, y, z, fx, fz) {
  for (const s of structs) {
    if (!s.molten || !s.done || s.kind !== 'barricade' || s.team !== team) continue;
    const S = STRUCTS[s.kind];
    const dx = x - s.x, dz = z - s.z;
    const c = Math.cos(s.ry), sn = Math.sin(s.ry);
    const lx = c * dx - sn * dz, lz = sn * dx + c * dz;
    if (Math.abs(lx) > S.w / 2 + MOLTEN.side || Math.abs(lz) > S.d / 2 + MOLTEN.cover || Math.abs(lz) < S.d / 2 - 0.05) continue;
    if (Math.abs(y - (s.y != null ? s.y : groundHeight(s.x, s.z))) > 1.6) continue;
    // looking across it, towards the far side
    const flz = sn * fx + c * fz;
    if (flz * lz < 0 && Math.abs(flz) > 0.2) return s;
  }
  return null;
}

// corners of a w x d footprint centred on (x,z), turned by ry
function corners(x, z, ry, w, d) {
  const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2;
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [x + c * lx + s * lz, z - s * lx + c * lz]);
}
// the ground a structure stands on: its centre, and the lowest point under it (so it never floats on a slope)
// On the Naval map there is no ground to speak of: a work stands on the deck, pier or quay under the engineer's feet
// (`env`: the physics, `yRef`: how high he stands), and `wet` says some of it would hang out over the water.
export function footing(kind, x, z, ry, env = null, yRef = 0) {
  const S = STRUCTS[kind];
  // (at Fort Sumter too: a work on the terreplein, the casemates' second tier, the landing stage or the gunboat's deck)
  const deck = !!env && (viewRegion(x) === 'naval' || viewRegion(x) === 'fort');
  const at = deck ? (px, pz) => env.groundAt(px, pz, yRef + 0.6, 0.05) : groundHeight;
  const gc = at(x, z);
  let gmin = gc, gmax = gc;
  for (const [cx, cz] of corners(x, z, ry, S.w, S.d)) {
    const g = at(cx, cz);
    gmin = Math.min(gmin, g);
    gmax = Math.max(gmax, g);
  }
  // (Fort Sumter's parade and beach stand level with the harbour: only ground under the water is wet there)
  return { y: gc, gmin, gmax, wet: deck && gmin < WATER.surface + (viewRegion(x) === 'fort' ? -0.05 : 0.3) };
}

// box collider (the physics format) from a centre, half-extents and yaw; flags mark what it is for
function box(s, cx, cy, cz, hx, hy, hz, flags) {
  return { x: cx, y: cy, z: cz, hx, hy, hz, cos: Math.cos(s.ry), sin: Math.sin(s.ry), nr: false, door: false, stamp: 0,
    dyn: true, sid: s.id, team: s.team, kind: s.kind, ext: Math.hypot(hx, hz), ...flags };
}
// The colliders of a finished structure: what stops bodies (tall, so it can't be hopped) and what stops shots.
export function structColliders(s) {
  const S = STRUCTS[s.kind];
  if (s.kind === 'caltrops') return [];
  // (where it stands is fixed when it is laid out: s.y, and s.gmin the lowest point under it)
  const f = s.gmin != null && s.y != null ? { y: s.y, gmin: s.gmin } : footing(s.kind, s.x, s.z, s.ry);
  const bottom = f.gmin - 0.35;
  const out = [];
  // bodies: a wall too tall to jump (it never stops a shot, or a camera)
  const top = f.y + BUILD.wall;
  out.push(box(s, s.x, (bottom + top) / 2, s.z, S.w / 2, (top - bottom) / 2, S.d / 2, { noShot: true }));
  if (S.shots) {
    // the barricade itself: it stops the enemy's bullets, and can be hacked at
    const t2 = f.y + S.h;
    out.push(box(s, s.x, (bottom + t2) / 2, s.z, S.w / 2, (t2 - bottom) / 2, S.d / 2, { noMove: true, hit: true }));
  } else {
    // stakes: shots pass between them, but a blade can hack at them
    const t2 = f.y + S.h;
    out.push(box(s, s.x, (bottom + t2) / 2, s.z, S.w / 2, (t2 - bottom) / 2, S.d / 2, { noMove: true, noShot: true, hit: true }));
  }
  return out;
}

// Is (x,z) on the structure's footprint (grown by `pad`)? Height is checked against its footing.
export function onFootprint(s, x, y, z, pad = 0) {
  const S = STRUCTS[s.kind];
  const dx = x - s.x, dz = z - s.z;
  const c = Math.cos(s.ry), sn = Math.sin(s.ry);
  const lx = c * dx - sn * dz, lz = sn * dx + c * dz;
  if (Math.abs(lx) > S.w / 2 + pad || Math.abs(lz) > S.d / 2 + pad) return false;
  return Math.abs(y - (s.y != null ? s.y : groundHeight(s.x, s.z))) < 1.6;
}

// separating-axis test of two turned rectangles
function rectsOverlap(a, b) {
  for (const r of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const p = r[i], q = r[(i + 1) % 4];
      const nx = -(q[1] - p[1]), nz = q[0] - p[0];
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const [x, z] of a) { const v = x * nx + z * nz; amin = Math.min(amin, v); amax = Math.max(amax, v); }
      for (const [x, z] of b) { const v = x * nx + z * nz; bmin = Math.min(bmin, v); bmax = Math.max(bmax, v); }
      if (amax < bmin || bmax < amin) return false;
    }
  }
  return true;
}

// Can a structure go here? Returns '' if so, or why not.
// structs: the structures already standing (finished or not): [{kind, x, z, ry}]
// yRef: how high the engineer stands (on the Naval map a work goes on the deck, pier or quay he stands on)
export function placeProblem(env, structs, kind, x, z, ry, yRef = 0) {
  const S = STRUCTS[kind];
  if (!S) return 'unknown';
  if (regionOf(x) !== 'field') return 'Only on the battlefield.';
  // (the town's streets end sooner, east and west, than the fields of Gettysburg)
  const lx = x - fieldOX(x);
  if (Math.abs(lx) > (viewRegion(x) === 'town' || viewRegion(x) === 'march' ? 114 : 178) || Math.abs(z) > 172) return 'Too close to the edge of the field.';
  // keep the depots and their tracks clear (where this room's field trains run)
  for (const tr of env.trains) {
    const def = tr && tr.def;
    if (!def || def.kind !== 'field') continue;
    // (on the Naval map only the steamer's slip and the edge of the quay beside it: the rest of the quay is fair game)
    // (at Fort Sumter the steamer's berth, and the golems' landing on the gorge wall: only what stands up there)
    const vr = viewRegion(x), clear = vr === 'naval' || vr === 'fort' ? 3.5 : 9;
    // (the golems fly the whole length of the gorge wall's top: nothing may stand in their way anywhere along it)
    if (vr === 'fort' && def.oy) {
      if (yRef > def.oy - 2 && Math.abs(z - def.oz) < TRAIN_EXTENT.z + clear) return 'Keep the golems\' landing clear.';
      continue;
    }
    if (x > def.ox + TRAIN_EXTENT.x0 - 6 && x < def.ox + TRAIN_EXTENT.x1 + 6 && Math.abs(z - def.oz) < TRAIN_EXTENT.z + clear) return vr === 'naval' ? 'Keep the steamer\'s berth clear.' : vr === 'fort' ? 'Keep the steamer\'s berth clear.' : 'Keep the depot clear.';
  }
  const f = footing(kind, x, z, ry, env, yRef);
  if (f.wet) return 'Not out over the water: build it on the deck, the pier or the quay.';
  if (f.gmax - f.gmin > 1.1) return viewRegion(x) === 'naval' || viewRegion(x) === 'fort' ? 'Not across the edge of a deck or a ladder hatch.' : 'The ground is too steep here.';
  const mine = corners(x, z, ry, S.w, S.d);
  for (const o of structs) {
    const OS = STRUCTS[o.kind];
    if (Math.hypot(o.x - x, o.z - z) > Math.hypot(S.w, S.d) / 2 + Math.hypot(OS.w, OS.d) / 2) continue;
    if (rectsOverlap(mine, corners(o.x, o.z, o.ry, OS.w * 0.98, OS.d * 0.98))) return 'Something is already built there.';
  }
  // nothing solid (walls, fences, cannon, trains) across the footprint, from knee to head height
  const n = env.gather(x, z, Math.hypot(S.w, S.d) / 2 + 0.5);
  const y0 = f.y + (kind === 'caltrops' ? 0.05 : 0.3), y1 = f.y + 1.7;
  const inner = corners(x, z, ry, S.w * 0.96, S.d * 0.96);
  for (let i = 0; i < n; i++) {
    const c = env._cols[i];
    // (other works are checked above; a field gun is solid like a wall)
    if (c.dyn && !c.cannon) continue;
    if (c.y + c.hy < y0 || c.y - c.hy > y1) continue;
    const cc = corners(c.x + env._ox[i], c.z + env._oz[i], Math.atan2(c.sin, c.cos), c.hx * 2, c.hz * 2);
    if (rectsOverlap(inner, cc)) return 'Something is in the way.';
  }
  return '';
}

// the enemy caltrops (if any) a soldier of `team` standing at (x,y,z) is in
export function caltropsAt(structs, team, x, y, z) {
  for (const s of structs) {
    if (s.kind !== 'caltrops' || !s.done || s.team === team) continue;
    if (onFootprint(s, x, y, z, 0.1)) return s;
  }
  return null;
}
