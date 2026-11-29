// The Convoy map: two great armoured trains, the Union's and the Confederacy's, running side by side. Built with
// world.js's PartBuilder offset to CONVOY_X, in the 'convoy' region (drawn as a place of its own; for the rules it is
// the battlefield). The plan (where every car stands, what can be drawn for a slot, the line the trains run along) is
// shared/convoyplan.js's.
//
// Every car shares its floor, its end platforms (railed, open at the end: jump the gap to the next car), its trucks and
// its couplings. In each of the six slots between the caboose and the tender every kind of car is built, one over
// the other, each a group of its own (convoyplan.js, carGroup): the kinds not drawn for a battle are taken away for
// it. Those groups aren't cover: nothing burns or breaks them.
//
//   passenger  benches either side of the aisle, open windows to shoot from, lamps, racks, a stove
//   cannon     a flatcar: a field gun lashed on a wooden platform, laid across at the enemy's train
//   golem      a stock car: slatted sides (balls fly between the slats), hay, troughs, and golems penned in it
//   supplies   a boxcar, its doors open: shelves of stores, and bandages laid out on its tables
//   powder     a boxcar of powder kegs, and powder horns laid out on its tables
//
// The enclosed cars have a ladder on each end platform (steep, but you walk straight up it) up through a hatch in the
// roof's overhang. Walk the roofs, and jump from one to the next, or across to the enemy's train.
import { CONVOY_X } from './constants.js';
import { CONVOY, CARS, CAR_KINDS, carGroup, trainZ, innerSide } from './convoyplan.js';
import { mulberry32 } from './util.js';

const PI = Math.PI;

export function buildConvoy(b, info) {
  const conv = (info.convoy = {
    x: CONVOY_X, name: 'The Convoy',
    // the wheels (world coords {x, y, z, r}: the client turns them), the penned golems' pens, the supplies laid out
    // ({team, slot, kind ('bandage' | 'powder'), x, y, z}), the engineers on the engines' fronts, the stacks the
    // smoke comes from, and the lamps that hang in the cars
    wheels: [], pens: [], supplies: [], engineers: [], stacks: [], lamps: [],
  });
  for (const team of [0, 1]) buildTrain(b, info, conv, team);
}

function buildTrain(b, info, conv, team) {
  const C = CONVOY, zc = trainZ(team), inn = innerSide(team);
  const rnd = mulberry32(1862 + team * 31);
  const Z = (z) => zc + z;
  const F = C.floor, R = C.roof, RT = C.roof + C.roofT, HW = C.hw;
  const paint = team === 0 ? 'ublue' : 'maroon', trim = team === 0 ? 'gold' : 'brass', deep = team === 0 ? 'navy' : 'hullRed';
  const cushion = team === 0 ? 'navy' : 'red';
  const W = (x) => CONVOY_X + x;
  const wheel = (x, z, r, y = 0.3 + r) => conv.wheels.push({ x: W(x), y, z: Z(z), r });

  // ------------------------------------------------------------ what every car shares
  const chassis = (c) => {
    const L = c.x1 - c.x0;
    b.box(c.cx, F - 0.7, Z(0), L, 0.7, 2 * HW, 'darkwood');
    // the sills, painted, with a line of trim
    for (const s of [-1, 1]) {
      b.box(c.cx, F - 0.7, Z(s * (HW + 0.02)), L, 0.55, 0.05, paint, { c: false });
      b.box(c.cx, F - 0.18, Z(s * (HW + 0.05)), L, 0.06, 0.04, trim, { c: false });
    }
    // the trucks, and their wheels (turned by the client)
    for (const tx of [c.x0 + 4.4, c.x1 - 4.4]) {
      b.box(tx, 0.55, Z(0), 3.6, 0.35, 2.9, 'iron', { c: false });
      b.box(tx, 0.4, Z(0), 0.5, 0.5, 3.1, 'metal', { c: false });
      for (const s of [-1, 1]) {
        b.box(tx, 0.62, Z(s * 1.48), 3.4, 0.22, 0.12, 'iron', { c: false });
        for (const dx of [-0.6, 0.6]) b.cylC(tx + dx, 0.86, Z(s * 1.48), 0.16, 0.3, 'metal');
      }
      for (const dx of [-1.05, 1.05]) for (const s of [-1, 1]) wheel(tx + dx, s * 1.25, 0.5);
    }
    // the platforms at either end: planked, railed along the sides and across the end (open in the middle, where the
    // couplings are: jump across to the next car there)
    for (const [p0, p1, end] of [[c.x0, c.b0, c.x0], [c.b1, c.x1, c.x1]]) {
      const pc = (p0 + p1) / 2, PL = p1 - p0, dir = end < pc ? -1 : 1;
      b.box(pc, F - 0.01, Z(0), PL - 0.04, 0.02, 2 * HW - 0.06, 'plank', { c: false });
      for (let i = 0; i < 6; i++) b.box(p0 + (i + 0.5) * (PL / 6), F + 0.005, Z(0), 0.03, 0.01, 2 * HW - 0.1, 'darkwood', { c: false });
      for (const s of [-1, 1]) {
        b.box(pc, F, Z(s * (HW - 0.05)), PL, 1.05, 0.08, 'iron', { ns: true });
        b.box(pc, F + 1.02, Z(s * (HW - 0.05)), PL, 0.06, 0.1, trim, { c: false });
        for (const px of [p0 + 0.05, pc, p1 - 0.05]) b.box(px, F, Z(s * (HW - 0.05)), 0.07, 1.05, 0.07, 'iron', { c: false });
        // across the end, from the opening to the corner
        const zm = (C.door + 0.1 + HW) / 2, zl = HW - C.door - 0.1;
        b.box(end - dir * 0.05, F, Z(s * zm), 0.08, 1.05, zl, 'iron', { ns: true });
        b.box(end - dir * 0.05, F + 1.02, Z(s * zm), 0.1, 0.06, zl, trim, { c: false });
        b.box(end - dir * 0.05, F, Z(s * (C.door + 0.1)), 0.09, 1.25, 0.09, 'brass', { c: false });
      }
      // the step down at the corners, the buffer beam and the coupler's pocket
      b.box(end - dir * 0.1, F - 1.0, Z(0), 0.2, 0.32, 2 * HW - 0.4, 'iron', { c: false });
      b.box(end + dir * 0.12, F - 0.8, Z(0), 0.3, 0.26, 0.4, 'metal', { c: false });
      // a brake wheel on its post at one corner
      const bs = dir > 0 ? -1 : 1;
      b.cyl(end - dir * 0.35, F, Z(bs * (HW - 0.35)), 0.07, 1.25, 'iron', { c: true });
      b.cylC(end - dir * 0.35, F + 1.3, Z(bs * (HW - 0.35)), 0.55, 0.05, 'iron');
    }
  };
  // the link-and-pin coupling across the gap between two cars (it doesn't hold a man up)
  const coupling = (xa, xb) => {
    const xm = (xa + xb) / 2;
    b.cylC(xm, F - 0.67, Z(0), 0.09, xb - xa + 0.5, 'iron', { rz: PI / 2 });
    for (const x of [xa + 0.05, xb - 0.05]) b.cylC(x, F - 0.67, Z(0), 0.13, 0.12, 'metal', { rx: PI / 2 });
    // and the brake hose sagging between them
    b.cylC(xm, F - 0.95, Z(0.35), 0.06, xb - xa + 0.3, 'leather', { rz: PI / 2 });
  };

  // ------------------------------------------------------------ an enclosed car's walls, roof and ladders
  // style: 'windows' (a passenger car), 'boxcar' (a door open in the middle of each side), 'slats' (a stock car),
  // 'caboose' (windows, loopholes toward the enemy, and the two doors the soldiers come aboard by on the outer side)
  const shell = (c, style, mat = paint, inner = 'wood') => {
    const BL = c.b1 - c.b0, T = 0.15, zw = HW - T / 2, H = R - F;
    // the end walls, a door in each
    for (const xw of [c.b0, c.b1]) {
      const di = xw === c.b0 ? 1 : -1;
      for (const s of [-1, 1]) {
        b.box(xw + di * T / 2, F, Z(s * (C.door + (HW - C.door) / 2)), T, H, HW - C.door, mat);
        b.box(xw - di * 0.01, F, Z(s * (C.door + (HW - C.door) / 2)), 0.02, H, HW - C.door - 0.04, mat, { c: false });
        b.box(xw + di * (T + 0.01), F, Z(s * (C.door + (HW - C.door) / 2)), 0.02, H - 0.05, HW - C.door - 0.06, inner, { c: false });
        b.box(xw - di * 0.03, F, Z(s * (C.door + 0.06)), 0.06, C.doorH + 0.08, 0.12, 'darkwood', { c: false });
      }
      b.box(xw + di * T / 2, F + C.doorH, Z(0), T, H - C.doorH, 2 * C.door, mat);
      b.box(xw - di * 0.03, F + C.doorH, Z(0), 0.06, 0.1, 2 * C.door + 0.2, 'darkwood', { c: false });
      // the door, swung back against the inside of the wall
      b.box(xw + di * (T + 0.55), F, Z(C.door + 0.04), 1.05, C.doorH - 0.05, 0.05, 'darkwood', { c: false });
      b.box(xw + di * (T + 0.55), F + 1.4, Z(C.door + 0.08), 0.6, 0.6, 0.02, 'glass', { c: false });
    }
    // the sides
    for (const s of [-1, 1]) {
      const z = Z(s * zw), zo = Z(s * (HW + 0.005)), zi = Z(s * (HW - T - 0.005));
      if (style === 'windows' || style === 'caboose') {
        // below the sills, above the lintels, and the pillars between the windows (the windows are open: shoot out)
        const loop = style === 'caboose' && s === inn;
        const sill = loop ? 1.35 : 1.0, top = loop ? 1.95 : 2.3;
        b.box(c.cx, F, z, BL, sill, T, mat);
        b.box(c.cx, F + top, z, BL, H - top, T, mat);
        b.box(c.cx, F, zo, BL, sill, 0.01, mat, { c: false });
        b.box(c.cx, F + top, zo, BL, H - top, 0.01, mat, { c: false });
        b.box(c.cx, F + sill - 0.04, Z(s * (HW + 0.03)), BL, 0.06, 0.06, trim, { c: false });
        b.box(c.cx, F + top + 0.02, Z(s * (HW + 0.03)), BL, 0.05, 0.05, trim, { c: false });
        b.box(c.cx, F, zi, BL, sill, 0.01, 'wainscot', { c: false });
        b.box(c.cx, F + top, zi, BL, H - top - 0.02, 0.01, inner, { c: false });
        // the caboose's doors on its outer side (where the train that brings the soldiers up comes alongside)
        const doors = style === 'caboose' && s === -inn ? [c.cx - 8, c.cx + 8] : [];
        const pitch = loop ? 3.2 : 1.5, n = Math.round(BL / pitch), P = BL / n;
        for (let i = 0; i <= n; i++) {
          const px = c.b0 + i * P;
          if (doors.some((d) => Math.abs(px - d) < 1.4)) continue;
          const pw = loop ? P - 0.8 : 0.4;
          if (loop && i === n) continue;
          const x = loop ? px + P / 2 : px;
          if (loop) {
            for (const e of [-1, 1]) b.box(x + e * (P / 2 - pw / 4), F + sill, z, pw / 2, top - sill, T, mat);
            b.box(x, F + sill, Z(s * (HW - 0.04)), 0.8, top - sill, 0.02, 'iron', { c: false, ns: true });
            for (let k = 0; k < 3; k++) b.box(x - 0.25 + k * 0.25, F + sill, Z(s * (HW - 0.06)), 0.05, top - sill, 0.05, 'iron', { c: false });
          } else {
            b.box(x, F + sill, z, pw, top - sill, T, mat);
            b.box(x, F + sill, zo, pw - 0.06, top - sill, 0.02, 'darkwood', { c: false });
          }
        }
        if (!loop) for (let i = 0; i < n; i++) {
          const wx = c.b0 + (i + 0.5) * P;
          if (doors.some((d) => Math.abs(wx - d) < 1.2)) continue;
          // the sash let down halfway, and the curtains tied back
          b.box(wx, F + top - 0.42, Z(s * (HW - 0.09)), P - 0.42, 0.4, 0.03, 'glass', { c: false });
          b.box(wx, F + top - 0.45, Z(s * (HW - 0.09)), P - 0.4, 0.04, 0.05, 'darkwood', { c: false });
          if (style === 'windows') for (const e of [-1, 1]) b.box(wx + e * (P / 2 - 0.32), F + sill + 0.1, Z(s * (HW - T - 0.05)), 0.16, top - sill - 0.15, 0.06, 'curtain', { c: false });
        }
        for (const d of doors) {
          // the doorway: posts, a header, a step out to meet the train's door, a lamp over it
          for (const e of [-1, 1]) b.box(d + e * 1.0, F, Z(s * zw), 0.3, C.doorH, T + 0.04, 'darkwood');
          b.box(d, F + C.doorH, z, 2.3, top - C.doorH + 0.01, T, mat);
          b.box(d, F - 0.1, Z(s * (HW + 0.2)), 1.8, 0.1, 0.4, 'iron');
          b.box(d, F + C.doorH + 0.15, Z(s * (HW + 0.06)), 1.9, 0.1, 0.1, trim, { c: false });
          b.sph(d, F + C.doorH + 0.45, Z(s * (HW + 0.2)), 0.22, 0.3, 0.22, 'lamp');
        }
      } else if (style === 'boxcar') {
        // solid sides, but for the wide doorway in the middle (its door slid back along the outside)
        const dw = 2.4, dh = 2.7, seg = (BL - dw) / 2;
        for (const e of [-1, 1]) {
          const x = c.cx + e * (dw / 2 + seg / 2);
          b.box(x, F, z, seg, H, T, mat);
          b.box(x, F, zi, seg, H - 0.02, 0.01, inner, { c: false });
          // the boards and the iron bracing on the outside
          for (let k = 0; k < Math.floor(seg / 0.45); k++) b.box(x - seg / 2 + 0.22 + k * 0.45, F, Z(s * (HW + 0.012)), 0.025, H, 0.015, 'darkwood', { c: false });
          for (const d of [-1, 1]) b.boxC(x, F + H / 2, Z(s * (HW + 0.02)), Math.hypot(seg, H) - 0.2, 0.08, 0.02, 'iron', { c: false, ry: 0, rz: d * Math.atan2(H, seg) });
        }
        b.box(c.cx, F + dh, z, dw, H - dh, T, mat);
        b.box(c.cx + (dw / 2 + 1.25), F + 0.05, Z(s * (HW + 0.07)), 2.5, dh - 0.1, 0.06, mat, { c: false });
        b.box(c.cx + (dw / 2 + 1.25), F + dh + 0.02, Z(s * (HW + 0.11)), 5.4, 0.08, 0.06, 'iron', { c: false });
        for (const e of [-1, 1]) b.box(c.cx + e * (dw / 2 + 0.06), F, Z(s * zw), 0.12, dh, T + 0.04, 'darkwood', { c: false });
      } else {
        // slats: a man can't pass, but balls fly between them
        b.box(c.cx, F, z, BL, H, T, null, { ns: true });
        for (let y = F + 0.05; y < R - 0.1; y += 0.32) b.box(c.cx, y, Z(s * zw), BL, 0.19, 0.08, mat, { c: false });
        for (let k = 0; k <= 8; k++) b.box(c.b0 + (k / 8) * BL, F, Z(s * (HW - 0.02)), 0.14, H, 0.14, 'darkwood', { c: false });
      }
    }
    // the roof over the body, its overhangs over the platforms (each with a hatch over its ladder), and the catwalk
    // along the top
    b.box(c.cx, R, Z(0), BL + 0.02, C.roofT, 2 * HW + 0.3, 'roof');
    b.box(c.cx, R - 0.03, Z(0), BL - 0.3, 0.03, 2 * HW - 0.32, style === 'slats' ? 'darkwood' : 'ceiling', { c: false });
    b.box(c.cx, RT, Z(0), BL, 0.04, 0.9, 'plank', { c: false });
    for (const [p0, p1, ls] of [[c.x0, c.b0, -1], [c.b1, c.x1, 1]]) {
      const pc = (p0 + p1) / 2, PL = p1 - p0;
      const h0 = C.ladZ - 0.06, h1 = C.ladZ + C.ladW + 0.06;
      // either side of the hatch (local z, on the ladder's side `ls`)
      for (const [a, bb] of [[-HW - 0.15, h0], [h0, h1], [h1, HW + 0.15]]) {
        if (a === h0) continue;
        const z0 = ls > 0 ? a : -bb, z1 = ls > 0 ? bb : -a;
        b.box(pc, R, Z((z0 + z1) / 2), PL, C.roofT, z1 - z0, 'roof');
      }
      ladder(p0, p1, ls, p0 === c.b1);
      // a lamp on the end of the car
      const end = p0 === c.x0 ? c.b0 - 0.08 : c.b1 + 0.08;
      b.sph(end, F + 3.2, Z(-ls * 1.4), 0.2, 0.28, 0.2, 'lamp');
    }
  };
  // a ladder on a platform (from p0 to p1 along x), on side `ls` of the door: it rises from near the platform's outer
  // edge to the roof at the car's end wall. Steep, but each rung is a step: walk into it and you go up.
  const ladder = (p0, p1, ls, isFront) => {
    const foot = isFront ? p1 - C.ladFoot : p0 + C.ladFoot;
    const dir = isFront ? -1 : 1;
    const run = C.plat - C.ladFoot, n = 8, rise = (RT - F) / n, zl = ls * (C.ladZ + C.ladW / 2);
    for (let k = 1; k <= n; k++) {
      const x = foot + dir * (k - 0.5) * (run / n);
      b.col(x, F, Z(zl), run / n + 0.01, k * rise, C.ladW);
      b.cylC(x - dir * (run / n) * 0.5, F + k * rise - 0.04, Z(zl), 0.06, C.ladW, 'iron', { rx: PI / 2 });
    }
    const ang = Math.atan2(RT - F, run);
    for (const e of [-1, 1]) b.boxC(foot + dir * run / 2, (F + RT) / 2 + 0.1, Z(zl + e * (C.ladW / 2)), Math.hypot(run, RT - F) + 0.3, 0.08, 0.06, 'iron', { rz: dir * ang });
    // a grab rail up past the roof's edge
    for (const e of [-1, 1]) b.cyl(foot + dir * run, RT, Z(zl + e * (C.ladW / 2)), 0.05, 0.9, 'iron');
  };
  const lamp = (x, y, z) => {
    b.cylC(x, R - 0.15, Z(z), 0.04, 0.3, 'brass');
    b.sph(x, y, Z(z), 0.22, 0.3, 0.22, 'lamp');
    conv.lamps.push({ x: W(x), y, z: Z(z), team });
  };

  // ------------------------------------------------------------ the kinds of car
  const passenger = (c) => {
    shell(c, 'windows', paint, 'cream');
    const BL = c.b1 - c.b0;
    b.box(c.cx, F, Z(0), BL - 0.4, 0.02, 2 * HW - 0.32, 'plank', { c: false });
    b.box(c.cx, F + 0.01, Z(0), BL - 1.2, 0.02, 1.15, 'rug', { c: false });
    // benches, facing in pairs, either side of the aisle
    const rows = [];
    for (let x = c.b0 + 1.6; x < c.b1 - 1.5; x += 1.45) rows.push(x);
    rows.forEach((x, i) => {
      const face = i % 2 === 0 ? 1 : -1;
      for (const s of [-1, 1]) {
        const zb = s * 1.42;
        b.box(x, F, Z(zb), 0.55, 0.45, 1.35, cushion);
        b.box(x, F + 0.45, Z(zb), 0.5, 0.06, 1.3, cushion, { c: false });
        b.box(x - face * 0.3, F, Z(zb), 0.1, 1.15, 1.35, 'darkwood');
        b.box(x - face * 0.3, F + 0.55, Z(zb), 0.12, 0.5, 1.25, cushion, { c: false });
        b.box(x - face * 0.3, F + 1.15, Z(zb), 0.16, 0.05, 1.4, trim, { c: false });
        b.box(x, F + 0.45, Z(s * 0.8), 0.5, 0.22, 0.07, 'darkwood', { c: false });
        // what the passengers left behind: a hat, a newspaper, a carpet bag, a book
        const r = rnd();
        if (r < 0.18) b.cyl(x, F + 0.51, Z(zb + (rnd() - 0.5) * 0.6), 0.32, 0.14, 'black', { c: false });
        else if (r < 0.34) b.box(x, F + 0.51, Z(zb + (rnd() - 0.5) * 0.6), 0.3, 0.01, 0.4, 'paper', { c: false, ry: rnd() });
        else if (r < 0.46) b.box(x + (rnd() - 0.5) * 0.2, F, Z(s * 0.95), 0.4, 0.3, 0.25, 'leather', { c: false, ry: rnd() * 0.5 });
        else if (r < 0.54) b.box(x, F + 0.51, Z(zb), 0.15, 0.04, 0.2, rnd() < 0.5 ? 'book1' : 'book3', { c: false, ry: rnd() });
      }
    });
    // luggage racks over the windows, and the luggage in them
    for (const s of [-1, 1]) {
      b.box(c.cx, F + 2.55, Z(s * 1.85), BL - 0.6, 0.04, 0.5, 'brass', { c: false });
      for (let x = c.b0 + 0.8; x < c.b1 - 0.8; x += 0.7 + rnd() * 0.9) {
        if (rnd() < 0.35) continue;
        b.box(x, F + 2.59, Z(s * (1.85 + (rnd() - 0.5) * 0.1)), 0.4 + rnd() * 0.35, 0.22 + rnd() * 0.18, 0.32, rnd() < 0.5 ? 'leather' : rnd() < 0.5 ? 'cloth' : 'canvas', { c: false, ry: (rnd() - 0.5) * 0.3 });
      }
    }
    // the stove at one end and the water cooler at the other (by the walls: the aisle stays clear)
    b.cyl(c.b0 + 0.75, F, Z(-1.55), 0.75, 0.95, 'iron', { c: true });
    b.cylC(c.b0 + 0.75, F + 1.0, Z(-1.55), 0.85, 0.08, 'iron');
    b.cyl(c.b0 + 0.75, F + 1.05, Z(-1.55), 0.18, R - F - 1.05, 'iron');
    b.box(c.b0 + 0.75, F + 0.25, Z(-1.17), 0.3, 0.25, 0.05, 'fire', { c: false });
    b.box(c.b0 + 0.75, F, Z(-1.55), 1.1, 0.02, 1.1, 'metal', { c: false });
    b.box(c.b1 - 0.7, F, Z(1.55), 0.6, 0.9, 0.6, 'darkwood');
    b.cyl(c.b1 - 0.7, F + 0.9, Z(1.55), 0.45, 0.6, 'brass');
    b.cylC(c.b1 - 0.45, F + 0.95, Z(1.55), 0.05, 0.12, 'metal', { rz: PI / 2 });
    // the clerestory along the roof (its little windows let the day in), and lamps hung down the middle
    b.box(c.cx, RT, Z(0), BL - 2.2, 0.42, 1.7, 'roof');
    for (const s of [-1, 1]) for (let x = c.b0 + 1.8; x < c.b1 - 1.6; x += 1.2) b.box(x, RT + 0.08, Z(s * 0.86), 0.6, 0.24, 0.02, 'glassDark', { c: false });
    for (const lx of [c.cx - 6, c.cx, c.cx + 6]) lamp(lx, R - 0.5, 0);
    // the conductor's notice, and a team flag hung on the end wall
    b.box(c.b1 - 0.09, F + 2.6, Z(-1.3), 0.02, 0.9, 1.1, team === 0 ? 'ublue' : 'red', { c: false });
    b.box(c.b1 - 0.1, F + 2.95, Z(-1.3), 0.02, 0.2, 0.2, team === 0 ? 'white' : 'black', { c: false });
  };

  const cannonCar = (c, slot) => {
    const BL = c.b1 - c.b0, gz = inn * 0.35, PH = 0.4;
    b.box(c.cx, F, Z(0), BL, 0.03, 2 * HW - 0.1, 'deck', { c: false });
    // the bulwarks: plank sides on stanchions, low enough to fire over (from the platform)
    for (const s of [-1, 1]) {
      b.box(c.cx, F, Z(s * (HW - 0.08)), BL, 1.1, 0.12, 'wood');
      b.box(c.cx, F + 1.1, Z(s * (HW - 0.08)), BL + 0.1, 0.07, 0.2, 'darkwood', { c: false });
      for (let k = 0; k <= 6; k++) b.box(c.b0 + (k / 6) * BL, F, Z(s * (HW - 0.02)), 0.12, 1.2, 0.14, 'iron', { c: false });
      // sandbags along the inside of the enemy's side
      if (s === inn) for (let x = c.b0 + 0.5; x < c.b1 - 0.4; x += 0.75) if (Math.abs(x - c.cx) > 2.2) b.box(x, F, Z(s * (HW - 0.45)), 0.7, 0.32 + rnd() * 0.1, 0.5, 'sandbag', { ry: (rnd() - 0.5) * 0.2 });
    }
    // the gun's platform: a wooden dais under it, its trail toward our own side
    b.box(c.cx, F, Z(0), 5.4, PH, 2 * HW - 0.32, 'plank');
    for (let k = 0; k < 9; k++) b.box(c.cx - 2.7 + (k + 0.5) * 0.6, F + PH, Z(0), 0.02, 0.01, 2 * HW - 0.35, 'darkwood', { c: false });
    for (const e of [-1, 1]) b.box(c.cx + e * 2.7, F, Z(0), 0.12, PH + 0.02, 2 * HW - 0.3, 'darkwood', { c: false });
    // the lashings to the deck rings
    for (const e of [-1, 1]) for (const f of [-1, 1]) b.boxC(c.cx + e * 1.1, F + PH + 0.35, Z(gz + f * 0.9), 0.04, 0.9, 0.04, 'rope', { c: false, rz: e * 0.7 });
    // its ammunition: a chest of canister and a pyramid of round shot (and the swab hangs on the gun)
    const crate = { x: c.cx + 2.0, z: Z(-inn * 1.45) }, balls = { x: c.cx - 2.0, z: Z(-inn * 1.45) };
    b.box(crate.x, F + PH, crate.z, 0.85, 0.6, 0.6, 'wood', { ry: 0.05 });
    b.box(crate.x, F + PH + 0.6, crate.z, 0.9, 0.06, 0.65, 'darkwood', { c: false });
    for (let i = 0; i < 4; i++) b.sph(balls.x - 0.2 + (i % 2) * 0.32, F + PH + 0.13, balls.z + (i < 2 ? -0.16 : 0.16), 0.25, 0.25, 0.25, 'iron');
    b.sph(balls.x - 0.04, F + PH + 0.35, balls.z, 0.25, 0.25, 0.25, 'iron');
    // a powder bucket, a coil of rope, a tarpaulin rolled up, and the team's colours on a short staff
    b.cyl(c.cx - 2.4, F + PH, Z(inn * 1.3), 0.4, 0.45, 'barrel', { c: false });
    b.cylC(c.b0 + 1.2, F + 0.08, Z(-inn * 1.3), 0.7, 0.16, 'rope');
    b.cylC(c.b1 - 1.4, F + 0.25, Z(-inn * 1.5), 0.5, 2.2, 'canvas', { rz: PI / 2 });
    b.cyl(c.b1 - 0.6, F + 1.1, Z(-inn * (HW - 0.1)), 0.07, 2.6, 'darkwood');
    b.box(c.b1 - 0.1, F + 3.0, Z(-inn * (HW - 0.1)), 1.0, 0.65, 0.03, team === 0 ? 'ublue' : 'red', { c: false });
    info.cannons.push({
      id: info.cannons.length + 1, team, x: W(c.cx), z: Z(gz), ry: inn > 0 ? PI : 0, y: F + PH, fixed: true, dep: 0.3,
      crate: { x: W(crate.x), z: crate.z }, balls: { x: W(balls.x), z: balls.z }, convoy: { team, slot },
    });
  };

  const golemCar = (c, slot) => {
    shell(c, 'slats', team === 0 ? 'barnred' : 'ochre', 'darkwood');
    const BL = c.b1 - c.b0;
    // straw over the floor, troughs and hay racks at the ends (by the walls), feed sacks, a bale or two
    b.box(c.cx, F, Z(0), BL - 0.4, 0.06, 2 * HW - 0.35, 'hay', { c: false });
    for (let i = 0; i < 26; i++) b.box(c.b0 + 0.5 + rnd() * (BL - 1), F + 0.04, Z((rnd() - 0.5) * 3.6), 0.6 + rnd() * 0.8, 0.05, 0.5 + rnd() * 0.6, rnd() < 0.5 ? 'hayDark' : 'hay', { c: false, ry: rnd() * 3 });
    for (const [x, s] of [[c.b0 + 1.6, -1], [c.b1 - 1.6, 1]]) {
      b.box(x, F, Z(s * 1.6), 2.4, 0.6, 0.7, 'darkwood');
      b.box(x, F + 0.45, Z(s * 1.6), 2.2, 0.1, 0.5, 'water', { c: false });
      b.box(x, F + 1.4, Z(-s * 1.95), 2.0, 0.9, 0.3, 'darkwood', { c: false });
      b.box(x, F + 1.5, Z(-s * 1.95), 1.8, 0.7, 0.22, 'hay', { c: false });
    }
    for (const [x, s] of [[c.cx - 3.5, 1], [c.cx + 4.2, -1]]) {
      b.box(x, F, Z(s * 1.6), 1.2, 0.7, 0.7, 'hay', { ry: 0.1 });
      for (let k = 0; k < 3; k++) b.box(x + (k - 1) * 0.4, F + 0.15, Z(s * 1.97), 0.02, 0.4, 0.02, 'rope', { c: false });
    }
    b.box(c.cx + 1, F, Z(-1.75), 0.5, 0.6, 0.4, 'burlap', { ry: 0.3 });
    b.box(c.cx + 1.6, F, Z(-1.8), 0.5, 0.55, 0.4, 'burlap', { ry: -0.2 });
    // a stone tether ring in the floor, scored by hooves; crystals the golems have shed glinting in the straw
    for (const x of [c.cx - 1.5, c.cx + 2.5]) b.cylC(x, F + 0.08, Z(0), 0.5, 0.06, 'metal');
    for (let i = 0; i < 5; i++) b.oct(c.b0 + 2 + rnd() * (BL - 4), F + 0.08, Z((rnd() - 0.5) * 2.8), 0.08, 0.14, 0.08, team === 0 ? 'ucrystal' : 'ccrystal', { c: false, rz: rnd() });
    for (const lx of [c.cx - 5, c.cx + 5]) lamp(lx, R - 0.55, 0);
    conv.pens.push({ team, slot, x0: W(c.b0 + 2.2), x1: W(c.b1 - 2.2), z: Z(0), hz: 1.2, y: F });
  };

  const boxcar = (c, slot, kind) => {
    const supplies = kind === 'supplies';
    shell(c, 'boxcar', supplies ? 'whitepaint' : team === 0 ? 'navy' : 'iron', 'wood');
    const BL = c.b1 - c.b0;
    b.box(c.cx, F, Z(0), BL - 0.4, 0.02, 2 * HW - 0.32, 'plank', { c: false });
    // a broad band round the car: a red cross on the supply car, a black-and-red warning on the powder car
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) {
        const x = c.cx + e * (1.2 + (BL / 2 - 1.2) / 2);
        b.box(x, F + 2.75, Z(s * (HW + 0.02)), BL / 2 - 1.4, 0.35, 0.02, 'red', { c: false });
      }
      if (supplies) for (const e of [-1, 1]) {
        const x = c.cx + e * 5.5;
        b.box(x, F + 1.4, Z(s * (HW + 0.025)), 1.0, 0.3, 0.02, 'red', { c: false });
        b.box(x, F + 1.05, Z(s * (HW + 0.025)), 0.3, 1.0, 0.02, 'red', { c: false });
      }
    }
    // shelving along both walls from the ends to the tables by the doorways
    for (const s of [-1, 1]) for (const [x0, x1] of [[c.b0 + 0.35, c.cx - 4.4], [c.cx + 4.4, c.b1 - 0.35]]) {
      const xm = (x0 + x1) / 2, L = x1 - x0, zs = s * (HW - 0.47);
      b.box(xm, F, Z(zs), L, 2.6, 0.62, null);
      for (const y of [0.05, 0.75, 1.45, 2.15]) b.box(xm, F + y, Z(zs), L, 0.05, 0.62, 'darkwood', { c: false });
      for (let k = 0; k <= Math.round(L / 1.6); k++) b.box(x0 + k * (L / Math.round(L / 1.6)), F, Z(s * (HW - 0.2)), 0.07, 2.65, 0.07, 'darkwood', { c: false });
      // what's on the shelves
      for (const y of [0.1, 0.8, 1.5, 2.2]) for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.45 + rnd() * 0.35) {
        const r = rnd();
        if (supplies) {
          if (r < 0.4) b.box(x, F + y, Z(zs + (rnd() - 0.5) * 0.15), 0.4, 0.3 + rnd() * 0.2, 0.42, 'crate', { c: false, ry: (rnd() - 0.5) * 0.2 });
          else if (r < 0.6) b.cyl(x, F + y, Z(zs), 0.32, 0.4, 'barrel', { c: false });
          else if (r < 0.8) b.box(x, F + y, Z(zs), 0.4, 0.28, 0.4, 'burlap', { c: false, ry: rnd() });
          else if (r < 0.9) b.box(x, F + y, Z(zs), 0.32, 0.14, 0.3, 'white', { c: false });
          else b.cyl(x, F + y, Z(zs), 0.12, 0.25, rnd() < 0.5 ? 'bottle' : 'bottle2', { c: false });
        } else {
          // kegs, on their sides in rows, and the odd case of cartridges
          if (r < 0.75) b.cylC(x, F + y + 0.2, Z(zs), 0.4, 0.5, 'barrel', { rx: PI / 2 });
          else b.box(x, F + y, Z(zs), 0.4, 0.25, 0.45, 'crate', { c: false });
        }
      }
    }
    // the tables beside the doorways, where the bandages (or the powder horns) are laid out
    const spots = [];
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const x = c.cx + e * 2.85, z = s * 1.55;
      b.box(x, F, Z(z), 2.3, 0.78, 0.8, 'darkwood');
      b.box(x, F + 0.78, Z(z), 2.4, 0.04, 0.86, supplies ? 'white' : 'wood', { c: false });
      spots.push({ x, z: s * 1.3 });
      if (supplies) {
        b.box(x + 0.7, F + 0.82, Z(z + s * 0.15), 0.35, 0.18, 0.25, 'leather', { c: false });
        b.cyl(x - 0.8, F + 0.82, Z(z + s * 0.2), 0.08, 0.2, 'bottle', { c: false });
        b.box(x - 0.4, F + 0.82, Z(z + s * 0.2), 0.3, 0.01, 0.2, 'paper', { c: false });
      } else {
        // sand buckets under it (no lamps in here)
        for (const k of [-0.6, 0.6]) b.cyl(x + k, F, Z(z + s * 0.1), 0.32, 0.35, 'metal', { c: false });
        b.box(x + 0.75, F + 0.82, Z(z + s * 0.2), 0.3, 0.12, 0.25, 'crate', { c: false });
      }
    }
    // three of the four tables have something laid out on them
    const skip = Math.floor(rnd() * 4);
    spots.forEach((q, i) => { if (i !== skip) conv.supplies.push({ team, slot, kind: supplies ? 'bandage' : 'powder', x: W(q.x), y: F + 0.82, z: Z(q.z) }); });
    if (supplies) {
      // a field surgeon's chest, a litter stood against the end, and a hospital flag
      b.box(c.b0 + 0.9, F, Z(1.4), 0.8, 0.6, 0.6, 'darkwood');
      b.boxC(c.b1 - 0.35, F + 1.2, Z(1.3), 0.1, 2.3, 0.6, 'canvas', { rz: 0.08 });
      b.box(c.b1 - 0.1, F + 2.6, Z(-1.3), 0.02, 0.8, 1.2, 'white', { c: false });
      b.box(c.b1 - 0.12, F + 2.85, Z(-1.3), 0.02, 0.3, 0.8, 'red', { c: false });
      b.box(c.b1 - 0.12, F + 2.7, Z(-1.3), 0.02, 0.6, 0.3, 'red', { c: false });
      for (const lx of [c.cx - 5, c.cx + 5]) lamp(lx, R - 0.5, 0);
    } else {
      // more kegs stacked by the ends (lashed), and a great keg at each end
      for (const [x, s] of [[c.b0 + 0.9, 1], [c.b1 - 0.9, -1]]) b.cyl(x, F, Z(s * 1.4), 0.95, 1.2, 'barrel', { c: true });
    }
  };

  const KIND = { passenger, cannon: cannonCar, golem: golemCar, supplies: (c, s) => boxcar(c, s, 'supplies'), powder: (c, s) => boxcar(c, s, 'powder') };

  // ------------------------------------------------------------ the caboose
  const caboose = (c) => {
    chassis(c);
    shell(c, 'caboose', paint, 'cream');
    const BL = c.b1 - c.b0;
    b.box(c.cx, F, Z(0), BL - 0.4, 0.02, 2 * HW - 0.32, 'plank', { c: false });
    // bunks along the enemy's side (two tiers), the conductor's desk, lockers, a stove, a table with its chairs
    for (const x of [c.cx - 6.5, c.cx - 2.5, c.cx + 1.5]) {
      for (const y of [0.45, 1.55]) {
        b.box(x, F + y, Z(inn * 1.7), 2.0, 0.12, 0.8, 'darkwood', { c: y < 1 });
        b.box(x, F + y + 0.12, Z(inn * 1.7), 1.9, 0.1, 0.72, 'blanket', { c: false });
      }
      b.box(x, F, Z(inn * 1.7), 2.0, 0.45, 0.8, null);
      for (const e of [-1, 1]) b.box(x + e * 1.0, F, Z(inn * 1.3), 0.08, 2.0, 0.08, 'darkwood', { c: false });
    }
    b.box(c.cx + 6, F, Z(inn * 1.7), 1.6, 0.8, 0.8, 'darkwood');
    b.box(c.cx + 6, F + 0.8, Z(inn * 1.7), 1.7, 0.04, 0.85, 'felt', { c: false });
    b.box(c.cx + 5.8, F + 0.84, Z(inn * 1.65), 0.4, 0.01, 0.3, 'paper', { c: false });
    b.sph(c.cx + 6.5, F + 0.95, Z(inn * 1.8), 0.12, 0.16, 0.12, 'lamp');
    for (const x of [c.b0 + 0.7, c.b0 + 1.5]) b.box(x, F, Z(-inn * 1.75), 0.75, 2.2, 0.65, 'darkwood');
    b.cyl(c.cx - 4.5, F, Z(-inn * 1.6), 0.8, 1.0, 'iron', { c: true });
    b.cyl(c.cx - 4.5, F + 1.0, Z(-inn * 1.6), 0.18, R - F - 1.0, 'iron');
    b.box(c.cx - 4.5, F + 0.3, Z(-inn * 1.2), 0.3, 0.25, 0.05, 'fire', { c: false });
    b.box(c.cx, F, Z(-inn * 1.35), 1.4, 0.75, 0.9, 'darkwood');
    b.box(c.cx + 1.1, F, Z(-inn * 1.35), 0.45, 0.45, 0.45, 'wood');
    // a rack of muskets, and the team's flag over the desk
    b.box(c.b1 - 0.9, F, Z(-inn * 1.9), 1.2, 1.5, 0.35, 'darkwood');
    for (let k = 0; k < 5; k++) b.boxC(c.b1 - 1.35 + k * 0.22, F + 1.0, Z(-inn * 1.88), 0.05, 1.5, 0.05, 'darkwood', { rx: 0.12 });
    b.box(c.cx + 6, F + 2.2, Z(inn * (HW - 0.17)), 1.4, 0.9, 0.02, team === 0 ? 'ublue' : 'red', { c: false });
    for (const lx of [c.cx - 7, c.cx, c.cx + 7]) lamp(lx, R - 0.5, 0);
    // the cupola on the roof: a lookout with windows all round
    b.box(c.cx, RT, Z(0), 3.2, 1.3, 2.6, paint);
    b.box(c.cx, RT + 1.3, Z(0), 3.6, 0.15, 3.0, 'roof');
    for (const s of [-1, 1]) b.box(c.cx, RT + 0.45, Z(s * 1.31), 2.6, 0.6, 0.02, 'glassDark', { c: false });
    for (const e of [-1, 1]) b.box(c.cx + e * 1.61, RT + 0.45, Z(0), 0.02, 0.6, 2.0, 'glassDark', { c: false });
    // its name along the outer side and on the back
    b.sign(c.cx, F + 3.0 + 0.2, Z(-inn * (HW + 0.03)), 7, 0.6, team === 0 ? 'U.S. ARCANE RAIL · CONVOY' : 'C.S. SHADOW LINE · CONVOY', { ry: inn > 0 ? PI : 0, bg: team === 0 ? '#1e3577' : '#5a1010' });
    b.sign(c.b0 - 0.03, F + 3.3, Z(0), 2.2, 0.5, team === 0 ? '★ CABOOSE ★' : '☠ CABOOSE ☠', { ry: -PI / 2, bg: team === 0 ? '#1e3577' : '#5a1010' });
    // the red lamps on the back of the train
    for (const s of [-1, 1]) b.sph(c.b0 - 0.15, F + 2.6, Z(s * 1.9), 0.25, 0.3, 0.25, 'fire');
  };

  // ------------------------------------------------------------ the tender and the engine
  const tender = (c) => {
    const L = c.x1 - c.x0, bx0 = c.x0 + 1.6;
    b.box(c.cx, F - 0.7, Z(0), L, 0.7, 2 * HW - 0.2, 'darkwood');
    for (const tx of [c.x0 + 2.4, c.x1 - 2.4]) {
      b.box(tx, 0.55, Z(0), 3.2, 0.35, 2.8, 'iron', { c: false });
      for (const dx of [-0.95, 0.95]) for (const s of [-1, 1]) wheel(tx + dx, s * 1.25, 0.5);
    }
    // the rear deck, railed, and the steps up onto the top of the tender (where its wood is heaped)
    b.box(c.x0 + 0.8, F - 0.01, Z(0), 1.6, 0.02, 2 * HW - 0.3, 'plank', { c: false });
    for (const s of [-1, 1]) b.box(c.x0 + 0.8, F, Z(s * (HW - 0.15)), 1.6, 1.0, 0.08, 'iron', { ns: true });
    for (let k = 1; k <= 4; k++) {
      const x = c.x0 + 0.2 + (k - 0.5) * 0.35;
      b.box(x, F, Z(0), 0.36, k * 0.45, 1.2, 'stair');
    }
    // the tank, its top, and the wood stacked on it
    b.box((bx0 + c.x1) / 2, F, Z(0), c.x1 - bx0, 1.8, 2 * HW - 0.3, team === 0 ? 'navy' : 'iron');
    b.box((bx0 + c.x1) / 2, F + 1.2, Z(0), c.x1 - bx0 + 0.04, 0.1, 2 * HW - 0.26, trim, { c: false });
    for (let i = 0; i < 40; i++) {
      const x = bx0 + 0.4 + rnd() * (c.x1 - bx0 - 1.6), z = (rnd() - 0.5) * 3.4;
      b.cylC(x, F + 1.9 + rnd() * 0.25, Z(z), 0.22, 1.3, rnd() < 0.5 ? 'bark' : 'wood', { rx: PI / 2, ry: (rnd() - 0.5) * 0.5 });
    }
    b.sign(c.cx, F + 0.9, Z(-inn * (HW - 0.12)), 4.2, 0.55, team === 0 ? 'U.S.M.R.R.' : 'C.S.M.R.R.', { ry: inn > 0 ? PI : 0, bg: team === 0 ? '#1e3577' : '#5a1010' });
    b.sign(c.cx, F + 0.9, Z(inn * (HW - 0.12)), 4.2, 0.55, team === 0 ? 'U.S.M.R.R.' : 'C.S.M.R.R.', { ry: inn > 0 ? 0 : PI, bg: team === 0 ? '#1e3577' : '#5a1010' });
    // steps up from the top of the wood to the cab's roof
    for (let k = 1; k <= 3; k++) b.box(c.x1 - 1.05 + k * 0.3, F + 1.8, Z(0), 0.32, k * 0.42, 1.4, 'stair');
  };
  const engine = (c) => {
    const x0 = c.x0, x1 = c.x1, cab1 = x0 + 4.4, smoke0 = x1 - 4.6, front = x1 - 2.6;
    const boiler = team === 0 ? 'navy' : 'iron', by = F + 1.75, br = 1.3;
    // the frame and the deck along it (the running boards either side of the boiler), railed at the edge
    b.box(c.cx, F - 0.7, Z(0), x1 - x0 - 1.0, 0.7, 2 * HW - 0.1, 'darkwood');
    b.box(c.cx, F - 0.015, Z(0), x1 - x0 - 1.1, 0.03, 2 * HW - 0.2, 'metal', { c: false });
    for (const s of [-1, 1]) {
      b.box((cab1 + front) / 2, F, Z(s * (HW - 0.08)), front - cab1, 0.95, 0.06, null, { ns: true });
      for (let x = cab1 + 0.5; x < front; x += 1.6) b.box(x, F, Z(s * (HW - 0.08)), 0.06, 0.95, 0.06, 'iron', { c: false });
      b.box((cab1 + front) / 2, F + 0.92, Z(s * (HW - 0.08)), front - cab1, 0.05, 0.06, 'brass', { c: false });
      // the handrail along the boiler
      b.cylC((cab1 + smoke0) / 2, by + 0.6, Z(s * (br + 0.12)), 0.05, smoke0 - cab1, 'brass', { rz: PI / 2 });
    }
    // the drivers (great wheels, turned by the client), the leading truck, the cylinders
    for (const dx of [x0 + 2.6, x0 + 5.4, x0 + 8.2]) for (const s of [-1, 1]) wheel(dx, s * 1.35, 0.95);
    for (const dx of [x1 - 3.2, x1 - 1.9]) for (const s of [-1, 1]) wheel(dx, s * 1.2, 0.45);
    for (const s of [-1, 1]) {
      b.cylC(x1 - 2.6, 1.35, Z(s * 1.6), 0.7, 1.4, 'iron', { rz: PI / 2 });
      for (const dx of [x0 + 2.6, x0 + 5.4, x0 + 8.2]) b.box(dx, F - 0.4, Z(s * 1.62), 1.8, 0.4, 0.08, paint, { c: false });
    }
    // the cab: its sides with their windows, its roof, the backhead with its gauges and the firebox door
    const cabC = (x0 + cab1) / 2;
    for (const s of [-1, 1]) {
      b.box(cabC, F, Z(s * (HW - 0.1)), 4.4, 1.2, 0.12, paint);
      b.box(cabC, F + 2.3, Z(s * (HW - 0.1)), 4.4, 0.6, 0.12, paint);
      for (const px of [x0 + 0.1, cabC, cab1 - 0.1]) b.box(px, F + 1.2, Z(s * (HW - 0.1)), 0.25, 1.1, 0.12, paint);
      b.box(cabC, F + 1.17, Z(s * (HW - 0.02)), 4.4, 0.05, 0.05, trim, { c: false });
    }
    b.box(cabC, F + 2.9, Z(0), 4.8, 0.15, 2 * HW + 0.3, 'roof');
    b.box(cab1 - 0.1, F, Z(0), 0.2, 2.9, 2 * HW - 0.3, 'iron');
    b.box(cab1 - 0.22, F + 0.5, Z(0), 0.05, 0.6, 0.7, 'fire', { c: false });
    for (const [gz, gy] of [[-0.5, 2.1], [0.5, 2.1], [0, 2.4]]) b.cylC(cab1 - 0.22, F + gy, Z(gz), 0.25, 0.05, 'brass', { rz: PI / 2 });
    b.box(cab1 - 0.6, F, Z(-1.3), 0.9, 0.7, 0.7, 'darkwood');
    b.box(x0 + 0.6, F, Z(1.3), 0.6, 0.5, 0.6, 'coal');
    b.sign(cabC, F + 2.0, Z(-inn * (HW + 0.0)), 2.6, 0.45, team === 0 ? 'LUMEN' : 'NOX', { ry: inn > 0 ? PI : 0, bg: team === 0 ? '#1e3577' : '#5a1010', fg: team === 0 ? '#f2c94c' : '#e0c0c0' });
    b.sign(cabC, F + 2.0, Z(inn * (HW + 0.0)), 2.6, 0.45, team === 0 ? 'LUMEN' : 'NOX', { ry: inn > 0 ? 0 : PI, bg: team === 0 ? '#1e3577' : '#5a1010', fg: team === 0 ? '#f2c94c' : '#e0c0c0' });
    // the boiler (its top a narrow walk forward from the cab roof), its bands, the domes, the bell, the whistle
    b.cylC((cab1 + smoke0) / 2, by + 0.5, Z(0), 2 * br, smoke0 - cab1, boiler, { rz: PI / 2 });
    b.col((cab1 + smoke0) / 2, F + 0.45, Z(0), smoke0 - cab1, by + 0.5 + br - 0.2 - F - 0.45, 2 * br - 0.1);
    for (let x = cab1 + 0.8; x < smoke0; x += 1.8) b.cylC(x, by + 0.5, Z(0), 2 * br + 0.06, 0.1, 'brass', { rz: PI / 2 });
    const top = by + 0.5 + br - 0.2;
    b.cyl(cab1 + 2.3, top - 0.05, Z(0), 0.9, 0.55, 'brass');
    b.sph(cab1 + 2.3, top + 0.5, Z(0), 0.9, 0.5, 0.9, 'brass');
    b.cyl(cab1 + 5.0, top - 0.05, Z(0), 0.8, 0.45, boiler);
    b.sph(cab1 + 5.0, top + 0.4, Z(0), 0.8, 0.4, 0.8, 'brass');
    b.cylC(cab1 + 3.7, top + 0.45, Z(0), 0.55, 0.55, 'gold');
    b.cyl(cab1 + 0.5, top, Z(0.4), 0.12, 0.6, 'brass');
    // the smokebox, the balloon stack (where the smoke goes up), the headlamp
    b.cylC(smoke0 + 1.0, by + 0.5, Z(0), 2 * br + 0.1, 2.0, 'black', { rz: PI / 2 });
    b.col(smoke0 + 1.0, F + 0.45, Z(0), 2.0, top - F - 0.45, 2 * br);
    b.cylC(smoke0 + 2.02, by + 0.5, Z(0), 2 * br - 0.2, 0.05, 'iron', { rz: PI / 2 });
    b.cyl(smoke0 + 1.0, top - 0.1, Z(0), 0.7, 1.4, 'black', { c: true });
    b.cone(smoke0 + 1.0, top + 1.3, Z(0), 1.8, 1.1, 'black', { rx: PI });
    b.cyl(smoke0 + 1.0, top + 2.4, Z(0), 1.8, 0.3, 'black');
    b.box(smoke0 + 1.4, top - 0.1, Z(0), 0.9, 0.9, 0.9, 'brass', { c: false });
    b.box(smoke0 + 1.86, top + 0.15, Z(0), 0.04, 0.5, 0.5, 'lamp', { c: false });
    conv.stacks.push({ team, x: W(smoke0 + 1.0), y: top + 2.7, z: Z(0) });
    // the front deck (the pilot beam), railed, where the engineer stands; the cowcatcher under it
    b.box((front + x1) / 2, F - 0.02, Z(0), x1 - front, 0.04, 2 * HW - 0.3, 'plank', { c: false });
    for (const s of [-1, 1]) b.box((front + x1) / 2, F, Z(s * (HW - 0.2)), x1 - front, 1.0, 0.08, 'brass', { ns: true });
    b.box(x1 - 0.1, F, Z(0), 0.08, 1.0, 2 * HW - 0.3, 'brass', { ns: true });
    b.box(x1 - 0.06, F - 0.7, Z(0), 0.2, 0.7, 2 * HW - 0.1, 'red', { c: false });
    for (let k = -4; k <= 4; k++) b.boxC(x1 + 0.6, 0.6, Z(k * 0.42), 1.7, 0.08, 0.08, 'iron', { rz: -0.6, ry: k * 0.12 });
    conv.engineers.push({ team, x: W(x1 - 1.2), y: F, z: Z(0) });
  };

  // ------------------------------------------------------------ the whole train, from the back
  let prev = null;
  for (const c of CARS) {
    if (prev) coupling(prev.x1, c.x0);
    prev = c;
    if (c.kind === 'caboose') caboose(c);
    else if (c.kind === 'tender') tender(c);
    else if (c.kind === 'engine') engine(c);
    else {
      chassis(c);
      for (const kind of CAR_KINDS) {
        const was = b.bg;
        b.bg = carGroup(team, c.slot, kind);
        KIND[kind](c, c.slot);
        b.bg = was;
      }
    }
  }
}
