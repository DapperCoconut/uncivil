// The plan of the Convoy map: two great armoured trains running side by side across the country, the Union's and the
// Confederacy's, each laying its own track as it goes (a magic engineer on the front of each engine conjures the rails
// out of the air ahead of it). Kept apart from shared/convoy.js (which builds the cars) so the server's rules, the
// bots and the client's view can all know it without importing the builders.
//
// Local coordinates, about CONVOY_X. Both trains run toward +x. The Union's runs along z = -CONVOY.z, the
// Confederacy's along z = +CONVOY.z. Nothing really moves: the trains stand still in the world, and the country is
// drawn streaming past them (and swinging round them when the line curves). Off the cars is the ground, and the ground
// is death: anyone whose feet come down below CONVOY.fall is under the wheels.
//
// Each train is, from the back: the caboose (where the soldiers come aboard from the train that brings them up), six
// cars drawn at random for every battle (passenger cars most often; cannon cars, golem cars, supply cars and powder
// cars), the tender and the engine. The cars are coupled link-and-pin, a gap between each: jump it.
import { mulberry32 } from './util.js';

export const CONVOY = {
  // each train's track (|z|), and the train that brings each side's soldiers up to its caboose (`dock`: its track's
  // |z| and how high it runs, so its floor meets the caboose's)
  z: 3.7, dock: { oz: 8.2, oy: 0.5 },
  // the cars: half their width, their floor, the underside of their roofs (the roof's top is `roof + roofT`), a car's
  // body and each end platform's length, and the gap between one car's platform and the next
  hw: 2.3, floor: 1.6, roof: 5.0, roofT: 0.2, body: 18, plat: 3.0, gap: 2.2,
  // the caboose's body (longer: the soldiers come aboard through two doors in its outer side), and the cars drawn at
  // random between the caboose and the tender
  caboose: 22, slots: 6,
  // the tender and the engine (lengths)
  tender: 10, engine: 17,
  // the end doors' half-width and height, and the ladders up to the roofs (their width, and how far from the
  // platform's outer edge their foot stands)
  door: 0.75, doorH: 2.5, ladW: 1.1, ladZ: 0.95, ladFoot: 1.0,
  // how fast the trains run (m/s: only the country streaming past shows it)
  speed: 22,
  // feet below this, off the cars: fallen under the wheels
  fall: 0.9,
  // the supplies lying in the supply and powder cars: walk over one to take it (bandages close every wound and give
  // back `heal` blood; a powder horn tops up the flask by `powder`); a new one is laid out `again` s after
  supply: { reach: 1.3, heal: 35, powder: 45, again: 30 },
  // the golems penned in a golem car: how many, how big, how hard one shoves a soldier in its way
  golems: 2, golemScale: 1.35, golemR: 1.0,
};

// what can be drawn for a car between the caboose and the tender, and how often (passenger cars most of all)
export const CAR_KINDS = ['passenger', 'cannon', 'golem', 'supplies', 'powder'];
const WEIGHTS = { passenger: 0.36, cannon: 0.16, golem: 0.16, supplies: 0.16, powder: 0.16 };

// the cars of one train, from the back: {kind ('caboose' | 'slot' | 'tender' | 'engine'), slot, x0, x1 (its ends,
// platforms and all), b0, b1 (its body's ends), cx (its middle)}. The same for both trains.
export const CARS = (() => {
  const C = CONVOY, out = [];
  const len = C.caboose + 2 * C.plat + C.slots * (C.body + 2 * C.plat + C.gap) + C.gap + C.tender + C.engine;
  let x = -len / 2;
  const add = (kind, body, slot = -1, plats = true) => {
    const p = plats ? C.plat : 0;
    out.push({ kind, slot, x0: x, x1: x + body + 2 * p, b0: x + p, b1: x + p + body, cx: x + p + body / 2 });
    x += body + 2 * p + C.gap;
  };
  add('caboose', C.caboose);
  for (let i = 0; i < C.slots; i++) add('slot', C.body, i);
  out.push({ kind: 'tender', slot: -1, x0: x, x1: x + C.tender, b0: x, b1: x + C.tender, cx: x + C.tender / 2 });
  x += C.tender;
  out.push({ kind: 'engine', slot: -1, x0: x, x1: x + C.engine, b0: x, b1: x + C.engine, cx: x + C.engine / 2 });
  return out;
})();
export const CONVOY_REAR = CARS[0].x0, CONVOY_FRONT = CARS[CARS.length - 1].x1;
export const CABOOSE = CARS[0];
export const SLOT_CARS = CARS.filter((c) => c.kind === 'slot');
// a train's centreline (local z), by team; the side of it that faces the enemy's train
export const trainZ = (team) => (team === 0 ? -CONVOY.z : CONVOY.z);
export const innerSide = (team) => (team === 0 ? 1 : -1);

// The group id of one kind of car in one slot of one team's train. Every kind is built in every slot (the cars share
// their floors, platforms and trucks); the kinds not drawn for this battle are taken away as burned-down cover is
// (env.burned), and never burn or break otherwise (they aren't in the world's list of cover).
export const CONVOY_GROUP0 = 500000;
export const carGroup = (team, slot, kind) => CONVOY_GROUP0 + team * 1000 + slot * 10 + CAR_KINDS.indexOf(kind);
export const isConvoyGroup = (id) => id >= CONVOY_GROUP0 && id < CONVOY_GROUP0 + 2000;

// The cars drawn for a battle (by team, a kind per slot), from the battle's seed. Each train gets at least one cannon
// car and at least two passenger cars.
export function convoyLayout(seed) {
  const rnd = mulberry32((seed >>> 0) * 2654435761 + 77);
  const draw = () => {
    let r = rnd() * Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    for (const k of CAR_KINDS) { r -= WEIGHTS[k]; if (r <= 0) return k; }
    return 'passenger';
  };
  return [0, 1].map(() => {
    const cars = Array.from({ length: CONVOY.slots }, draw);
    if (!cars.includes('cannon')) cars[1 + Math.floor(rnd() * (CONVOY.slots - 2))] = 'cannon';
    while (cars.filter((k) => k === 'passenger').length < 2) {
      const i = Math.floor(rnd() * CONVOY.slots);
      if (cars[i] !== 'cannon' || cars.filter((k) => k === 'cannon').length > 1) cars[i] = 'passenger';
    }
    return cars;
  });
}
// the group ids of every car not drawn for this battle
export function absentGroups(layout) {
  const out = [];
  for (const team of [0, 1]) for (let s = 0; s < CONVOY.slots; s++) for (const k of CAR_KINDS) if (!layout || layout[team][s] !== k) out.push(carGroup(team, s, k));
  return out;
}

// ---------------------------------------------------------------- the line the trains run along
// The country the trains cross is laid out along a line of their own making: long straights, and now and then a
// curve to the left or the right (a radius of a couple of kilometres: the country swings slowly round them). The line
// is the battle's own (from its seed): `convoyRoute(seed)` gives its table, and `routeAt(route, s)` the point s m along
// it ({x, z, th}: th the heading, x forward along th = 0).
const ROUTE = { step: 4, from: -2000, to: 16000 };
export function convoyRoute(seed) {
  const rnd = mulberry32((seed >>> 0) * 40503 + 1863);
  const n = Math.ceil((ROUTE.to - ROUTE.from) / ROUTE.step) + 1;
  const xs = new Float32Array(n), zs = new Float32Array(n), th = new Float32Array(n);
  // the curvature along it: straights of 300-800 m, then a curve that eases in, holds, and eases out
  const plan = [];
  let s = ROUTE.from;
  while (s < ROUTE.to) {
    const straight = 300 + rnd() * 500;
    plan.push({ s0: s, s1: s + straight, k: 0, ease: 0 });
    s += straight;
    const ease = 120 + rnd() * 80, hold = 150 + rnd() * 350, k = (rnd() < 0.5 ? -1 : 1) / (1700 + rnd() * 1600);
    plan.push({ s0: s, s1: s + 2 * ease + hold, k, ease });
    s += 2 * ease + hold;
  }
  let pi = 0, x = 0, z = 0, h = 0;
  const kAt = (q) => {
    while (pi < plan.length - 1 && q > plan[pi].s1) pi++;
    const p = plan[pi];
    if (!p.k) return 0;
    const a = Math.min(1, (q - p.s0) / p.ease, (p.s1 - q) / p.ease);
    return p.k * Math.max(0, a);
  };
  for (let i = 0; i < n; i++) {
    xs[i] = x; zs[i] = z; th[i] = h;
    const q = ROUTE.from + i * ROUTE.step;
    const k = kAt(q + ROUTE.step / 2);
    const hm = h + k * ROUTE.step / 2;
    x += Math.cos(hm) * ROUTE.step;
    z += Math.sin(hm) * ROUTE.step;
    h += k * ROUTE.step;
  }
  // (the line passes through the origin, heading along +x, at s = 0)
  const i0 = Math.round(-ROUTE.from / ROUTE.step), ox = xs[i0], oz = zs[i0], oh = th[i0];
  const c = Math.cos(-oh), sn = Math.sin(-oh);
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - ox, dz = zs[i] - oz;
    xs[i] = dx * c - dz * sn; zs[i] = dx * sn + dz * c; th[i] -= oh;
  }
  return { xs, zs, th, n };
}
export function routeAt(route, s, out = { x: 0, z: 0, th: 0 }) {
  const f = Math.max(0, Math.min(route.n - 1.001, (s - ROUTE.from) / ROUTE.step));
  const i = Math.floor(f), k = f - i;
  out.x = route.xs[i] + (route.xs[i + 1] - route.xs[i]) * k;
  out.z = route.zs[i] + (route.zs[i + 1] - route.zs[i]) * k;
  out.th = route.th[i] + (route.th[i + 1] - route.th[i]) * k;
  return out;
}
// how far along the line the trains' middle has come t s into the battle
export const routeS = (t) => Math.max(0, t) * CONVOY.speed;
// The trains are long and straight, and the line curves: they ride it with their two ends on it (the middle sits a
// metre or so to the inside of a curve). Where the trains' middle is, and which way they point, t s in:
// {x, z, th} on the line's plan.
const _a = { x: 0, z: 0, th: 0 }, _b = { x: 0, z: 0, th: 0 };
export function convoyPose(route, t, out = { x: 0, z: 0, th: 0 }) {
  const s = routeS(t);
  routeAt(route, s + CONVOY_FRONT, _a);
  routeAt(route, s + CONVOY_REAR, _b);
  out.x = (_a.x + _b.x) / 2; out.z = (_a.z + _b.z) / 2;
  out.th = Math.atan2(_a.z - _b.z, _a.x - _b.x);
  return out;
}
// how hard the line is curving under the trains (1/m; + curves from +x toward +z)
export function convoyCurve(route, t) {
  const s = routeS(t);
  routeAt(route, s + 40, _a);
  routeAt(route, s - 40, _b);
  return (_a.th - _b.th) / 80;
}
// the kill credit (and the death notice) for a soldier fallen under the wheels (not a weapon of the WEAPONS table)
export const RAILS_W = 200;
