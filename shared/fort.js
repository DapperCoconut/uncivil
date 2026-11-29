// The Fort map: Fort Sumter, Charleston harbour, April 1861. Built with world.js's PartBuilder offset to FORT_X, in the
// 'fort' region (drawn and navigated as a place of its own; for the rules it is the battlefield, as Gettysburg is).
//
// The plan is shared/fortplan.js's: a six-sided brick fort on a low island, its gorge (the long rear wall) to the south
// and its sea face to the north, with the three wooden gates in it. Every wall has two tiers of vaulted casemates
// opening onto the parade by arcades, and the terreplein on top, where the barbette guns stand behind the parapet.
// Stone stairs climb from the parade to the second tier and on up to the terreplein.
//
// The fort's masonry (`iron`) can't be harmed: shot stops dead on it, fire can't catch it and no spell harms it, and
// nothing inside it is cover that breaks. Only the three gates can be battered down or burned. Outside, before the sea
// face, the beach where the Confederates land, their works on it, the landing stage the steamer comes alongside, and
// their wooden gunboat moored off the beach with her guns run out at the gates: all of that burns and breaks.
//
// The Union's golems fly in along the top of the gorge wall (FORT.land) and set their coaches down on the terreplein;
// the Confederate steamer comes in along FORT.steam to the landing stage behind the gunboat.
import { FORT_X } from './constants.js';
import { FORT, fortGround } from './fortplan.js';
import { mulberry32, yawFor } from './util.js';

const PI = Math.PI;
// the fort's masonry: nothing goes through it (cannon shot, fire, magic), and nothing breaks it
const IRON = { iron: 1 };
// half the golem coaches' width, and the clearance kept about their line over the gorge wall
const LANE = 3.0;

export function buildFort(b, info, kit) {
  const rnd = mulberry32(1861 * 4 + 12);
  const g = (x, z) => fortGround(x, z);
  const avoid = [];
  const { burnable, palisade, cheval, barricade } = kit.coverKit(b, info, rnd, g, avoid);
  const F = FORT;
  const fort = (info.fort = {
    x: FORT_X, name: 'Fort Sumter',
    // the gates (their burnable group ids, the middle of their outer mouths and of their inner ends, world coords),
    // the stairs to the terreplein (for the bots' routes), points known to be walkable (the bots' nav grid), where
    // the bots go to fight (by team; `inside` for the Confederates once a gate is down), and smoke over the harbour
    gates: [], stairs: [], seeds: [], posts: [[], []], beach: [], smoke: [],
  });
  const seed = (x, z, y) => fort.seeds.push({ x: FORT_X + x, y, z });
  const post = (team, x, z, y) => fort.posts[team].push({ x: FORT_X + x, y, z });

  // ---------------------------------------------------------------- the walls
  const P = F.poly, NE = P.length;
  const edges = [];
  for (let i = 0; i < NE; i++) {
    const [ax, az] = P[i], [bx, bz] = P[(i + 1) % NE];
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
    // n: inward (into the fort)
    edges.push({ i, ax, az, L, dx, dz, nx: -dz, nz: dx, T: F.thick[i], ry: Math.atan2(-dz, dx) });
  }
  // the inner mitre at each corner: how far along each wall its solid corner masonry runs before the casemates begin
  for (let i = 0; i < NE; i++) {
    const e = edges[i], p = edges[(i + NE - 1) % NE];
    const cos = -(p.dx * e.dx + p.dz * e.dz), ang = Math.acos(Math.max(-1, Math.min(1, cos)));
    const c = Math.max(e.T, p.T) / Math.tan(ang / 2) + 1.2;
    e.c0 = c; p.c1 = c;
  }
  const at = (e, u, v) => [e.ax + e.dx * u + e.nx * v, e.az + e.dz * u + e.nz * v];
  // a box in a wall's own frame: u along it, v in from its outer face, y up
  const seg = (e, u0, u1, v0, v1, y0, y1, m, o = {}) => {
    const [x, z] = at(e, (u0 + u1) / 2, (v0 + v1) / 2);
    return b.box(x, y0, z, u1 - u0, y1 - y0, v1 - v0, m, { ry: e.ry, ...o });
  };
  const segC = (e, u, v, y, sx, sy, sz, m, o = {}) => {
    const [x, z] = at(e, u, v);
    return b.boxC(x, y, z, sx, sy, sz, m, { ...o, ry: e.ry + (o.ry || 0) });
  };
  const cylAt = (e, u, v, y, d, h, m, o) => { const [x, z] = at(e, u, v); return b.cyl(x, y, z, d, h, m, o); };
  const sphAt = (e, u, v, y, sx, sy, sz, m) => { const [x, z] = at(e, u, v); return b.sph(x, y, z, sx, sy, sz, m); };
  // a wall's yaw for something facing out of the fort (forward is -z turned by yaw), and facing in
  const outYaw = (e) => Math.atan2(e.nx, e.nz), inYaw = (e) => Math.atan2(-e.nx, -e.nz);
  // is (u, v) on wall e within the golems' lane over the gorge? (kept clear of everything standing on the terreplein)
  const inLane = (e, u, v) => Math.abs(at(e, u, v)[1] - F.land.z) < LANE;

  const S2 = F.tier2, TOP = F.top, SLAB = 0.4, DECK = 0.8, ARCH1 = 3.9, ARCH2 = S2 + 3.2;
  // where the barbette guns stand (u along each wall); the stair towers (u at their foot)
  const GUNS = { 1: [20], 2: [13, 26], 3: [11, 33, 55, 77], 4: [13, 27], 5: [20] };
  const STAIRS = { 0: [12, 68], 1: [16], 3: [27.5, 49.5], 5: [16] };
  // (u along the sea face, in order along it: it runs east to west)
  const gatesOn = (e) => (e.i === 3 ? F.gates.map((x) => e.ax - x).sort((p, q) => p - q) : []);
  for (const e of edges) {
    const T = e.T, top = TOP + (e.i % 2) * 0.02, L = e.L;
    const gu = gatesOn(e), gw = F.gateW / 2;
    // the scarp: the outer wall, full height (opened only by the gates)
    let u0 = 0;
    for (const u of [...gu, Infinity]) {
      const u1 = Math.min(L, u - gw);
      if (u1 > u0) seg(e, u0, u1, 0, 1.6, -2.5, top, 'sumter', IRON);
      if (u === Infinity) break;
      seg(e, u - gw, u + gw, 0, 1.6, F.gateH, top, 'sumter', IRON);
      u0 = u + gw;
    }
    // a band of stone along its foot, and the cordon under the parapet
    seg(e, 0, L, -0.12, 0.02, -0.6, 0.5, 'stone2', { c: false });
    seg(e, 0, L, -0.1, 0.0, top - 0.5, top - 0.3, 'stone2', { c: false });
    // solid masonry at the corners
    seg(e, 0, e.c0, 1.6, T, -0.5, top, 'sumter', IRON);
    seg(e, L - e.c1, L, 1.6, T, -0.5, top, 'sumter', IRON);
    const ua = e.c0, ub = L - e.c1;
    // the floors: the second tier's, and the terreplein over all (with earth on it), both over the casemates
    seg(e, ua, ub, 1.6, T, S2 - SLAB, S2, 'sumter', IRON);
    seg(e, ua, ub, 1.6, T, top - DECK, top, 'sumter', IRON);
    seg(e, 0, L, 1.5, T, top - 0.01, top + 0.04, 'terreplein', { c: false });
    seg(e, ua, ub, 1.6, T, -0.04, 0.015, 'brickpath', { c: false });
    // the casemates: bays between the corners and the gates
    const spans = [];
    let s0 = ua;
    for (const u of [...gu, Infinity]) {
      const s1 = u === Infinity ? ub : u - gw - 1.0;
      if (s1 - s0 > 2) spans.push([s0, s1]);
      if (u === Infinity) break;
      s0 = u + gw + 1.0;
    }
    // the gates' passages: their side walls, the arch over them, and the wooden gates at their outer mouths
    for (const u of gu) {
      for (const sd of [-1, 1]) seg(e, sd < 0 ? u - gw - 1.0 : u + gw, sd < 0 ? u - gw : u + gw + 1.0, 1.6, T, 0, S2 - SLAB, 'sumterIn', IRON);
      seg(e, u - gw, u + gw, 1.6, T, F.gateH, S2 - SLAB, 'sumterIn', IRON);
      seg(e, u - gw, u + gw, 0, T, -0.03, 0.02, 'stone', { c: false });
      // the arch's stones, outside and in
      for (let k = 0; k < 7; k++) {
        const a = (k / 6) * PI, r = gw + 0.25;
        segC(e, u + Math.cos(a) * r, -0.06, F.gateH - 0.9 + Math.sin(a) * 1.1, 0.7, 0.45, 0.14, 'stone2', { rz: 0 });
        segC(e, u + Math.cos(a) * r, T + 0.06, F.gateH - 0.9 + Math.sin(a) * 1.1, 0.7, 0.45, 0.14, 'stone2');
      }
      for (const v of [T - 0.5, T * 0.55]) { const [lx, lz] = at(e, u, v); b.sph(lx, F.gateH - 0.35, lz, 0.3, 0.38, 0.3, 'lamp'); }
      const [ox, oz] = at(e, u, 0.65), [ix, iz] = at(e, u, T + 1.5), [mx, mz] = at(e, u, -2.5);
      const id = burnable(ox, oz, 2.8, () => {
        for (const sd of [-1, 1]) {
          // two leaves of oak, braced and strapped with iron, the wicket in the left one
          seg(e, sd < 0 ? u - gw : u, sd < 0 ? u : u + gw, 0.35, 0.95, 0, F.gateH, 'gate');
          for (const y of [0.6, 2.2, 3.8]) seg(e, sd < 0 ? u - gw + 0.1 : u + 0.1, sd < 0 ? u - 0.1 : u + gw - 0.1, 0.28, 0.35, y, y + 0.16, 'iron', { c: false });
          segC(e, u + sd * gw / 2, 0.3, F.gateH / 2, 0.16, 4.6, 0.06, 'darkwood', { rz: sd * 0.62 });
          for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) sphAt(e, u + sd * (0.35 + j * 0.7), 0.27, 0.4 + k * 0.85, 0.08, 0.08, 0.05, 'iron');
        }
        seg(e, u - 1.3, u - 0.6, 0.27, 0.3, 0.1, 1.8, 'darkwood', { c: false });
        seg(e, u - 0.1, u + 0.1, 0.25, 0.36, 1.6, 2.4, 'iron', { c: false });
      }, 3, { y0: 0, fh: F.gateH, fuel: 45, kind: 'gate' });
      fort.gates.push({ id, x: FORT_X + mx, z: mz, out: { x: FORT_X + ox, z: oz }, in: { x: FORT_X + ix, z: iz } });
      seed(...at(e, u, T / 2), 0);
    }
    const quarters = e.i === 0;
    for (const [sa, sb] of spans) {
      const n = Math.max(1, Math.round((sb - sa) / 5.6)), pitch = (sb - sa) / n;
      // the arcade onto the parade: its piers, and the spandrels over its arches
      for (let k = 0; k <= n; k++) {
        const u = sa + k * pitch;
        seg(e, u - 0.7, u + 0.7, T - 0.8, T, 0, S2 - SLAB, 'sumterIn', IRON);
        seg(e, u - 0.7, u + 0.7, T - 0.8, T, S2, top - DECK, 'sumterIn', IRON);
      }
      seg(e, sa, sb, T - 0.8, T, ARCH1, S2 - SLAB, 'sumterIn', IRON);
      seg(e, sa, sb, T - 0.8, T, ARCH2, top - DECK, 'sumterIn', IRON);
      seg(e, sa, sb, T - 0.02, T + 0.06, S2 - SLAB - 0.15, S2 - SLAB, 'stone2', { c: false });
      for (let k = 0; k < n; k++) {
        const um = sa + (k + 0.5) * pitch;
        // the brick vault's crown over each bay (both tiers)
        for (const yv of [S2 - SLAB, top - DECK]) seg(e, um - pitch / 2 + 0.5, um + pitch / 2 - 0.5, 2.2, T - 2.2, yv - 0.25, yv, 'whitewash', { c: false });
        // the piers between the bays (open behind, along the gallery)
        if (k > 0) {
          const u = sa + k * pitch;
          seg(e, u - 0.5, u + 0.5, 1.6, T - 2.2, 0, S2 - SLAB, 'whitewash', IRON);
          seg(e, u - 0.5, u + 0.5, 1.6, T - 2.2, S2, top - DECK, 'whitewash', IRON);
        }
        // the embrasures in the scarp, both tiers: dark slits outside, iron-shuttered within
        for (const ye of [1.1, S2 + 1.1]) {
          seg(e, um - 0.5, um + 0.5, -0.03, 0.04, ye, ye + 0.75, 'void', { c: false });
          seg(e, um - 0.7, um + 0.7, 1.58, 1.64, ye - 0.15, ye + 0.95, 'iron', { c: false });
          seg(e, um - 0.45, um + 0.45, 1.64, 1.68, ye, ye + 0.75, 'void', { c: false });
        }
        // a lamp in each bay
        for (const yl of [S2 - SLAB - 0.55, top - DECK - 0.55]) sphAt(e, um, T - 3, yl, 0.26, 0.32, 0.26, 'lamp');
        bayFurnish(e, um, pitch, T, quarters, k);
      }
    }
    // the parapet along the terreplein's outer edge, opened at each gun's embrasure (and kept off the golems' lane)
    const guns = GUNS[e.i] || [];
    const cuts = guns.map((u) => [u - 1.5, u + 1.5]);
    const PH = top + F.parapet;
    for (let u = 0; u < L; u += 3) {
      const u1 = Math.min(L, u + 3), mid = (u + u1) / 2;
      if (inLane(e, mid, 0.8) || inLane(e, u, 0.8) || inLane(e, u1, 0.8)) continue;
      let a = u;
      for (const [c0, c1] of cuts) {
        if (c1 <= a || c0 >= u1) continue;
        if (c0 > a) seg(e, a, c0, 0, 1.6, top, PH, 'sumter', IRON);
        a = Math.max(a, c1);
      }
      if (u1 > a) seg(e, a, u1, 0, 1.6, top, PH, 'sumter', IRON);
    }
    seg(e, 0, L, -0.05, 1.65, PH, PH + 0.12, 'stone2', { c: false });
    // the barbette guns: on a timber platform each, laid out over the parapet, the shot and the canister beside them
    for (const u of guns) {
      const v = 3.6, [gx, gz] = at(e, u, v), ry = outYaw(e);
      const fx = -Math.sin(ry), fz = -Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
      b.box(gx, top + 0.04, gz, 3.4, 0.08, 4.4, 'plank', { c: false, ry });
      const crate = { x: gx + rx * 2 - fx * 0.5, z: gz + rz * 2 - fz * 0.5 };
      b.box(crate.x, top, crate.z, 0.8, 0.6, 0.6, 'wood', { ry });
      for (let i = 0; i < 6; i++) b.sph(gx - rx * (1.8 - (i % 3) * 0.25) - fx * (i > 2 ? 0.25 : 0), top + 0.13 + (i > 4 ? 0.22 : 0), gz - rz * (1.8 - (i % 3) * 0.25) - fz * (i > 2 ? 0.25 : 0), 0.25, 0.25, 0.25, 'iron');
      const balls = { x: gx - rx * 1.55, z: gz - rz * 1.55 };
      // (fixed: up on the rampart, it can't be floated; dep: a barbette carriage depresses far further than a field gun's)
      info.cannons.push({ id: info.cannons.length + 1, team: 0, x: FORT_X + gx, z: gz, ry, y: top, fixed: true, dep: 0.45,
        crate: { x: FORT_X + crate.x, z: crate.z }, balls: { x: FORT_X + balls.x, z: balls.z } });
      post(0, ...at(e, u + 2.6, v + 2.2), top);
    }
    // terreplein furniture: shot furnaces' chimneys, traverses of sandbags between the guns, flags, lamps
    for (let u = 6; u < L - 4; u += 9) {
      if (guns.some((q) => Math.abs(q - u) < 4) || inLane(e, u, T / 2) || inLane(e, u, 1)) continue;
      const k = Math.floor(u / 9) % 3;
      if (k === 0) { seg(e, u - 1.4, u + 1.4, 2.0, 3.4, top, top + 1.1, 'sandbag'); seg(e, u - 1.2, u + 1.2, 2.1, 3.3, top + 1.1, top + 1.5, 'sandbag', { c: false }); }
      else if (k === 1) { const [px, pz] = at(e, u, 3); b.cyl(px, top, pz, 0.9, 1.0, 'barrel', { c: true }); b.cyl(px + 0.9, top, pz + 0.5, 0.9, 1.0, 'barrel', { c: true }); }
      else { const [px, pz] = at(e, u, 2.4); b.cyl(px, top, pz, 0.14, 3.2, 'iron', { c: true }); b.sph(px, top + 3.4, pz, 0.36, 0.46, 0.36, 'lamp'); }
    }
    for (let u = 5; u < L - 3; u += 12) seed(...at(e, u, T - 1.2), top);
    if (e.i !== 0) for (const u of [L * 0.3, L * 0.7]) post(0, ...at(e, u, 3.2), top);
    // the stair towers: up from the parade to the second tier's landing, and back on up to the terreplein
    for (const us of STAIRS[e.i] || []) stairTower(e, us, T, top);
  }

  // One casemate bay's furnishings: a gun at its embrasure (and its shot, rammer and bucket), or in the gorge the
  // officers' quarters (a bunk, a table, a stove, a chest); the second tier as barracks and stores.
  function bayFurnish(e, um, pitch, T, quarters, k) {
    const r = rnd();
    const yaw = outYaw(e);
    if (quarters) {
      // tier 1: officers' quarters; tier 2: the men's barracks
      seg(e, um - 1.6, um + 1.6, 1.7, 2.6, 0, 0.5, 'darkwood');
      seg(e, um - 1.55, um + 1.55, 1.75, 2.55, 0.5, 0.62, 'blanket', { c: false });
      seg(e, um - 1.6, um + 1.6, 1.7, 2.6, 1.5, 1.6, 'darkwood', { c: false });
      if (k % 2) {
        const [tx, tz] = at(e, um, 4.4);
        b.box(tx, 0, tz, 1.6, 0.78, 0.9, 'darkwood', { ry: e.ry });
        b.box(tx, 0.78, tz, 1.2, 0.01, 0.7, 'paper', { c: false, ry: e.ry + 0.2 });
        b.sph(tx + 0.4, 0.92, tz, 0.08, 0.12, 0.08, 'lamp');
        for (const s of [-1, 1]) { const [cx, cz] = at(e, um + s * 1.1, 4.4); b.box(cx, 0, cz, 0.45, 0.45, 0.45, 'wood'); }
      } else {
        const [sx, sz] = at(e, um + 1.6, 4.6);
        b.cyl(sx, 0, sz, 0.6, 0.9, 'iron', { c: true });
        b.cylC(sx, 2.8, sz, 0.14, 3.6, 'iron');
        b.box(sx, 0.2, sz, 0.3, 0.25, 0.3, 'fire', { c: false, ry: e.ry });
        const [lx, lz] = at(e, um - 1.4, 4.8);
        b.box(lx, 0, lz, 1.0, 0.55, 0.6, 'leather', { ry: e.ry });
      }
      for (const s of [-1, 1]) {
        seg(e, um + s * 1.2 - 0.45, um + s * 1.2 + 0.45, 1.7, 3.6, S2, S2 + 0.45, 'cot');
        seg(e, um + s * 1.2 - 0.42, um + s * 1.2 + 0.42, 1.75, 3.55, S2 + 0.45, S2 + 0.55, 'blanket', { c: false });
      }
      if (r < 0.5) { const [fx, fz] = at(e, um, 1.7); b.sign(fx, S2 + 2.2, fz, 1.6, 1.0, k % 3 ? 'ORDERS OF THE DAY' : 'ARTICLES OF WAR', { ry: yaw + PI, bg: '#e6d8b0', fg: '#2a1a10', border: '#2a1a10', font: 'serif' }); }
      return;
    }
    // tier 1: a 32-pounder on its casemate carriage at the embrasure, laid out through the scarp
    seg(e, um - 0.6, um + 0.6, 2.2, 4.2, 0, 0.75, 'darkwood');
    segC(e, um, 1.9, 1.45, 0.42, 0.42, 2.4, 'iron', {});
    const [bx, bz] = at(e, um, 2.9);
    b.cylC(bx, 1.05, bz, 0.5, 2.6, 'iron', { rx: PI / 2, ry: e.ry });
    b.cylC(...((p) => [p[0], 1.05, p[1]])(at(e, um, 4.2)), 0.62, 0.3, 'iron', { rx: PI / 2, ry: e.ry });
    for (let i = 0; i < 6; i++) sphAt(e, um + 1.3 + (i % 3) * 0.28, 4.2 + (i > 2 ? 0.28 : 0), 0.14 + (i > 4 ? 0.22 : 0), 0.26, 0.26, 0.26, 'iron');
    segC(e, um - 1.45, 3.4, 1.4, 0.06, 2.8, 0.06, 'darkwood', { rx: 0.25 });
    cylAt(e, um - 1.3, 5.0, 0, 0.45, 0.45, 'wood', { c: false });
    // tier 2: stores, a second gun here and there, hammocks slung for the off watch
    if (r < 0.35) {
      seg(e, um - 0.6, um + 0.6, 2.2, 4.2, S2, S2 + 0.75, 'darkwood');
      const [cx, cz] = at(e, um, 2.9);
      b.cylC(cx, S2 + 1.05, cz, 0.5, 2.6, 'iron', { rx: PI / 2, ry: e.ry });
    } else if (r < 0.7) {
      for (let i = 0; i < 4; i++) cylAt(e, um - 1.2 + (i % 2) * 1.0, 2.4 + Math.floor(i / 2) * 1.0, S2, 0.85, 1.0, 'barrel', { c: true });
      seg(e, um + 0.6, um + 1.8, 2.2, 3.4, S2, S2 + 0.9, 'crate');
    } else {
      for (const s of [-1, 1]) segC(e, um + s * 1.1, 3.5, S2 + 1.6, 0.7, 0.18, 2.6, 'canvas', { rz: 0.2 * s });
      seg(e, um - 1.6, um + 1.6, 2.2, 2.8, S2, S2 + 0.7, 'leather');
    }
  }

  // A stair tower against wall e's inner face, at u = us: flight A from the parade up to the second tier, a landing
  // (onto the second tier's arcade), flight B back up over A's far side to a landing on the terreplein's edge.
  function stairTower(e, us, T, top) {
    const RUN = 0.42, NA = 18, RA = S2 / NA, NB = 17, RB = (top - S2) / NB;
    const uL0 = us + NA * RUN, uL1 = uL0 + 3.0;
    for (let i = 1; i <= NA; i++) seg(e, us + (i - 1) * RUN, us + i * RUN, T, T + 1.6, 0, i * RA, 'stone2', IRON);
    seg(e, uL0, uL1, T, T + 3.2, 0, S2, 'stone', IRON);
    for (let j = 1; j <= NB; j++) seg(e, uL0 - j * RUN, uL0 - (j - 1) * RUN, T + 1.6, T + 3.2, 0, S2 + j * RB, 'stone2', IRON);
    const uT = uL0 - NB * RUN;
    seg(e, uT - 2.2, uT, T - 0.1, T + 3.2, top - 0.45, top, 'stone', IRON);
    // a rail of iron up the open side of each flight and round the landings
    seg(e, us, uL1, T + 3.15, T + 3.25, S2 + 0.0, S2 + 1.0, 'iron', { c: false });
    segC(e, (us + uL0) / 2, T + 1.62, S2 / 2 + 0.9, NA * RUN + 0.4, 0.06, 0.06, 'iron', { rz: Math.atan2(S2, NA * RUN) });
    // (world coords) its foot on the parade, the way up it, its top and the terreplein beyond: the bots' route
    const W = (u, v) => { const [x, z] = at(e, u, v); return [FORT_X + x, z]; };
    fort.stairs.push({ foot: W(us - 1.2, T + 0.8), up: [W(us + 0.3, T + 0.8), W(uL0 + 1.4, T + 0.8), W(uL0 + 1.4, T + 2.4), W(uT + 0.3, T + 2.4)],
      top: W(uT - 1.1, T + 1.6), off: W(uT - 1.1, T - 2.2), f1: 0, f2: top });
    seed(...at(e, us - 1.5, T + 1.5), 0);
  }

  // ---------------------------------------------------------------- the parade
  // the flagstaff, and the garrison's flag (the very one), in the middle of the parade
  b.cyl(0, 0, -20, 0.5, 0.6, 'stone');
  b.cyl(0, 0, -20, 0.36, 24, 'whitepaint', { c: true });
  b.box(0, 24, -20, 0.1, 0.5, 0.1, 'gold', { c: false });
  for (let i = 0; i < 13; i++) b.box(3.3, 23.6 - i * 0.3, -20, 6.0, 0.3, 0.04, i % 2 ? 'white' : 'red', { c: false });
  b.box(1.65, 21.95, -20.01, 2.9, 2.1, 0.06, 'ublue', { c: false });
  for (let i = 0; i < 12; i++) b.sph(0.6 + (i % 4) * 0.7, 22.4 + Math.floor(i / 4) * 0.6, -20.05, 0.12, 0.12, 0.02, 'white');
  b.cylC(0, 12, -20, 0.03, 24, 'rope', { c: false });
  b.sign(0, 1.4, -19.6, 2.6, 0.7, 'FORT SUMTER', { bg: '#1e3577', fg: '#f2c94c', border: '#f2c94c' });
  // the hot-shot furnace by the gorge: brick, its firebox glowing, a chimney, the shot racked to heat
  b.box(-14, 0, -40, 4.2, 2.2, 2.4, 'brick');
  b.box(-14, 0.5, -38.78, 1.0, 0.6, 0.06, 'fire', { c: false });
  b.cyl(-15.4, 2.2, -40.4, 0.9, 4.5, 'brick', { c: false });
  for (let i = 0; i < 8; i++) b.sph(-15.6 + (i % 4) * 0.4, 2.35, -39.4 - Math.floor(i / 4) * 0.4, 0.28, 0.28, 0.28, 'iron');
  b.sign(-14, 2.9, -38.75, 2.8, 0.5, 'HOT SHOT FURNACE', { font: 'serif' });
  fort.smoke.push({ x: FORT_X - 15.4, z: -40.4, y: 7, small: true });
  // the powder magazine: a low bombproof of brick under an earth roof, its door studded and shut
  b.box(-34, 0, -26, 7, 3.2, 6, 'brickDark');
  b.boxC(-34, 3.6, -26, 7.6, 0.8, 6.6, 'terreplein');
  b.box(-30.45, 0, -26, 0.12, 2.2, 1.4, 'door', { c: false });
  b.sign(-30.4, 2.7, -26, 2.6, 0.5, 'MAGAZINE · NO FIRE', { ry: PI / 2, bg: '#5a1010', font: 'serif' });
  for (let i = 0; i < 5; i++) b.cyl(-29.6, 0, -29.3 + i * 0.9, 0.8, 0.95, 'barrel', { c: true });
  // shot piled in pyramids, and seacoast mortars in their battery behind traverses of sandbags
  const pyramid = (x, z, n) => {
    for (let l = 0; l < n; l++) for (let i = 0; i < n - l; i++) for (let j = 0; j < n - l; j++)
      b.sph(x + (i - (n - l - 1) / 2) * 0.32, 0.16 + l * 0.27, z + (j - (n - l - 1) / 2) * 0.32, 0.32, 0.32, 0.32, 'iron');
    b.col(x, 0, z, n * 0.32, n * 0.27, n * 0.32);
  };
  for (const [x, z] of [[-24, -36], [-21, -36], [20, -36], [-6, -10], [6, -10], [-30, -8], [30, -8]]) pyramid(x, z, 4);
  for (const x of [-16, -6, 6, 16]) {
    b.box(x, 0, -27, 2.6, 0.5, 2.6, 'plank');
    b.cylC(x, 1.15, -27.3, 1.3, 1.4, 'iron', { rx: -0.75 });
    b.cylC(x, 1.4, -26.9, 1.0, 0.1, 'black', { rx: -0.75 });
    b.col(x, 0, -27, 2.0, 1.6, 2.0);
  }
  for (const x of [-11, 0, 11]) { b.box(x, 0, -30.5, 3, 1.3, 1.2, 'sandbag'); b.box(x, 1.3, -30.5, 2.6, 0.4, 1.0, 'sandbag', { c: false }); }
  b.sign(0, 2.5, -31.2, 4.4, 0.6, 'MORTAR BATTERY', { font: 'serif', ry: PI });
  // sandbagged traverses inside the gates, to hold them if they fall
  for (const x of F.gates) {
    for (const s of [-1, 1]) { b.box(x + s * 3.2, 0, -5, 3.6, 1.3, 1.2, 'sandbag'); b.box(x + s * 3.2, 1.3, -5, 3.2, 0.35, 1.0, 'sandbag', { c: false }); }
    post(0, x + 4.6, -7.5, 0);
    post(0, x - 4.6, -7.5, 0);
  }
  // the garrison's camp in the parade: tents, stacked arms, a cookfire and its kettle, water casks, the hospital
  for (const [x, z] of [[-26, -18], [-20, -18], [20, -18], [26, -18]]) kit.tent(b, x, z, g, 0);
  for (const [x, z] of [[-10, -16], [10, -16], [-30, -2.5], [30, -2.5]]) {
    for (let k = 0; k < 3; k++) { const a = (k / 3) * PI * 2; b.boxC(x + Math.cos(a) * 0.25, 0.9, z + Math.sin(a) * 0.25, 0.06, 1.8, 0.06, 'darkwood', { rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25 }); }
    b.col(x, 0, z, 0.7, 1.7, 0.7);
  }
  b.cyl(12, 0, -36, 1.4, 0.25, 'stone', { c: false });
  b.box(12, 0.05, -36, 0.5, 0.25, 0.5, 'fire', { c: false });
  for (const s of [-1, 1]) b.cyl(12 + s * 0.8, 0, -36, 0.08, 1.4, 'iron', { c: false });
  b.cylC(12, 1.4, -36, 0.05, 1.7, 'iron', { rz: PI / 2 });
  b.cyl(12, 0.55, -36, 0.55, 0.6, 'black', { c: false });
  fort.smoke.push({ x: FORT_X + 12, z: -36, y: 1.2, small: true });
  for (let i = 0; i < 4; i++) b.cyl(16 + i * 1.0, 0, -42, 0.9, 1.1, 'barrel', { c: true });
  // the hospital: a wall tent with a yellow flag, cots and a surgeon's table under its fly
  b.box(36, 0, -12, 6, 2.6, 4, 'canvas');
  b.boxC(36, 3.1, -12, 6.4, 0.1, 4.6, 'canvas', { rz: 0 });
  b.cyl(39.4, 0, -14.2, 0.08, 4.6, 'darkwood', { c: false });
  b.box(40.1, 4.0, -14.2, 1.3, 0.8, 0.03, 'wheat', { c: false });
  b.box(36, 0, -8.8, 2.2, 0.85, 0.9, 'wood');
  for (const x of [33.5, 38.5]) { b.box(x, 0, -9.2, 0.8, 0.5, 2.0, 'cot'); b.box(x, 0.5, -9.2, 0.75, 0.1, 1.9, 'blanket', { c: false }); }
  b.sign(36, 2.2, -9.95, 3.6, 0.6, 'POST HOSPITAL', { ry: PI, font: 'serif', bg: '#e6d8b0', fg: '#2a1a10', border: '#2a1a10' });
  // the cistern, a well-sweep over it, and a commissary wagon
  b.cyl(-26, 0, -42, 2.4, 0.9, 'stone');
  b.cyl(-26, 0.88, -42, 2.0, 0.04, 'water', { c: false });
  b.box(-22, 0.8, -26, 4.2, 0.8, 1.9, 'wood');
  for (const dx of [-1.5, 1.5]) for (const dz of [-1.0, 1.0]) b.cylC(-22 + dx, 0.6, -26 + dz, 1.2, 0.12, 'darkwood', { rx: PI / 2 });
  b.boxC(-22, 2.3, -26, 4.0, 0.1, 2.2, 'cloth', { rz: 0.04 });
  b.col(-22, 0, -26, 4.2, 1.6, 1.9);
  for (const [x, z] of [[-38, -14], [38, -22], [0, -40], [-36, -6], [36, -6]]) { b.cyl(x, 0, z, 0.16, 3.8, 'iron', { c: true }); b.sph(x, 4.0, z, 0.4, 0.5, 0.4, 'lamp'); }
  // the Union's stables, in the parade by the east flank (the cuirassiers' golems answer to them)
  kit.stables(b, info, 0, 30, -34, -1, b.ox);
  for (const [x, z] of [[-30, -22], [30, -22], [0, -6], [-36, -36], [36, -40], [0, -36], [-14, -24], [14, -24], [0, -12]]) { seed(x, z, 0); post(0, x, z, 0); }
  for (const x of F.gates) fort.beach.push(...[[-4, 18], [4, 18], [0, 24]].map(([dx, z]) => ({ x: FORT_X + x + dx, y: 0, z })));

  // ---------------------------------------------------------------- the beach
  // the Confederates' works on the sand: gabions and sandbags to fight from, logs and wrecked boats; and the Union's
  // obstacles before the gates (chevaux-de-frise and a broken palisade). All of it burns and breaks.
  for (const [x, z, t, ry] of [[-40, 26, 2, 0], [-12, 30, 1, 0.1], [12, 30, 1, -0.1], [-52, 30, 0, 0.3], [38, 28, 1, 0.5], [-8, 22, 3, 0.4], [-46, 18, 1, -0.4], [52, 31, 0, -0.3]]) {
    burnable(x, z, 3, () => barricade(t, x, z, g(x, z), ry), 2, { y0: 0, fh: 1.6 });
    fort.beach.push({ x: FORT_X + x, y: 0, z: z + 2.5 });
  }
  for (const x of [-14, 14]) {
    burnable(x, 20, 2.5, () => { b.box(x, 0, 20, 5.6, 1.4, 1.4, 'sandbag'); b.box(x, 1.4, 20, 5, 0.4, 1.2, 'sandbag', { c: false }); }, 2, { y0: 0, fh: 1.4 });
    fort.beach.push({ x: FORT_X + x, y: 0, z: 22.5 });
  }
  for (const x of F.gates) for (const dx of [-4.5, 4.5]) burnable(x + dx, 17, 2.2, () => cheval(x + dx, 17, 3.6, 0), 1, { y0: 0, fh: 1.6 });
  for (const [x, len] of [[-38, 7], [38, 7]]) burnable(x, 15.5, len / 2, () => palisade(x, 15.5, len, 0), 1, { y0: 0, fh: 2.6 });
  // a beached rowing boat on her side, driftwood, shot that fell short
  for (const [x, z, ry] of [[-58, 28, 0.6], [60, 27, -0.4], [20, 33, 1.2]]) burnable(x, z, 2, () => {
    b.boxC(x, 0.45, z, 4.2, 0.9, 1.5, 'darkwood', { ry, rz: 0.5 });
    b.boxC(x, 0.2, z, 3.6, 0.12, 1.2, 'deck', { ry, rz: 0.5 });
    b.col(x, -0.3, z, 3.8, 1.3, 1.4, { ry });
  }, 1, { y0: 0, fh: 1 });
  for (let i = 0; i < 14; i++) {
    const x = (rnd() - 0.5) * 110, z = 14 + rnd() * 20;
    if (F.gates.some((q) => Math.abs(q - x) < 5) || Math.abs(x - 50) < 7 || Math.abs(Math.abs(x) - 28) < 4) continue;
    if (rnd() < 0.5) b.cylC(x, g(x, z) + 0.15, z, 0.3, 2 + rnd() * 2, 'deadwood', { ry: rnd() * 3, rz: PI / 2 });
    else b.sph(x, g(x, z) + 0.1, z, 0.32, 0.25, 0.32, 'iron');
  }
  // a Confederate field battery dug in on the beach
  for (const x of [-28, 28]) {
    kit.cannon(b, x, 24, 0, g, info, 1);
    burnable(x, 21.4, 3, () => {
      for (let i = 0; i < 5; i++) { if (i === 2) continue; const px = x + (i - 2) * 1.05; b.cyl(px, -0.3, 21.4, 1.0, 1.9, 'wicker', { c: true }); b.cylC(px, 1.6, 21.4, 0.9, 0.05, 'earth'); }
    }, 2, { y0: 0, fh: 1.6 });
    post(1, x + 3, 26, 0);
  }
  // the Confederates' stables on the beach, off the north-east face
  kit.stables(b, info, 1, 50, 20, 1, b.ox);
  b.cyl(-26, 0, 27, 0.14, 2.6, 'darkwood', { c: true });
  b.sign(-26, 2.6, 27.08, 5, 0.8, 'CONFEDERATE LANDING', { bg: '#3a1414', sub: 'Storm the gates · Fort Sumter' });
  for (const [x, z] of [[-20, 24], [20, 24], [0, 28], [-36, 22], [36, 22], [-58, 22], [0, 16]]) seed(x, z, 0);

  // ---------------------------------------------------------------- the landing stage, its piers, the steamer's lane
  const ST = F.stage;
  b.box((ST.x0 + ST.x1) / 2, -3, (ST.z0 + ST.z1) / 2, ST.x1 - ST.x0, ST.y + 3, ST.z1 - ST.z0, 'deck');
  for (let x = ST.x0 + 1; x < ST.x1; x += 5) for (const z of [ST.z0 + 0.6, ST.z1 - 0.6]) b.cyl(x, -4, z, 0.5, 4.2 + ST.y, 'darkwood', { c: false });
  for (let x = ST.x0 + 2; x < ST.x1; x += 6) b.cyl(x, ST.y, ST.z1 - 0.4, 0.36, 0.55, 'black', { c: false });
  for (const x of [ST.x0 + 3, 7, ST.x1 - 3]) { b.cyl(x, ST.y, ST.z0 + 1.2, 0.15, 3.4, 'iron', { c: true }); b.sph(x, ST.y + 3.6, ST.z0 + 1.2, 0.4, 0.5, 0.4, 'lamp'); }
  b.sign(7, ST.y + 2.8, ST.z0 + 1.0, 5, 0.8, 'STEAMER LANDING', { ry: PI, bg: '#3a1414' });
  for (let i = 0; i < 8; i++) {
    const x = ST.x0 + 3 + rnd() * (ST.x1 - ST.x0 - 6), z = ST.z0 + 2.5 + rnd() * 3;
    if ([-6, 10].some((q) => Math.abs(q - x) < 2.5)) continue;
    burnable(x, z, 1.2, () => {
      if (rnd() < 0.5) b.box(x, ST.y, z, 1.2, 1.0, 1.0, rnd() < 0.5 ? 'crate' : 'cotton', { ry: rnd() });
      else for (let j = 0; j < 2; j++) b.cyl(x + j * 0.85, ST.y, z, 0.8, 1.0, 'barrel', { c: true });
    }, 1, { y0: ST.y, fh: 1.2 });
  }
  for (let x = ST.x0 + 3; x < ST.x1 - 2; x += 8) seed(x, (ST.z0 + ST.z1) / 2, ST.y);
  for (const x of [ST.x0 + 6, 20, 30]) post(1, x, ST.z0 + 4, ST.y);
  // the piers from the stage to the beach, past either end of the gunboat, with steps down onto the sand
  for (const px of [-32, 34]) {
    const za = 27.5, zb = ST.z0 + 1, zm = (za + zb) / 2;
    b.box(px, -3, zm, 3.4, ST.y + 3, zb - za, 'deck');
    for (let z = za + 2; z < zb; z += 4.5) for (const e of [-1.5, 1.5]) b.cyl(px + e, -4, z, 0.36, 4.5, 'darkwood', { c: false });
    for (const e of [-1.72, 1.72]) b.box(px + e, ST.y, zm, 0.1, 0.9, zb - za - 2, 'darkwood');
    for (let i = 1; i <= 3; i++) b.box(px, g(px, za) - 0.4, za - i * 0.5 + 0.25, 3.4, ST.y - i * 0.3 + 0.4 - g(px, za), 0.5, 'plank');
    for (let z = za + 4; z < zb; z += 9) seed(px, z, ST.y);
    if (px > 0) burnable(px + 0.9, 44, 0.6, () => b.cyl(px + 0.9, ST.y, 44, 0.75, 0.95, 'barrel', { c: true }), 1, { y0: ST.y, fh: 1 });
  }
  // the boathouses the steamer comes and goes by at either end of its lane (riders pass through their walls)
  const SZ = F.steam.z;
  for (const side of [-1, 1]) {
    const xa = side * 125, cx = side * 162.5;
    b.box(cx, -3, SZ, 75, 11, 9, 'darkwood', { nr: 1 });
    b.boxC(cx, 8.8, SZ, 75.6, 0.3, 10, 'shingle');
    b.box(cx, 0.05, SZ, 74.5, 5.4, 4.8, 'tunnelIn', { c: false });
    b.plane(xa - side * 0.08, 2.7, SZ, 5.2, 5.4, 'void', { ry: side > 0 ? -PI / 2 : PI / 2 });
    b.box(xa - side * 0.25, 5.4, SZ, 0.6, 1.4, 6.0, 'plank', { c: false });
    for (let z = SZ - 6; z <= SZ + 6; z += 12) for (let x = xa; Math.abs(x) < 200; x += side * 8) b.cyl(x, -4, z, 0.5, 6, 'darkwood', { c: false });
  }
  // the banks of cloud at either end of the golems' flight, that they come and go by
  for (const side of [-1, 1]) for (let i = 0; i < 26; i++) {
    const x = side * (128 + rnd() * 70), y = F.land.y + 2 + (rnd() - 0.5) * 9, z = F.land.z + (rnd() - 0.5) * 26;
    const r = 9 + rnd() * 11;
    b.sph(x, y, z, r * 1.5, r * 0.8, r, 'cloud', { c: false });
  }
  // the edge of the harbour: an invisible wall (open across the steamer's lane, and far below the golems' flight)
  for (const sx of [-1, 1]) {
    b.col(sx * 120, -9, (-110 + SZ - 7) / 2, 2, 15, SZ - 7 + 110);
    b.col(sx * 120, -9, (SZ + 7 + 104) / 2, 2, 15, 104 - SZ - 7);
  }
  b.col(0, -9, -110, 240, 15, 2);
  b.col(0, -9, 104, 240, 15, 2);

  // ---------------------------------------------------------------- the gunboat
  buildGunboat();
  function buildGunboat() {
    const S = F.ship, H = S.half, B = S.beam, D = S.deck, zc = S.z, zp = zc - B, zs = zc + B;
    // the hull (her side toward the fort is her port side; the landing stage lies along her starboard)
    b.box(S.x, -2.6, zc, 2 * H, D + 2.6, 2 * B, 'hullBlack');
    b.box(S.x, D - 0.02, zc, 2 * H - 0.2, 0.04, 2 * B - 0.2, 'deck', { c: false });
    for (const s of [-1, 1]) b.box(S.x, 0.4, zc + s * (B + 0.01), 2 * H, 0.35, 0.04, 'whitepaint', { c: false });
    // her bow and stern
    for (const s of [-1, 1]) b.boxC(S.x + H + 2.2, D / 2 - 0.5, zc + s * B * 0.5, 5.4, D + 1.4, 0.3, 'hullBlack', { ry: s * 0.9 });
    b.boxC(S.x + H + 1.2, D - 0.1, zc, 3.2, 0.2, B * 1.2, 'deck');
    b.boxC(S.x + H + 6, D + 1.2, zc, 7, 0.2, 0.2, 'darkwood', { rz: 0.25 });
    b.boxC(S.x - H - 1.0, D / 2 - 0.4, zc, 2.2, D + 1.2, 2 * B - 1, 'hullBlack');
    b.box(S.x - H - 0.4, D + 0.2, zc, 0.06, 0.8, 4.4, 'gold', { c: false });
    b.sign(S.x - H - 2.12, D - 0.2, zc, 5, 0.7, 'C.S.S. PALMETTO', { ry: -PI / 2, bg: '#141414', fg: '#e8dcb8', border: '#8a7a5a' });
    b.sign(S.x, 1.6, zp - 0.03, 6, 0.8, 'C.S.S. PALMETTO', { ry: PI, bg: '#141414', fg: '#e8dcb8', border: '#8a7a5a' });
    // her guns along the port side, run out through their ports at the fort, each with its rack of rounds
    const GX = [-16, -8, 0, 8, 16], GW = 1.1;
    const portGaps = GX.map((x) => [x - GW, x + GW]), stbGaps = [[-7.2, -4.8], [8.8, 11.2]];
    const bulwark = (z, gaps) => {
      let x0 = S.x - H + 0.3;
      for (const [a, c] of [...gaps, [S.x + H - 0.3, S.x + H - 0.3]]) {
        if (a - x0 > 0.3) burnable((x0 + a) / 2, z, (a - x0) / 2 + 0.3, () => {
          b.box((x0 + a) / 2, D, z, a - x0, 1.05, 0.25, 'darkwood');
          b.box((x0 + a) / 2, D + 1.05, z, a - x0 + 0.1, 0.1, 0.4, 'deck', { c: false });
        }, 1, { y0: D, fh: 1.1, kind: 'plank' });
        x0 = c;
      }
    };
    bulwark(zp + 0.15, portGaps);
    bulwark(zs - 0.15, stbGaps);
    for (const ex of [-1, 1]) burnable(S.x + ex * (H - 0.15), zc, B, () => b.box(S.x + ex * (H - 0.15), D, zc, 0.25, 1.05, 2 * B - 0.6, 'darkwood'), 1, { y0: D, fh: 1.1 });
    for (const gx of GX) {
      const gz = zp + 2.6, rx = gx + 2.6;
      const racks = {};
      ['charge', 'chain', 'bar', 'grape'].forEach((kind, i) => { racks[kind] = { x: FORT_X + rx, z: gz - 1.2 + i * 1.05 }; });
      b.box(rx, D, gz + 0.38, 0.75, 0.55, 4.6, 'darkwood');
      ['charge', 'chain', 'bar', 'grape'].forEach((kind, i) => {
        const z = gz - 1.2 + i * 1.05;
        if (kind === 'charge') for (let j = 0; j < 3; j++) b.cylC(rx - 0.15 + j * 0.15, D + 0.72, z, 0.22, 0.5, 'canvas', { rx: PI / 2 });
        else if (kind === 'chain') { for (const e of [-0.22, 0.22]) b.sph(rx, D + 0.74, z + e, 0.3, 0.3, 0.3, 'iron'); b.boxC(rx, D + 0.68, z, 0.05, 0.05, 0.5, 'rivet'); }
        else if (kind === 'bar') { for (const e of [-0.2, 0.2]) b.sph(rx, D + 0.74, z + e, 0.26, 0.26, 0.2, 'iron'); b.cylC(rx, D + 0.74, z, 0.08, 0.4, 'iron', { rx: PI / 2 }); }
        else { b.cyl(rx, D + 0.55, z, 0.42, 0.06, 'darkwood'); for (let j = 0; j < 7; j++) b.sph(rx + Math.cos(j) * 0.12, D + 0.68 + (j > 3 ? 0.14 : 0), z + Math.sin(j) * 0.12, 0.14, 0.14, 0.14, 'iron'); }
      });
      b.sign(rx + 0.39, D + 0.3, gz + 0.38, 1.6, 0.22, 'CHARGE · CHAIN · BAR · GRAPE', { ry: PI / 2, bg: '#24160c', font: 'serif' });
      info.cannons.push({ id: info.cannons.length + 1, team: 1, x: FORT_X + gx, z: gz, ry: 0, y: D, naval: true, racks, crate: racks.grape, balls: racks.charge });
      post(1, gx - 1.6, gz + 1.5, D);
    }
    // three masts, their yards and furled sails, the rigging (it all burns, and a ball brings a mast down)
    for (const [mx, h] of [[-15, 24], [1, 27], [15, 22]]) {
      burnable(S.x + mx, zc, 2, () => {
        b.cyl(S.x + mx, D, zc, 0.6, h, 'darkwood', { c: true });
        for (const [yy, w] of [[h * 0.45, 15], [h * 0.7, 11], [h * 0.9, 7]]) {
          b.boxC(S.x + mx, D + yy, zc, 0.22, 0.22, w, 'darkwood', { c: false });
          b.cylC(S.x + mx + 0.25, D + yy - 0.2, zc, 0.45, w - 0.6, 'canvas', { rx: PI / 2 });
        }
        b.cyl(S.x + mx, D + h * 0.62, zc, 2.2, 0.2, 'deck', { c: false });
        for (const s of [-1, 1]) b.cylC(S.x + mx, D + h * 0.32, zc + s * (B - 0.6), 0.05, h * 0.72, 'rope', { rx: s * 0.33 });
      }, 2, { y0: D, fh: h, fuel: 30 });
    }
    b.cylC(S.x - 4, D + 8, zc, 0.05, 30, 'rope', { rz: 1.2 });
    // her funnel (she steams as well as sails), the captain's deckhouse aft, the wheel, the capstan, a boat on davits
    b.cyl(S.x - 4, D, zc + 0.6, 1.6, 7.5, 'black', { c: true });
    b.cyl(S.x - 4, D + 7.5, zc + 0.6, 1.75, 0.3, 'rivet', { c: false });
    fort.smoke.push({ x: FORT_X + S.x - 4, z: zc + 0.6, y: D + 8 });
    burnable(S.x - H + 4, zc, 3.4, () => {
      b.box(S.x - H + 4, D, zc, 5.2, 2.5, 5.4, 'darkwood');
      b.box(S.x - H + 4, D + 2.5, zc, 5.6, 0.18, 5.8, 'deck', { c: false });
      for (const s of [-1, 1]) b.box(S.x - H + 4, D + 1.3, zc + s * 2.72, 3.6, 0.6, 0.04, 'glassDark', { c: false });
      b.box(S.x - H + 6.62, D, zc, 0.06, 2.0, 1.0, 'door', { c: false });
    }, 2, { y0: D, fh: 2.6, fuel: 26 });
    b.cylC(S.x - 11.1, D + 1.3, zc + 1.2, 1.5, 0.08, 'darkwood', { rz: PI / 2 });
    b.cyl(S.x - 11, D, zc + 1.2, 0.2, 0.9, 'darkwood', { c: true });
    b.cyl(S.x + 13, D, zc + 2.5, 0.9, 0.9, 'darkwood', { c: true });
    b.cyl(S.x + 13, D + 0.9, zc + 2.5, 1.2, 0.12, 'darkwood', { c: false });
    for (const [hx, hw] of [[-1, 3], [5, 2.4]]) b.box(S.x + hx, D, zc + 1.5, hw, 0.35, 2.2, 'darkwood');
    b.box(S.x + 20, D + 0.1, zc - 1.5, 1.2, 0.9, 1.2, 'brass', { c: false });
    burnable(S.x + 21, zs - 0.6, 1.5, () => {
      b.boxC(S.x + 21, D + 2.8, zs + 0.6, 4.6, 0.7, 1.3, 'deck', { rx: 0.15 });
      for (const e of [-1.8, 1.8]) b.cylC(S.x + 21 + e, D + 2.0, zs + 0.2, 0.08, 2.6, 'iron', { rx: -0.3 });
    }, 1, { y0: D + 2, fh: 1.2 });
    for (let i = 1; i < 6; i++) {
      const x = S.x - 20 + i * 7.6 + rnd() * 2, z = zc + 2.6 + rnd() * 1.4;
      if (Math.abs(x + 6) < 2.4 || Math.abs(x - 10) < 2.4 || Math.abs(x - 13) < 1.6) continue;
      burnable(x, z, 0.8, () => b.cyl(x, D, z, 0.8, 1.0, 'barrel', { c: true }), 1, { y0: D, fh: 1 });
    }
    // the battle flag astern, and the ensign at the masthead
    b.cyl(S.x - H - 0.6, D, zc, 0.1, 6, 'darkwood', { c: false });
    b.box(S.x - H - 1.6, D + 4.6, zc, 2.2, 1.4, 0.04, 'red', { c: false });
    b.boxC(S.x - H - 1.6, D + 5.3, zc, 2.5, 0.14, 0.05, 'navy', { rz: 0.57 });
    b.boxC(S.x - H - 1.6, D + 5.3, zc, 2.5, 0.14, 0.05, 'navy', { rz: -0.57 });
    // the gangways up from the landing stage, through the gaps in her starboard bulwark
    for (const gx of [-6, 10]) {
      for (let i = 1; i <= 7; i++) b.box(gx, ST.y, ST.z0 + (7 - i + 0.5) * 0.45, 2.2, i * 0.3, 0.45, 'plank');
      for (const e of [-1.15, 1.15]) b.boxC(gx + e, ST.y + 1.9, ST.z0 + 1.6, 0.08, 0.08, 3.4, 'rope', { rx: 0.55 });
    }
    for (const x of [-20, -10, 4, 14, 22]) seed(x, zc, D);
    for (const x of [-12, 4, 20]) post(1, x, zc + 1.5, D);
  }

  // ---------------------------------------------------------------- the harbour round about
  // the far shores: Charleston to the west, Sullivan's Island (and Fort Moultrie) to the north, Morris Island south
  for (let i = 0; i < 8; i++) b.sph(-300 - i * 4, -3, -180 + i * 50, 80, 8 + (i % 3) * 2, 40, 'sand', { c: false });
  for (let i = 0; i < 10; i++) b.box(-262 - (i % 3) * 8, 0, -60 + i * 12, 6, 4 + (i * 7) % 9, 7, i % 2 ? 'brick' : 'clapboard', { c: false });
  b.cyl(-268, 0, -10, 2.6, 26, 'whitepaint', { c: false });
  b.cone(-268, 26, -10, 3.4, 5, 'slate', { c: false });
  for (let i = 0; i < 7; i++) b.sph(-120 + i * 45, -4, 300, 70, 9, 40, 'sand', { c: false });
  b.box(60, 0, 268, 50, 3, 24, 'earth', { c: false });
  b.box(60, 3, 268, 46, 0.4, 20, 'grass', { c: false });
  for (let i = 0; i < 6; i++) b.sph(120 + i * 40, -4, -290, 70, 8, 40, 'sand', { c: false });
  fort.smoke.push({ x: FORT_X + 60, z: 262, y: 4 }, { x: FORT_X + 170, z: -270, y: 4 });
}
