// Bot navigation: a walkability grid per world region, flood-filled once from the static world, and A* over it.
// Bots ask for a route only when the straight line to where they're going is blocked; the route is then smoothed
// (string-pulled) to a handful of corners. Moving things (trains, engineers' works) aren't in the grid: the bots'
// local steering deals with those.
import { PhysEnv, StaticWorld } from '../shared/physics.js';
import { groundHeight } from '../shared/terrain.js';
import { PLAYER, BAR_X, STATION_X, COURT_X, TOWN_X, NAVAL_X, PORT_X, FORT_X, MARCH_X, viewRegion } from '../shared/constants.js';

const REGIONS = {
  field: { x0: -192, x1: 192, z0: -216, z1: 216, cell: 1 },
  station: { x0: STATION_X - 60, x1: STATION_X + 60, z0: -45, z1: 45, cell: 0.5 },
  bar: { x0: BAR_X - 44, x1: BAR_X + 44, z0: -16, z1: 44, cell: 0.5 },
  // the Appomattox courthouse and its fields (Corrupted mode): fine cells, for the doors, the stairs and the pews. A grid
  // holds one floor per cell, so the courthouse has two: the ground (with the ground floor inside, `maxY`), and its
  // upper floor and balcony (`minY`); routes between them go by the stairs (see STAIRS)
  court: { x0: COURT_X - 66, x1: COURT_X + 66, z0: -52, z1: 117, cell: 0.5, maxY: 1.5 },
  court2: { x0: COURT_X - 11, x1: COURT_X + 11, z0: -9, z1: 14, cell: 0.5, minY: 2.6, noLattice: true },
  // the town map (Fredericksburg): fine cells, for the alleys, the lanes and the doors into the houses
  town: { x0: TOWN_X - 120, x1: TOWN_X + 120, z0: -200, z1: 200, cell: 0.5, maxY: 1.5 },
  // the port the Naval map's steamers sail from (laid out as the station is)
  port: { x0: PORT_X - 60, x1: PORT_X + 60, z0: -45, z1: 45, cell: 0.5 },
  // the Naval map: two floors, as the courthouse has. Below: the quays, the piers, the docks and the ironclads' lower
  // decks (never the water: `minY`); above: their gun decks and the planks across between them. Routes between go by
  // the ladders (NAVAL_STAIRS).
  naval: { x0: NAVAL_X - 120, x1: NAVAL_X + 120, z0: -96, z1: 96, cell: 0.5, maxY: 2.3, minY: 0.5, noLattice: true },
  naval2: { x0: NAVAL_X - 32, x1: NAVAL_X + 32, z0: -18, z1: 18, cell: 0.5, minY: 2.4, noLattice: true },
  // Fort Sumter: two floors. Below: the parade, the casemates' first tier, the gate passages, the beach, the landing
  // stage, its piers and the gunboat's deck (never the water deeper than wading: `minY`); above: the terreplein all
  // round the fort. Routes between go by the stair towers (FORT_STAIRS). The gates count as open here (see initNav):
  // the bots only send themselves through one that is down.
  fort: { x0: FORT_X - 112, x1: FORT_X + 112, z0: -64, z1: 70, cell: 0.5, maxY: 3.6, minY: -0.85 },
  fort2: { x0: FORT_X - 64, x1: FORT_X + 64, z0: -62, z1: 14, cell: 0.5, minY: 9.5, noLattice: true },
  // the March: the fields either side of the river, the river itself (waded: its bed is walkable), the camps, the
  // railhead's platform and the gaps through the two works. The bridges count as unbuilt here (see initNav): the bots
  // wade across, or walk a built bridge as if it were the ford under it.
  march: { x0: MARCH_X - 118, x1: MARCH_X + 118, z0: -60, z1: 60, cell: 0.5 },
};
// above this, a point at Fort Sumter is up on the terreplein (or high enough up a stair tower to count as there)
const FORT_UP = 7.8;
// the fort's stair towers (world coords: {foot, up: [...], top, off, f1, f2}), and its gates' burnable groups, from
// the world (initNav)
let FORT_STAIRS = [];
let FORT_GATES = [];
// the March map's bridge spans (burnable groups), from the world (initNav)
let BRIDGES = [];
// above this, a point on the Naval map is up on a gun deck (or high enough up a ladder to count as there)
const NAVAL_UP = 2.35;
// the ironclads' ladders (world coords: {foot, step, top, f1, f2}), from the world (initNav)
let NAVAL_STAIRS = [];
// above this, a point in the courthouse is upstairs (the upper floor, or the balcony)
const COURT_UP = 2.6;
// the courthouse's stairs (world coordinates): the foot (on the hall floor), the first step, and the top
const STAIRS = { foot: [COURT_X - 8.7, 6.0], step: [COURT_X - 8.7, 4.5], top: [COURT_X - 0.9, 4.5], f1: 0.45, f2: 4.65 };
// the grid a point is on: the courthouse has its own (two floors of it), though for the rules it is a battlefield
const layer = (x, y) => { const n = viewRegion(x); return n === 'court' && y > COURT_UP ? 'court2' : n === 'naval' && y > NAVAL_UP ? 'naval2' : n === 'fort' && y > FORT_UP ? 'fort2' : n; };
// clearance a cell's centre needs to count as walkable (a little more than the body, so routes keep off walls)
const CLEAR_R = PLAYER.R + 0.12;
const UP = PLAYER.STEP + 0.05; // highest step up between neighbouring cells
const DOWN = 1.6; // highest drop a route may take

// a train car's insides, in the train's own coordinates (both teams' trains share one layout per team)
// (just inside the walls; the doorways are narrow, so a slimmer clearance than outdoors)
const TRAIN_R = { x0: -17, x1: 17, z0: -1.45, z1: 1.45, cell: 0.2, noLattice: true, clear: PLAYER.R + 0.02, flat: true };

let STATIC = null;
let SEEDS = null;
let TRAIN_PARTS = null;
const GRIDS = {};

// Called once by the server with the shared static world, a few known-walkable points (spawns and so on), and the
// two teams' train builds ({parts, seats} in train-local coordinates).
export function initNav(staticWorld, seeds, trains, extra = {}) {
  STATIC = staticWorld;
  SEEDS = seeds;
  TRAIN_PARTS = trains || null;
  NAVAL_STAIRS = extra.navalStairs || [];
  FORT_STAIRS = extra.fortStairs || [];
  FORT_GATES = extra.fortGates || [];
  BRIDGES = extra.bridges || [];
}

function staticEnv() {
  // static geometry only: park the trains far away
  const env = new PhysEnv(STATIC, [[], []]);
  for (const tr of env.trains) if (tr) { tr.wx = 1e7; tr.cols = []; }
  // Fort Sumter's gates as if battered down: the grid runs through their passages
  for (const id of FORT_GATES) env.burned.add(id);
  // the March's bridges as if unbuilt: the grid runs through the ford under them
  for (const id of BRIDGES) env.burned.add(id);
  return env;
}
function trainEnv(team) {
  // just the one train, sitting at the origin with its doors open
  const env = new PhysEnv(new StaticWorld([]), [TRAIN_PARTS[0].parts, TRAIN_PARTS[1].parts]);
  for (const tr of env.trains) if (tr) { tr.wx = 1e7; tr.cols = []; }
  const tr = env.trains[team === 0 ? 1 : 2];
  tr.wx = 0; tr.wz = 0; tr.solidDoors = false; tr.cols = env.trainCols[team];
  return env;
}

function buildGrid(name) {
  const train = name.startsWith('train');
  const R = train ? TRAIN_R : REGIONS[name];
  const nx = Math.round((R.x1 - R.x0) / R.cell) + 1, nz = Math.round((R.z1 - R.z0) / R.cell) + 1;
  const N = nx * nz;
  const h = new Float32Array(N).fill(NaN);
  const g = { ...R, nx, nz, h };
  if (!STATIC || (train && !TRAIN_PARTS)) return g;
  const team = train ? Number(name.slice(5)) : -1;
  const env = train ? trainEnv(team) : staticEnv();
  const seen = new Uint8Array(N);
  const queue = new Int32Array(N);
  let qh = 0, qt = 0;
  const tryCell = (i, maxTop) => {
    if (seen[i]) return;
    const x = R.x0 + (i % nx) * R.cell, z = R.z0 + Math.floor(i / nx) * R.cell;
    const y = env.groundAt(x, z, maxTop);
    if ((R.maxY != null && y > R.maxY) || (R.minY != null && y < R.minY)) return;
    // in a train car, keep to the floor: no routes over the benches
    if (R.flat && y > maxTop - PLAYER.STEP + 0.1) return;
    if (!env.isFree(x, y, z, R.clear || CLEAR_R)) return;
    seen[i] = 1;
    h[i] = y;
    queue[qt++] = i;
  };
  // seeds: a coarse lattice on the open ground, plus the given points (a raised platform, a saloon floor)
  const step = Math.max(1, Math.round(8 / R.cell));
  if (!R.noLattice) for (let iz = 0; iz < nz; iz += step)
    for (let ix = 0; ix < nx; ix += step) {
      const x = R.x0 + ix * R.cell, z = R.z0 + iz * R.cell;
      tryCell(iz * nx + ix, groundHeight(x, z) + PLAYER.STEP);
    }
  const seeds = train
    // the aisle of each car, at floor height (a seat's height less its cushion)
    ? [-8, 8].flatMap((cx) => [-6, -2, 2, 6].map((dx) => ({ x: cx + dx, y: TRAIN_PARTS[team].seats[0].y - 0.45, z: 0 })))
    : (SEEDS || []).filter((s) => layer(s.x, s.y) === name);
  for (const s of seeds) {
    const i = cellOf(g, s.x, s.z);
    if (i >= 0) tryCell(i, s.y + PLAYER.STEP);
  }
  while (qh < qt) {
    const i = queue[qh++];
    const ix = i % nx, iz = Math.floor(i / nx), y = h[i];
    for (let k = 0; k < 4; k++) {
      const jx = ix + (k === 0 ? 1 : k === 1 ? -1 : 0), jz = iz + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
      tryCell(jz * nx + jx, y + PLAYER.STEP);
    }
  }
  return g;
}

function grid(name) {
  if (!REGIONS[name] && !name.startsWith('train')) return null;
  return GRIDS[name] || (GRIDS[name] = buildGrid(name));
}

function cellOf(g, x, z) {
  const ix = Math.round((x - g.x0) / g.cell), iz = Math.round((z - g.z0) / g.cell);
  if (ix < 0 || iz < 0 || ix >= g.nx || iz >= g.nz) return -1;
  return iz * g.nx + ix;
}
const walk = (g, i) => i >= 0 && g.h[i] === g.h[i];
const canStep = (g, a, b) => { const d = g.h[b] - g.h[a]; return d <= UP && d >= -DOWN; };

// the nearest walkable cell to (x, z) at about height y, within a few metres
function nearestWalkable(g, x, z, y) {
  const c = cellOf(g, x, z);
  if (walk(g, c) && Math.abs(g.h[c] - y) < 1.2) return c;
  const ix = Math.round((x - g.x0) / g.cell), iz = Math.round((z - g.z0) / g.cell);
  const rmax = Math.ceil(3 / g.cell);
  let best = -1, bd = Infinity;
  for (let r = 1; r <= rmax && best < 0; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jz < 0 || jx >= g.nx || jz >= g.nz) continue;
        const j = jz * g.nx + jx;
        if (!walk(g, j) || Math.abs(g.h[j] - y) > 1.2) continue;
        const d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = j; }
      }
  return best;
}

// Can a body walk the straight line from cell a to cell b on the grid?
function lineClear(g, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(L / (g.cell * 0.4)));
  let prev = cellOf(g, ax, az);
  if (!walk(g, prev)) return false;
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const c = cellOf(g, ax + dx * t, az + dz * t);
    if (c === prev) continue;
    if (!walk(g, c) || !canStep(g, prev, c)) return false;
    prev = c;
  }
  return true;
}

// ---- A* (8-connected, no corner cutting), reusing buffers per grid
let heap = new Int32Array(1024), heapF = new Float32Array(1024), heapN = 0;
function push(i, f) {
  if (heapN >= heap.length) {
    const h2 = new Int32Array(heap.length * 2); h2.set(heap); heap = h2;
    const f2 = new Float32Array(heapF.length * 2); f2.set(heapF); heapF = f2;
  }
  let k = heapN++;
  while (k > 0) {
    const p = (k - 1) >> 1;
    if (heapF[p] <= f) break;
    heap[k] = heap[p]; heapF[k] = heapF[p]; k = p;
  }
  heap[k] = i; heapF[k] = f;
}
function pop() {
  const top = heap[0];
  const i = heap[--heapN], f = heapF[heapN];
  let k = 0;
  for (;;) {
    let c = 2 * k + 1;
    if (c >= heapN) break;
    if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++;
    if (heapF[c] >= f) break;
    heap[k] = heap[c]; heapF[k] = heapF[c]; k = c;
  }
  heap[k] = i; heapF[k] = f;
  return top;
}
const NBX = [1, -1, 0, 0, 1, 1, -1, -1], NBZ = [0, 0, 1, -1, 1, -1, 1, -1];
const NBW = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
// Weighted A*: overweighting the heuristic makes the search dive at the goal and look at a fraction of the cells.
// Routes come out a little longer than the shortest, which the smoothing mostly irons out anyway.
const HW = 1.5;
const OCT = Math.SQRT2 - 1;

function astar(g, s, t, maxExpand) {
  if (!g.gs) { g.gs = new Float32Array(g.nx * g.nz); g.from = new Int32Array(g.nx * g.nz); g.stamp = new Uint32Array(g.nx * g.nz); g.run = 0; }
  const run = ++g.run;
  const { gs, from, stamp, nx } = g;
  const tx = t % nx, tz = Math.floor(t / nx);
  const { h, nz } = g;
  const hcost = (ix, iz) => {
    const dx = ix > tx ? ix - tx : tx - ix, dz = iz > tz ? iz - tz : tz - iz;
    return HW * (dx > dz ? dx + OCT * dz : dz + OCT * dx);
  };
  heapN = 0;
  stamp[s] = run; gs[s] = 0; from[s] = -1;
  push(s, hcost(s % nx, Math.floor(s / nx)));
  // closed cells are marked with the stamp's high bit
  const CLOSED = 0x80000000;
  let n = 0, best = s, bestH = hcost(s % nx, Math.floor(s / nx));
  const CL = (run | CLOSED) >>> 0;
  while (heapN) {
    const i = pop();
    if (stamp[i] === CL) continue;
    stamp[i] = CL;
    if (i === t) return trace(from, t);
    const ix = i % nx, iz = (i - ix) / nx;
    const hi = hcost(ix, iz);
    if (hi < bestH) { bestH = hi; best = i; }
    if (++n > maxExpand) break;
    const hiY = h[i], gi = gs[i];
    for (let k = 0; k < 8; k++) {
      const jx = ix + NBX[k], jz = iz + NBZ[k];
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
      const j = jz * nx + jx;
      const hj = h[j];
      // unwalkable (NaN fails both tests), or too steep a step
      if (!(hj - hiY <= UP && hj - hiY >= -DOWN)) continue;
      // diagonals only when both side cells are open too
      if (k >= 4 && !(walk(g, iz * nx + jx) && walk(g, jz * nx + ix))) continue;
      const st = stamp[j];
      if (st === CL) continue;
      const cost = gi + NBW[k];
      if (st === run && gs[j] <= cost) continue;
      stamp[j] = run; gs[j] = cost; from[j] = i;
      push(j, cost + hcost(jx, jz));
    }
  }
  // couldn't reach it within budget: head for the closest point we did find
  return best !== s ? trace(from, best) : null;
}
function trace(from, t) {
  const out = [];
  for (let i = t; i >= 0; i = from[i]) out.push(i);
  return out.reverse();
}

// Route from (x, y, z) to (tx, tz) within one region: a list of [x, z] corners to walk through (ending at, or as
// near as we can get to, the goal), [] if the straight line is fine, or null if there's no grid here.
// `ty`: the goal's height, where it matters (upstairs in the courthouse, or down)
export function findRoute(x, y, z, tx, tz, ty = y) {
  if (viewRegion(tx) !== viewRegion(x)) return null;
  const a = layer(x, y), b = layer(tx, ty);
  // the Naval map's two halves below (each side's quay, pier and lower deck) meet only up on the gun decks, across the
  // planks: from one to the other, up a ladder, across, and down the enemy's
  if (a === 'naval' && b === 'naval' && Math.sign(z) !== Math.sign(tz) && NAVAL_STAIRS.length) {
    const up = nearestStair(x, z, Math.sign(z)), down = nearestStair(tx, tz, Math.sign(tz));
    if (!up || !down) return null;
    const r1 = onLadder(up, x, z) ? [] : routeOn(grid('naval'), x, y, z, up.foot[0], up.foot[1], 160000);
    if (!r1) return null;
    const r2 = routeOn(grid('naval2'), up.top[0], up.f2, up.top[1], down.top[0], down.top[1], 40000) || [];
    const r3 = routeOn(grid('naval'), down.foot[0], down.f1, down.foot[1], tx, tz, 160000) || [];
    return [...r1, up.foot, up.step, up.top, ...r2, down.top, down.step, down.foot, ...r3];
  }
  if (a === b) return routeOn(grid(a), x, y, z, tx, tz, a === 'town' || a === 'naval' || a === 'fort' || a === 'march' ? 160000 : a === 'field' || a === 'court' ? 60000 : 30000);
  // between Fort Sumter's parade and its terreplein: by the stair tower that makes the shortest way of it
  if ((a === 'fort' || a === 'fort2') && (b === 'fort' || b === 'fort2')) {
    const up = a === 'fort';
    let S = null, bd = Infinity;
    for (const q of FORT_STAIRS) {
      const [s0, s1] = up ? [q.foot, q.top] : [q.top, q.foot];
      const d = Math.hypot(s0[0] - x, s0[1] - z) + Math.hypot(s1[0] - tx, s1[1] - tz);
      if (d < bd) { bd = d; S = q; }
    }
    if (!S) return null;
    if (up) {
      const r1 = routeOn(grid('fort'), x, y, z, S.foot[0], S.foot[1], 160000);
      if (!r1) return null;
      return [...r1, S.foot, ...S.up, S.top, S.off, ...(routeOn(grid('fort2'), S.off[0], S.f2, S.off[1], tx, tz, 60000) || [])];
    }
    const r1 = routeOn(grid('fort2'), x, y, z, S.off[0], S.off[1], 60000);
    if (!r1) return null;
    return [...r1, S.off, S.top, ...[...S.up].reverse(), S.foot, ...(routeOn(grid('fort'), S.foot[0], S.f1, S.foot[1], tx, tz, 160000) || [])];
  }
  // between an ironclad's decks: by the ladder that makes the shortest way of it
  if ((a === 'naval' || a === 'naval2') && (b === 'naval' || b === 'naval2')) {
    const up = a === 'naval';
    let S = null, bd = Infinity;
    for (const q of NAVAL_STAIRS) {
      const [s0, s1] = up ? [q.foot, q.top] : [q.top, q.foot];
      const d = Math.hypot(s0[0] - x, s0[1] - z) + Math.hypot(s1[0] - tx, s1[1] - tz);
      if (d < bd) { bd = d; S = q; }
    }
    if (!S) return null;
    if (up) {
      // already on the ladder's lower steps: straight on up it
      if (onLadder(S, x, z)) return [S.top, ...(routeOn(grid('naval2'), S.top[0], S.f2, S.top[1], tx, tz, 40000) || [])];
      const r1 = routeOn(grid('naval'), x, y, z, S.foot[0], S.foot[1], 160000);
      if (!r1) return null;
      return [...r1, S.foot, S.step, S.top, ...(routeOn(grid('naval2'), S.top[0], S.f2, S.top[1], tx, tz, 40000) || [])];
    }
    const r1 = routeOn(grid('naval2'), x, y, z, S.top[0], S.top[1], 40000);
    if (!r1) return null;
    return [...r1, S.top, S.step, S.foot, ...(routeOn(grid('naval'), S.foot[0], S.f1, S.foot[1], tx, tz, 160000) || [])];
  }
  // between the courthouse's floors: by the stairs
  const S = STAIRS;
  if (a === 'court') {
    const r1 = routeOn(grid('court'), x, y, z, S.foot[0], S.foot[1], 60000);
    if (!r1) return null;
    return [...r1, S.foot, S.step, S.top, ...(routeOn(grid('court2'), S.top[0], S.f2, S.top[1], tx, tz, 20000) || [])];
  }
  const r1 = routeOn(grid('court2'), x, y, z, S.top[0], S.top[1], 20000);
  if (!r1) return null;
  return [...r1, S.top, S.step, S.foot, ...(routeOn(grid('court'), S.foot[0], S.f1, S.foot[1], tx, tz, 60000) || [])];
}
// is (x, z) on ladder S's steps (between its foot and its top)?
function onLadder(S, x, z) {
  const ax = S.foot[0], bx = S.top[0];
  return Math.abs(z - S.foot[1]) < 0.9 && (x - ax) * (x - bx) < 0 && Math.abs(x - ax) > 0.7;
}
// the ladder on side `side` of the Naval map (the ship at z of that sign) nearest (x, z)
function nearestStair(x, z, side) {
  let best = null, bd = Infinity;
  for (const q of NAVAL_STAIRS) {
    if (Math.sign(q.foot[1]) !== side) continue;
    const d = Math.hypot(q.foot[0] - x, q.foot[1] - z);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
// The same inside a team's train, in the train's own coordinates.
export function findTrainRoute(team, lx, y, lz, tlx, tlz) {
  return routeOn(grid(`train${team}`), lx, y, lz, tlx, tlz, 8000);
}

function routeOn(g, x, y, z, tx, tz, budget) {
  if (!g) return null;
  // up on a train bench (just stood up from a seat, say): just step straight off it
  if (g.flat) { const c = cellOf(g, x, z); if (!walk(g, c) || Math.abs(g.h[c] - y) > 0.3) return []; }
  const s = nearestWalkable(g, x, z, y);
  if (s < 0) return null;
  if (lineClear(g, x, z, tx, tz)) return [];
  const gy = (() => { const c = cellOf(g, tx, tz); return walk(g, c) ? g.h[c] : y; })();
  const t = nearestWalkable(g, tx, tz, gy);
  if (t < 0) return null;
  const cells = astar(g, s, t, budget);
  if (!cells) return null;
  const pt = (i) => [g.x0 + (i % g.nx) * g.cell, g.z0 + Math.floor(i / g.nx) * g.cell];
  // string-pull: from each corner, jump to the furthest cell still in a straight walkable line
  const out = [];
  let cx = x, cz = z, k = 0;
  const last = cells.length - 1;
  while (k < last) {
    // walk forward along the route while the corner stays in sight (one pass, not a search from the far end);
    // checking every few cells is plenty, a route bends gently between cells
    let j = k + 1;
    for (let m = Math.min(last, k + 4); ; m = Math.min(last, m + 4)) {
      const [px, pz] = pt(cells[m]);
      if (!lineClear(g, cx, cz, px, pz)) {
        // lost sight somewhere in the last few cells: find just where
        for (let q = m - 1; q > j; q--) {
          const [qx, qz] = pt(cells[q]);
          if (lineClear(g, cx, cz, qx, qz)) { j = q; break; }
        }
        break;
      }
      j = m;
      if (m === last) break;
    }
    const [px, pz] = pt(cells[j]);
    out.push([px, pz]);
    cx = px; cz = pz; k = j;
    if (out.length > 64) break;
  }
  // finish on the real goal if it's reachable from the last corner
  if (cells[cells.length - 1] === t && out.length && lineClear(g, cx, cz, tx, tz)) out[out.length - 1] = [tx, tz];
  return out;
}

// Is (x, z) somewhere a bot could walk to (at ground height y)?
export function walkable(x, y, z) {
  const g = grid(layer(x, y));
  if (!g) return true;
  const c = cellOf(g, x, z);
  return walk(g, c) && Math.abs(g.h[c] - y) < 1.2;
}

// Build every grid up front (so the first bot to need one doesn't stall a tick).
export function warmNav() {
  for (const k of [...Object.keys(REGIONS), 'train0', 'train1']) grid(k);
}

// The nearest open floor near (x, z) (a body getting up from a seat steps onto it): [x, y, z], or null.
// With `team` given, (x, z) are in that team's train's own coordinates.
export function nearestFloor(x, y, z, team = -1) {
  const g = team >= 0 ? grid(`train${team}`) : grid(layer(x, y));
  if (!g) return null;
  const c = nearestWalkable(g, x, z, y);
  if (c < 0) return null;
  return [g.x0 + (c % g.nx) * g.cell, g.h[c], g.z0 + Math.floor(c / g.nx) * g.cell];
}
