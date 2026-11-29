// The March map: Sherman's March to the Sea, Georgia, November 1864. Built with world.js's PartBuilder offset to
// MARCH_X, in the 'march' region (drawn and navigated as a place of its own; for the rules it is the battlefield).
//
// The plan is shared/marchplan.js's. A shallow river winds east and west across the middle of the field. North of it
// the Confederates have thrown up a great sloped barricade of whatever wood they could lay their hands on (doors,
// tables, bed frames, barrels, crates, wagon wheels, fence rails), bristling with sharpened stakes, and their train
// comes in behind it. South of it the Union, come by a train of golems that walk the road (these don't fly), holds a
// laager of its carts and wagons drawn up broadside, the gaps stuffed with crates, sacks and cotton bales.
//
// Both works are tinder (`tinder` on their pieces): they catch from any flame (an Ignis packet, a tar bottle, a fire
// grenade, red-hot shot, burning canister), and fire runs along them quickly. Each camp keeps buckets: carry one to
// the river, wade in to fill it, and throw the water on the flames. The river can be waded anywhere (it soaks your
// powder, but it is nowhere deep enough to drown), and at three sites engineers can throw a bridge across, span by
// span (the spans are pieces of cover that start the battle not yet built: see room.js, hammerBridge).
//
// The Union has one gun left on its carriage, laid through an embrasure in the laager; the Confederates have two in
// theirs, in embrasures in the barricade.
import { MARCH_X } from './constants.js';
import { MARCH, marchGround, riverZ } from './marchplan.js';
import { mulberry32 } from './util.js';

const PI = Math.PI;

export function buildMarch(b, info, kit) {
  const rnd = mulberry32(1864 * 11 + 15);
  const g = (x, z) => marchGround(x, z);
  const avoid = [];
  const { burnable, solid } = kit.coverKit(b, info, rnd, g, avoid);
  const M = MARCH;
  const march = (info.march = {
    x: MARCH_X, name: 'The March',
    // the bridge sites ({x, zc, spans: [{id, x, z}]}, world coords; the spans in order from the Union's bank), every
    // span's group id, points known to be walkable (the bots' nav grid), where the bots go to fight (by team: behind
    // their own works; `front`: on their own bank of the river), and smoke over the field
    bridges: [], bridgeIds: [], seeds: [], posts: [[], []], front: [[], []], smoke: [],
  });
  const seed = (x, z, y = g(x, z)) => march.seeds.push({ x: MARCH_X + x, y, z });
  const post = (team, x, z, y = g(x, z)) => march.posts[team].push({ x: MARCH_X + x, y, z });
  // is (x) in the road gap at a bridge site, or an embrasure (a gun's) in one side's works?
  const inGap = (x, guns, pad = 0) => M.bridges.some((q) => Math.abs(x - q) < M.gap / 2 + pad) || guns.some((q) => Math.abs(x - q) < M.gap / 2 + pad);
  // the runs of a work's line between its gaps: [x0, x1] pieces of about `len` m
  const runs = (guns, len) => {
    const cuts = [...M.bridges, ...guns].sort((p, q) => p - q).map((q) => [q - M.gap / 2, q + M.gap / 2]);
    const out = [];
    let a = -M.edge + 0.6;
    for (const [c0, c1] of [...cuts, [M.edge - 0.6, M.edge - 0.6]]) {
      const n = Math.max(1, Math.round((c0 - a) / len));
      for (let i = 0; i < n; i++) out.push([a + ((c0 - a) * i) / n, a + ((c0 - a) * (i + 1)) / n]);
      a = c1;
    }
    return out;
  };

  // ---------------------------------------------------------------- the Confederate railhead (north, behind the camp)
  const TZ = M.rail;
  b.box(0, -0.2, TZ, 400, 0.3, 4.6, 'gravel', { c: false });
  for (let x = -190; x <= 190; x += 0.9) b.box(x, 0.0, TZ, 0.25, 0.12, 2.6, 'darkwood', { c: false });
  for (const rz of [-0.72, 0.72]) b.box(0, 0.12, TZ + rz, 400, 0.12, 0.1, 'rail', { c: false });
  {
    // the platform (on the camp's side of the track), and steps down off its front edge
    const pz0 = TZ - 1.95, pz1 = TZ - 11, pzc = (pz0 + pz1) / 2;
    b.box(7, 0, pzc, 54, 1.1, 9.05, 'plank');
    b.box(7, 0, pz0 - 0.1, 54, 1.11, 0.25, 'stone', { c: false });
    for (let i = 1; i <= 3; i++) b.box(7, 0, pz1 - (i * 0.55 - 0.275), 54, 1.1 - i * 0.275, 0.55, 'plank');
    for (const x of [-12, 7, 26]) { b.cyl(x, 1.1, pz1 + 0.5, 0.15, 3.2, 'iron', { c: true }); b.sph(x, 4.4, pz1 + 0.5, 0.35, 0.45, 0.35, 'lamp'); }
    b.cyl(-18, 1.1, pzc, 0.2, 3.6, 'darkwood', { c: true });
    b.sign(-18, 4.6, pzc, 7, 1.1, 'CONFEDERATE RAILHEAD', { ry: PI, bg: '#3a1414', sub: 'Hold the river · Burn the Yankee wagons' });
    for (let i = 0; i < 8; i++) {
      const x = (i < 4 ? -19 : 29) + rnd() * 4, z = pzc + (rnd() - 0.5) * 6;
      if (rnd() < 0.5) b.box(x, 1.1, z, 0.9, 0.9, 0.9, rnd() < 0.5 ? 'crate' : 'cotton', { ry: rnd() });
      else b.cyl(x, 1.1, z, 0.8, 1.0, 'barrel', { c: true });
    }
    for (let x = -14; x <= 28; x += 7) seed(x, pzc, 1.1);
    avoid.push({ x: 7, z: pzc - 3, r: 30 });
  }
  // the stone wall behind the track, and the tunnels the train comes and goes by
  b.box(0, 0, TZ + 4.8, 380, 4.5, 1.2, 'stone');
  for (const side of [-1, 1]) {
    const xa = side * 125, cx = side * 162.5;
    b.box(cx, -0.5, TZ, 75, 12, 12, 'earth', { nr: 1 });
    b.box(cx, 11.5, TZ, 75, 0.8, 12.4, 'grass', { c: false });
    b.box(cx, 0.05, TZ, 74.5, 5.4, 4.8, 'tunnelIn', { c: false });
    const px = xa - side * 0.25;
    for (const dz of [-3.4, 3.4]) b.box(px, 0, TZ + dz, 0.6, 6.6, 1.6, 'stone', { c: false });
    b.box(px, 5.4, TZ, 0.6, 1.6, 8.4, 'stone', { c: false });
    b.plane(xa - side * 0.08, 2.7, TZ, 5.2, 5.4, 'void', { ry: side > 0 ? -PI / 2 : PI / 2 });
  }

  // ---------------------------------------------------------------- the Union's road (south, behind its camp)
  // The golems walk their coaches in along it out of the smoke of the burning country behind, and on out the far side.
  const RZ = -M.road;
  b.box(0, -0.02, RZ, 400, 0.05, 6.4, 'dirt', { c: false });
  for (let x = -116; x <= 116; x += 2.2) for (const e of [-1.6, 1.6]) b.box(x + rnd() * 0.6, 0.0, RZ + e + (rnd() - 0.5) * 0.3, 0.9, 0.04, 0.35, 'earth', { c: false, ry: (rnd() - 0.5) * 0.2 });
  // a worm fence along the road's far side
  for (let x = -116; x < 116; x += 3.1) {
    const zz = RZ - 4.2 + ((Math.round(x / 3.1) % 2) ? 0.35 : -0.35);
    for (const h of [0.35, 0.75, 1.1]) b.boxC(x + 1.55, h, zz, 3.4, 0.11, 0.11, 'wood', { ry: (Math.round(x / 3.1) % 2 ? 0.2 : -0.2) });
  }
  b.cyl(-18, 0, RZ + 5, 0.2, 3.4, 'darkwood', { c: true });
  b.sign(-18, 3.4, RZ + 5.1, 7, 1.1, 'THE MARCH TO THE SEA', { bg: '#1e3577', fg: '#f2c94c', border: '#f2c94c', sub: 'Atlanta to Savannah · Cross the river · Burn their barricade' });
  for (let x = -100; x <= 100; x += 10) seed(x, RZ + 4);
  // the smoke and the ruins of the burning country at either end of the road, that the golems come and go by
  for (const side of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      const x = side * (124 + rnd() * 80), y = 2 + rnd() * 10, z = RZ + (rnd() - 0.5) * 30;
      const r = 6 + rnd() * 9;
      b.sph(x, y, z, r * 1.6, r * 0.9, r, rnd() < 0.5 ? 'ash' : 'cloud', { c: false });
    }
    for (let i = 0; i < 5; i++) {
      // the chimneys left standing where the houses burned ("Sherman's sentinels")
      const x = side * (126 + i * 13 + rnd() * 5), z = RZ + (i % 2 ? 11 : -12) + rnd() * 3;
      b.box(x, 0, z, 1.4, 6 + rnd() * 3, 1.1, 'brickDark', { c: false });
      b.box(x, 0, z, 3 + rnd() * 2, 0.4, 2.6, 'charred', { c: false });
      march.smoke.push({ x: MARCH_X + x, z, y: 3 });
    }
  }

  // ---------------------------------------------------------------- the edge of the field
  for (const sx of [-1, 1]) b.col(sx * M.edge, -3, 0, 2, 14, 2 * M.back, { nr: 1 });
  b.col(0, -3, M.back, 2 * M.edge, 14, 2);
  b.col(0, -3, -M.back, 2 * M.edge, 14, 2);
  // pine woods all round
  const pine = (x, z, s = 1) => {
    const gy = g(x, z);
    b.cyl(x, gy, z, 0.35 * s, 5 * s, 'bark', { c: false });
    for (let k = 0; k < 3; k++) b.cone(x, gy + (2.4 + k * 2.1) * s, z, (3.6 - k * 0.9) * s, 3.4 * s, k % 2 ? 'pine' : 'pine2', { c: false });
  };
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (122 + rnd() * 50), z = (rnd() - 0.5) * 100;
    if (Math.abs(Math.abs(z) - M.rail) < 9) continue;
    pine(x, z, 0.9 + rnd() * 0.5);
  }
  for (let i = 0; i < 46; i++) {
    const x = (rnd() - 0.5) * 300, z = 66 + rnd() * 40;
    pine(x, z, 0.9 + rnd() * 0.6);
  }
  // south, past the road: the Union's line of march, and a plantation house burning
  for (let i = 0; i < 30; i++) {
    const x = (rnd() - 0.5) * 300, z = -66 - rnd() * 40;
    if (Math.abs(x + 30) < 26 && z > -100) continue;
    pine(x, z, 0.9 + rnd() * 0.5);
  }
  {
    const hx = -30, hz = -86;
    b.box(hx, 0, hz, 22, 7, 12, 'whitepaint', { c: false });
    b.box(hx, 7, hz, 23, 0.4, 13, 'charred', { c: false });
    for (let i = 0; i < 6; i++) b.cyl(hx - 9 + i * 3.6, 0, hz + 7, 0.7, 7, 'whitepaint', { c: false });
    for (const e of [-1, 1]) b.box(hx + e * 10, 0, hz, 1.6, 10, 1.6, 'brick', { c: false });
    for (let i = 0; i < 8; i++) b.box(hx - 8 + i * 2.3, 1.5, hz + 6.05, 1.2, 1.8, 0.05, i % 3 ? 'fire' : 'glassDark', { c: false });
    for (const [x, z] of [[hx - 6, hz], [hx + 5, hz - 2], [hx + 9, hz + 3]]) march.smoke.push({ x: MARCH_X + x, z, y: 8 });
  }
  // north of the railhead, far off: cotton in the fields, and a gin house
  for (let r = 0; r < 6; r++) b.box(-60 + r * 4, 0, 88 + r * 2, 60, 0.6, 1.2, 'cotton', { c: false });
  b.box(60, 0, 96, 12, 6, 9, 'barnred', { c: false });
  b.boxC(60, 7, 96, 12.6, 0.3, 10, 'shingle', { rz: 0.3 });

  // ---------------------------------------------------------------- the river's bridge sites
  // Each: an earth abutment on either bank (timber-faced, with steps up from the field), piles driven into the
  // bed between them, and the spans: pieces of cover of their own that the battle begins without. An engineer
  // hammers each one in place (it appears whole); a ball smashes one, and fire burns it, as any cover.
  M.bridges.forEach((bx) => {
    const zc = riverZ(bx), A = M.abut, D = M.deck, BW = M.bridgeW, L = (2 * A) / M.spans;
    for (const s of [-1, 1]) {
      const z0 = zc + s * A, z1 = zc + s * (A + M.abutLen), zm = (z0 + z1) / 2;
      const gmin = Math.min(g(bx, z0), g(bx, z1)) - 0.4;
      solid(bx, zm, 2.4, () => {
        b.box(bx, gmin, zm, BW + 0.6, D - gmin, M.abutLen, 'earth');
        b.box(bx, gmin, z0 - s * 0.05, BW + 0.7, D - gmin + 0.02, 0.3, 'darkwood', { c: false });
        for (const e of [-1, 1]) b.box(bx + e * (BW / 2 + 0.33), gmin, zm, 0.12, D - gmin + 0.02, M.abutLen, 'darkwood', { c: false });
        // the steps up from the field
        for (let i = 1; i <= 3; i++) b.box(bx, g(bx, z1) - 0.3, z1 + s * (i - 0.5) * 0.5, BW + 0.6, D - i * 0.3 - g(bx, z1) + 0.3, 0.5, 'plank');
      }, 3);
      // the lumber laid ready, and the sign
      for (let k = 0; k < 4; k++) b.box(bx + BW / 2 + 1.6, g(bx + 3, zm) + k * 0.22, zm + s * 0.4, 0.9, 0.22, 3.4, 'plank', { ry: (k % 2 ? 0.08 : -0.06) });
      b.col(bx + BW / 2 + 1.6, g(bx + 3, zm) - 0.2, zm + s * 0.4, 0.9, 1.1, 3.4);
      b.cyl(bx - BW / 2 - 1.2, g(bx - 3, z1), z1, 0.12, 2.2, 'darkwood', { c: true });
      b.sign(bx - BW / 2 - 1.2, g(bx - 3, z1) + 2.0, z1 + s * 0.08, 2.6, 0.6, 'BRIDGE SITE', { ry: s > 0 ? 0 : PI, sub: 'Engineers: hammer it across', bg: '#24160c' });
      seed(bx, z1 + s * 3);
      seed(bx, zm, D);
    }
    // the piles at every span's joint (in the bed, and standing up to the deck)
    for (let k = 0; k <= M.spans; k++) {
      const z = zc - A + k * L;
      for (const e of [-1, 1]) b.cyl(bx + e * (BW / 2 - 0.15), M.river.bed - 0.3, z, 0.3, D - M.river.bed + 0.25, 'darkwood', { c: k > 0 && k < M.spans });
    }
    const site = { x: MARCH_X + bx, zc, spans: [] };
    for (let k = 0; k < M.spans; k++) {
      const z0 = zc - A + k * L, zm = z0 + L / 2;
      const id = burnable(bx, zm, BW / 2 + 0.2, () => {
        // the deck (walked on), the stringers under it, and a rail along either side
        b.box(bx, D - 0.25, zm, BW, 0.25, L + 0.02, 'plank');
        for (let i = 0; i < 6; i++) b.box(bx, D - 0.005, z0 + (i + 0.5) * (L / 6), BW - 0.1, 0.02, 0.05, 'darkwood', { c: false });
        for (const e of [-1.2, 0, 1.2]) b.box(bx + e, D - 0.55, zm, 0.25, 0.3, L, 'darkwood', { c: false });
        for (const e of [-1, 1]) {
          b.box(bx + e * (BW / 2 - 0.06), D, zm, 0.1, 1.0, L, 'wood', { c: true });
          b.box(bx + e * (BW / 2 - 0.06), D + 0.95, zm, 0.16, 0.08, L + 0.04, 'darkwood', { c: false });
        }
      }, 1, { y0: D, fh: 1.1, fuel: 22, kind: 'bridge' });
      site.spans.push({ id, x: MARCH_X + bx, z: zm });
      march.bridgeIds.push(id);
    }
    march.bridges.push(site);
  });

  // ---------------------------------------------------------------- the Confederate barricade
  // One long sloped heap of every kind of wood the Confederates could find, its face toward the river, stakes
  // sharpened and driven into it pointing at the enemy. Its back stands 1.55 m high, with a fire step of planks behind
  // to shoot over it from; its front slopes down in two steps (a man can scramble up it, jumping). Each run of it is a
  // piece of tinder of its own.
  const BZ = M.barricade;
  const zAt = (x) => BZ + Math.sin(x * 0.05) * 0.8;
  const stakeOut = (x, y, z, len, lean) => {
    // a stake pointing up and out toward the enemy (lean: radians from upright, toward -z)
    const dy = Math.cos(lean), dz = -Math.sin(lean);
    b.cylC(x, y, z, 0.16, len, 'stake', { rx: -lean });
    b.cone(x, y + dy * (len / 2 + 0.14) - 0.15, z + dz * (len / 2 + 0.14), 0.17, 0.3, 'stakeTip', { rx: -lean });
  };
  const SLOPE = Math.atan2(1.55, 1.9);
  const heap = (x0, x1) => {
    const L = x1 - x0, cx = (x0 + x1) / 2, zb = zAt(cx);
    burnable(cx, zb - 0.4, L / 2 + 1.0, () => {
      const gy = Math.min(g(x0, zb), g(cx, zb), g(x1, zb));
      // what stops bodies and balls: the back of the heap, its lower step in front, and the fire step behind
      b.col(cx, gy - 0.4, zb, L, 1.95, 1.3);
      b.col(cx, gy - 0.4, zb - 1.35, L, 1.15, 1.4);
      b.box(cx, gy - 0.2, zb + 1.25, L, 0.65, 1.1, 'plank');
      b.box(cx, gy - 0.3, zb - 0.6, L, 0.7, 2.8, 'earth', { c: false });
      // its face: planks, doors, shutters and table tops laid up the slope, all askew
      for (let u = x0 + 0.1; u < x1 - 0.2;) {
        const w = Math.min(x1 - 0.1 - u, 0.45 + rnd() * 1.0), x = u + w / 2;
        const m = ['plank', 'plank', 'door', 'wood', 'darkwood', 'shutter', 'clapboard'][Math.floor(rnd() * 7)];
        b.boxC(x, gy + 0.78 + (rnd() - 0.5) * 0.15, zb - 0.95 + (rnd() - 0.5) * 0.2, w, 0.07, 2.5, m, { rx: -SLOPE + (rnd() - 0.5) * 0.25, ry: (rnd() - 0.5) * 0.25, rz: (rnd() - 0.5) * 0.3 });
        u += w * (0.75 + rnd() * 0.3);
      }
      // on and in the heap: barrels, crates, wagon wheels, chairs, a bed's headboard, fence rails, a cotton bale
      const n = Math.max(2, Math.round(L / 1.3));
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + 0.5) / n) * L + (rnd() - 0.5) * 0.6;
        const t = rnd(), up = rnd();
        const z = zb - 0.3 - up * 1.4, y = gy + (1 - up) * 1.3;
        if (t < 0.16) b.cylC(x, y + 0.2, z, 0.75, 1.0, 'barrel', { rz: PI / 2, ry: rnd() * PI });
        else if (t < 0.32) b.boxC(x, y + 0.25, z, 0.8, 0.7, 0.7, rnd() < 0.5 ? 'crate' : 'wood', { ry: rnd(), rx: (rnd() - 0.5) * 0.5 });
        else if (t < 0.44) b.cylC(x, y + 0.45, z + 0.2, 1.3, 0.1, 'darkwood', { rx: PI / 2 + (rnd() - 0.5) * 0.7, rz: (rnd() - 0.5) * 0.4 });
        else if (t < 0.54) {
          // a chair, legs in the air
          b.boxC(x, y + 0.35, z, 0.45, 0.06, 0.45, 'wood', { rx: 0.4 });
          for (const [a, c] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) b.boxC(x + a, y + 0.62, z + c, 0.05, 0.5, 0.05, 'wood', { rx: 0.4 });
        } else if (t < 0.62) b.boxC(x, gy + 1.7, zb + 0.1, 1.5, 0.9, 0.08, 'darkwood', { rz: (rnd() - 0.5) * 0.4, rx: 0.15 });
        else if (t < 0.74) b.boxC(x, y + 0.4, z, 3.0, 0.1, 0.1, 'wood', { ry: (rnd() - 0.5) * 1.2, rz: (rnd() - 0.5) * 0.5 });
        else if (t < 0.8) b.boxC(x, y + 0.3, z, 1.1, 0.7, 0.75, 'cotton', { ry: rnd() * 0.6 });
        else b.boxC(x, y + 0.2, z, 1.4, 0.12, 0.9, 'door', { rx: -SLOPE * 0.6, ry: (rnd() - 0.5) * 0.8 });
      }
      // stakes driven in all along its face, pointing at the river
      for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.5 + rnd() * 0.35) {
        const up = rnd();
        stakeOut(x, gy + 0.35 + up * 0.9, zb - 1.6 + up * 0.9, 1.4 + rnd() * 0.7, 0.85 + (rnd() - 0.5) * 0.5);
      }
      // and a row of short stakes in the ground before it
      for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.9 + rnd() * 0.4) stakeOut(x, g(x, zb - 2.6) + 0.35, zb - 2.6, 0.9, 0.7);
    }, L > 4.5 ? 2 : 1, { y0: gy0(cx, zb), fh: 2.0, fuel: 34, tinder: true });
  };
  const gy0 = (x, z) => g(x, z);
  for (const [x0, x1] of runs(M.conGuns, 5)) heap(x0, x1);
  // the Confederate guns, in embrasures in the barricade: a low sill of gabions before each (canister clears it)
  for (const gx of M.conGuns) {
    const zb = zAt(gx);
    kit.cannon(b, gx, zb + 2.3, 0, g, info, 1);
    burnable(gx, zb - 0.9, 1.8, () => {
      for (let i = 0; i < 3; i++) {
        const px = gx + (i - 1) * 1.1;
        b.cyl(px, g(px, zb - 0.9) - 0.3, zb - 0.9, 1.0, 1.0, 'wicker', { c: true });
        b.cylC(px, g(px, zb - 0.9) + 0.72, zb - 0.9, 0.9, 0.05, 'earth');
      }
    }, 1, { y0: g(gx, zb), fh: 1.0, fuel: 20, tinder: true });
    post(1, gx + 2.4, zb + 3.4);
    post(1, gx - 2.4, zb + 2.2);
  }
  for (let x = -100; x <= 100; x += 7) if (!inGap(x, M.conGuns, 1)) post(1, x, zAt(x) + 1.3, g(x, zAt(x) + 1.3) + 0.45);
  for (const bx of M.bridges) { seed(bx, zAt(bx)); seed(bx, zAt(bx) + 4); }

  // ---------------------------------------------------------------- the Union laager
  // The supply train's carts and wagons drawn up broadside along the bank, wheel to wheel, the gaps under them and
  // between them stuffed with crates, barrels, sacks and cotton. 1.35 m high: a man stands behind it to shoot over,
  // and crouches to hide. A pile of crates at the end of each one stands higher. Each wagon is tinder.
  const LZ = M.laager;
  const lzAt = (x) => LZ - Math.sin(x * 0.045 + 1) * 0.7;
  const wagon = (x0, x1) => {
    const L = x1 - x0, cx = (x0 + x1) / 2, zl = lzAt(cx), cart = L < 4.6 || rnd() < 0.25;
    const WL = Math.max(2.4, L - 1.3), wx = x0 + WL / 2 + 0.05, ex = x0 + WL + (L - WL) / 2;
    const gy = Math.min(g(x0, zl), g(cx, zl), g(x1, zl));
    burnable(cx, zl, L / 2 + 0.6, () => {
      b.col(cx, gy - 0.4, zl, L, 1.75, 1.6);
      // the wagon: its bed and sideboards, its wheels toward the river, the tongue run back into the laager
      b.box(wx, gy + 0.72, zl, WL, 0.12, 1.5, 'wood', { c: false });
      for (const e of [-1, 1]) b.box(wx, gy + 0.84, zl + e * 0.72, WL, 0.5, 0.07, cart ? 'darkwood' : 'ublue', { c: false });
      for (const e of [-1, 1]) b.box(wx + e * (WL / 2 - 0.03), gy + 0.84, zl, 0.07, 0.5, 1.5, 'wood', { c: false });
      const wheels = cart ? [0] : [-WL / 2 + 0.65, WL / 2 - 0.65];
      for (const dx of wheels) for (const e of [-1, 1]) {
        b.cylC(wx + dx, gy + 0.62, zl + e * 0.86, 1.25, 0.1, 'darkwood', { rx: PI / 2 });
        b.cylC(wx + dx, gy + 0.62, zl + e * 0.92, 0.24, 0.16, 'iron', { rx: PI / 2 });
      }
      b.boxC(wx - WL / 2 - 0.9, gy + 0.5, zl - 0.2, 2.0, 0.1, 0.1, 'darkwood', { ry: 0.3, rz: 0.35 });
      // a canvas cover on its bows, or torn half off and hung over the river side as a screen
      if (!cart && rnd() < 0.55) {
        for (let k = 0; k < 4; k++) b.cylC(wx - WL / 2 + 0.35 + k * ((WL - 0.7) / 3), gy + 1.5, zl, 1.55, 0.06, 'wood', { rx: PI / 2, rz: 0 });
        b.boxC(wx, gy + 2.05, zl, WL - 0.4, 0.06, 1.5, 'canvas', { rx: (rnd() - 0.5) * 0.2 });
        for (const e of [-1, 1]) b.boxC(wx, gy + 1.55, zl + e * 0.78, WL - 0.4, 0.9, 0.05, 'canvas', { rx: e * 0.18 });
      } else if (!cart) b.boxC(wx, gy + 1.15, zl + 0.95, WL - 0.6, 1.1, 0.05, 'canvas', { rx: 0.35, rz: (rnd() - 0.5) * 0.12 });
      if (!cart && rnd() < 0.4) b.sign(wx, gy + 1.05, zl + 0.77, 1.8, 0.35, rnd() < 0.5 ? 'U.S. · Q.M.D.' : 'COMMISSARY', { bg: '#e8e0c8', fg: '#1a1a2a', border: '#1a1a2a', font: 'serif' });
      // what's stuffed under it and in it
      for (let u = wx - WL / 2 + 0.3; u < wx + WL / 2 - 0.3; u += 0.65 + rnd() * 0.3) {
        const t = rnd();
        if (t < 0.4) b.box(u, gy, zl + (rnd() - 0.5) * 0.3, 0.6, 0.6, 0.55, rnd() < 0.5 ? 'crate' : 'wood', { ry: rnd() * 0.4 });
        else if (t < 0.7) b.boxC(u, gy + 0.28, zl + 0.1, 0.7, 0.5, 0.45, 'burlap', { ry: rnd() });
        else b.cyl(u, gy, zl, 0.55, 0.68, 'barrel', { c: false });
        if (rnd() < 0.5) b.boxC(u, gy + 1.08, zl + (rnd() - 0.5) * 0.6, 0.55, 0.4, 0.45, rnd() < 0.5 ? 'burlap' : 'crate', { ry: rnd() });
      }
      // the end: crates and barrels piled up higher (and a cotton bale)
      const EW = L - WL;
      for (let k = 0; k < 3; k++) b.box(ex + (rnd() - 0.5) * 0.15, gy + k * 0.72, zl + (rnd() - 0.5) * 0.2, Math.min(EW, 1.0), 0.7, 1.0, k === 1 && rnd() < 0.5 ? 'cotton' : 'crate', { c: false, ry: (rnd() - 0.5) * 0.3 });
      b.col(ex, gy - 0.3, zl, Math.min(EW, 1.0), 2.5, 1.0);
    }, L > 4.5 ? 2 : 1, { y0: gy, fh: 1.9, fuel: 32, tinder: true });
  };
  for (const [x0, x1] of runs([M.unionGun], 5.4)) wagon(x0, x1);
  // the Union's gun: the one still on its carriage, laid through an embrasure in the laager over a sill of sacks
  {
    const gx = M.unionGun, zl = lzAt(gx);
    kit.cannon(b, gx, zl - 2.6, PI, g, info, 0);
    burnable(gx, zl + 0.6, 1.8, () => {
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) b.boxC(gx - 1.2 + i * 0.8 + k * 0.4, g(gx, zl) + 0.18 + k * 0.32, zl + 0.6, 0.75, 0.34, 0.6, 'burlap', { ry: (rnd() - 0.5) * 0.3 });
      b.col(gx, g(gx, zl) - 0.3, zl + 0.6, 3.2, 1.0, 0.8);
    }, 1, { y0: g(gx, zl), fh: 0.9, fuel: 18, tinder: true });
    post(0, gx + 2.4, zl - 3.6);
    post(0, gx - 2.4, zl - 2.4);
    // the rest of the battery: a gun knocked off its carriage, lying in the dirt by its broken wheel
    const dx = -22, dz = lzAt(-22) - 5;
    b.cylC(dx, g(dx, dz) + 0.28, dz, 0.55, 2.4, 'bronze', { rz: PI / 2 - 0.08, ry: 0.4 });
    b.cylC(dx + 1.2, g(dx, dz) + 0.3, dz + 0.4, 0.62, 0.3, 'bronze', { rz: PI / 2, ry: 0.4 });
    b.boxC(dx - 0.6, g(dx, dz) + 0.25, dz - 1.4, 2.6, 0.35, 0.45, 'charred', { ry: 0.9, rz: 0.15 });
    b.cylC(dx - 1.8, g(dx, dz) + 0.06, dz + 0.9, 1.4, 0.1, 'darkwood', { rz: 0.06 });
    b.col(dx, g(dx, dz) - 0.2, dz, 2.6, 0.8, 1.0, { ry: 0.4 });
  }
  for (let x = -100; x <= 100; x += 7) if (!inGap(x, [M.unionGun], 1)) post(0, x, lzAt(x) - 1.4);
  for (const bx of M.bridges) { seed(bx, lzAt(bx)); seed(bx, lzAt(bx) - 4); }

  // ---------------------------------------------------------------- the camps
  // Each: tents, stacked arms, cookfires, water barrels with the buckets beside them (pick one up, fill it at the
  // river, and throw it on the fire), cotton and stores, and the side's stables for its cavalry's golems.
  const bucketAt = (x, z) => info.propSpawns.push({ type: 'bucket', x: MARCH_X + x, y: g(x, z) + 0.2, z });
  const clear = (x, z) => !M.bridges.some((q) => Math.abs(x - q) < 5) && Math.abs(x - 88) > 9;
  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1;
    // the bucket line: water barrels and the buckets set down by them
    for (const x of [-92, -44, -16, 36, 76]) {
      const z = s * 35;
      b.cyl(x, g(x, z), z, 0.85, 1.0, 'barrel', { c: true });
      b.cyl(x, g(x, z) + 1.0, z, 0.78, 0.03, 'water', { c: false });
      b.cyl(x + 0.95, g(x, z), z + 0.15, 0.85, 1.0, 'barrel', { c: true });
      bucketAt(x - 0.9, z + 0.5);
      bucketAt(x + 0.3, z - 0.95 * s);
      b.cyl(x + 0.5, g(x, z), z + s * 1.1, 0.08, 1.8, 'darkwood', { c: false });
      b.sign(x + 0.5, g(x, z) + 1.75, z + s * 1.1 - s * 0.06, 1.6, 0.4, 'FIRE BUCKETS', { ry: s > 0 ? PI : 0, font: 'serif', bg: team === 0 ? '#1e3577' : '#3a1414' });
      seed(x, z - s * 2);
    }
    // tents, stacked arms and cookfires
    for (let i = 0; i < 9; i++) {
      const x = -104 + i * 24 + rnd() * 6, z = s * (40 + rnd() * 3);
      if (!clear(x, z) || (team === 1 && x > -24 && x < 38)) continue;
      kit.tent(b, x, z, g, team);
    }
    for (let i = 0; i < 6; i++) {
      const x = -98 + i * 38 + rnd() * 6, z = s * (31 + rnd() * 2);
      if (!clear(x, z)) continue;
      for (let k = 0; k < 3; k++) { const a = (k / 3) * PI * 2; b.boxC(x + Math.cos(a) * 0.25, g(x, z) + 0.9, z + Math.sin(a) * 0.25, 0.06, 1.8, 0.06, 'darkwood', { rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25 }); }
      b.col(x, g(x, z), z, 0.7, 1.7, 0.7);
    }
    for (const x of [-70, 4, 56]) {
      const z = s * 39.5;
      if (!clear(x, z)) continue;
      b.cyl(x, g(x, z), z, 1.4, 0.25, 'stone', { c: false });
      b.box(x, g(x, z) + 0.05, z, 0.5, 0.25, 0.5, 'fire', { c: false });
      for (const e of [-1, 1]) b.cyl(x + e * 0.8, g(x, z), z, 0.08, 1.4, 'iron', { c: false });
      b.cylC(x, g(x, z) + 1.4, z, 0.05, 1.7, 'iron', { rz: PI / 2 });
      b.cyl(x, g(x, z) + 0.55, z, 0.55, 0.6, 'black', { c: false });
      march.smoke.push({ x: MARCH_X + x, z, y: g(x, z) + 1.2, small: true });
    }
    // stores: cotton bales, crates, sacks (they burn, but they aren't the works)
    for (let i = 0; i < 7; i++) {
      const x = -108 + rnd() * 216, z = s * (33 + rnd() * 9);
      if (!clear(x, z) || (team === 1 && x > -26 && x < 40 && Math.abs(z) > 38)) continue;
      burnable(x, z, 1.4, () => {
        for (let k = 0; k < 3; k++) b.box(x + (k - 1) * 1.15, g(x, z), z, 1.1, 0.95, 0.8, rnd() < 0.6 ? 'cotton' : 'crate', { ry: (rnd() - 0.5) * 0.2 });
        b.box(x, g(x, z) + 0.95, z, 1.1, 0.9, 0.8, 'cotton', { ry: 0.1 });
      }, 1, { y0: g(x, z), fh: 1.6, fuel: 26 });
    }
    kit.stables(b, info, team, 88, s * 38, s, b.ox);
    for (const [x, z] of [[-80, 38], [-30, 33], [20, 33], [60, 37], [100, 33]]) { seed(x, s * z); post(team, x, s * z); }
    // the near bank of the river, where the side's bold spirits go down to fight (and to fill their buckets)
    for (let x = -100; x <= 100; x += 9) {
      const z = riverZ(x) + s * (M.river.bank + 2);
      march.front[team].push({ x: MARCH_X + x, y: g(x, z), z });
      seed(x, z);
    }
  }
  // the ford: points in the river itself (the bots wade across anywhere)
  for (let x = -100; x <= 100; x += 12) seed(x, riverZ(x));
}
