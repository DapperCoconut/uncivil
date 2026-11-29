// Deterministic world generation shared by the server (collision, bots) and client (rendering).
// Everything is described as primitive "parts": {s:shape, x,y,z (center), sx,sy,sz (full size), rx,ry,rz, m:material, c:collides}
import { STATION_X, BAR_X, COURT_X, TOWN_X, NAVAL_X, PORT_X, FORT_X, MARCH_X, CONVOY_X } from './constants.js';
import { buildCourthouse } from './courthouse.js';
import { buildTown } from './town.js';
import { buildNaval, buildPort } from './naval.js';
import { buildFort } from './fort.js';
import { buildMarch } from './march.js';
import { buildConvoy } from './convoy.js';
import { fieldHeight, unionRidgeZ, confRidgeZ, HILLS } from './terrain.js';
import { mulberry32, yawFor } from './util.js';

const PI = Math.PI;

class PartBuilder {
  constructor(out, region, ox = 0, oz = 0) {
    this.out = out;
    this.region = region;
    this.ox = ox;
    this.oz = oz;
  }
  _push(p, o) {
    if (o) {
      if (o.rx) p.rx = o.rx;
      if (o.ry) p.ry = o.ry;
      if (o.rz) p.rz = o.rz;
      if (o.nr) p.nr = 1;
      if (o.door) p.door = o.door;
      if (o.tag) p.tag = o.tag;
      if (o.ns) p.ns = 1; // collider lets shots through (rail fences)
      if (o.iron) p.iron = 1; // an ironclad's armour: stops cannon shot, and nothing burns it
    }
    p.r = this.region;
    // a piece of the field's cover that can be destroyed (Ghost Fire burns it, cannon shot smashes it): every part of
    // one barricade, house, tree or stretch of wall shares a group id. (A sign's `bg` is its colour.)
    if (this.bg && p.s !== 'sign' && p.s !== 'board') p.bg = this.bg;
    this.out.push(p);
    return p;
  }
  // y = bottom
  box(x, y, z, sx, sy, sz, m, o) {
    return this._push({ s: 'box', x: x + this.ox, y: y + sy / 2, z: z + this.oz, sx, sy, sz, m, c: o && o.c !== undefined ? o.c : true }, o);
  }
  // centered box (for tilted pieces)
  boxC(x, y, z, sx, sy, sz, m, o) {
    return this._push({ s: 'box', x: x + this.ox, y, z: z + this.oz, sx, sy, sz, m, c: o && o.c !== undefined ? o.c : false }, o);
  }
  cyl(x, y, z, d, h, m, o) {
    return this._push({ s: 'cyl', x: x + this.ox, y: y + h / 2, z: z + this.oz, sx: d, sy: h, sz: d, m, c: o && o.c !== undefined ? o.c : false }, o);
  }
  cylC(x, y, z, d, h, m, o) {
    return this._push({ s: 'cyl', x: x + this.ox, y, z: z + this.oz, sx: d, sy: h, sz: d, m, c: false }, o);
  }
  cone(x, y, z, d, h, m, o) {
    return this._push({ s: 'cone', x: x + this.ox, y: y + h / 2, z: z + this.oz, sx: d, sy: h, sz: d, m, c: false }, o);
  }
  sph(x, y, z, sx, sy, sz, m, o) {
    return this._push({ s: 'sph', x: x + this.ox, y, z: z + this.oz, sx, sy, sz, m, c: false }, o);
  }
  oct(x, y, z, sx, sy, sz, m, o) {
    return this._push({ s: 'oct', x: x + this.ox, y, z: z + this.oz, sx, sy, sz, m, c: false }, o);
  }
  // invisible collider (y = bottom)
  col(x, y, z, sx, sy, sz, o) {
    return this._push({ s: 'box', x: x + this.ox, y: y + sy / 2, z: z + this.oz, sx, sy, sz, m: null, c: true }, o);
  }
  // one-sided plane (centered), facing +z before ry
  plane(x, y, z, w, h, m, o) {
    return this._push({ s: 'plane', x: x + this.ox, y, z: z + this.oz, sx: w, sy: h, sz: 1, m, c: false }, o);
  }
  sign(x, y, z, w, h, text, o = {}) {
    return this._push({
      s: 'sign', x: x + this.ox, y, z: z + this.oz, sx: w, sy: h, sz: 0.05, m: null, c: false,
      text, bg: o.bg || '#3b2414', fg: o.fg || '#f0d9a0', font: o.font || 'Rye', border: o.border || '#c9a14a', sub: o.sub,
    }, o);
  }
  board(x, y, z, w, h, kind, team, o = {}) {
    return this._push({ s: 'board', x: x + this.ox, y, z: z + this.oz, sx: w, sy: h, sz: 0.05, m: null, c: false, kind, team }, o);
  }
}

// ---------------------------------------------------------------------------------------------
// TRAIN (train-local coords: rail top y=0, travelling +x, car centres at x=-8 and x=+8)
// ---------------------------------------------------------------------------------------------
// The steamship's hull and upperworks (train-local coords: the cabins' floor at y = 1.1, travelling +x). The hull is
// low and narrow, to come alongside the wharves as a train does its platform; it sits in the water to y = 0.
function steamerDecks(b, team) {
  const hull = team === 0 ? 'navy' : 'hullRed';
  // the hull: down into the water under the cabins and the foredeck, a sharp bow ahead, a rounded stern behind
  b.box(4, -0.9, 0, 42, 1.15, 3.7, hull, { c: false });
  b.box(4, 0.25, 0, 42, 0.12, 3.9, 'whitepaint', { c: false });
  for (const s of [-1, 1]) b.boxC(28.4, -0.2, s * 0.95, 6.2, 1.9, 0.25, hull, { ry: s * 0.3 });
  b.boxC(31.2, 0.4, 0, 0.9, 1.6, 0.5, 'whitepaint', { ry: 0 });
  b.boxC(-17.8, -0.3, 0, 1.8, 1.6, 3.4, hull);
  // the foredeck (a collider, as the locomotive's frame was), its rail, the pilothouse, the stacks and the bell
  b.box(22.5, 0.25, 0, 15, 0.85, 3.6, 'deck');
  for (const s of [-1, 1]) {
    b.box(22.5, 1.1, s * 1.75, 15, 0.9, 0.08, 'whitepaint');
    for (let x = 15.5; x <= 29.5; x += 1.4) b.box(x, 1.1, s * 1.75, 0.1, 1.0, 0.12, trimOf(team), { c: false });
  }
  b.box(29.6, 1.1, 0, 0.2, 0.9, 3.4, 'whitepaint');
  b.box(20.5, 1.1, 0, 3.2, 2.5, 3.0, 'whitepaint');
  b.box(20.5, 3.6, 0, 3.6, 0.18, 3.4, trimOf(team));
  for (const s of [-1, 1]) b.box(20.5, 2.3, s * 1.52, 2.4, 0.9, 0.03, 'glass', { c: false });
  b.box(22.13, 2.3, 0, 0.03, 0.9, 2.2, 'glass', { c: false });
  b.cylC(22.2, 2.0, 0, 0.9, 0.08, 'darkwood', { rz: PI / 2 });
  for (const s of [-1, 1]) {
    b.cyl(17.2, 1.1, s * 0.75, 0.75, 6.8, 'black', { c: true });
    b.cylC(17.2, 7.95, s * 0.75, 1.05, 0.28, 'black');
    b.cylC(17.2, 4.4, s * 0.75, 0.8, 0.18, trimOf(team));
  }
  b.cyl(26.2, 1.1, 0, 0.12, 1.6, 'iron', { c: false });
  b.sph(26.2, 2.75, 0, 0.42, 0.45, 0.42, 'brass');
  // a flagstaff at the bow
  b.cyl(30.4, 1.1, 0, 0.08, 4.4, 'darkwood', { c: false });
  b.box(30.9, 4.6, 0, 1.0, 0.7, 0.03, team === 0 ? 'ublue' : 'red', { c: false });
  // the stern wheel in its housing
  b.cylC(-17.4, 0.5, 0, 3.4, 3.0, 'barnred', { rx: PI / 2 });
  for (let i = 0; i < 8; i++) b.boxC(-17.4, 0.5, 0, 3.6, 0.16, 3.1, 'darkwood', { rz: (i * PI) / 8 });
  b.boxC(-17.4, 2.35, 0, 3.8, 0.12, 3.6, 'whitepaint');
  // the hurricane deck over the cabins, with a lifeboat lashed upside down on it
  b.box(0, 3.88, 0, 31, 0.06, 4.1, 'whitepaint', { c: false });
  b.sph(-4, 4.15, 0, 4.2, 0.6, 1.3, team === 0 ? 'navy' : 'darkwood', { c: false });
}
const trimOf = (team) => (team === 0 ? 'ublue' : 'maroon');
// The golem team's harness (train-local): a pole out from the front coach, a bar across for each pair of golems, and
// the traces running back from their collars. Returns where the golems fly (their feet, facing +x) for the client to
// draw them, each with a cuirassier in the saddle driving it.
const GOLEM_TEAM = { scale: 2.2, pairs: [20.5, 27.5], half: 1.35, y: 0.7 };
function golemHarness(b, team) {
  const G = GOLEM_TEAM;
  b.cylC(23.5, G.y + 1.1, 0, 0.16, 17, 'darkwood', { rz: PI / 2 });
  b.box(15.4, 0.6, 0, 0.6, 0.5, 1.2, 'iron', { c: false });
  for (const px of G.pairs) {
    b.cylC(px - 2.6, G.y + 1.1, 0, 0.12, 2 * G.half + 0.8, 'darkwood', { rx: PI / 2 });
    for (const s of [-1, 1]) {
      // the traces from the bar to each golem's collar, and the reins back to its driver
      b.cylC(px - 1.0, G.y + 1.45, s * G.half, 0.05, 3.2, 'leather', { rz: PI / 2 - 0.12 });
      b.cylC(px + 1.4, G.y + 2.0, s * G.half, 0.07, 0.6, 'gold', { rx: PI / 2 });
    }
  }
  // the team's colours flown from a staff at the head of the pole
  b.cyl(31.6, G.y + 1.1, 0, 0.07, 3.4, 'darkwood', { c: false });
  b.box(32.2, G.y + 3.4, 0, 1.2, 0.8, 0.03, team === 0 ? 'ublue' : 'red', { c: false });
  const out = [];
  for (const px of G.pairs) for (const s of [-1, 1]) out.push({ x: px, y: G.y, z: s * G.half, scale: G.scale });
  return out;
}

// steam: the steamship that stands in for the train on the Naval map. Its cabins (and so every collider a rider meets,
// its seats and its doors) are the train's own; under them is a hull instead of the trucks, and in place of the tender
// and the locomotive a foredeck with the pilothouse, the twin stacks and the bell; a stern wheel turns at the back.
// golem: the coaches the flying golems carry into Fort Sumter. The cabins again, with no trucks under them but a keel
// of glowing crystal, and in place of the tender and the locomotive the shafts and traces of the golem team that draws
// them through the air (the golems and their cuirassier drivers are drawn by the client: see `team` below).
function buildTrain(team, kind = 'rail') {
  const steam = kind === 'steam', golem = kind === 'golem';
  const parts = [];
  const seats = [];
  const b = new PartBuilder(parts, 'train');
  const body = steam ? 'whitepaint' : golem ? (team === 0 ? 'navy' : 'maroon') : team === 0 ? 'ublue' : 'maroon';
  const trim = steam ? (team === 0 ? 'ublue' : 'maroon') : golem ? 'gold' : team === 0 ? 'gold' : 'iron';
  const cushion = team === 0 ? 'navy' : 'red';
  const FLOOR = 1.1;
  const ROOF = 3.7;

  for (const cx of [-8, 8]) {
    const x0 = cx - 7, x1 = cx + 7;
    // chassis & floor
    b.box(cx, 0.25, 0, 14, 0.85, 3.6, steam ? 'deck' : 'darkwood');
    b.box(cx, FLOOR - 0.02, 0, 13.7, 0.04, 3.3, 'plank', { c: false });
    b.box(cx, FLOOR, 0, 12.5, 0.035, 0.9, 'rug', { c: false }); // top sits 1.5cm above the planks (no z-fight)
    // trucks + wheels (a golem's coach has a keel of crystal under it instead, glowing as it flies)
    if (golem) {
      b.box(cx, -0.05, 0, 12, 0.3, 2.4, 'darkwood', { c: false });
      for (const kx of [-4.5, -1.5, 1.5, 4.5]) b.oct(cx + kx, -0.35, 0, 1.1, 0.9, 0.7, team === 0 ? 'ucrystal' : 'ccrystal', { c: false });
      for (const s of [-1, 1]) b.boxC(cx, 0.55, s * 1.83, 13.6, 0.12, 0.08, 'gold', { c: false });
    } else if (!steam) {
      for (const wx of [cx - 5.2, cx - 3.8, cx + 3.8, cx + 5.2])
        for (const s of [-1, 1]) b.cylC(wx, 0.45, s * 1.35, 0.9, 0.18, 'iron', { rx: PI / 2 });
      for (const wx of [cx - 4.5, cx + 4.5]) b.box(wx, 0.35, 0, 2.6, 0.3, 2.4, 'iron', { c: false });
    }
    // side walls (door gap at centre)
    for (const s of [-1, 1]) {
      const zw = s * 1.725;
      for (const [a, c] of [[x0, cx - 0.8], [cx + 0.8, x1]]) {
        const L = c - a, mx = (a + c) / 2;
        b.col(mx, FLOOR, zw, L, ROOF - FLOOR, 0.15);
        // exterior
        b.box(mx, FLOOR, s * 1.78, L, 1.0, 0.04, body, { c: false });
        b.box(mx, 3.0, s * 1.78, L, 0.7, 0.04, body, { c: false });
        b.box(mx, 2.06, s * 1.8, L, 0.08, 0.04, trim, { c: false });
        b.box(mx, 3.62, s * 1.8, L, 0.06, 0.04, trim, { c: false });
        // interior lining
        b.box(mx, FLOOR, s * 1.64, L, 1.0, 0.04, 'wood', { c: false });
        b.box(mx, 3.0, s * 1.64, L, 0.7, 0.04, 'cream', { c: false });
        // window band: pillars and glass
        const nWin = Math.round(L / 1.55);
        const pitch = L / nWin;
        for (let i = 0; i <= nWin; i++) b.box(a + i * pitch, 2.1, s * 1.71, 0.3, 0.9, 0.18, 'darkwood', { c: false });
        for (let i = 0; i < nWin; i++) {
          const wx = a + (i + 0.5) * pitch;
          b.box(wx, 2.1, s * 1.71, pitch - 0.3, 0.9, 0.03, 'glass', { c: false });
          // curtains
          b.box(wx - pitch / 2 + 0.3, 2.15, s * 1.58, 0.22, 0.85, 0.05, team === 0 ? 'navy' : 'red', { c: false });
        }
      }
      // sliding door (moves +x when open), header
      b.box(cx, FLOOR, s * 1.83, 1.6, 2.5, 0.08, 'darkwood', { door: s, c: true });
      b.box(cx, FLOOR + 2.5, s * 1.725, 1.6, ROOF - FLOOR - 2.5, 0.15, body);
      // door steps outside
      b.box(cx, 0.55, s * 1.95, 1.4, 0.08, 0.3, 'iron', { c: false });
    }
    // end walls
    for (const ex of [x0, x1]) {
      const gang = (cx < 0 && ex === x1) || (cx > 0 && ex === x0);
      if (gang) {
        for (const s of [-1, 1]) b.box(ex, FLOOR, s * 1.15, 0.15, ROOF - FLOOR, 1.1, 'darkwood');
        b.box(ex, 3.2, 0, 0.15, ROOF - 3.2, 1.2, 'darkwood');
      } else {
        b.box(ex, FLOOR, 0, 0.15, ROOF - FLOOR, 3.6, 'darkwood');
        b.box(ex + (ex < 0 ? -0.05 : 0.05), FLOOR, 0, 0.04, ROOF - FLOOR - 0.2, 3.5, body, { c: false });
      }
    }
    // roof
    b.box(cx, ROOF, 0, 14.3, 0.18, 3.9, 'iron');
    b.box(cx, ROOF + 0.18, 0, 12, 0.35, 1.7, 'darkwood', { c: false });
    b.box(cx, ROOF - 0.05, 0, 13.7, 0.05, 3.3, 'cream', { c: false });
    // ceiling lamps
    for (const lx of [cx - 4.6, cx, cx + 4.6]) {
      b.cylC(lx, ROOF - 0.25, 0, 0.12, 0.4, 'brass');
      b.sph(lx, ROOF - 0.5, 0, 0.28, 0.32, 0.28, 'lamp');
    }
    // luggage racks
    for (const s of [-1, 1]) {
      b.box(cx, 3.05, s * 1.4, 13.6, 0.05, 0.42, 'brass', { c: false });
    }
  }
  // gangway between cars
  b.box(0, 0.25, 0, 2, 0.85, 1.4, 'darkwood');
  for (const s of [-1, 1]) b.box(0, FLOOR, s * 0.72, 2, 2.2, 0.06, 'iron');
  b.box(0, 3.3, 0, 2, 0.15, 1.5, 'iron');

  // benches: 4 per wall per section, leaving open space near the doors
  const rnd = mulberry32(77 + team);
  const bench = (x, z, face) => {
    // face: +1 seat faces +x, -1 faces -x ; back sits behind the seat
    b.box(x, FLOOR, z, 0.5, 0.45, 0.85, cushion);
    b.box(x - face * 0.3, FLOOR, z, 0.1, 1.2, 0.85, 'wood');
    b.box(x - face * 0.3, FLOOR + 1.2, z, 0.14, 0.06, 0.9, trim, { c: false });
    seats.push({ x, y: FLOOR + 0.45, z, yaw: yawFor(face, 0) });
  };
  const section = (start, dir, n) => {
    const offs = [0.45, 1.85, 2.65, 4.05];
    for (let i = 0; i < n; i++) {
      const face = i % 2 === 0 ? dir : -dir;
      for (const s of [-1, 1]) bench(start + dir * offs[i], s * 1.175, face);
    }
  };
  section(-15, 1, 4);
  section(-1, -1, 4);
  section(1, 1, 4);
  // luggage on racks
  for (let i = 0; i < 18; i++) {
    const x = -14 + rnd() * 28, s = rnd() < 0.5 ? -1 : 1;
    if (Math.abs(x) < 1.2) continue;
    b.box(x, 3.08, s * 1.4, 0.5 + rnd() * 0.4, 0.25 + rnd() * 0.15, 0.35, rnd() < 0.5 ? 'leather' : 'cloth', { c: false, ry: (rnd() - 0.5) * 0.3 });
  }
  // car A rear: potbelly stove
  b.cyl(-14.3, FLOOR, 0, 0.65, 0.95, 'iron', { c: true });
  b.cylC(-14.3, FLOOR + 1.0, 0, 0.75, 0.08, 'iron');
  b.cylC(-14.3, FLOOR + 1.8, 0, 0.16, 1.6, 'iron');
  b.box(-14.25, FLOOR + 0.25, 0, 0.1, 0.25, 0.3, 'fire', { c: false });
  // car B front section: officers' table, crates, rifle rack, banner
  b.box(12, FLOOR, 0, 1.6, 0.78, 0.9, 'darkwood');
  b.box(12, FLOOR + 0.78, 0, 1.2, 0.01, 0.7, 'paper', { c: false });
  b.cyl(11.6, FLOOR + 0.79, 0.2, 0.06, 0.15, 'cream');
  b.sph(11.6, FLOOR + 0.99, 0.2, 0.05, 0.08, 0.05, 'lamp');
  for (const s of [-1, 1]) {
    b.box(12, FLOOR, s * 0.75, 0.45, 0.45, 0.45, 'wood');
    seats.push({ x: 12, y: FLOOR + 0.45, z: s * 0.75, yaw: yawFor(0, -s) });
  }
  b.box(9.6, FLOOR, -1.2, 0.8, 0.6, 0.6, 'wood');
  b.box(9.6, FLOOR + 0.6, -1.2, 0.7, 0.5, 0.55, 'wood', { ry: 0.2 });
  b.box(14.2, FLOOR, -1.25, 0.7, 0.7, 0.6, 'wood');
  b.box(14.2, FLOOR, 1.25, 0.7, 0.9, 0.5, 'darkwood');
  for (let i = 0; i < 5; i++) b.box(13.6 + i * 0.25, FLOOR + 0.9, 1.3, 0.05, 1.3, 0.05, 'wood', { c: false, rx: 0.15 });
  b.sign(14.84, 2.5, 0, 1.6, 1.1, team === 0 ? '★' : '☠', {
    ry: -PI / 2, bg: team === 0 ? '#1e3577' : '#5a1010', fg: team === 0 ? '#f2c94c' : '#140a0a', border: team === 0 ? '#f2c94c' : '#2a0d0d', font: 'serif',
  });
  b.sign(-14.84, 2.5, 0, 1.6, 0.6, steam ? (team === 0 ? 'U.S. ARCANE PACKET' : 'C.S. SHADOW PACKET') : golem ? (team === 0 ? 'U.S. ARCANE AIR CORPS' : 'C.S. SHADOW AIR CORPS') : team === 0 ? 'U.S. ARCANE RAIL' : 'C.S. SHADOW LINE', { ry: PI / 2 });
  if (steam) { steamerDecks(b, team); return { parts, seats }; }
  if (golem) return { parts, seats, team: golemHarness(b, team) };

  // --- tender
  b.box(18, 0.25, 0, 4.6, 2.2, 3.2, 'iron');
  b.box(18, 2.45, 0, 4.2, 0.6, 2.8, 'coal', { c: false });
  b.box(18, 1.4, 0, 4.7, 0.25, 3.3, body, { c: false });
  // --- locomotive
  const boiler = team === 0 ? 'navy' : 'iron';
  b.box(22.4, 0.25, 0, 3.2, 3.9, 3.2, body); // cab
  b.box(22.4, 4.15, 0, 3.7, 0.2, 3.6, 'iron');
  for (const s of [-1, 1]) b.box(22.4, 2.4, s * 1.62, 1.4, 1.0, 0.03, 'glass', { c: false });
  b.box(27.5, 0.6, 0, 9.2, 0.6, 2.4, 'iron'); // frame
  b.cylC(27.6, 2.2, 0, 2.1, 7.4, boiler, { rz: PI / 2 });
  for (const bx of [25, 27.5, 30]) b.cylC(bx, 2.2, 0, 2.18, 0.12, 'brass', { rz: PI / 2 });
  b.col(27.6, 1.15, 0, 7.6, 2.2, 2.2);
  b.cyl(30.3, 3.2, 0, 0.5, 1.2, 'iron');
  b.cone(30.3, 4.2, 0, 1.2, 0.9, 'iron', { rx: PI });
  b.cyl(27.4, 3.2, 0, 0.7, 0.5, 'brass');
  b.sph(27.4, 3.75, 0, 0.7, 0.4, 0.7, 'brass');
  b.box(31.6, 2.3, 0, 0.6, 0.6, 0.6, 'brass', { c: false });
  b.box(31.92, 2.4, 0, 0.05, 0.4, 0.4, 'lamp', { c: false });
  b.boxC(32.4, 0.6, 0, 1.0, 0.7, 2.6, 'red', { rz: 0.6 });
  for (const wx of [24.8, 26.8]) for (const s of [-1, 1]) b.cylC(wx, 0.85, s * 1.3, 1.7, 0.2, team === 0 ? 'red' : 'brass', { rx: PI / 2 });
  for (const wx of [29.6, 31]) for (const s of [-1, 1]) b.cylC(wx, 0.5, s * 1.2, 0.9, 0.18, 'iron', { rx: PI / 2 });
  for (const s of [-1, 1]) b.box(25.8, 0.8, s * 1.42, 2.3, 0.1, 0.06, 'metal', { c: false });

  return { parts, seats };
}

// ---------------------------------------------------------------------------------------------
// BATTLEFIELD
// ---------------------------------------------------------------------------------------------
// The field's destructible cover, built with builder `b` (any battlefield: Gettysburg, the town): every piece is a
// group of its own in info.burn (in world coordinates). g: the ground height; avoid: areas scatter keeps clear of.
export function coverKit(b, info, rnd, g, avoid) {
  const clearOf = (x, z, r) => avoid.every((a) => (x - a.x) ** 2 + (z - a.z) ** 2 > (a.r + r) ** 2);
  // Everything on the field but the earth itself, the depots, their tracks and the tunnels can be destroyed till the
  // next battle: Ghost Fire burns it down, and cannon shot smashes it (`hp`: the round shot it takes; bigger things
  // take more). Each piece is one group, {id, x, z, r, hp} (its centre and a rough radius). Cover built of wood, wicker,
  // cloth and hay (`burnable`) also catches from red-hot shot and burning canister; stone, earth and living trees
  // (`solid`, `hard`) only burn in ghostly fire.
  const shotsFor = (r) => (r <= 1.6 ? 1 : r <= 4.5 ? 2 : 3);
  // extra: more about the piece ({y0, fh}: where its flames sit; fuel: how long real fire takes to burn it; bld,
  // sup: the building it is a portion of, and what holds it up; see building())
  const group = (x, z, r, fn, hard, hp, extra) => {
    const prev = b.bg;
    const id = (b.bg = info.burn.length + 1);
    info.burn.push({ id, x: x + b.ox, z: z + b.oz, r, hp: hp || shotsFor(r), ...(hard ? { hard: true } : {}), ...extra });
    fn();
    b.bg = prev;
    return id;
  };
  const burnable = (x, z, r, fn, hp, extra) => group(x, z, r, fn, false, hp, extra);
  const solid = (x, z, r, fn, hp) => group(x, z, r, fn, true, hp);

  // piecewise wall/fence along a line, following the terrain
  const segAngle = (x0, z0, x1, z1) => Math.atan2(-(z1 - z0), x1 - x0);
  const lineSegments = (pts, segLen, fn) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(L / segLen));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0;
        const x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        fn((x0 + x1) / 2, (z0 + z1) / 2, L / n, segAngle(x0, z0, x1, z1), x0, z0, x1, z1);
      }
    }
  };
  const stoneWall = (pts, h = 1.0) =>
    lineSegments(pts, 2.4, (mx, mz, L, ry, x0, z0, x1, z1) => {
      const gmin = Math.min(g(x0, z0), g(x1, z1), g(mx, mz)) - 0.4;
      const top = g(mx, mz) + h;
      solid(mx, mz, L / 2 + 0.4, () => {
        b.box(mx, gmin, mz, L + 0.1, top - gmin, 0.8, 'stone', { ry });
        if (rnd() < 0.5) b.box(mx + (rnd() - 0.5) * L * 0.6, top - 0.05, mz, 0.5, 0.25, 0.6, 'stone2', { ry: ry + rnd(), c: false });
      }, 2);
    });
  const railFence = (pts) =>
    lineSegments(pts, 3.2, (mx, mz, L, ry, x0, z0) => burnable(mx, mz, L / 2 + 0.3, () => {
      const gy = g(mx, mz);
      b.box(x0, g(x0, z0) - 0.2, z0, 0.16, 1.6, 0.16, 'wood', { c: false, ry });
      for (const h of [0.45, 0.85, 1.25]) b.boxC(mx, gy + h, mz, L + 0.3, 0.1, 0.1, 'wood', { ry, rz: (rnd() - 0.5) * 0.06 });
      b.col(mx, Math.min(gy, g(x0, z0)) - 0.3, mz, L, gy + 1.35 - Math.min(gy, g(x0, z0)) + 0.3, 0.3, { ry, ns: true });
    }, 1));
  const logWorks = (pts) =>
    lineSegments(pts, 3, (mx, mz, L, ry) => {
      const gy = g(mx, mz);
      burnable(mx, mz, L / 2 + 0.5, () => {
        for (let i = 0; i < 3; i++) b.cylC(mx, gy + 0.22 + i * 0.4, mz + 0, 0.45, L + 0.4, i === 2 ? 'darkwood' : 'wood', { ry, rz: PI / 2 });
        b.col(mx, gy - 0.3, mz, L, 1.55, 0.6, { ry });
        b.box(mx, gy - 0.3, mz, L + 0.6, 0.5, 2.2, 'earth', { c: false, ry });
      });
    });

  // stakes: a palisade of sharpened logs, and a cheval-de-frise
  const palisade = (x, z, len, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const n = Math.floor(len / 0.3);
    let gmin = Infinity;
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n);
      const px = x + c * t, pz = z - s * t;
      const gy = g(px, pz);
      gmin = Math.min(gmin, gy);
      const h = 2.2 + rnd() * 0.5;
      b.cyl(px, gy - 0.4, pz, 0.26, h + 0.4, 'stake', { rx: (rnd() - 0.5) * 0.12, rz: (rnd() - 0.5) * 0.12 });
      b.cone(px, gy + h, pz, 0.26, 0.45, 'stakeTip');
    }
    b.col(x, gmin - 0.5, z, len, g(x, z) - gmin + 3.1, 0.45, { ry });
    b.box(x, g(x, z) - 0.3, z, len, 0.6, 1.4, 'earth', { c: false, ry });
  };
  const cheval = (x, z, len, ry) => {
    const gy = g(x, z);
    b.cylC(x, gy + 0.8, z, 0.3, len, 'darkwood', { ry, rz: PI / 2 });
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let t = -len / 2 + 0.3; t < len / 2; t += 0.55) {
      const px = x + c * t, pz = z - s * t;
      for (const a of [PI / 4, -PI / 4]) b.cylC(px, gy + 0.8, pz, 0.12, 2.4, 'stake', { ry, rx: a });
      for (const a of [PI / 4, -PI / 4]) {
        const tipY = gy + 0.8 + Math.cos(a) * 1.25;
        const lz = Math.sin(a) * 1.25;
        b.cone(px + s * lz, tipY - 0.15, pz + c * lz, 0.13, 0.3, 'stakeTip', { ry, rx: a });
      }
    }
    b.col(x, gy - 0.3, z, len, 2.0, 1.8, { ry });
  };
  const barricade = (type, x, z, gy, ry) => {
    if (type === 0) {
      // plank barricade wall (tall LOS blocker)
      const L = 5 + rnd() * 3;
      b.box(x, gy - 0.4, z, L, 2.6, 0.3, 'plank', { ry });
      const c = Math.cos(ry), s = Math.sin(ry);
      for (const t of [-L / 2 + 0.5, 0, L / 2 - 0.5]) b.boxC(x + c * t - s * 0.6, gy + 0.9, z - s * t - c * 0.6, 0.15, 2.4, 0.15, 'darkwood', { ry, rx: -0.5 });
    } else if (type === 1) {
      // log breastwork
      const L = 4 + rnd() * 4;
      for (let i = 0; i < 3; i++) b.cylC(x, gy + 0.25 + i * 0.42, z, 0.48, L, 'wood', { ry, rz: PI / 2 });
      b.col(x, gy - 0.3, z, L, 1.6, 0.6, { ry });
    } else if (type === 2) {
      // gabions (wicker baskets of earth)
      const c = Math.cos(ry), s = Math.sin(ry);
      for (let i = 0; i < 5; i++) {
        const t = (i - 2) * 1.05;
        const px = x + c * t, pz = z - s * t;
        b.cyl(px, g(px, pz) - 0.3, pz, 1.0, 1.9, 'wicker', { c: true });
        b.cylC(px, g(px, pz) + 1.6, pz, 0.9, 0.05, 'earth');
      }
    } else if (type === 3) {
      // overturned wagon + crates
      b.box(x, gy + 0.2, z, 4, 1.6, 1.9, 'wood', { ry, rz: 0 });
      const c = Math.cos(ry), s = Math.sin(ry);
      for (const t of [-1.3, 1.3]) b.cylC(x + c * t + s * 1.1, gy + 1.0, z - s * t + c * 1.1, 1.3, 0.12, 'darkwood', { ry, rx: PI / 2 });
      b.box(x - s * 1.6, gy, z - c * 1.6, 0.9, 0.9, 0.9, 'wood', { ry: ry + 0.4 });
    }
  };
  return { clearOf, group, burnable, solid, lineSegments, stoneWall, railFence, logWorks, palisade, cheval, barricade };
}

// Each team's depot at its end of a battlefield (z = -200 Union, +200 Confederate, about the builder's origin): the
// track bed, the platform under its canopy, the back wall, the tunnels the trains come and go by, and the stables.
export function depots(b, info, avoid, rnd) {
  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1; // which end
    const tz = s * 200;
    const inward = -s; // towards the arena
    // track bed
    b.box(0, -0.2, tz, 400, 0.3, 4.6, 'gravel', { c: false });
    for (let x = -190; x <= 190; x += 0.9) b.box(x, 0.0, tz, 0.25, 0.12, 2.6, 'darkwood', { c: false });
    for (const rz of [-0.72, 0.72]) b.box(0, 0.12, tz + rz, 400, 0.12, 0.1, 'rail', { c: false });
    // platform (arena side)
    const pz0 = tz + inward * 1.95, pz1 = tz + inward * 11;
    const pzc = (pz0 + pz1) / 2;
    b.box(7, 0, pzc, 54, 1.1, 9.05, 'plank');
    b.box(7, 0, pz0 + inward * 0.1, 54, 1.11, 0.25, 'stone', { c: false });
    // stairs off the front edge
    for (let i = 1; i <= 3; i++) b.box(7, 0, pz1 + inward * (i * 0.55 - 0.275), 54, 1.1 - i * 0.275, 0.55, 'plank');
    // canopy
    for (let x = -16; x <= 30; x += 7.6) for (const dz of [2.6, 8.4]) b.cyl(x, 1.1, tz + inward * dz, 0.28, 4.2, 'iron', { c: true });
    b.box(7, 5.3, tz + inward * 5.5, 50, 0.25, 8.4, team === 0 ? 'navy' : 'maroon', { c: false });
    b.box(7, 5.55, tz + inward * 5.5, 50, 0.12, 7.6, 'darkwood', { c: false });
    b.sign(7, 4.4, tz + inward * 9.6, 9, 1.3, team === 0 ? 'UNION DEPOT' : 'CONFEDERATE DEPOT', { ry: team === 0 ? 0 : PI });
    // crates, barrels on the platform corners
    for (let i = 0; i < 6; i++) {
      const x = (i < 3 ? -18 : 28) + rnd() * 4, z = pzc + (rnd() - 0.5) * 6;
      if (rnd() < 0.5) b.box(x, 1.1, z, 0.9, 0.9, 0.9, 'wood', { ry: rnd() });
      else b.cyl(x, 1.1, z, 0.8, 1.0, 'barrel', { c: true });
    }
    // lamps
    for (const x of [-12, 7, 26]) {
      b.cyl(x, 1.1, pz1 - inward * 0.5, 0.15, 3.2, 'iron', { c: true });
      b.sph(x, 4.4, pz1 - inward * 0.5, 0.35, 0.45, 0.35, 'lamp');
    }
    // back wall behind the tracks
    b.box(0, 0, tz + s * 4.8, 380, 4.5, 1.2, 'stone');
    // tunnels (players can't walk in; riders pass through)
    for (const side of [-1, 1]) {
      const xa = side * 125, xb = side * 200;
      const cx = (xa + xb) / 2;
      b.box(cx, -0.5, tz, 75, 12, 12, 'earth', { nr: 1 });
      b.box(cx, 11.5, tz, 75, 0.8, 12.4, 'grass', { c: false });
      b.box(cx, 0.05, tz, 74.5, 5.4, 4.8, 'tunnelIn', { c: false });
      // portal
      const px = xa - side * 0.25;
      b.box(px, 0, tz + 3.4, 0.6, 6.6, 1.6, 'stone', { c: false });
      b.box(px, 0, tz - 3.4, 0.6, 6.6, 1.6, 'stone', { c: false });
      b.box(px, 5.4, tz, 0.6, 1.6, 8.4, 'stone', { c: false });
      b.plane(xa - side * 0.08, 2.7, tz, 5.2, 5.4, 'void', { ry: side > 0 ? -PI / 2 : PI / 2 });
    }
    avoid.push({ x: 7, z: tz + inward * 8, r: 40 });
    // the stables, just past the east end of the depot platform: where a cuirassier off the train saddles up and rides
    // straight into the battle
    stables(b, info, team, 44, tz + inward * 8.5, s, b.ox);
  }
}

function buildField(parts, info) {
  const b = new PartBuilder(parts, 'field');
  const rnd = mulberry32(1863);
  const g = fieldHeight;
  const avoid = []; // {x,z,r} areas where random scatter shouldn't go

  const { clearOf, burnable, solid, lineSegments, stoneWall, railFence, logWorks, palisade, cheval, barricade } = coverKit(b, info, rnd, g, avoid);

  // ---- depots, tracks and tunnels at each end
  depots(b, info, avoid, rnd);

  // ---- arena boundary (invisible walls + rustic fence posts)
  b.col(-186, -5, 0, 2, 40, 384);
  b.col(186, -5, 0, 2, 40, 384);
  for (let z = -184; z <= 184; z += 6) for (const x of [-180, 180]) b.cyl(x, g(x, z) - 0.3, z, 0.25, 2.3, 'wood');

  // ---- Union ridge: stone wall with "the Angle"
  const uw = [];
  for (let x = -120; x <= 70; x += 6) {
    let z = unionRidgeZ(x) + 16;
    if (x > -26 && x < 0) z += 9;
    uw.push([x, z]);
  }
  // break it into chunks with gaps
  for (let i = 0; i < uw.length - 1; i++) if (i % 6 !== 5) stoneWall([uw[i], uw[i + 1]]);
  // Union cannons
  for (const x of [-95, -55, -15, 25, 55]) cannon(b, x, unionRidgeZ(x) + 12, PI, g, info, 0);
  for (const x of [-95, -55, -15, 25, 55]) avoid.push({ x, z: unionRidgeZ(x) + 12, r: 4 });
  // Confederate ridge: log breastworks + rail fence
  const cw = [];
  for (let x = -110; x <= 90; x += 6) cw.push([x, confRidgeZ(x) - 15]);
  for (let i = 0; i < cw.length - 1; i++) if (i % 5 !== 4) logWorks([cw[i], cw[i + 1]]);
  for (const x of [-90, -45, 0, 40, 75]) {
    cannon(b, x, confRidgeZ(x) - 11, 0, g, info, 1);
    avoid.push({ x, z: confRidgeZ(x) - 11, r: 4 });
  }

  // ---- Emmitsburg-style road with rail fences
  const road = [[-178, 42], [-60, 16], [40, -4], [178, -30]];
  info.road = road;
  for (const off of [-4.2, 4.2]) {
    const pts = road.map(([x, z]) => [x, z + off]);
    const chunks = [];
    lineSegments(pts, 16, (mx, mz, L, ry, x0, z0, x1, z1) => chunks.push([[x0, z0], [x1, z1]]));
    chunks.forEach((c, i) => { if (i % 4 !== 2) railFence(c); });
  }
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], [bx, bz] = road[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8);
    for (let k = 0; k <= n; k++) avoid.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, r: 6 });
  }

  // ---- Farm: house and barn
  // (each building is a set of portions: wall panels, roof bays, the floor; see building())
  let bldN = 0;
  const piece = (x, z, r, fn, hp, extra) => burnable(x, z, r, fn, hp, extra);
  building(b, -38, 34, 11, 8, 3.2, 'whitepaint', 'darkwood', g, { doors: [['s', 0], ['n', 2]], windows: true, piece, bld: ++bldN });
  avoid.push({ x: -38, z: 34, r: 10 });
  building(b, -64, 54, 14, 10, 4.6, 'barnred', 'darkwood', g, { doors: [['e', 0, 3.2], ['w', 0, 3.2]], windows: false, loft: true, piece, bld: ++bldN });
  avoid.push({ x: -64, z: 54, r: 12 });
  for (let i = 0; i < 5; i++) {
    const hx = -64 + (rnd() - 0.5) * 9, hz = 54 + (rnd() - 0.5) * 6, hr = rnd();
    burnable(hx, hz, 0.8, () => b.box(hx, g(-64, 54) + 0.05, hz, 1.2, 0.8, 0.8, 'hay', { ry: hr }));
  }
  // well + haystacks
  solid(-48, 44, 1.2, () => {
    b.cyl(-48, g(-48, 44), 44, 1.6, 0.9, 'stone', { c: true });
    b.box(-48.7, g(-48, 44) + 0.9, 44, 0.12, 1.4, 0.12, 'wood', { c: false });
    b.box(-47.3, g(-48, 44) + 0.9, 44, 0.12, 1.4, 0.12, 'wood', { c: false });
    b.boxC(-48, g(-48, 44) + 2.4, 44, 1.8, 0.1, 1.2, 'darkwood', { rz: 0.4 });
  }, 2);
  for (const [x, z] of [[-80, 38], [-76, 70], [-50, 66]]) {
    burnable(x, z, 2.2, () => {
      b.cone(x, g(x, z) - 0.2, z, 4, 3.4, 'hay');
      b.col(x, g(x, z) - 0.2, z, 2.6, 2.4, 2.6);
    });
    avoid.push({ x, z, r: 3 });
  }

  // ---- Wheat field
  info.wheat = { x0: 12, x1: 62, z0: 14, z1: 54 };
  // the crop burns (red-hot shot, burning canister, ghost fire) a patch at a time: 5 x 4 patches of 10 m, each a group
  const wheatBg = [];
  for (let iz = 0; iz < 4; iz++)
    for (let ix = 0; ix < 5; ix++) {
      const id = info.burn.length + 1;
      info.burn.push({ id, x: 17 + ix * 10, z: 19 + iz * 10, r: 6.5, crop: true, fuel: 9 });
      wheatBg.push(id);
    }
  const wheatPrev = b.bg;
  for (let i = 0; i < 900; i++) {
    const x = 12 + rnd() * 50, z = 14 + rnd() * 40;
    b.bg = wheatBg[Math.min(3, Math.floor((z - 14) / 10)) * 5 + Math.min(4, Math.floor((x - 12) / 10))];
    b.box(x, g(x, z) - 0.1, z, 0.9 + rnd() * 0.5, 1.0 + rnd() * 0.3, 0.9 + rnd() * 0.5, 'wheat', { c: false, ry: rnd() * 3 });
  }
  b.bg = wheatPrev;
  railFence([[12, 14], [62, 14]]);
  railFence([[62, 14], [62, 54]]);
  railFence([[12, 54], [40, 54]]);
  // ---- Peach orchard
  for (let ix = 0; ix < 6; ix++)
    for (let iz = 0; iz < 5; iz++) {
      const x = 78 + ix * 7 + (rnd() - 0.5), z = 8 + iz * 7 + (rnd() - 0.5);
      const gy = g(x, z);
      solid(x, z, 1.6, () => {
        b.cyl(x, gy - 0.2, z, 0.3, 2.2, 'darkwood', { c: true });
        b.sph(x, gy + 2.6, z, 3.2, 2.2, 3.2, 'blossom');
        b.sph(x + 0.6, gy + 3.1, z - 0.4, 1.8, 1.4, 1.8, 'leaf');
      }, 1);
      avoid.push({ x, z, r: 2 });
    }

  // ---- Devil's Den boulders
  for (let i = 0; i < 30; i++) {
    const a = rnd() * PI * 2, r = rnd() * 16;
    const x = 92 + Math.cos(a) * r, z = -52 + Math.sin(a) * r;
    const sz = 1.5 + rnd() * 3.2;
    const gy = g(x, z);
    solid(x, z, sz * 0.6, () => {
      b.sph(x, gy + sz * 0.25, z, sz * 1.2, sz, sz, rnd() < 0.5 ? 'stone' : 'stone2', { ry: rnd() * 3 });
      b.col(x, gy - 0.5, z, sz * 0.85, sz * 0.75 + 0.5, sz * 0.7, { ry: rnd() * 0 });
    }, sz > 3.2 ? 3 : 2);
    avoid.push({ x, z, r: sz * 0.7 });
  }

  // ---- Woods
  // (a tree is one group: a round shot through the trunk brings it down)
  const tree = (x, z, kind) => solid(x, z, 1.8, () => tree0(x, z, kind), 1);
  const tree0 = (x, z, kind) => {
    const gy = g(x, z);
    const h = 3 + rnd() * 3;
    if (kind === 0) {
      b.cyl(x, gy - 0.3, z, 0.55, h + 0.3, 'bark', { c: true });
      b.cone(x, gy + h * 0.55, z, 3.6 + rnd(), h + 2.5, 'pine');
      b.cone(x, gy + h * 0.95, z, 2.6, h, 'pine2');
    } else {
      b.cyl(x, gy - 0.3, z, 0.6, h + 0.3, 'bark', { c: true });
      const fs = 3.5 + rnd() * 2;
      b.sph(x, gy + h + fs * 0.25, z, fs, fs * 0.85, fs, rnd() < 0.5 ? 'leaf' : 'leaf2');
      b.sph(x + (rnd() - 0.5) * 2, gy + h + fs * 0.55, z + (rnd() - 0.5) * 2, fs * 0.7, fs * 0.6, fs * 0.7, 'leaf2');
    }
    avoid.push({ x, z, r: 1.2 });
  };
  const forest = (cx, cz, r, n, kindBias) => {
    let placed = 0, tries = 0;
    while (placed < n && tries++ < n * 6) {
      const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * r;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.abs(x) > 172 || Math.abs(z) > 178 || !clearOf(x, z, 2.2)) continue;
      tree(x, z, rnd() < kindBias ? 0 : 1);
      placed++;
    }
  };
  forest(150, -55, 34, 70, 0.6);
  forest(-140, -100, 28, 45, 0.3);
  forest(-130, 115, 26, 30, 0.4);
  forest(110, 100, 16, 14, 0.5);
  // Seminary ridge treeline (behind the Confederate works)
  for (let x = -165; x <= 165; x += 5 + rnd() * 6) {
    const z = confRidgeZ(x) + 6 + rnd() * 18;
    if (clearOf(x, z, 2.2)) tree(x, z, rnd() < 0.3 ? 0 : 1);
  }
  // Union rear groves
  forest(-40, -150, 12, 10, 0.5);
  forest(80, -150, 12, 10, 0.5);
  // scattered singles
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - 0.5) * 330, z = (rnd() - 0.5) * 300;
    if (clearOf(x, z, 3)) tree(x, z, rnd() < 0.4 ? 0 : 1);
  }

  // ---- No-man's land: stakes (palisades & chevaux-de-frise) as line-of-sight blockers
  let placed = 0, tries = 0;
  while (placed < 34 && tries++ < 800) {
    const x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 130;
    const len = 7 + rnd() * 9;
    if (!clearOf(x, z, len / 2 + 2)) continue;
    const ry = (rnd() - 0.5) * 1.2 + (rnd() < 0.35 ? PI / 2 : 0);
    burnable(x, z, len / 2 + 0.5, () => (rnd() < 0.6 ? palisade(x, z, len, ry) : cheval(x, z, len, ry)));
    avoid.push({ x, z, r: len / 2 + 1 });
    placed++;
  }
  // ---- Barricades
  placed = 0; tries = 0;
  while (placed < 40 && tries++ < 900) {
    const x = (rnd() - 0.5) * 320, z = (rnd() - 0.5) * 220;
    if (!clearOf(x, z, 4)) continue;
    const ry = rnd() * PI;
    const gy = g(x, z);
    const type = Math.floor(rnd() * 5);
    // earthworks don't burn
    if (type < 4) burnable(x, z, 4, () => barricade(type, x, z, gy, ry));
    else {
      const L = 6 + rnd() * 4;
      solid(x, z, L / 2 + 0.5, () => {
        b.box(x, gy - 0.5, z, L, 1.8, 2.2, 'earth', { ry });
        b.box(x, gy + 1.3, z, L * 0.9, 0.3, 1.2, 'sandbag', { ry, c: false });
      }, 3);
    }
    avoid.push({ x, z, r: 4 });
    placed++;
  }
  // ---- Camps & magic
  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1;
    const zc = s * 168;
    for (let i = 0; i < 14; i++) {
      const x = (i < 7 ? -120 : 50) + (i % 7) * 9 + rnd() * 2, z = zc + (rnd() - 0.5) * 8;
      if (!clearOf(x, z, 3)) continue;
      burnable(x, z, 2, () => tent(b, x, z, g, team));
      avoid.push({ x, z, r: 3 });
    }
    for (let i = 0; i < 10; i++) {
      const x = (rnd() - 0.5) * 300, z = zc + (rnd() - 0.5) * 14;
      if (!clearOf(x, z, 1.5)) continue;
      const gy = g(x, z);
      burnable(x, z, 0.9, () => (rnd() < 0.5 ? b.box(x, gy, z, 1, 1, 1, 'wood', { ry: rnd() }) : b.cyl(x, gy, z, 0.85, 1.05, 'barrel', { c: true })));
    }
    // magic: Confederate dark obelisks near the depot
    if (team === 1) for (const cx of [-45, 55]) {
      const cz = s * 176;
      const gy = g(cx, cz);
      b.cyl(cx, gy - 0.2, cz, 7, 0.25, 'runeRed', { c: false });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * PI * 2 + 0.4;
        const px = cx + Math.cos(a) * 3, pz = cz + Math.sin(a) * 3;
        solid(px, pz, 0.8, () => {
          b.cone(px, gy - 0.2, pz, 1.1, 4.5, 'obsidian', { ry: a });
          b.col(px, gy, pz, 0.8, 4, 0.8);
        }, 2);
      }
      avoid.push({ x: cx, z: cz, r: 5 });
    }
    // team banners
    for (const x of [-20, 34]) {
      const z = s * 186;
      b.cyl(x, 0, z, 0.15, 8, 'wood', { c: true });
      b.sign(x + 1.2, 6.8, z, 2.2, 1.4, team === 0 ? '★' : '☠', {
        bg: team === 0 ? '#1e3577' : '#6b1010', fg: team === 0 ? '#f2c94c' : '#120808', border: team === 0 ? '#f2c94c' : '#2a0d0d', font: 'serif', tag: 'flag',
        ry: team === 0 ? 0 : PI,
      });
    }
  }
  info.fieldAvoid = avoid;
}

// A field gun's emplacement. The gun itself (wheels, barrel, trail, the swab hung on it) is not a part of the static
// world: it can be served, fired and even floated about (shared/cannon.js), so it is listed in info.cannons and
// drawn and collided as a moving thing. Its ammunition crate and the pile of balls beside it stay put.
export function cannon(b, x, z, ry, g, info, team) {
  const gy = g(x, z);
  const c = Math.cos(ry), s = Math.sin(ry);
  // forward is -z rotated by ry
  const fx = -s, fz = -c;
  // ammo crate + cannonballs
  const crate = { x: x + c * 2 - fx * 0.5, z: z - s * 2 - fz * 0.5 };
  b.box(crate.x, gy, crate.z, 0.8, 0.6, 0.6, 'wood', { ry });
  for (let i = 0; i < 3; i++) b.sph(x - c * 1.8 + i * 0.25 * c, gy + 0.13, z + s * 1.8 - i * 0.25 * s, 0.25, 0.25, 0.25, 'iron');
  const balls = { x: x - c * 1.8 + 0.25 * c, z: z + s * 1.8 - 0.25 * s };
  // (in world coordinates: the builder may be offset, as the town's is)
  const W = (q) => ({ x: q.x + b.ox, z: q.z + b.oz });
  info.cannons.push({ id: info.cannons.length + 1, team, x: x + b.ox, z: z + b.oz, ry, crate: W(crate), balls: W(balls) });
}

export function tent(b, x, z, g, team) {
  const gy = g(x, z);
  const cl = team === 0 ? 'cloth' : 'cloth2';
  b.boxC(x - 0.75, gy + 0.9, z, 0.06, 2.2, 3, cl, { rz: -0.6 });
  b.boxC(x + 0.75, gy + 0.9, z, 0.06, 2.2, 3, cl, { rz: 0.6 });
  b.box(x, gy - 0.2, z, 2.2, 1.6, 2.8, null, { c: true }).m = null;
  b.cyl(x, gy, z + 1.5, 0.08, 1.9, 'wood');
}

// Simple rectangular building with door gaps (axis-aligned). Doors: [side,'offset',width]
export function building(b, x, z, w, d, h, wallM, roofM, g, opts) {
  const gy = Math.max(g(x - w / 2, z - d / 2), g(x + w / 2, z - d / 2), g(x - w / 2, z + d / 2), g(x + w / 2, z + d / 2), g(x, z));
  const base = Math.min(g(x - w / 2, z - d / 2), g(x + w / 2, z - d / 2), g(x - w / 2, z + d / 2), g(x + w / 2, z + d / 2)) - 0.6;
  const fy = gy + 0.25;
  // A building on the field comes apart a portion at a time: every wall panel, lintel, roof bay and the floor is a
  // piece of its own (opts.piece makes one, and returns its id). A roof bay rests on the walls under its two eaves
  // (and, at either end, on the gable wall): when every wall under one eave is gone, the bay caves in.
  const piece = opts.piece || ((px, pz, r, fn) => (fn(), 0));
  const bld = opts.bld || 0;
  const T = 0.3;
  const doors = opts.doors || [];
  const doorsOn = (side) => doors.filter((dd) => dd[0] === side);
  // the floor, and the steps up to each door
  piece(x, z, Math.max(w, d) / 2, () => {
    b.box(x, base, z, w, fy - base, d, 'plank');
    for (const [side, off, dw = 1.6] of doors) {
      const horiz = side === 'n' || side === 's';
      const out = side === 'n' ? [x + off, z - d / 2 - 0.6] : side === 's' ? [x + off, z + d / 2 + 0.6] : side === 'w' ? [x - w / 2 - 0.6, z + off] : [x + w / 2 + 0.6, z + off];
      const sg = g(out[0], out[1]);
      if (fy - sg > 0.5) {
        const sh = (fy - sg) / 2;
        b.box(out[0], sg - 0.3, out[1], horiz ? dw : 1.2, sh + 0.3, horiz ? 1.2 : dw, 'plank');
      }
    }
  }, 3, { bld, y0: base, fh: fy - base + 0.4, fuel: 45, kind: 'floor' });
  // wall pieces by side, with the span (along x for n/s, along z for e/w) each covers
  const walls = { n: [], s: [], e: [], w: [] };
  const wallRun = (side) => {
    const horiz = side === 'n' || side === 's';
    const len = horiz ? w : d;
    const fixed = side === 'n' ? z - d / 2 : side === 's' ? z + d / 2 : side === 'w' ? x - w / 2 : x + w / 2;
    const at = (m) => (horiz ? [x + m, fixed] : [fixed, z + m]);
    const gaps = doorsOn(side).map(([, off, dw = 1.6]) => [off - dw / 2, off + dw / 2]).sort((a, c) => a[0] - c[0]);
    let cur = -len / 2;
    const segs = [];
    for (const [a, c] of gaps) { segs.push([cur, a]); cur = c; }
    segs.push([cur, len / 2]);
    for (const [a0, c0] of segs) {
      if (c0 - a0 < 0.05) continue;
      // panels of about 3 m
      const n = Math.max(1, Math.round((c0 - a0) / 3));
      for (let k = 0; k < n; k++) {
        const a = a0 + ((c0 - a0) * k) / n, c = a0 + ((c0 - a0) * (k + 1)) / n;
        const m = (a + c) / 2, L = c - a;
        const [px, pz] = at(m);
        const id = piece(px, pz, L / 2 + 0.3, () => {
          if (horiz) b.box(px, fy, pz, L + (a === -len / 2 || c === len / 2 ? T : 0), h, T, wallM);
          else b.box(px, fy, pz, T, h, L, wallM);
          if (opts.windows && L > 1.9) {
            const ww = Math.min(1.2, L - 0.8);
            if (horiz) for (const sgn of [-1, 1]) b.box(px, fy + 1.2, pz + sgn * 0.16, ww, 1.0, 0.04, 'glassDark', { c: false });
            else for (const sgn of [-1, 1]) b.box(px + sgn * 0.16, fy + 1.2, pz, 0.04, 1.0, ww, 'glassDark', { c: false });
          }
        }, 2, { bld, y0: fy, fh: h, fuel: 30, kind: 'wall' });
        walls[side].push({ id, a, c });
      }
    }
    // the lintel over each door
    for (const [a, c] of gaps) {
      const m = (a + c) / 2, L = c - a;
      const dh = L > 2.5 ? 3.4 : 2.4;
      if (dh >= h) continue;
      const [px, pz] = at(m);
      const id = piece(px, pz, L / 2 + 0.2, () => {
        if (horiz) b.box(px, fy + dh, pz, L, h - dh, T, wallM);
        else b.box(px, fy + dh, pz, T, h - dh, L, wallM);
      }, 1, { bld, y0: fy + dh, fh: h - dh, fuel: 20, kind: 'wall' });
      walls[side].push({ id, a, c });
    }
  };
  for (const s of ['n', 's', 'e', 'w']) wallRun(s);
  // gabled roof (ridge along x), in bays of about 3.5 m
  const rh = d * 0.35;
  const ang = Math.atan2(rh, d / 2);
  const slope = Math.hypot(rh, d / 2);
  const RW = w + 0.8;
  const nb = Math.max(1, Math.round(RW / 3.5));
  for (let i = 0; i < nb; i++) {
    const a = -RW / 2 + (RW * i) / nb, c = -RW / 2 + (RW * (i + 1)) / nb;
    const m = (a + c) / 2, L = c - a;
    const first = i === 0, last = i === nb - 1;
    // what holds it up: the wall panels under each eave across its span, and the gable wall at an end bay
    const under = (side) => walls[side].filter((q) => Math.min(c, q.c) - Math.max(a, q.a) > 0.1).map((q) => q.id);
    const ends = [...(first ? walls.w : []), ...(last ? walls.e : [])].map((q) => q.id);
    const sup = [[...under('n'), ...ends], [...under('s'), ...ends]];
    piece(x + m, z, Math.max(L / 2, d / 2) + 0.3, () => {
      b.boxC(x + m, fy + h + rh / 2, z - d / 4, L, 0.15, slope + 0.5, roofM, { rx: -ang });
      b.boxC(x + m, fy + h + rh / 2, z + d / 4, L, 0.15, slope + 0.5, roofM, { rx: ang });
      // the ceiling you can stand on, over the walls only
      const ca = Math.max(a, -w / 2), cc = Math.min(c, w / 2);
      if (cc - ca > 0.05) b.col(x + (ca + cc) / 2, fy + h, z, cc - ca, 0.3, d);
      // gable ends
      if (first) b.boxC(x - w / 2, fy + h + rh / 2 - 0.1, z, 0.25, rh, d * 0.55, wallM);
      if (last) b.boxC(x + w / 2, fy + h + rh / 2 - 0.1, z, 0.25, rh, d * 0.55, wallM);
    }, 2, { bld, y0: fy + h, fh: rh + 0.6, fuel: 24, kind: 'roof', sup });
  }
  if (opts.loft) {
    piece(x - w / 4, z, Math.max(w / 2, d) / 2, () => {
      b.box(x - w / 4, fy + 2.4, z, w / 2, 0.2, d - 0.6, 'plank');
      for (let i = 0; i < 4; i++) b.box(x + 1 + i * 0.5, fy + i * 0.6, z + d / 2 - 1.5, 0.5, 0.6, 1.2, 'plank');
    }, 2, { bld, y0: fy, fh: 2.8, fuel: 26, kind: 'loft' });
  }
}

// THE STABLES: an open-fronted stone-and-timber shed (open to the west) with hay and a trough, two stone golems
// standing in its stalls (anyone can see them; only a cuirassier's saddle wakes one). (sx, sz): its centre in the
// builder's coords; ox: the builder's x offset (for the world coords in `info`); s: the team's side (-1 | 1).
function stables(b, info, team, sx, sz, s, ox) {
  b.box(sx + 5, 0, sz, 0.5, 4.2, 10.5, 'stone');
  for (const e of [-1, 1]) b.box(sx, 0, sz + e * 5, 10.5, 3.2, 0.4, 'plank');
  for (const px of [-5, 0]) for (const e of [-1, 1]) b.cyl(sx + px, 0, sz + e * 4.8, 0.3, 4.2, 'darkwood', { c: true });
  b.boxC(sx + 0.5, 4.35, sz, 11.4, 0.18, 11.4, 'barnred', { rz: 0.12 });
  b.box(sx + 0.5, 4.0, sz, 11, 0.12, 0.3, 'darkwood', { c: false });
  // stall dividers, hay, a trough and a saddle rack
  b.box(sx + 2, 0, sz, 5.5, 1.3, 0.15, 'wood');
  for (const e of [-1, 1]) {
    b.box(sx + 3.8, 0, sz + e * 2.6, 1.6, 0.9, 1.1, 'hay');
    b.box(sx + 3.3, 0.9, sz + e * 2.9, 1.2, 0.6, 0.9, 'hay', { c: false, ry: 0.3 });
  }
  b.box(sx + 4.3, 0, sz - s * 4, 0.9, 0.7, 2.4, 'darkwood');
  b.box(sx + 4.3, 0.55, sz - s * 4, 0.7, 0.08, 2.2, 'water', { c: false });
  b.box(sx + 4.6, 1.2, sz + s * 4, 0.3, 0.2, 1.6, 'wood', { c: false });
  b.box(sx + 4.45, 1.4, sz + s * 4, 0.5, 0.35, 0.7, 'leather', { c: false });
  // a crystal set in the back wall, glowing in the team's colour (the golems answer to it)
  b.oct(sx + 4.7, 2.6, sz, 0.35, 0.9, 0.35, team === 0 ? 'ucrystal' : 'ccrystal');
  b.sign(sx - 5.3, 3.5, sz, 4.2, 0.9, 'STABLES', { ry: -PI / 2, sub: 'Golems for the cavalry' });
  // the golems in the stalls, facing out (west) over the yard: solid, so nobody walks through them
  const stalls = [];
  for (const e of [-1, 1]) {
    b.col(sx + 1.0, 0, sz + e * 2.6, 2.4, 1.7, 0.9);
    stalls.push({ x: ox + sx + 1.0, y: 0, z: sz + e * 2.6, yaw: PI / 2 });
  }
  info.stables.push({ team, x: ox + sx, y: 0, z: sz, stalls });
}

// ---------------------------------------------------------------------------------------------
// TRAIN STATION (local coords, offset by STATION_X)
// ---------------------------------------------------------------------------------------------
function buildStation(parts, info) {
  const b = new PartBuilder(parts, 'station', STATION_X, 0);
  const rnd = mulberry32(42);
  b.box(0, -0.4, 0, 420, 0.4, 100, 'gravel', { c: false });
  for (const tz of [-8, 8]) {
    for (let x = -200; x <= 200; x += 0.9) b.box(x, 0.0, tz, 0.25, 0.12, 2.6, 'darkwood', { c: false });
    for (const rz of [-0.72, 0.72]) b.box(0, 0.12, tz + rz, 400, 0.12, 0.1, 'rail', { c: false });
  }
  // divider wall between the two lines
  b.box(0, 0, 0, 150, 4.5, 0.6, 'brick');
  b.box(0, 4.5, 0, 150.4, 0.25, 0.9, 'stone', { c: false });
  for (let x = -70; x <= 70; x += 10) b.box(x, 0, 0, 0.9, 4.9, 0.9, 'brick', { c: false });

  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1;
    const pc = s * 17;
    const tc = team === 0 ? 'navy' : 'maroon';
    // platform
    b.box(0, 0, pc, 90, 1.1, 14.2, 'stone2');
    b.box(0, 1.1, s * 10.1, 90, 0.02, 0.35, 'stone', { c: false });
    // stairs at both ends down to the track level
    for (const ex of [-1, 1])
      for (let i = 1; i <= 4; i++) b.box(ex * (45 + i * 0.6 - 0.3), 0, pc, 0.6, 1.1 - i * 0.275, 14.2, 'stone2');
    // canopy
    for (let x = -40; x <= 40; x += 10)
      for (const dz of [12.6, 21.4]) {
        b.cyl(x, 1.1, s * dz, 0.3, 5.4, 'iron', { c: true });
        b.boxC(x, 6.2, s * dz, 0.15, 0.6, 1.4, 'iron', { rx: 0.0 });
      }
    b.box(0, 6.5, pc, 92, 0.3, 15, tc, { c: false });
    b.box(0, 6.35, pc, 91, 0.15, 14, 'darkwood', { c: false });
    for (let x = -44; x <= 44; x += 2) b.box(x, 6.15, s * 9.8, 1.0, 0.35, 0.06, 'cream', { c: false });
    // back wall with doors into the waiting hall
    const wz = s * 24.4;
    for (const [a, c] of [[-60, -9], [-6, 6], [9, 60]]) b.box((a + c) / 2, 0, wz, c - a, 7.5, 0.6, 'brick');
    for (const x of [-7.5, 7.5]) {
      b.box(x, 4.1, wz, 3, 3.4, 0.6, 'brick');
      b.box(x, 0, wz, 3, 1.1, 0.62, 'plank');
    }
    b.box(0, 7.5, wz, 120, 0.4, 0.9, 'stone', { c: false });
    b.sign(0, 5.4, wz - s * 0.35, 14, 1.8, team === 0 ? 'UNION STATION' : 'CONFEDERATE DEPOT', {
      ry: team === 0 ? 0 : PI, sub: team === 0 ? 'Arcane Corps Rail — All Aboard' : 'Shadow Brigade Line — All Aboard',
    });
    // posters
    const posters = team === 0
      ? [['ENLIST!', 'The Arcane Corps needs YOU'], ['MAGIC WINS WARS', 'Report to your officer'], ['MIND THE GAP', 'Trains every 30 seconds']]
      : [['JOIN THE SHADOW BRIGADE', 'Embrace the dark'], ['NO RETREAT', 'The night is ours'], ['MIND THE GAP', 'Trains every 30 seconds']];
    posters.forEach(([t, sub], i) => {
      b.sign(-30 + i * 25, 3.2, wz - s * 0.33, 3.2, 4.2, t, {
        ry: team === 0 ? 0 : PI, sub, bg: team === 0 ? '#e6d8b0' : '#2a1414', fg: team === 0 ? '#1e3577' : '#d83a2a', border: team === 0 ? '#1e3577' : '#d83a2a',
      });
    });
    // departure boards hanging from the canopy
    for (const x of [-22, 22]) {
      b.box(x - 1.5, 5.2, s * 16, 0.06, 1.3, 0.06, 'iron', { c: false });
      b.box(x + 1.5, 5.2, s * 16, 0.06, 1.3, 0.06, 'iron', { c: false });
      b.board(x, 4.6, s * 16, 4, 1.4, 'train', team, { ry: team === 0 ? PI : 0 });
      b.board(x, 4.6, s * 16 + s * 0.06, 4, 1.4, 'train', team, { ry: team === 0 ? 0 : PI });
    }
    // benches along the back wall, lamps, carts
    for (const x of [-38, -28, -18, 18, 28, 38]) {
      b.box(x, 1.1, s * 23.4, 2.6, 0.5, 0.7, 'wood');
      b.box(x, 1.1, s * 23.9, 2.6, 1.2, 0.12, 'wood');
      for (const dx of [-0.8, 0, 0.8]) info.seats.push({ x: STATION_X + x + dx, y: 1.6, z: s * 23.35, yaw: yawFor(0, -s), region: 'station' });
    }
    for (const x of [-30, -10, 10, 30]) {
      b.cyl(x, 1.1, s * 13.5, 0.16, 3.4, 'iron', { c: true });
      b.sph(x, 4.75, s * 13.5, 0.4, 0.5, 0.4, 'lamp');
    }
    for (let i = 0; i < 8; i++) {
      const x = (rnd() - 0.5) * 80, z = s * (14 + rnd() * 8);
      if (Math.abs(x) < 4) continue;
      const k = rnd();
      if (k < 0.35) b.box(x, 1.1, z, 0.9, 0.7, 0.6, 'leather', { ry: rnd() });
      else if (k < 0.65) b.cyl(x, 1.1, z, 0.8, 1.0, 'barrel', { c: true });
      else {
        b.box(x, 1.5, z, 2.2, 0.15, 1.1, 'wood', { ry: 0 });
        for (const wx of [-0.8, 0.8]) b.cylC(x + wx, 1.4, z, 0.6, 1.2, 'iron', { rx: PI / 2 });
        b.col(x, 1.1, z, 2.2, 0.6, 1.1);
        b.box(x - 0.5, 1.65, z, 0.8, 0.6, 0.7, 'leather', { c: false, ry: 0.2 });
        b.box(x + 0.5, 1.65, z, 0.7, 0.5, 0.6, 'cloth', { c: false, ry: -0.3 });
      }
    }
    // waiting hall
    const h0 = s * 24.7, h1 = s * 36;
    const hc = (h0 + h1) / 2, hd = Math.abs(h1 - h0);
    b.box(0, 0, hc, 30, 1.1, hd, 'plank');
    b.box(0, 1.1, h1 + s * 0.3, 30.6, 6, 0.6, 'brick');
    for (const ex of [-15.3, 15.3]) b.box(ex, 1.1, hc, 0.6, 6, hd + 0.6, 'brick');
    b.box(0, 7.1, hc, 31, 0.4, hd + 1.2, 'darkwood', { c: false });
    for (let row = 0; row < 3; row++)
      for (const x of [-9, -3, 3, 9]) {
        const z = s * (27.5 + row * 2.6);
        b.box(x, 1.1, z, 3.6, 0.48, 0.65, 'wood');
        b.box(x, 1.1, z + s * 0.38, 3.6, 1.15, 0.1, 'wood');
        for (const dx of [-1.1, 0, 1.1]) info.seats.push({ x: STATION_X + x + dx, y: 1.58, z, yaw: yawFor(0, -s), region: 'station' });
      }
    // ticket counter
    b.box(0, 1.1, s * 35, 8, 1.2, 1.0, 'darkwood');
    b.box(0, 2.3, s * 35.45, 8, 2.0, 0.1, 'glassDark', { c: false });
    b.sign(0, 4.7, s * 35.6 - s * 0.05, 4.5, 0.8, 'TICKETS', { ry: team === 0 ? 0 : PI });
    b.cyl(-12.5, 1.1, s * 34, 0.8, 1.2, 'iron', { c: true });
    b.cylC(-12.5, 4.0, s * 34, 0.18, 4.6, 'iron');
    b.box(-12.45, 1.4, s * 34 - s * 0.36, 0.3, 0.3, 0.05, 'fire', { c: false });
    for (const x of [-8, 8]) b.sph(x, 6.4, hc, 0.4, 0.5, 0.4, 'lamp');
    // the recruiting officer's desk, under the station sign (talk to him to change class)
    b.box(0, 1.1, s * 22.2, 2.4, 0.78, 0.85, 'darkwood');
    b.box(0, 1.88, s * 22.2, 2.5, 0.05, 0.95, 'felt', { c: false });
    b.box(-0.5, 1.93, s * 22.15, 0.5, 0.01, 0.36, 'paper', { c: false, ry: 0.15 });
    b.box(0.35, 1.93, s * 22.25, 0.42, 0.01, 0.3, 'paper', { c: false, ry: -0.2 });
    b.cyl(0.85, 1.93, s * 22.1, 0.08, 0.07, 'black', { c: false });
    b.cyl(1.55, 1.1, s * 23.4, 0.07, 3.6, 'darkwood', { c: false });
    b.box(2.25, 3.75, s * 23.4, 1.3, 0.8, 0.04, tc, { c: false });
    b.col(0, 1.1, s * 23.2, 0.8, 1.85, 0.8);
    info.officers.push({ team, x: STATION_X, y: 1.1, z: s * 23.2, yaw: yawFor(0, -s) });
    // spawn points on the platform
    for (let i = 0; i < 18; i++) info.spawns.station[team].push({ x: STATION_X + (-32 + (i % 9) * 8), y: 1.1, z: s * (15 + Math.floor(i / 9) * 4), yaw: yawFor(0, -s) });
  }
  // tunnels
  for (const side of [-1, 1]) {
    const xa = side * 125, cx = side * 162.5;
    b.box(cx, -0.5, 0, 75, 14, 30, 'earth', { nr: 1 });
    b.box(cx, 13.4, 0, 75, 0.6, 30.4, 'grass', { c: false });
    for (const tz of [-8, 8]) {
      b.box(cx, 0.05, tz, 74.5, 5.4, 4.8, 'tunnelIn', { c: false });
      b.box(xa - side * 0.25, 0, tz + 3.3, 0.6, 6.6, 1.4, 'stone', { c: false });
      b.box(xa - side * 0.25, 0, tz - 3.3, 0.6, 6.6, 1.4, 'stone', { c: false });
      b.box(xa - side * 0.25, 5.4, tz, 0.6, 1.4, 8.0, 'stone', { c: false });
      b.plane(xa - side * 0.08, 2.7, tz, 5.2, 5.4, 'void', { ry: side > 0 ? -PI / 2 : PI / 2 });
    }
  }
  // perimeter walls
  for (const s of [-1, 1]) b.box(0, 0, s * 46, 260, 6, 1, 'brick');
  for (const s of [-1, 1]) for (const zs of [-1, 1]) b.box(s * 127, 0, zs * 30.5, 1, 6, 31, 'brick');
}

// ---------------------------------------------------------------------------------------------
// THE CROSSROADS SALOON (intermission). local coords offset by BAR_X
// ---------------------------------------------------------------------------------------------
function buildBar(parts, info) {
  const b = new PartBuilder(parts, 'bar', BAR_X, 0);
  const rnd = mulberry32(7);
  const F = 0.3; // floor top
  const W = 16, D = 11, H = 7.6;
  const seat = (x, y, z, yaw) => info.seats.push({ x: BAR_X + x, y, z, yaw, region: 'bar' });

  b.box(0, -0.4, 14, 140, 0.4, 100, 'dirt', { c: false });
  b.box(0, 0, 0, W * 2, F, D * 2, 'plank');
  b.box(0, F, 0, 26, 0.01, 12, 'rug', { c: false });
  // walls
  b.box(0, 0, -D - 0.2, W * 2 + 0.8, H, 0.4, 'darkwood');
  b.box(-W - 0.2, 0, 0, 0.4, H, D * 2, 'darkwood');
  b.box(W + 0.2, 0, 0, 0.4, H, D * 2, 'darkwood');
  b.box(-8.8, 0, D + 0.2, 14.4, H, 0.4, 'darkwood');
  b.box(8.8, 0, D + 0.2, 14.4, H, 0.4, 'darkwood');
  b.box(0, 3.2, D + 0.2, 3.2, H - 3.2, 0.4, 'darkwood');
  // wallpaper and wainscot
  for (const [x, z, sx, sz] of [[0, -D + 0.02, W * 2, 0.04], [-W + 0.02, 0, 0.04, D * 2], [W - 0.02, 0, 0.04, D * 2], [-8.8, D - 0.02, 14.4, 0.04], [8.8, D - 0.02, 14.4, 0.04]]) {
    b.box(x, F, z, sx, 1.2, sz, 'wood', { c: false });
    b.box(x, F + 1.2, z, sx, H - F - 1.2, sz, 'wallpaper', { c: false });
  }
  // front windows
  for (const x of [-11, -5, 5, 11]) b.box(x, 1.4, D + 0.2, 3, 2.2, 0.45, 'glassDark', { c: false });
  // ceiling
  b.box(0, H, 0, W * 2 + 0.8, 0.3, D * 2 + 0.8, 'darkwood');
  for (let x = -14; x <= 14; x += 4) b.box(x, H - 0.3, 0, 0.3, 0.3, D * 2, 'wood', { c: false });

  // bar counter
  b.box(-4, F, -7.9, 14, 1.15, 1.0, 'wood');
  b.box(-4, F + 1.15, -7.9, 14.3, 0.08, 1.2, 'darkwood', { c: false });
  b.box(-4, F + 0.15, -7.3, 14, 0.06, 0.06, 'brass', { c: false });
  b.box(3.1, F, -9.5, 0.4, 1.15, 2.2, 'wood');
  // back bar shelves, mirror, bottles
  b.box(-4, F, -10.6, 14, 1.0, 0.7, 'darkwood');
  b.box(-4, F + 1.4, -10.95, 12, 1.6, 0.04, 'mirror', { c: false });
  const bottleM = ['bottle', 'bottle2', 'bottle3', 'glassDark'];
  for (const sh of [1.0, 1.25, 3.05]) {
    b.box(-4, F + sh, -10.7, 14, 0.06, 0.5, 'darkwood', { c: false });
    for (let x = -10.6; x < 2.8; x += 0.32 + rnd() * 0.2) {
      if (sh === 1.25) continue;
      const bh = 0.3 + rnd() * 0.15;
      b.cyl(x, F + sh + 0.06, -10.65, 0.13, bh, bottleM[Math.floor(rnd() * 4)]);
      b.cyl(x, F + sh + 0.06 + bh, -10.65, 0.05, 0.1, 'cork');
    }
  }
  b.box(-4, F + 3.1, -10.75, 14, 0.06, 0.5, 'darkwood', { c: false });
  b.sign(-4, F + 3.75, -10.9, 7, 0.9, 'NO SPELLCASTING INDOORS', { bg: '#2a170c', fg: '#e9c66b' });
  // kegs
  for (let i = 0; i < 3; i++) b.cylC(-12.6 + i * 0, F + 0.5 + i * 0.95, -10.2, 0.9, 1.1, 'barrel', { rz: PI / 2 });
  b.col(-12.6, F, -10.2, 1.2, 2.8, 1.0);
  // stools
  for (let x = -10; x <= 2; x += 1.35) {
    b.cyl(x, F, -6.75, 0.12, 0.72, 'iron', { c: true });
    b.cylC(x, F + 0.75, -6.75, 0.52, 0.08, 'leather');
    seat(x, F + 0.79, -6.75, yawFor(0, -1));
  }
  // tables & chairs
  const tables = [[-9, 1], [-3, 3.5], [3, 1], [-7.5, 7.5], [0.5, 7.8], [7.5, 5.5], [9.5, -0.5]];
  info.propSpawns = [];
  tables.forEach(([tx, tz], ti) => {
    const felt = ti === 3;
    b.cyl(tx, F, tz, 0.25, 0.75, 'darkwood', { c: true });
    b.cylC(tx, F + 0.77, tz, felt ? 1.8 : 1.4, 0.06, felt ? 'felt' : 'wood');
    b.col(tx, F, tz, 1.0, 0.8, 1.0);
    const n = felt ? 5 : 4;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2 + 0.4;
      const r = felt ? 1.35 : 1.1;
      const cx = tx + Math.cos(a) * r, cz = tz + Math.sin(a) * r;
      const yaw = yawFor(tx - cx, tz - cz);
      b.box(cx, F, cz, 0.5, 0.45, 0.5, 'wood', { ry: yaw });
      const bx = cx - Math.cos(a) * -0.24, bz = cz - Math.sin(a) * -0.24;
      b.box(bx, F + 0.45, bz, 0.5, 0.6, 0.06, 'wood', { ry: yaw, c: false });
      seat(cx, F + 0.45, cz, yaw);
    }
    if (felt) {
      for (let k = 0; k < 6; k++) b.cyl(tx + (rnd() - 0.5) * 0.9, F + 0.8, tz + (rnd() - 0.5) * 0.9, 0.08, 0.04 + rnd() * 0.08, k % 2 ? 'red' : 'cream');
      for (let k = 0; k < 4; k++) b.box(tx + (rnd() - 0.5), F + 0.81, tz + (rnd() - 0.5), 0.12, 0.005, 0.18, 'paper', { c: false, ry: rnd() * 3 });
    } else {
      info.propSpawns.push({ type: 'mug', x: BAR_X + tx + 0.25, y: F + 0.8 + 0.12, z: tz - 0.2 });
      if (ti % 2 === 0) info.propSpawns.push({ type: 'bottle', x: BAR_X + tx - 0.3, y: F + 0.8 + 0.12, z: tz + 0.15 });
    }
  });
  for (let i = 0; i < 6; i++) info.propSpawns.push({ type: i < 4 ? 'mug' : 'bottle', x: BAR_X - 9 + i * 1.8, y: F + 1.23 + 0.12, z: -7.8 });

  // piano + bench (left wall)
  b.box(-15.35, F, -4.5, 0.75, 1.45, 1.9, 'darkwood');
  b.box(-14.85, F + 0.72, -4.5, 0.35, 0.06, 1.75, 'white', { c: false });
  b.box(-14.97, F + 0.76, -4.5, 0.12, 0.04, 1.7, 'black', { c: false });
  b.box(-15.35, F + 1.45, -4.5, 0.8, 0.05, 1.95, 'darkwood', { c: false });
  b.cyl(-15.4, F + 1.5, -5.0, 0.12, 0.2, 'cream');
  b.sph(-15.4, F + 1.76, -5.0, 0.06, 0.1, 0.06, 'lamp');
  b.box(-14.1, F, -4.5, 0.45, 0.48, 1.0, 'darkwood');
  info.piano = { x: BAR_X - 14.1, y: F + 0.48, z: -4.5, yaw: yawFor(-1, 0) };
  // fireplace
  b.box(-15.5, F, 4, 1.0, 3.0, 3.4, 'stone');
  b.box(-15.0, F, 4, 0.2, 1.3, 1.6, 'black', { c: false });
  b.box(-14.95, F + 0.1, 4, 0.2, 0.6, 1.2, 'fire', { c: false });
  b.box(-14.8, F + 3.0, 4, 1.4, 0.15, 3.8, 'darkwood', { c: false });
  b.box(-15.0, F, 4, 0.9, 1.2, 1.4, 'darkwood', { c: false });
  b.sign(-15.73, 4.9, 4, 2.6, 1.6, 'WANTED', { ry: PI / 2, sub: 'Dark sorcerer — $500 reward', bg: '#d9c8a0', fg: '#3a2210', border: '#3a2210' });
  // antlers above the door
  b.box(0, 4.4, D - 0.1, 0.5, 0.6, 0.25, 'darkwood', { c: false });
  for (const s of [-1, 1]) b.boxC(s * 0.45, 4.9, D - 0.2, 0.08, 0.9, 0.08, 'cream', { rz: s * 0.7 });
  // stairs to the balcony (right wall)
  const BAL = 3.9;
  for (let i = 1; i <= 13; i++) {
    const top = F + ((BAL - F) * i) / 13;
    b.box(14.4, 0, 6.5 - i + 0.5, 2.8, top, 1.0, 'plank');
  }
  b.box(12.95, F, 0, 0.1, 1, 13, 'darkwood', { c: false });
  // balcony
  b.box(0, BAL - 0.3, -9, 32, 0.3, 4, 'plank');
  for (let x = -15.5; x <= 12.5; x += 0.6) b.box(x, BAL, -7.05, 0.06, 1.0, 0.06, 'darkwood', { c: false });
  b.box(-1.5, BAL + 1.0, -7.05, 28.2, 0.08, 0.12, 'darkwood', { c: false });
  b.col(-1.5, BAL, -7.05, 28.2, 1.05, 0.15);
  for (const x of [-15, -5, 5]) b.cyl(x, 0, -7.1, 0.25, BAL - 0.3, 'darkwood', { c: true });
  for (const x of [-12, -4, 4]) {
    b.box(x, BAL, -10.95, 1.3, 2.4, 0.08, 'darkwood', { c: false });
    b.sph(x + 0.45, BAL + 1.2, -10.9, 0.08, 0.08, 0.08, 'brass');
  }
  b.box(9, BAL, -9.5, 1.2, 0.8, 1.2, 'wood');
  for (const dz of [-1, 1]) {
    b.box(9 + dz * 0.95, BAL, -9.5, 0.45, 0.45, 0.45, 'wood');
    seat(9 + dz * 0.95, BAL + 0.45, -9.5, yawFor(-dz, 0));
  }
  // chandeliers
  info.barLights = [];
  for (const [x, z] of [[-8, 1.5], [0, 2.5], [8, 1.5]]) {
    b.cylC(x, H - 0.6, z, 0.05, 1.2, 'iron');
    b.cylC(x, H - 1.2, z, 1.4, 0.08, 'brass');
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      b.sph(x + Math.cos(a) * 0.65, H - 1.05, z + Math.sin(a) * 0.65, 0.12, 0.2, 0.12, 'lamp');
    }
    info.barLights.push({ x: BAR_X + x, y: H - 1.4, z });
  }
  info.barLights.push({ x: BAR_X - 14.6, y: F + 0.8, z: 4, fire: true });
  // spittoons & barrels
  for (const [x, z] of [[-14, 9.5], [14.5, 9.6], [5, -6.4]]) b.cyl(x, F, z, 0.35, 0.3, 'brass', { c: false });
  for (const [x, z] of [[14.8, -9.8], [14.8, -8.6], [-14.8, 10]]) b.cyl(x, F, z, 0.8, 1.0, 'barrel', { c: true });
  // departure board above the bar
  b.board(-4, 5.75, -10.9, 5, 1.2, 'bar', 0, {});

  // porch + facade
  b.box(0, 0, D + 1.9, W * 2 + 0.8, F, 3.4, 'plank');
  for (let i = 1; i <= 2; i++) b.box(0, 0, D + 3.6 + i * 0.4 - 0.2, 6, F - i * 0.15 + 0.01, 0.4, 'plank');
  for (const x of [-15.8, -8, 8, 15.8]) b.cyl(x, F, D + 3.3, 0.22, 3.5, 'darkwood', { c: true });
  b.box(0, F + 3.5, D + 1.9, W * 2 + 1, 0.2, 3.6, 'darkwood', { c: false });
  b.box(0, H, D + 0.5, W * 2 + 0.8, 2.6, 0.4, 'wood', { c: false });
  b.sign(0, H + 1.3, D + 0.75, 16, 2.0, 'THE CROSSROADS SALOON', { sub: 'Blue & Grey Welcome · Leave Your Hexes at the Door' });
  // swinging doors (visual)
  for (const s of [-1, 1]) b.box(s * 0.75, 0.9, D + 0.2, 1.3, 1.5, 0.06, 'wood', { c: false, ry: s * 0.25 });
  // street & town
  const shops = [['GENERAL STORE', -24, '#1c3b2a'], ['BANK', -8, '#2a2a3a'], ['TELEGRAPH', 8, '#3a2a1a'], ['SHERIFF', 24, '#3a1a1a']];
  for (const [name, x, col] of shops) {
    b.box(x, 0, 46, 14, 6.5, 8, rnd() < 0.5 ? 'wood' : 'plank');
    b.box(x, 6.5, 42.2, 14, 2, 0.4, 'darkwood', { c: false });
    b.sign(x, 7.3, 41.95, 9, 1.2, name, { ry: PI, bg: col });
    b.box(x, 0, 41.7, 2, 2.8, 0.1, 'darkwood', { c: false });
    for (const wx of [-4, 4]) b.box(x + wx, 1.5, 41.75, 2.2, 1.8, 0.06, 'glassDark', { c: false });
  }
  b.box(-20, 0, 30, 3, 0.8, 1, 'darkwood');
  b.box(-20, 0.7, 30, 2.8, 0.02, 0.8, 'water', { c: false });
  for (const x of [-10, 10]) {
    b.box(x, 0, 17.5, 4, 1.1, 0.15, 'darkwood', { c: false });
    for (const dx of [-1.9, 1.9]) b.box(x + dx, 0, 17.5, 0.2, 1.2, 0.2, 'darkwood');
  }
  // wagon in the street
  b.box(16, 0.8, 30, 4.4, 0.8, 2, 'wood');
  for (const dx of [-1.6, 1.6]) for (const dz of [-1.1, 1.1]) b.cylC(16 + dx, 0.6, 30 + dz, 1.2, 0.12, 'darkwood', { rx: PI / 2 });
  b.boxC(16, 2.3, 30, 4.2, 0.1, 2.2, 'cloth', { rz: 0.05 });
  b.col(16, 0, 30, 4.4, 1.6, 2);
  for (let i = 0; i < 6; i++) b.cyl(-30 + i * 1.0, 0, 38 + (i % 2) * 0.9, 0.8, 1.0, 'barrel', { c: true });
  // boundary fences
  for (const s of [-1, 1]) {
    b.box(s * 42, 0, 21, 0.3, 1.6, 42, 'wood');
    b.col(s * 42, 0, 21, 0.4, 6, 42);
  }
  b.col(0, 0, -12, 90, 8, 1);
  b.col(0, 0, 51, 90, 8, 1);
  for (const s of [-1, 1]) b.col(s * 29, 0, -0.5, 26, 8, 23); // behind/beside saloon
  // distant hills (decor)
  for (let i = 0; i < 9; i++) b.sph(-80 + i * 20, -6, 90 + rnd() * 20, 40, 20 + rnd() * 10, 30, 'grass');

  // the gunsmith's counter, under the balcony to the right of the bar (talk to him to buy guns)
  const GX = 8.5, GZ = -8.3;
  b.box(GX, F, GZ, 4.6, 0.95, 0.8, 'darkwood');
  b.box(GX, F + 0.95, GZ, 4.8, 0.06, 0.95, 'felt', { c: false });
  b.box(GX, F + 0.15, GZ + 0.42, 4.6, 0.06, 0.04, 'brass', { c: false });
  for (const s of [-1, 1]) b.box(GX + s * 2.6, F, GZ - 1.1, 0.6, 0.95, 2.4, 'darkwood');
  b.col(GX, F, -9.6, 0.8, 1.85, 0.8);
  // gun rack on the back wall
  b.box(GX, F + 1.2, -10.92, 4.6, 2.0, 0.1, 'wood', { c: false });
  for (const y of [1.75, 2.55]) for (const dx of [-1.6, 0, 1.6]) b.box(GX + dx, F + y - 0.12, -10.82, 0.08, 0.1, 0.14, 'brass', { c: false });
  b.sign(GX, 3.1, -6.98, 4.2, 0.75, 'GUNSMITH', { sub: 'Arms for sale · Nickels only', bg: '#24160c' });
  b.sign(GX - 1.7, F + 0.55, GZ + 0.42, 0.9, 0.36, '15¢', { bg: '#d9c8a0', fg: '#3a2210', border: '#3a2210' });
  b.sign(GX + 1.0, F + 0.55, GZ + 0.42, 0.9, 0.36, '40¢', { bg: '#d9c8a0', fg: '#3a2210', border: '#3a2210' });
  b.sign(GX + 2.0, F + 1.62, -10.85, 0.7, 0.3, '10¢', { bg: '#d9c8a0', fg: '#3a2210', border: '#3a2210' });
  b.sign(GX + 2.0, F + 2.42, -10.85, 0.7, 0.3, '25¢', { bg: '#d9c8a0', fg: '#3a2210', border: '#3a2210' });
  info.vendor = {
    x: BAR_X + GX, y: F, z: -9.6, yaw: yawFor(0, 1),
    // where each gun for sale is displayed: [gun id, x, y, z, ry, rz]
    displays: [
      [4, BAR_X + GX + 0.28, F + 1.75, -10.78, PI / 2, 0],
      [7, BAR_X + GX + 0.4, F + 2.55, -10.78, PI / 2, 0],
      [5, BAR_X + GX - 1.3, F + 1.06, GZ + 0.05, 0.5, PI / 2],
      [6, BAR_X + GX + 1.4, F + 1.06, GZ + 0.05, -0.4, PI / 2],
    ],
  };

  // spawn points inside the saloon
  // four rows of eight: room for both full teams (15v15) without stacking
  for (let i = 0; i < 32; i++) info.spawns.bar.push({ x: BAR_X - 6 + (i % 8) * 1.7, y: F, z: [-3, 4.5, 6, 9][Math.floor(i / 8)], yaw: yawFor(0, -1) });
  info.barNav = { x0: BAR_X - 14, x1: BAR_X + 12, z0: -6, z1: 9.5, street: { x0: BAR_X - 38, x1: BAR_X + 38, z0: 16, z1: 38 } };
}

let CACHE = null;
export function buildWorld() {
  if (CACHE) return CACHE;
  const parts = [];
  const info = { seats: [], officers: [], stables: [], cannons: [], burn: [], spawns: { bar: [], station: [[], []], port: [[], []] } };
  buildField(parts, info);
  buildStation(parts, info);
  buildBar(parts, info);
  // the Fallen update: the Appomattox courthouse (Corrupted mode)
  buildCourthouse(new PartBuilder(parts, 'court', COURT_X, 0), info);
  // the town map (Fredericksburg): a second battlefield, chosen by vote
  buildTown(new PartBuilder(parts, 'town', TOWN_X, 0), info, { coverKit, depots, building, cannon, tent });
  // the Naval map (Hampton Roads), and the port its steamships sail from
  buildPort(new PartBuilder(parts, 'port', PORT_X, 0), info);
  buildNaval(new PartBuilder(parts, 'naval', NAVAL_X, 0), info, { coverKit, cannon, stables, PartBuilder });
  // the Fort map (Fort Sumter)
  buildFort(new PartBuilder(parts, 'fort', FORT_X, 0), info, { coverKit, cannon, stables, tent });
  // the March map (the river between the barricade and the laager)
  buildMarch(new PartBuilder(parts, 'march', MARCH_X, 0), info, { coverKit, cannon, stables, tent });
  // the Convoy map (two armoured trains racing side by side)
  buildConvoy(new PartBuilder(parts, 'convoy', CONVOY_X, 0), info);
  const trains = [buildTrain(0), buildTrain(1)];
  const steamers = [buildTrain(0, 'steam'), buildTrain(1, 'steam')];
  const golems = [buildTrain(0, 'golem'), buildTrain(1, 'golem')];
  CACHE = { parts, trains, steamers, golems, ...info };
  return CACHE;
}
