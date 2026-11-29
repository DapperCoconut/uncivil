// The Appomattox courthouse and the fields around it: where the Corrupted mode is fought (see CORRUPT).
// Built with world.js's PartBuilder, offset to COURT_X, in the 'court' region (drawn as a scene of its own; for the
// rules it is a battlefield, see regionOf). Local coordinates: the courthouse stands at the origin facing south (+z),
// down the yard and across the stage road to the blighted field where the corrupted rise.
import { COURT_X } from './constants.js';
import { mulberry32, yawFor } from './util.js';

const PI = Math.PI;
// ground floor (top of the floor), the storey heights, and the upper floor
const F1 = 0.45, H1 = 4.2, F2 = F1 + H1, H2 = 3.8, EAVE = F2 + H2;
// the building's footprint (outer faces) and wall thickness
const HW = 10, HD = 8, T = 0.3;

export function buildCourthouse(b, info) {
  const rnd = mulberry32(1865);
  const X = (x) => COURT_X + x;
  const court = (info.court = {
    x: COURT_X, spawns: [], zspawns: [], defend: [], lights: [], mist: [], officer: null, fissure: null, graves: [],
    // the walkable area (local), for the bots' nav grid and the boundary
    bounds: { x0: -64, x1: 64, z0: -50, z1: 115 },
  });
  const seat = (x, y, z, yaw) => info.seats.push({ x: X(x), y, z, yaw, region: 'field' });

  // ------------------------------------------------------------------ walls with windows and doors
  // A straight wall: along x (`horiz`, at z = fixed) or along z (at x = fixed), from `from` to `to`, standing on y0, h
  // tall. `out`: which way is outside (+1 / -1 along the wall's normal). `ops`: openings {c (centre), w, lo, hi, door}.
  // Inside faces get plaster over a wooden wainscot; outside, brick with stone sills and lintels, white frames, green
  // shutters folded back, and the lower sash thrown up (the windows are open: you can shoot out of them).
  // `both`: an inner wall, plastered on both faces (`out` then only says which way its doors swing open: to -out).
  const wall = (horiz, fixed, from, to, y0, h, ops, o = {}) => {
    const out = o.out || 1, outside = o.outside !== false && !o.both;
    const m = o.m || (o.both ? 'plaster' : 'brick');
    const faces = o.both ? [-1, 1] : o.lined === false ? [] : [-out];
    const lined = faces.length > 0;
    const list = ops.map((q) => ({ ...q, a: q.c - q.w / 2, b: q.c + q.w / 2 })).sort((p, q) => p.a - q.a);
    const put = (a, c, ya, yb, mat, off, th, col) => {
      if (c - a < 0.02 || yb - ya < 0.02) return;
      const mid = (a + c) / 2, L = c - a;
      if (horiz) b.box(mid, ya, fixed + off, L, yb - ya, th, mat, { c: col });
      else b.box(fixed + off, ya, mid, th, yb - ya, L, mat, { c: col });
    };
    const seg = (a, c, ya, yb) => {
      put(a, c, ya, yb, m, 0, T, true);
      for (const d of faces) {
        const inn = d * (T / 2 + 0.015);
        const wy = y0 + 1.1;
        put(a, c, ya, Math.min(yb, wy), 'wainscot', inn, 0.03, false);
        put(a, c, Math.max(ya, wy), yb, 'plaster', inn, 0.03, false);
        // the chair rail along the top of the wainscot
        if (ya < wy && yb > wy) put(a, c, wy - 0.04, wy + 0.05, 'darkwood', inn + d * 0.02, 0.05, false);
      }
    };
    let cur = from;
    for (const q of list) {
      seg(cur, q.a, y0, y0 + h);
      seg(q.a, q.b, y0, y0 + q.lo);
      seg(q.a, q.b, y0 + q.hi, y0 + h);
      cur = q.b;
    }
    seg(cur, to, y0, y0 + h);
    // trim round each opening
    for (const q of list) {
      const ow = q.b - q.a, ylo = y0 + q.lo, yhi = y0 + q.hi;
      // (along the wall, height, out from the wall's centre, size along, size up, thickness)
      const trim = (u, y, n, su, sy, sn, mat) => {
        if (horiz) b.box(q.c + u, y, fixed + n, su, sy, sn, mat, { c: false });
        else b.box(fixed + n, y, q.c + u, sn, sy, su, mat, { c: false });
      };
      const so = out * (T / 2 + 0.02);
      if (outside) {
        // lintel and (for a window) a stone sill, white frame, shutters
        trim(0, yhi, so, ow + 0.4, 0.28, 0.08, 'stone2');
        if (!q.door) trim(0, ylo - 0.09, so + out * 0.06, ow + 0.3, 0.09, 0.22, 'stone2');
        for (const s of [-1, 1]) trim(s * (ow / 2 + 0.04), ylo, so, 0.08, yhi - ylo, 0.06, 'whitepaint');
        if (!q.door && !q.noShutters) for (const s of [-1, 1]) trim(s * (ow / 2 + 0.36), ylo, so + out * 0.02, 0.56, yhi - ylo, 0.04, 'shutter');
      }
      // dark wooden casings round the opening on every plastered face
      for (const d of faces) {
        const fo = d * (T / 2 + 0.02);
        for (const s of [-1, 1]) trim(s * (ow / 2 + 0.04), ylo, fo, 0.09, yhi - ylo, 0.05, 'darkwood');
        trim(0, yhi, fo, ow + 0.2, 0.12, 0.05, 'darkwood');
      }
      if (q.door) {
        // the door (or both leaves of it) swung right open, flat against the room inside
        const leaf = (s) => {
          const lw = q.double ? ow / 2 - 0.04 : ow - 0.06;
          const u = s * (ow / 2 - 0.05), n = -out * (T / 2 + lw / 2 + 0.03);
          if (horiz) b.box(q.c + u, ylo + 0.02, fixed + n, 0.06, yhi - ylo - 0.06, lw, 'door', { c: false });
          else b.box(fixed + n, ylo + 0.02, q.c + u, lw, yhi - ylo - 0.06, 0.06, 'door', { c: false });
        };
        leaf(1);
        if (q.double) leaf(-1);
      } else {
        // the upper sash in its frame; the lower one thrown up behind it (open below)
        const mid = (ylo + yhi) / 2;
        trim(0, mid, 0, ow - 0.08, yhi - mid - 0.04, 0.03, 'glass');
        trim(0, mid - 0.05, out * 0.05, ow - 0.08, yhi - mid - 0.04, 0.03, 'glass');
        trim(0, mid - 0.04, 0, ow - 0.06, 0.06, 0.07, 'whitepaint');
        trim(0, mid + (yhi - mid) / 2 - 0.02, 0, ow - 0.06, 0.04, 0.05, 'whitepaint');
        trim(0, mid, 0, 0.04, yhi - mid - 0.04, 0.05, 'whitepaint');
        // curtains drawn back inside
        if (lined && outside && !q.bare) for (const s of [-1, 1]) trim(s * (ow / 2 + 0.22), ylo - 0.1, -out * (T / 2 + 0.08), 0.34, yhi - ylo + 0.25, 0.06, o.curtain || 'curtain');
      }
    }
  };
  const win = (c, lo = 0.95, hi = 2.95, w = 1.1, x = {}) => ({ c, w, lo, hi, ...x });
  const door = (c, w = 1.7, hi = 3.0, x = {}) => ({ c, w, lo: 0, hi, door: true, ...x });

  // ------------------------------------------------------------------ the courthouse
  // brick foundation (the ground floor's footing), a darker water table, and the plank floor on it
  b.box(0, 0, 0, HW * 2, F1, HD * 2, 'brickDark');
  b.box(0, F1 - 0.02, 0, HW * 2 - 0.6, 0.03, HD * 2 - 0.6, 'plank', { c: false });
  // ground floor outer walls
  wall(true, HD - T / 2, -HW, HW, F1, H1, [win(-7.5), win(-4.5), door(0, 1.9, 3.1, { double: true }), win(4.5), win(7.5)], { out: 1 });
  wall(true, -HD + T / 2, -HW, HW, F1, H1, [door(-7, 1.6, 2.9), win(-2.6, 2.3, 3.6, 1.2, { bare: true }), win(2.6, 2.3, 3.6, 1.2, { bare: true }), win(7.5)], { out: -1 });
  wall(false, -HW + T / 2, -HD + T, HD - T, F1, H1, [win(-6.2), win(-0.8), win(6)], { out: -1 });
  wall(false, HW - T / 2, -HD + T, HD - T, F1, H1, [win(-5.6), win(-2.6), win(1.4), win(5.8)], { out: 1 });
  // the stone belt course between the floors, and the white cornice under the eaves
  for (const [y, h, m] of [[F2 - 0.12, 0.3, 'stone2'], [EAVE - 0.35, 0.4, 'whitepaint']]) {
    for (const s of [-1, 1]) {
      b.box(0, y, s * (HD + 0.05), HW * 2 + 0.3, h, 0.12, m, { c: false });
      b.box(s * (HW + 0.05), y, 0, 0.12, h, HD * 2 + 0.3, m, { c: false });
    }
  }
  // brick quoins at the corners (a touch proud of the wall)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = F1; y < EAVE - 0.4; y += 0.6) {
    b.box(sx * (HW + 0.03), y, sz * (HD - 0.35), 0.06, 0.3, 0.7, 'stone2', { c: false });
    b.box(sx * (HW - 0.35), y + 0.3, sz * (HD + 0.03), 0.7, 0.3, 0.06, 'stone2', { c: false });
  }

  // the courtroom's partition from the hall (z = 3.5), and the clerk's office walls
  const PZ = 3.5;
  wall(true, PZ, -HW + T, HW - T, F1, H1, [door(2.5, 2.4, 3.1, { double: true })], { out: 1, both: true });
  wall(false, 5.5, PZ + 0.15, HD - T, F1, H1, [door(5.5, 1.6, 2.8)], { out: -1, both: true });

  // ---- the upper floor: a slab over everything but the stairwell
  const slab = (x0, x1, z0, z1) => {
    b.box((x0 + x1) / 2, F2 - 0.25, (z0 + z1) / 2, x1 - x0, 0.25, z1 - z0, 'ceiling');
    b.box((x0 + x1) / 2, F2 - 0.02, (z0 + z1) / 2, x1 - x0 - 0.02, 0.03, z1 - z0 - 0.02, 'plank', { c: false });
  };
  const SX0 = -9, SX1 = -1.5, SZ0 = 3.65, SZ1 = 5.3;
  slab(-HW + T, HW - T, -HD + T, SZ0);
  slab(-HW + T, SX0, SZ0, SZ1);
  slab(SX1, HW - T, SZ0, SZ1);
  slab(-HW + T, HW - T, SZ1, HD - T);
  // ceiling beams under the slab (the courtroom)
  for (let x = -8; x <= 8; x += 4) b.box(x, F2 - 0.5, -2.2, 0.3, 0.25, 11, 'darkwood', { c: false });

  // ---- the stairs: up the north side of the hall, from the west end to the east
  const NSTEP = 15, RISE = (F2 - F1) / NSTEP, RUN = (SX1 - SX0) / NSTEP;
  for (let i = 1; i <= NSTEP; i++) {
    const x0 = SX0 + (i - 1) * RUN;
    b.box(x0 + RUN / 2, F1, (SZ0 + SZ1) / 2 + 0.05, RUN, RISE * i, SZ1 - SZ0 - 0.1, 'stair');
    b.box(x0 + RUN / 2, F1 + RISE * i - 0.01, (SZ0 + SZ1) / 2 + 0.05, RUN + 0.02, 0.03, SZ1 - SZ0, 'plank', { c: false });
    // the banister on the open (south) side, from the third step up
    if (i >= 4) b.col(x0 + RUN / 2, F1 + RISE * i, SZ1 + 0.05, RUN, 1.0, 0.1);
    b.box(x0 + RUN / 2, F1 + RISE * i, SZ1 + 0.05, 0.05, 0.9, 0.05, 'whitepaint', { c: false });
  }
  // the hand rail and the newel post
  const sl = Math.atan2(F2 - F1, SX1 - SX0), sLen = Math.hypot(F2 - F1, SX1 - SX0);
  b.boxC((SX0 + SX1) / 2, (F1 + F2) / 2 + 0.95, SZ1 + 0.05, sLen + 0.2, 0.08, 0.1, 'darkwood', { rz: sl });
  b.box(SX0 + 0.1, F1, SZ1 + 0.05, 0.18, 1.2, 0.18, 'darkwood', { c: false });
  b.sph(SX0 + 0.1, F1 + 1.27, SZ1 + 0.05, 0.2, 0.2, 0.2, 'darkwood');
  // the stairwell's railing upstairs
  b.col((SX0 + SX1) / 2 - 0.1, F2, SZ1 + 0.08, SX1 - SX0 + 0.2, 1.0, 0.12);
  b.col(SX0 - 0.05, F2, (SZ0 + SZ1) / 2, 0.12, 1.0, SZ1 - SZ0);
  b.box((SX0 + SX1) / 2 - 0.1, F2 + 0.92, SZ1 + 0.08, SX1 - SX0 + 0.2, 0.08, 0.1, 'darkwood', { c: false });
  for (let x = SX0; x <= SX1; x += 0.3) b.box(x, F2, SZ1 + 0.08, 0.04, 0.92, 0.04, 'whitepaint', { c: false });

  // upper floor walls
  wall(true, HD - T / 2, -HW, HW, F2, H2, [win(-7.5, 0.8, 2.7), win(-4.5, 0.8, 2.7), door(0, 1.6, 2.7), win(4.5, 0.8, 2.7), win(7.5, 0.8, 2.7)], { out: 1 });
  wall(true, -HD + T / 2, -HW, HW, F2, H2, [win(-7.5, 0.8, 2.7), win(-4, 0.8, 2.7), win(4, 0.8, 2.7), win(7.5, 0.8, 2.7)], { out: -1 });
  wall(false, -HW + T / 2, -HD + T, HD - T, F2, H2, [win(-6.2, 0.8, 2.7), win(-0.8, 0.8, 2.7), win(5.8, 0.8, 2.7)], { out: -1 });
  wall(false, HW - T / 2, -HD + T, HD - T, F2, H2, [win(-6, 0.8, 2.7), win(-2.5, 0.8, 2.7), win(1.4, 0.8, 2.7), win(5.8, 0.8, 2.7)], { out: 1 });
  // the upper partitions: the hall from the two rooms, and the judge's chambers from the jury room
  wall(true, PZ, -HW + T, HW - T, F2, H2, [door(0, 1.6, 2.6), door(3.5, 1.6, 2.6)], { out: 1, both: true });
  wall(false, 1.0, -HD + T, PZ - 0.15, F2, H2, [], { out: 1, both: true });
  // the ceiling up top, and the roof's collider
  b.box(0, EAVE - 0.05, 0, HW * 2 - 0.6, 0.05, HD * 2 - 0.6, 'ceiling', { c: false });
  b.box(0, EAVE, 0, HW * 2 + 0.4, 0.3, HD * 2 + 0.4, 'roof');

  // ---- the roof: a gable running front to back, slate, with brick gable ends, two chimneys and a cupola
  const RISE_R = 3.2, ang = Math.atan2(RISE_R, HW + 0.4);
  const slope = Math.hypot(RISE_R, HW + 0.4);
  for (const s of [-1, 1]) b.boxC(s * (HW + 0.4) / 2, EAVE + RISE_R / 2 + 0.1, 0, slope + 0.3, 0.18, HD * 2 + 0.9, 'slate', { rz: -s * ang });
  b.boxC(0, EAVE + RISE_R + 0.15, 0, 0.3, 0.2, HD * 2 + 0.9, 'darkwood');
  for (const sz of [-1, 1]) {
    // gable end: courses of brick narrowing to the ridge, with a round window
    for (let k = 0; k < 8; k++) {
      const y = EAVE + (k * RISE_R) / 8, w = (HW * 2) * (1 - k / 8);
      b.box(0, y, sz * (HD - T / 2), w, RISE_R / 8 + 0.01, T, 'brick', { c: false });
    }
    b.cylC(0, EAVE + 1.25, sz * (HD + 0.02), 0.9, 0.08, 'whitepaint', { rx: PI / 2 });
    b.cylC(0, EAVE + 1.25, sz * (HD + 0.06), 0.7, 0.04, 'glassDark', { rx: PI / 2 });
  }
  for (const sx of [-1, 1]) {
    b.box(sx * 9.2, EAVE - 1, -3.5, 1.2, 5.6, 1.4, 'brick', { c: false });
    b.box(sx * 9.2, EAVE + 4.55, -3.5, 1.4, 0.2, 1.6, 'stone2', { c: false });
  }
  // the cupola: a white base with louvres, an open lantern over the bell, and a green copper dome with its weathervane
  const CY = EAVE + RISE_R - 0.6, CZ = -1.5;
  b.box(0, CY, CZ, 2.8, 1.8, 2.8, 'whitepaint', { c: false });
  for (const [dx, dz, ry] of [[0, 1.42, 0], [0, -1.42, 0], [1.42, 0, PI / 2], [-1.42, 0, PI / 2]])
    for (let k = 0; k < 5; k++) b.boxC(dx, CY + 0.45 + k * 0.22, CZ + dz, 1.6, 0.05, 0.12, 'darkwood', { ry, rx: 0.5 });
  b.box(0, CY + 1.8, CZ, 3.1, 0.2, 3.1, 'whitepaint', { c: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * 1.1, CY + 2.0, CZ + sz * 1.1, 0.22, 1.5, 'whitepaint');
  b.cylC(0, CY + 2.75, CZ, 0.75, 0.6, 'bronze');
  b.sph(0, CY + 2.45, CZ, 0.85, 0.35, 0.85, 'bronze');
  b.box(0, CY + 3.5, CZ, 2.7, 0.2, 2.7, 'whitepaint', { c: false });
  b.sph(0, CY + 3.75, CZ, 2.3, 1.6, 2.3, 'verdigris');
  b.cyl(0, CY + 4.4, CZ, 0.08, 1.4, 'iron');
  b.boxC(0, CY + 5.4, CZ, 0.05, 0.05, 1.3, 'iron');
  b.cone(0, CY + 5.35, CZ - 0.7, 0.18, 0.3, 'iron', { rx: -PI / 2 });
  b.boxC(0, CY + 5.4, CZ + 0.62, 0.02, 0.28, 0.32, 'iron');

  // ---- the portico: a raised stone porch, four tall white columns, a balcony at the upper floor, and a pediment
  const PO0 = HD + 0.15, PO1 = 12.8, PX = 7.2;
  b.box(0, 0, (PO0 + PO1) / 2, PX * 2, F1, PO1 - PO0, 'stone');
  b.box(0, F1 - 0.01, (PO0 + PO1) / 2, PX * 2 - 0.2, 0.02, PO1 - PO0 - 0.2, 'stone2', { c: false });
  for (const [z0, h] of [[PO1, 0.3], [PO1 + 0.45, 0.15]]) b.box(0, 0, z0 + 0.225, 9, h, 0.45, 'stone');
  const colZ = 12.2;
  for (const x of [-5.6, -1.9, 1.9, 5.6]) {
    b.box(x, F1, colZ, 1.0, 0.35, 1.0, 'stone2');
    b.cyl(x, F1 + 0.35, colZ, 0.72, EAVE - F1 - 0.75, 'column', { c: true });
    // fluting suggested by a slimmer core and a ring at the neck
    b.cylC(x, EAVE - 0.55, colZ, 0.86, 0.16, 'whitepaint');
    b.box(x, EAVE - 0.4, colZ, 1.05, 0.25, 1.05, 'whitepaint', { c: false });
  }
  // pilasters against the wall behind them
  for (const x of [-5.6, 5.6]) b.box(x, F1, HD + 0.12, 0.7, EAVE - F1, 0.12, 'whitepaint', { c: false });
  // the balcony deck at the upper floor (off the upper hall's door), with its balustrade
  b.box(0, F2 - 0.3, (PO0 + PO1) / 2 + 0.05, PX * 2 - 0.4, 0.3, PO1 - PO0 + 0.1, 'stone2');
  b.box(0, F2 - 0.01, (PO0 + PO1) / 2, PX * 2 - 0.6, 0.02, PO1 - PO0 - 0.1, 'plank', { c: false });
  const balZ = PO1 - 0.05;
  b.col(0, F2, balZ, PX * 2 - 0.4, 1.05, 0.14);
  for (const s of [-1, 1]) b.col(s * (PX - 0.25), F2, (PO0 + PO1) / 2, 0.14, 1.05, PO1 - PO0);
  b.box(0, F2 + 0.95, balZ, PX * 2 - 0.3, 0.1, 0.22, 'whitepaint', { c: false });
  for (const s of [-1, 1]) b.box(s * (PX - 0.25), F2 + 0.95, (PO0 + PO1) / 2, 0.22, 0.1, PO1 - PO0, 'whitepaint', { c: false });
  for (let x = -PX + 0.5; x <= PX - 0.4; x += 0.32) {
    b.cyl(x, F2, balZ, 0.1, 0.95, 'whitepaint');
    b.sph(x, F2 + 0.45, balZ, 0.15, 0.25, 0.15, 'whitepaint');
  }
  for (const s of [-1, 1]) for (let z = PO0 + 0.3; z < PO1; z += 0.32) b.cyl(s * (PX - 0.25), F2, z, 0.1, 0.95, 'whitepaint');
  // entablature, the portico roof and the pediment (a stepped tympanum under raking cornices)
  b.box(0, EAVE - 0.3, PO1 - 0.35, PX * 2 + 0.4, 0.75, 0.7, 'whitepaint');
  for (const s of [-1, 1]) b.box(s * (PX + 0.0), EAVE - 0.3, (PO0 + PO1) / 2, 0.5, 0.75, PO1 - PO0, 'whitepaint', { c: false });
  b.box(0, EAVE + 0.45, (PO0 + PO1) / 2 - 0.1, PX * 2 + 0.6, 0.15, PO1 - PO0 + 0.6, 'whitepaint');
  const PR = 2.4, pang = Math.atan2(PR, PX + 0.3);
  for (let k = 0; k < 10; k++) {
    const y = EAVE + 0.6 + (k * PR) / 10, w = (PX * 2) * (1 - (k + 0.5) / 10);
    b.box(0, y, PO1 - 0.2, w, PR / 10 + 0.01, 0.3, 'whitepaint', { c: false });
  }
  for (const s of [-1, 1]) {
    b.boxC(s * (PX + 0.3) / 2, EAVE + 0.6 + PR / 2, PO1 - 0.05, Math.hypot(PR, PX + 0.3) + 0.3, 0.3, 0.55, 'whitepaint', { rz: -s * pang });
    b.boxC(s * (PX + 0.3) / 2, EAVE + 0.7 + PR / 2, (PO0 + PO1) / 2 - 0.2, Math.hypot(PR, PX + 0.3) + 0.2, 0.16, PO1 - PO0 + 1.2, 'slate', { rz: -s * pang });
  }
  b.sign(0, EAVE + 1.35, PO1 - 0.03, 2.6, 0.75, 'A.D. 1846', { bg: '#e4ddcc', fg: '#3a2c1c', border: '#b9ad94', font: 'serif' });
  // the name over the door, and lamps either side of it
  b.sign(0, F1 + 3.55, HD + 0.2, 5.4, 0.55, 'APPOMATTOX COURT HOUSE', { bg: '#e8e1d0', fg: '#2a2018', border: '#c9bfa8', font: 'serif' });
  for (const s of [-1, 1]) {
    b.box(s * 1.45, F1 + 2.2, HD + 0.25, 0.08, 0.3, 0.3, 'iron', { c: false });
    b.sph(s * 1.45, F1 + 2.65, HD + 0.42, 0.22, 0.34, 0.22, 'lamp');
  }

  // ------------------------------------------------------------------ inside: the courtroom (ground floor, north of PZ)
  // a runner down the aisle, from the doors to the bar
  b.box(1.0, F1, 1.3, 1.3, 0.012, 4.2, 'rug', { c: false });
  // the judge's dais, its step, and the bench: raised panelling with a heavy top, the judge's tall chair behind
  b.box(0, F1, -6.65, 8, 0.5, 2.4, 'darkwood');
  b.box(0, F1, -5.25, 8, 0.25, 0.4, 'darkwood');
  b.box(0, F1 + 0.5, -5.75, 6, 1.15, 0.55, 'wood');
  b.box(0, F1 + 1.65, -5.75, 6.3, 0.08, 0.8, 'darkwood', { c: false });
  for (let k = -2; k <= 2; k++) b.box(k * 1.15, F1 + 0.65, -5.46, 0.9, 0.85, 0.03, 'darkwood', { c: false });
  b.box(0, F1 + 0.5, -6.9, 0.8, 0.5, 0.7, 'leather');
  b.box(0, F1 + 1.0, -7.22, 0.85, 1.6, 0.12, 'leather', { c: false });
  b.sph(0, F1 + 2.65, -7.22, 0.3, 0.18, 0.12, 'brass');
  // what lies on the bench: a gavel and its block, a Bible, the docket, an inkwell
  b.cylC(0.6, F1 + 1.72, -5.7, 0.14, 0.04, 'darkwood');
  b.cylC(0.6, F1 + 1.8, -5.7, 0.07, 0.24, 'darkwood', { rz: PI / 2 });
  b.box(-0.8, F1 + 1.69, -5.75, 0.3, 0.09, 0.4, 'book1', { c: false });
  b.box(-1.6, F1 + 1.69, -5.8, 0.5, 0.03, 0.35, 'paper', { c: false, ry: 0.15 });
  b.cylC(1.4, F1 + 1.74, -5.8, 0.07, 0.08, 'black');
  // flags either side of the bench, and the court's name over it
  for (const s of [-1, 1]) {
    b.cyl(s * 4.6, F1 + 0.5, -7.2, 0.1, 3.2, 'brass');
    b.sph(s * 4.6, F1 + 3.75, -7.2, 0.16, 0.16, 0.16, 'gold');
    b.sign(s * 4.6 - s * 0.55, F1 + 3.05, -7.17, 1.0, 1.3, s < 0 ? '★' : '★ 1st ★', { bg: '#1e3577', fg: '#f2c94c', border: '#9c2a22', font: 'serif' });
  }
  b.sign(0, F1 + 3.55, -HD + T + 0.07, 6, 0.6, 'COUNTY COURT OF APPOMATTOX', { bg: '#2a170c', fg: '#e9c66b' });
  b.sign(0, F1 + 3.05, -HD + T + 0.07, 2.2, 0.34, 'Justice · Virtue · Liberty', { bg: '#2a170c', fg: '#c9b48a', font: 'serif' });
  // the clerk's desk below the bench, piled with ledgers
  b.box(0, F1, -4.4, 3, 0.85, 0.75, 'wood');
  b.box(0, F1 + 0.85, -4.4, 3.2, 0.05, 0.9, 'darkwood', { c: false });
  for (let k = 0; k < 6; k++) b.box(-1.2 + k * 0.22, F1 + 0.9, -4.55, 0.18, 0.05 + rnd() * 0.18, 0.28, `book${1 + (k % 4)}`, { c: false, ry: (rnd() - 0.5) * 0.3 });
  b.box(0.7, F1 + 0.9, -4.3, 0.55, 0.02, 0.4, 'paper', { c: false, ry: -0.2 });
  b.box(0, F1, -4.95, 0.5, 0.45, 0.5, 'wood');
  b.box(0, F1 + 0.45, -5.2, 0.5, 0.5, 0.06, 'wood', { c: false });
  // the witness stand
  b.box(5.2, F1, -5.0, 1.5, 0.35, 1.5, 'darkwood');
  for (const [dx, dz, sx, sz] of [[0, 0.72, 1.5, 0.06], [0.72, 0, 0.06, 1.5], [-0.72, 0.3, 0.06, 0.9]]) b.box(5.2 + dx, F1 + 0.35, -5.0 + dz, sx, 0.85, sz, 'wood');
  b.box(5.3, F1 + 0.35, -5.3, 0.5, 0.45, 0.5, 'wood', { c: false });
  b.box(5.3, F1 + 0.8, -5.55, 0.5, 0.55, 0.05, 'wood', { c: false });
  // the jury box: two tiers of six chairs behind a rail, along the east wall
  b.box(7.85, F1, -4.0, 2.5, 0.2, 5.6, 'darkwood');
  b.box(9.0, F1 + 0.2, -4.0, 1.4, 0.25, 5.6, 'darkwood');
  b.box(6.58, F1, -4.25, 0.08, 1.0, 5.1, 'wood');
  b.box(6.58, F1 + 1.0, -4.25, 0.14, 0.06, 5.2, 'darkwood', { c: false });
  for (let k = 0; k < 6; k++) {
    const z = -6.4 + k * 0.95;
    for (const [x, y] of [[7.6, F1 + 0.2], [9.0, F1 + 0.45]]) {
      b.box(x, y, z, 0.48, 0.45, 0.48, 'wood', { c: false });
      b.box(x + 0.22, y + 0.45, z, 0.05, 0.55, 0.46, 'wood', { c: false });
      seat(x, y + 0.45, z, yawFor(-1, 0));
    }
  }
  // the counsel tables, papers strewn on them, and their chairs
  for (const tx of [-3.3, 3.0]) {
    b.col(tx, F1, -2.6, 2.4, 0.8, 1.0);
    b.box(tx, F1 + 0.74, -2.6, 2.5, 0.06, 1.05, 'darkwood', { c: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(tx + sx * 1.1, F1, -2.6 + sz * 0.42, 0.08, 0.74, 0.08, 'darkwood', { c: false });
    for (let k = 0; k < 4; k++) b.box(tx + (rnd() - 0.5) * 1.8, F1 + 0.805, -2.6 + (rnd() - 0.5) * 0.6, 0.22, 0.005, 0.3, 'paper', { c: false, ry: rnd() * 3 });
    for (const dx of [-0.6, 0.6]) {
      b.box(tx + dx, F1, -1.8, 0.48, 0.45, 0.48, 'wood', { c: false });
      b.box(tx + dx, F1 + 0.45, -1.58, 0.46, 0.55, 0.05, 'wood', { c: false });
      seat(tx + dx, F1 + 0.45, -1.8, yawFor(0, -1));
    }
  }
  // one chair kicked over in the scramble
  b.boxC(-1.4, F1 + 0.25, -1.4, 0.48, 0.45, 0.48, 'wood', { rx: 1.4, ry: 0.6 });
  // the bar: a turned-baluster railing across the room, a swinging gate in the middle
  const BZ = -1.0;
  for (const [x0, x1] of [[-HW + T, 0.3], [1.7, 6.5]]) {
    b.col((x0 + x1) / 2, F1, BZ, x1 - x0, 0.95, 0.12);
    b.box((x0 + x1) / 2, F1 + 0.88, BZ, x1 - x0, 0.08, 0.16, 'darkwood', { c: false });
    for (let x = x0 + 0.1; x < x1; x += 0.22) b.cyl(x, F1, BZ, 0.07, 0.88, 'wood');
  }
  for (const x of [0.3, 1.7]) b.box(x, F1, BZ, 0.14, 1.1, 0.14, 'darkwood', { c: false });
  b.box(0.55, F1 + 0.1, BZ - 0.32, 0.65, 0.75, 0.05, 'wood', { c: false, ry: 1.1 });
  // the gallery: two rows of pews either side of the aisle
  for (const z of [-0.05, 1.0]) {
    for (const [x0, x1] of [[-9.3, 0.3], [1.7, 9.3]]) {
      const cx = (x0 + x1) / 2, L = x1 - x0;
      b.box(cx, F1, z, L, 0.45, 0.42, 'pew');
      b.box(cx, F1 + 0.45, z + 0.22, L, 0.55, 0.06, 'pew', { c: false });
      b.col(cx, F1 + 0.45, z + 0.22, L, 0.55, 0.08);
      for (const s of [-1, 1]) b.box(cx + s * L / 2, F1, z + 0.05, 0.08, 0.95, 0.55, 'darkwood', { c: false });
      for (let x = x0 + 0.5; x < x1; x += 1.1) seat(x, F1 + 0.45, z, yawFor(0, -1));
    }
  }
  // the hearth on the west wall, with a fire laid and lit, a mantel clock and a portrait over it
  b.box(-HW + T + 0.35, F1, -3.5, 0.7, 1.5, 2.2, 'stone');
  b.box(-HW + T + 0.72, F1, -3.5, 0.05, 1.0, 1.1, 'black', { c: false });
  b.box(-HW + T + 0.68, F1 + 0.08, -3.5, 0.1, 0.45, 0.8, 'fire', { c: false });
  b.box(-HW + T + 0.5, F1 + 1.5, -3.5, 1.0, 0.12, 2.5, 'darkwood', { c: false });
  b.box(-HW + T + 0.3, F1 + 1.62, -3.5, 0.3, 0.4, 0.28, 'darkwood', { c: false });
  b.cylC(-HW + T + 0.46, F1 + 1.82, -3.5, 0.2, 0.02, 'cream', { rz: PI / 2 });
  b.box(-HW + T + 0.8, F1, -3.5, 0.6, 0.05, 2.0, 'stone2', { c: false });
  b.sign(-HW + T + 0.82, F1 + 2.75, -3.5, 1.4, 1.7, 'Hon. Judge', { ry: PI / 2, sub: 'Presiding, 1846–1858', bg: '#3a2414', fg: '#d9c8a0', border: '#c9a14a' });
  court.lights.push({ x: X(-HW + T + 1.1), y: F1 + 0.6, z: -3.5, color: 0xff8a3a, i: 14, d: 12, fire: true });
  // portraits and a map of the county on the walls, sconces between the windows
  b.sign(HW - T - 0.07, F1 + 2.9, -0.1, 1.6, 1.1, 'APPOMATTOX CO.', { ry: -PI / 2, sub: 'Surveyed 1845', bg: '#d9c8a0', fg: '#3a2210', border: '#3a2210' });
  b.sign(-HW + T + 0.07, F1 + 2.8, 2.0, 1.1, 1.4, 'Gen. Grant', { ry: PI / 2, sub: 'U.S. Army', bg: '#1e2a40', fg: '#e8dcc0', border: '#c9a14a' });
  for (const [x, z, ry] of [[-HW + T + 0.1, -5.0, PI / 2], [-HW + T + 0.1, 0.8, PI / 2], [HW - T - 0.1, -4.1, -PI / 2], [HW - T - 0.1, -1.3, -PI / 2]]) {
    b.box(x, F1 + 2.3, z, 0.12, 0.3, 0.12, 'brass', { c: false });
    b.sph(x + Math.sin(ry) * 0.12, F1 + 2.6, z, 0.12, 0.2, 0.12, 'lamp');
  }
  // the clock over the courtroom doors (on the partition's north face)
  b.cylC(2.5, F1 + 3.7, PZ - 0.2, 0.62, 0.08, 'darkwood', { rx: PI / 2 });
  b.sign(2.5, F1 + 3.7, PZ - 0.25, 0.48, 0.48, 'XII', { bg: '#f4f1ea', fg: '#1a1a1a', border: '#1a1a1a', font: 'serif', ry: PI });
  // two brass chandeliers
  for (const x of [-4, 4]) {
    b.cylC(x, F2 - 0.75, -2.2, 0.04, 0.7, 'iron');
    b.cylC(x, F2 - 1.2, -2.2, 1.5, 0.07, 'brass');
    b.sph(x, F2 - 1.35, -2.2, 0.3, 0.3, 0.3, 'brass');
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      b.cylC(x + Math.cos(a) * 0.7, F2 - 1.08, -2.2 + Math.sin(a) * 0.7, 0.05, 0.16, 'cream');
      b.sph(x + Math.cos(a) * 0.7, F2 - 0.95, -2.2 + Math.sin(a) * 0.7, 0.07, 0.12, 0.07, 'lamp');
    }
    court.lights.push({ x: X(x), y: F2 - 1.5, z: -2.2, color: 0xffd08a, i: 30, d: 16 });
  }
  // a barricade the defenders threw up by the back door: a pew on its side and two crates
  b.box(-6.2, F1, -5.6, 0.9, 0.9, 0.9, 'crate', { ry: 0.3 });
  b.box(-5.4, F1, -6.4, 0.8, 0.7, 0.8, 'crate', { ry: -0.2 });
  b.boxC(-6.9, F1 + 0.45, -4.9, 2.6, 0.9, 0.42, 'pew', { c: true, rx: 0.0, ry: 0.15 });

  // ------------------------------------------------------------------ the hall (ground floor, south of PZ)
  // a chequered floor of stone tiles
  for (let ix = 0; ix < 15; ix++) for (let iz = 0; iz < 4; iz++) {
    const x = -9.35 + ix * 1.0, z = 4.15 + iz * 1.0;
    if (x > 5.2) continue;
    b.box(x + 0.5, F1 + 0.002, z + 0.5, 0.99, 0.012, 0.99, (ix + iz) % 2 ? 'tile1' : 'tile2', { c: false });
  }
  // a hanging lantern
  b.cylC(1.5, F2 - 0.6, 6.2, 0.03, 0.9, 'iron');
  b.cylC(1.5, F2 - 1.2, 6.2, 0.4, 0.5, 'glass');
  b.sph(1.5, F2 - 1.2, 6.2, 0.18, 0.3, 0.18, 'lamp');
  b.cone(1.5, F2 - 0.98, 6.2, 0.5, 0.25, 'iron');
  court.lights.push({ x: X(1.5), y: F2 - 1.4, z: 6.2, color: 0xffcf80, i: 18, d: 13 });
  // a bench under the window, coat hooks, a notice board on the clerk's wall
  b.box(-5.8, F1, 7.4, 2.0, 0.45, 0.45, 'pew');
  b.box(-5.8, F1 + 0.45, 7.62, 2.0, 0.5, 0.05, 'pew', { c: false });
  seat(-6.3, F1 + 0.45, 7.4, yawFor(0, -1)); seat(-5.3, F1 + 0.45, 7.4, yawFor(0, -1));
  b.box(-9.6, F1 + 1.8, 7.25, 0.05, 0.1, 1.0, 'darkwood', { c: false });
  for (let k = 0; k < 3; k++) b.cylC(-9.55, F1 + 1.75, 6.9 + k * 0.35, 0.04, 0.16, 'brass', { rz: PI / 2 });
  b.boxC(-9.55, F1 + 1.4, 7.25, 0.12, 0.8, 0.45, 'navy', { rz: 0.05 });
  b.sign(5.5 - 0.21, F1 + 2.1, 4.15, 0.95, 1.3, 'NOTICE', { ry: -PI / 2, sub: 'All able-bodied men to the court house. Hold until relieved. — Col. Tremaine', bg: '#e8e0c8', fg: '#2a1a0c', border: '#7a5a2a' });
  // the defenders' stores: crates of cartridges, kegs of powder, a stand of muskets
  for (const [x, z, s, ry] of [[-2.6, 7.25, 0.9, 0.1], [-3.5, 7.3, 0.8, -0.2], [-3.0, 7.25, 0.6, 0.5]]) b.box(x, F1 + (s === 0.6 ? 0.85 : 0), z, s, s, s, 'crate', { ry, c: s !== 0.6 });
  for (const [x, z] of [[4.4, 7.2], [4.9, 6.6]]) {
    b.cyl(x, F1, z, 0.7, 0.85, 'barrel', { c: true });
    b.cylC(x, F1 + 0.86, z, 0.6, 0.02, 'black');
  }
  b.sign(4.4, F1 + 0.5, 7.56, 0.5, 0.3, 'POWDER', { bg: '#2a1a0c', fg: '#e0c070', border: '#2a1a0c', font: 'serif' });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI * 2;
    b.boxC(-1.7 + Math.cos(a) * 0.18, F1 + 0.75, 7.3 + Math.sin(a) * 0.18, 0.05, 1.55, 0.05, 'darkwood', { c: false, rx: Math.sin(a) * 0.12, rz: -Math.cos(a) * 0.12 });
  }
  b.col(-1.7, F1, 7.3, 0.5, 1.5, 0.5);

  // ---- the clerk's office: where the recruiting officer sits (change class here between waves)
  b.box(8.2, F1, 5.8, 0.9, 0.85, 2.0, 'wood');
  b.box(8.2, F1 + 0.85, 5.8, 1.05, 0.05, 2.15, 'felt', { c: false });
  b.box(8.15, F1 + 0.9, 5.2, 0.4, 0.02, 0.3, 'paper', { c: false, ry: 0.3 });
  b.box(8.25, F1 + 0.9, 6.3, 0.25, 0.12, 0.35, 'book2', { c: false });
  b.box(9.2, F1, 5.8, 0.5, 0.45, 0.5, 'leather', { c: false });
  b.box(9.48, F1 + 0.45, 5.8, 0.06, 0.65, 0.5, 'leather', { c: false });
  court.officer = { team: 0, x: X(9.15), y: F1, z: 5.8, yaw: yawFor(-1, 0) };
  // ledgers and pigeonholes along the walls, a safe in the corner
  for (const z of [3.9]) {
    b.box(7.75, F1, z + 0.15, 3.9, 2.6, 0.4, 'darkwood');
    for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) b.box(6.0 + k * 0.26 + rnd() * 0.04, F1 + 0.25 + r * 0.6, z + 0.37, 0.18, 0.32 + rnd() * 0.12, 0.05, `book${1 + ((k + r) % 4)}`, { c: false });
  }
  b.box(9.4, F1, 7.4, 0.7, 0.95, 0.7, 'iron');
  b.cylC(9.4, F1 + 0.55, 7.04, 0.18, 0.04, 'brass', { rx: PI / 2 });
  b.sign(HW - T - 0.07, F1 + 2.6, 4.6, 1.0, 0.8, 'ENLIST', { ry: -PI / 2, sub: 'Change your class here', bg: '#1e3577', fg: '#f2c94c', border: '#c9a14a' });

  // ------------------------------------------------------------------ upstairs
  // the upper hall: wounded on cots, more stores, a lantern
  for (const [x, z] of [[3.2, 5.9], [6.2, 5.9]]) {
    b.box(x, F2, z, 2.0, 0.42, 0.8, 'cot', { c: false });
    b.col(x, F2, z, 2.0, 0.42, 0.8);
    b.box(x - 0.75, F2 + 0.42, z, 0.4, 0.1, 0.6, 'cloth', { c: false });
    b.boxC(x + 0.2, F2 + 0.48, z, 1.3, 0.1, 0.85, 'blanket', { c: false });
    seat(x, F2 + 0.42, z, yawFor(0, -1));
  }
  b.box(8.6, F2, 4.4, 0.9, 0.9, 0.9, 'crate', { ry: 0.2 });
  b.box(8.6, F2 + 0.9, 4.4, 0.7, 0.5, 0.7, 'crate', { ry: -0.3, c: false });
  b.cylC(-0.8, EAVE - 0.6, 6.4, 0.03, 0.6, 'iron');
  b.sph(-0.8, EAVE - 1.0, 6.4, 0.18, 0.3, 0.18, 'lamp');
  // the judge's chambers (west): a desk, his chair, bookshelves, a rug, a hearth on the chimney, a sofa
  b.box(-4.5, F2, -3.6, 4.5, 0.012, 3.4, 'rug', { c: false });
  b.box(-4.5, F2, -5.0, 2.2, 0.78, 1.0, 'darkwood');
  b.box(-4.5, F2 + 0.78, -5.0, 2.3, 0.04, 1.1, 'felt', { c: false });
  b.box(-4.9, F2 + 0.82, -5.0, 0.4, 0.06, 0.3, 'book3', { c: false, ry: 0.4 });
  b.cylC(-4.0, F2 + 0.86, -5.15, 0.06, 0.08, 'black');
  b.box(-4.5, F2, -5.9, 0.6, 0.5, 0.6, 'leather', { c: false });
  b.box(-4.5, F2 + 0.5, -6.2, 0.62, 0.8, 0.1, 'leather', { c: false });
  seat(-4.5, F2 + 0.5, -5.9, yawFor(0, 1));
  for (let k = 0; k < 2; k++) {
    const x0 = k ? -1.7 : -5.75;
    b.box(x0, F2, -HD + T + 0.25, 2.0, 3.0, 0.45, 'darkwood');
    for (let r = 0; r < 5; r++) for (let n = 0; n < 8; n++) b.box(x0 - 0.85 + n * 0.24, F2 + 0.15 + r * 0.58, -HD + T + 0.5, 0.17, 0.3 + rnd() * 0.15, 0.06, `book${1 + ((n + r + k) % 4)}`, { c: false });
  }
  b.box(-HW + T + 0.35, F2, -3.5, 0.6, 1.3, 1.9, 'stone');
  b.box(-HW + T + 0.67, F2 + 0.05, -3.5, 0.06, 0.4, 0.7, 'fire', { c: false });
  b.box(-HW + T + 0.5, F2 + 1.3, -3.5, 0.9, 0.1, 2.2, 'darkwood', { c: false });
  b.box(-6.4, F2, 0.6, 2.4, 0.45, 0.9, 'leather');
  b.box(-6.4, F2 + 0.45, 1.0, 2.4, 0.5, 0.2, 'leather', { c: false });
  seat(-6.9, F2 + 0.45, 0.5, yawFor(0, -1)); seat(-5.9, F2 + 0.45, 0.5, yawFor(0, -1));
  b.sign(-HW + T + 0.07, F2 + 2.2, -1.9, 1.1, 1.3, 'Lady Justice', { ry: PI / 2, sub: 'Oil on canvas', bg: '#2a1a10', fg: '#e0d0a8', border: '#c9a14a' });
  // the jury room (east): a long table and twelve chairs, a water pitcher, a rack of spare muskets
  b.box(5.4, F2, -3.0, 1.4, 0.8, 5.6, 'darkwood');
  b.box(5.4, F2 + 0.8, -3.0, 1.5, 0.04, 5.7, 'wood', { c: false });
  b.cyl(5.4, F2 + 0.84, -3.0, 0.18, 0.3, 'cream');
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    const z = -5.4 + k * 0.95, x = 5.4 + s * 1.05;
    b.box(x, F2, z, 0.46, 0.45, 0.46, 'wood', { c: false });
    b.box(x + s * 0.22, F2 + 0.45, z, 0.05, 0.6, 0.44, 'wood', { c: false });
    seat(x, F2 + 0.45, z, yawFor(-s, 0));
  }
  b.box(9.5, F2, -1.2, 0.3, 1.8, 2.4, 'darkwood');
  for (let k = 0; k < 6; k++) b.boxC(9.3, F2 + 1.0, -2.2 + k * 0.4, 0.06, 1.75, 0.06, 'darkwood', { rz: -0.12 });
  b.sign(1.0 + 0.21, F2 + 2.2, -2.6, 1.6, 0.9, 'JURY ROOM', { ry: PI / 2, sub: 'Twelve good men', bg: '#2a170c', fg: '#e9c66b' });

  // ------------------------------------------------------------------ the yard
  // a brick walk from the portico steps to the front gate, and round to the back door
  b.box(0, -0.0, 18.4, 3.0, 0.035, 9.2, 'brickpath', { c: false });
  b.box(-7, 0, -11.5, 1.8, 0.035, 7, 'brickpath', { c: false });
  for (let i = 1; i <= 2; i++) b.box(-7, 0, -HD - 0.3 * i + 0.15, 2.0, F1 - i * 0.15, 0.3, 'stone');
  // the white picket fence round the yard, with gates front, back and on both sides
  const picket = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    b.col(mx, 0, mz, L, 1.15, 0.2, { ry, ns: true });
    for (const y of [0.35, 0.85]) b.box(mx, y, mz, L, 0.07, 0.05, 'whitepaint', { c: false, ry });
    const n = Math.round(L / 0.19);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      b.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t + 0.035, 0.08, 1.05 + (k % 2) * 0.05, 0.025, 'whitepaint', { c: false, ry });
    }
    b.box(x0, 0, z0, 0.13, 1.25, 0.13, 'whitepaint', { c: false });
    b.box(x1, 0, z1, 0.13, 1.25, 0.13, 'whitepaint', { c: false });
  };
  const YX = 24, YZ0 = -22, YZ1 = 22;
  const run = (pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.4));
      for (let k = 0; k < n; k++) picket(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, ax + ((bx - ax) * (k + 1)) / n, az + ((bz - az) * (k + 1)) / n);
    }
  };
  run([[-2.4, YZ1], [-YX, YZ1], [-YX, 2.2]]);
  run([[-YX, -2.2], [-YX, YZ0], [-2.4, YZ0]]);
  run([[2.4, YZ0], [YX, YZ0], [YX, -2.2]]);
  run([[YX, 2.2], [YX, YZ1], [2.4, YZ1]]);
  for (const [x, z, ry] of [[-1.6, YZ1 + 0.6, 0.9], [1.6, YZ1 + 0.6, -0.9]]) b.box(x, 0, z, 1.5, 1.05, 0.05, 'whitepaint', { c: false, ry });
  // old oaks in the yard
  const oak = (x, z, s = 1, c = true) => {
    b.cyl(x, 0, z, 0.9 * s, 4.2 * s, 'bark', { c });
    for (const [dx, dy, dz, r, m] of [[0, 5.6, 0, 5.2, 'leaf2'], [1.6, 6.6, 0.8, 3.6, 'leaf'], [-1.4, 6.3, -1.1, 3.8, 'leaf2'], [0.3, 7.6, -0.4, 3.0, 'leaf']])
      b.sph(x + dx * s, dy * s, z + dz * s, r * s, r * 0.75 * s, r * s, m);
    for (const a of [0.6, 2.4, 4.2]) b.cylC(x + Math.cos(a) * 1.0 * s, 4.4 * s, z + Math.sin(a) * 1.0 * s, 0.3 * s, 2.4 * s, 'bark', { rx: Math.sin(a) * 0.6, rz: -Math.cos(a) * 0.6 });
  };
  for (const [x, z, s] of [[-16, 14, 1.1], [16.5, 13, 1.0], [-18, -12, 1.05], [17, -14, 0.95], [-13, 3.5, 0.8]]) oak(x, z, s);
  // the flagpole, the colours flying
  b.cyl(9, 0, 17, 0.2, 12, 'whitepaint', { c: true });
  b.sph(9, 12.1, 17, 0.3, 0.3, 0.3, 'gold');
  b.sign(10.4, 10.9, 17, 2.6, 1.6, '★', { bg: '#1e3577', fg: '#f2c94c', border: '#f2c94c', font: 'serif', tag: 'flag' });
  // a well with its windlass
  b.cyl(-11, 0, 16, 1.8, 0.9, 'stone', { c: true });
  b.cylC(-11, 0.88, 16, 1.4, 0.04, 'water');
  for (const s of [-1, 1]) b.box(-11 + s * 0.8, 0.9, 16, 0.14, 1.6, 0.14, 'wood', { c: false });
  b.cylC(-11, 2.1, 16, 0.18, 1.6, 'darkwood', { rz: PI / 2 });
  b.boxC(-11, 2.75, 16 - 0.45, 2.2, 0.08, 1.1, 'darkwood', { rx: 0.55 });
  b.boxC(-11, 2.75, 16 + 0.45, 2.2, 0.08, 1.1, 'darkwood', { rx: -0.55 });
  // two old guns in the yard, either side of the walk, with pyramids of ball (they don't fire)
  for (const s of [-1, 1]) {
    const x = s * 5.2, z = 18.5;
    b.box(x, 0.35, z + 0.4, 0.55, 0.5, 1.8, 'darkwood', { c: true });
    for (const w of [-1, 1]) b.cylC(x + w * 0.45, 0.62, z, 1.25, 0.12, 'darkwood', { rz: PI / 2 });
    b.cylC(x, 0.95, z - 0.2, 0.36, 2.1, 'bronze', { rx: PI / 2 + 0.12 });
    for (const [dx, dy, dz] of [[-0.18, 0.12, 0], [0.18, 0.12, 0], [0, 0.12, 0.3], [0, 0.32, 0.1]]) b.sph(x + s * 1.4 + dx, dy, z + 1.4 + dz, 0.24, 0.24, 0.24, 'iron');
  }
  // the defenders' breastworks in the yard: sandbags and an overturned wagon
  for (const [x, z, ry, L] of [[-11, 11.2, 0.3, 4.5], [11.5, 10.8, -0.25, 4.5]]) {
    b.box(x, 0, z, L, 1.05, 0.9, 'sandbag', { ry });
    for (let k = 0; k < 6; k++) b.boxC(x + Math.cos(ry) * (k - 2.5) * 0.75, 1.15, z - Math.sin(ry) * (k - 2.5) * 0.75, 0.7, 0.22, 0.45, 'sandbag', { ry: ry + (rnd() - 0.5) * 0.3 });
  }
  b.box(-15.5, 0.25, -5, 4.2, 1.5, 1.9, 'wood', { ry: 1.35 });
  for (const t of [-1.4, 1.4]) b.cylC(-15.5 + Math.sin(1.35) * t + 0.9, 1.0, -5 + Math.cos(1.35) * t, 1.3, 0.12, 'darkwood', { ry: 1.35, rx: PI / 2 });
  // hitching posts along the road
  for (const x of [-9, -5, 5, 9]) {
    b.box(x, 0, 24.2, 0.15, 1.1, 0.15, 'darkwood');
    b.box(x + 1, 1.0, 24.2, 2.1, 0.08, 0.08, 'darkwood', { c: false });
  }

  // ------------------------------------------------------------------ the village round about (solid, not entered)
  const house = (x, z, w, d, h, m, roofM, o = {}) => {
    b.box(x, 0, z, w, h, d, m);
    const rh = Math.min(w, d) * 0.32;
    const along = w >= d;
    const half = (along ? d : w) / 2;
    const a2 = Math.atan2(rh, half + 0.3), sl2 = Math.hypot(rh, half + 0.3);
    for (const s of [-1, 1]) {
      if (along) b.boxC(x, h + rh / 2, z + s * (half + 0.3) / 2, w + 0.6, 0.15, sl2 + 0.3, roofM, { rx: s * a2 });
      else b.boxC(x + s * (half + 0.3) / 2, h + rh / 2, z, sl2 + 0.3, 0.15, d + 0.6, roofM, { rz: -s * a2 });
    }
    for (let k = 0; k < 5; k++) {
      const y = h + (k * rh) / 5, f = 1 - (k + 0.5) / 5;
      if (along) for (const s of [-1, 1]) b.box(x + s * (w / 2 - 0.1), y, z, 0.2, rh / 5 + 0.01, d * f, m, { c: false });
      else for (const s of [-1, 1]) b.box(x, y, z + s * (d / 2 - 0.1), w * f, rh / 5 + 0.01, 0.2, m, { c: false });
    }
    // windows on the long faces, two storeys if it is tall, and chimneys at the ends
    const floors = h > 5 ? 2 : 1;
    for (const s of [-1, 1]) for (let f = 0; f < floors; f++) {
      const y = 1.1 + f * 3.1;
      const n = Math.floor((along ? w : d) / 2.6);
      for (let k = 0; k < n; k++) {
        const u = -((along ? w : d) / 2) + (k + 0.5) * ((along ? w : d) / n);
        if (o.door && f === 0 && k === Math.floor(n / 2) && s === 1) {
          if (along) b.box(x + u, 0, z + s * (d / 2 + 0.03), 1.2, 2.3, 0.06, 'door', { c: false });
          else b.box(x + s * (w / 2 + 0.03), 0, z + u, 0.06, 2.3, 1.2, 'door', { c: false });
          continue;
        }
        if (along) {
          b.box(x + u, y, z + s * (d / 2 + 0.03), 1.0, 1.5, 0.05, 'glassDark', { c: false });
          for (const q of [-1, 1]) b.box(x + u + q * 0.7, y, z + s * (d / 2 + 0.05), 0.4, 1.5, 0.04, 'shutter', { c: false });
        } else {
          b.box(x + s * (w / 2 + 0.03), y, z + u, 0.05, 1.5, 1.0, 'glassDark', { c: false });
          for (const q of [-1, 1]) b.box(x + s * (w / 2 + 0.05), y, z + u + q * 0.7, 0.04, 1.5, 0.4, 'shutter', { c: false });
        }
      }
    }
    for (const s of [-1, 1]) {
      if (along) b.box(x + s * (w / 2 - 0.6), h - 1, z, 0.9, rh + 2.2, 0.9, 'brick', { c: false });
      else b.box(x, h - 1, z + s * (d / 2 - 0.6), 0.9, rh + 2.2, 0.9, 'brick', { c: false });
    }
    if (o.porch) {
      const pz = z + d / 2 + 1.2;
      b.box(x, 0, pz, w * 0.8, 0.3, 2.4, 'plank');
      b.box(x, 2.8, pz, w * 0.8 + 0.4, 0.12, 2.6, 'darkwood', { c: false });
      for (let k = 0; k < 5; k++) b.cyl(x - w * 0.4 + 0.2 + (k * (w * 0.8 - 0.4)) / 4, 0.3, pz + 1.05, 0.18, 2.5, 'whitepaint', { c: true });
    }
    if (o.sign) b.sign(x, 3.4, z + d / 2 + 0.06, Math.min(w * 0.7, 7), 0.8, o.sign, { bg: '#2a170c', fg: '#e9c66b' });
  };
  house(-40, -2, 12, 9, 6.6, 'brick', 'slate', { porch: true, door: true, sign: 'CLOVER HILL TAVERN' });
  house(41, -8, 12, 10, 6.6, 'brick', 'slate', { porch: true, door: true });
  house(-31, -31, 8, 7, 6.2, 'brickDark', 'slate', { door: true, sign: 'COUNTY JAIL' });
  house(31, -33, 10, 7, 4.2, 'clapboard', 'shingle', { porch: true, door: true, sign: 'GENERAL STORE' });
  house(-44, 18, 7, 6, 3.8, 'clapboard', 'shingle', { door: true });
  house(45, 16, 8, 6, 3.8, 'clapboard', 'shingle', { door: true });

  // ------------------------------------------------------------------ behind the courthouse: the Union camp
  const tentAt = (x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const q of [-1, 1]) b.boxC(x + c * q * 0.7, 0.9, z - s * q * 0.7, 0.06, 2.1, 2.8, 'cloth', { ry, rz: -q * 0.62 });
    b.col(x, 0, z, 2.1, 1.6, 2.7, { ry });
    b.cyl(x + s * 1.45, 0, z + c * 1.45, 0.08, 1.9, 'wood');
  };
  for (let i = 0; i < 6; i++) tentAt(-14 + i * 5.6, -32 - (i % 2) * 4, (rnd() - 0.5) * 0.2);
  // a supply wagon, a woodpile, stacked arms and a cold campfire
  b.box(12, 0.8, -40, 4.4, 0.8, 2, 'wood');
  for (const dx of [-1.6, 1.6]) for (const dz of [-1.1, 1.1]) b.cylC(12 + dx, 0.6, -40 + dz, 1.2, 0.12, 'darkwood', { rx: PI / 2 });
  for (let k = 0; k < 5; k++) b.boxC(12 - 1.8 + k * 0.9, 2.2, -40, 0.06, 1.4, 2.1, 'wood', { rx: 0 });
  b.boxC(12, 2.8, -40, 4.2, 0.08, 2.3, 'cloth', { rz: 0.03 });
  b.col(12, 0, -40, 4.4, 2.6, 2);
  for (let k = 0; k < 9; k++) b.cylC(-22 + (k % 3) * 0.5, 0.25 + Math.floor(k / 3) * 0.42, -42, 0.42, 2.2, 'bark', { rx: PI / 2 });
  b.col(-21.5, 0, -42, 1.6, 1.3, 2.2);
  for (const [x, z] of [[-2, -40], [4, -44]]) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2;
      b.boxC(x + Math.cos(a) * 0.22, 0.75, z + Math.sin(a) * 0.22, 0.05, 1.6, 0.05, 'darkwood', { c: false, rx: Math.sin(a) * 0.14, rz: -Math.cos(a) * 0.14 });
    }
    b.col(x, 0, z, 0.6, 1.5, 0.6);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    b.sph(6 + Math.cos(a) * 0.65, 0.12, -36 + Math.sin(a) * 0.65, 0.35, 0.25, 0.3, 'stone');
  }
  b.box(6, 0, -36, 0.9, 0.05, 0.9, 'ash', { c: false });
  for (const a of [0.4, 1.9]) b.cylC(6, 0.12, -36, 0.1, 1.0, 'bark', { ry: a, rz: PI / 2 });
  // an outhouse at the end of the path
  b.box(-7, 0, -30, 1.3, 2.3, 1.3, 'clapboard');
  b.boxC(-7, 2.45, -30, 1.6, 0.1, 1.6, 'shingle', { rx: 0.15 });

  // ------------------------------------------------------------------ the stage road, and the field beyond it
  // a worm fence (zig-zag split rails) along the far side of the road, broken in places
  const worm = (x0, x1, z, gapEvery) => {
    let i = 0;
    for (let x = x0; x < x1; x += 3, i++) {
      if (i % gapEvery === gapEvery - 1) continue;
      const zz = z + (i % 2 ? 0.45 : -0.45), ry = (i % 2 ? 0.28 : -0.28);
      for (const y of [0.25, 0.55, 0.85, 1.1]) b.boxC(x + 1.5, y, zz, 3.3, 0.11, 0.13, 'rail_wood', { ry: ry + (rnd() - 0.5) * 0.05, rz: (rnd() - 0.5) * 0.05 });
      b.col(x + 1.5, 0, zz, 3.1, 1.2, 0.3, { ry, ns: true });
    }
  };
  worm(-62, 62, 34, 4);
  // fallen rails where the fence was broken through
  for (let k = 0; k < 10; k++) b.boxC(-55 + k * 12 + rnd() * 3, 0.07, 35.5 + rnd() * 2, 3.2, 0.11, 0.13, 'rail_wood', { ry: rnd() * PI });
  // dead trees, black against the sky
  const deadTree = (x, z, s) => {
    b.cyl(x, 0, z, 0.6 * s, 6 * s, 'deadwood', { c: true });
    for (let k = 0; k < 5; k++) {
      const a = rnd() * PI * 2, y = (2.6 + rnd() * 3) * s, L = (1.5 + rnd() * 2.2) * s;
      b.cylC(x + Math.cos(a) * L * 0.4, y + L * 0.3, z + Math.sin(a) * L * 0.4, 0.16 * s, L, 'deadwood', { rx: Math.sin(a) * 0.95, rz: -Math.cos(a) * 0.95 });
    }
  };
  for (const [x, z, s] of [[-48, 44, 1.1], [-12, 52, 0.9], [22, 47, 1.0], [46, 60, 1.2], [-55, 78, 1.0], [30, 88, 0.9], [-30, 92, 1.15], [8, 70, 0.8], [52, 98, 1.0], [-50, 104, 1.1]]) deadTree(x, z, s);
  // the wreck of a caisson and a burned-out wagon, a broken wheel, haystacks gone black
  b.box(18, 0.4, 57, 3.6, 0.9, 1.6, 'charred', { ry: 0.4 });
  b.box(17.0, 1.3, 57.5, 1.6, 0.7, 1.4, 'charred', { ry: 0.5, c: false });
  b.cylC(19.8, 0.55, 58.8, 1.3, 0.12, 'darkwood', { rx: PI / 2, ry: 0.4 });
  b.cylC(20.5, 0.06, 55.6, 1.3, 0.12, 'darkwood', { ry: 0.9 });
  b.box(-22, 0.2, 72, 4.2, 1.0, 1.9, 'charred', { ry: -0.6 });
  for (let k = 0; k < 4; k++) b.boxC(-22 + (k - 1.5) * 0.9, 1.7, 72 - (k - 1.5) * 0.6, 0.08, 1.2, 0.08, 'charred', { ry: -0.6, rz: (rnd() - 0.5) * 0.6 });
  for (const [x, z] of [[36, 72], [-40, 66], [-8, 84]]) {
    b.cone(x, -0.2, z, 4, 3.0, 'hayDark');
    b.col(x, 0, z, 2.4, 2.2, 2.4);
  }
  // shell craters: rings of thrown-up earth
  court.craters = [[-4, 46, 2.2], [26, 66, 2.8], [-34, 82, 2.4], [12, 90, 2.0], [40, 44, 1.8]];
  for (const [x, z, r] of court.craters) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * PI * 2 + rnd() * 0.3;
      b.sph(x + Math.cos(a) * r, 0.05, z + Math.sin(a) * r, 1.3, 0.45, 0.9, 'earth', { ry: -a });
    }
  }
  // a scarecrow keeping watch over nothing
  b.cyl(28, 0, 80, 0.14, 2.6, 'wood', { c: true });
  b.boxC(28, 2.1, 80, 1.8, 0.1, 0.1, 'wood');
  b.boxC(28, 1.8, 80, 0.6, 0.9, 0.35, 'cloth2');
  b.sph(28, 2.55, 80, 0.38, 0.42, 0.38, 'burlap');
  b.cone(28, 2.7, 80, 0.9, 0.5, 'hay');

  // ---- the cemetery, its graves torn open from below
  const CX0 = -44, CX1 = -24, CZ0 = 44, CZ1 = 62;
  const iron = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    b.col((x0 + x1) / 2, 0, (z0 + z1) / 2, L, 1.3, 0.12, { ry, ns: true });
    b.box((x0 + x1) / 2, 1.15, (z0 + z1) / 2, L, 0.05, 0.05, 'iron', { c: false, ry });
    const n = Math.round(L / 0.25);
    for (let k = 0; k <= n; k++) b.box(x0 + ((x1 - x0) * k) / n, 0, z0 + ((z1 - z0) * k) / n, 0.035, 1.3, 0.035, 'iron', { c: false });
  };
  iron(CX0, CZ0, -36, CZ0); iron(-32, CZ0, CX1, CZ0);
  iron(CX1, CZ0, CX1, CZ1); iron(CX1, CZ1, CX0, CZ1); iron(CX0, CZ1, CX0, CZ0);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    const x = CX0 + 3 + k * 4.6 + (rnd() - 0.5), z = CZ0 + 3 + i * 4.2 + (rnd() - 0.5);
    const kind = rnd();
    const tilt = (rnd() - 0.5) * 0.35;
    if (kind < 0.45) {
      b.boxC(x, 0.55, z - 0.9, 0.7, 1.1, 0.16, rnd() < 0.5 ? 'tomb' : 'stone2', { rx: tilt, rz: (rnd() - 0.5) * 0.2 });
      b.sph(x, 1.1, z - 0.9, 0.7, 0.4, 0.16, 'tomb');
    } else if (kind < 0.75) {
      b.boxC(x, 0.75, z - 0.9, 0.12, 1.5, 0.12, 'deadwood', { rx: tilt });
      b.boxC(x, 1.1, z - 0.9, 0.7, 0.12, 0.12, 'deadwood', { rx: tilt });
    } else {
      b.box(x, 0, z - 0.9, 0.9, 1.6, 0.4, 'tomb');
      b.cone(x, 1.6, z - 0.9, 0.5, 0.6, 'tomb');
    }
    // the grave before it: a heap of earth thrown out, and the dark hole something climbed out of
    if (rnd() < 0.7) {
      b.sph(x + 0.9, 0.1, z + 0.2, 0.9, 0.5, 1.6, 'earth');
      b.box(x, 0, z + 0.2, 0.85, 0.02, 1.8, 'void', { c: false });
      court.graves.push({ x: X(x), z: z + 0.2 });
    } else b.box(x, 0, z + 0.2, 0.9, 0.18, 1.9, 'earth', { c: false });
  }

  // ---- the Corruption: a fissure torn in the earth at the far end of the field, glowing violet, ringed with black spires
  const FZ = 96;
  court.fissure = { x: X(0), y: 0.1, z: FZ };
  b.cyl(0, -0.15, FZ, 22, 0.18, 'runeVoid', { c: false });
  for (let k = 0; k < 13; k++) {
    const x = -13 + k * 2.15 + (rnd() - 0.5) * 0.8, z = FZ + Math.sin(k * 1.3) * 1.6 + (rnd() - 0.5);
    b.box(x, 0.0, z, 2.6, 0.05, 0.35 + rnd() * 0.5, 'corrupt', { c: false, ry: (rnd() - 0.5) * 0.9 });
    // slabs of earth heaved up along its lips
    for (const s of [-1, 1]) b.boxC(x + (rnd() - 0.5), 0.25, z + s * (0.9 + rnd() * 0.6), 1.6 + rnd(), 0.4, 1.1, 'earth', { rx: s * (0.35 + rnd() * 0.4), ry: (rnd() - 0.5) * 0.6 });
    if (k % 3 === 1) court.mist.push({ x: X(x), z });
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + 0.3, r = 10 + rnd() * 2;
    const x = Math.cos(a) * r, z = FZ + Math.sin(a) * r * 0.7;
    const h = 4 + rnd() * 4;
    b.cone(x, -0.3, z, 1.3 + rnd() * 0.6, h, 'obsidian', { rx: (rnd() - 0.5) * 0.3, rz: (rnd() - 0.5) * 0.3 });
    b.col(x, 0, z, 0.9, h * 0.8, 0.9);
    b.sph(x, h * 0.6, z, 0.25, 0.25, 0.25, 'corrupt');
  }
  court.lights.push({ x: X(0), y: 1.6, z: FZ, color: 0x9a3aff, i: 40, d: 40, pulse: true });

  // ------------------------------------------------------------------ the bounds, and the woods all round
  const B = court.bounds;
  b.col(B.x0 - 1, -5, (B.z0 + B.z1) / 2, 2, 40, B.z1 - B.z0 + 4);
  b.col(B.x1 + 1, -5, (B.z0 + B.z1) / 2, 2, 40, B.z1 - B.z0 + 4);
  b.col(0, -5, B.z0 - 1, B.x1 - B.x0 + 4, 40, 2);
  b.col(0, -5, B.z1 + 1, B.x1 - B.x0 + 4, 40, 2);
  const pine = (x, z, s) => {
    b.cyl(x, 0, z, 0.5 * s, 2 * s, 'bark', { c: false });
    b.cone(x, 1.2 * s, z, 4 * s, 6 * s, 'pine');
    b.cone(x, 4 * s, z, 2.8 * s, 4.5 * s, 'pine2');
  };
  for (let i = 0; i < 70; i++) {
    const t = i / 70;
    const side = i % 4;
    let x, z;
    if (side === 0) { x = B.x0 - 3 - rnd() * 14; z = B.z0 + t * (B.z1 - B.z0); }
    else if (side === 1) { x = B.x1 + 3 + rnd() * 14; z = B.z0 + t * (B.z1 - B.z0); }
    else if (side === 2) { x = B.x0 + t * (B.x1 - B.x0); z = B.z1 + 2 + rnd() * 14; }
    else { x = B.x0 + t * (B.x1 - B.x0); z = B.z0 - 3 - rnd() * 12; }
    if (side === 2 && rnd() < 0.5) deadTree(x, z, 1 + rnd() * 0.4);
    else pine(x, z, 0.9 + rnd() * 0.6);
  }
  // distant hills, decor
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    b.sph(Math.cos(a) * 190, -14, 30 + Math.sin(a) * 190, 150, 40 + (i % 3) * 12, 110, 'hillDusk', { ry: -a });
  }

  // ------------------------------------------------------------------ where things stand
  // the garrison: the courtroom's cross aisle and the hall
  for (let i = 0; i < 16; i++) {
    const row = Math.floor(i / 8), k = i % 8;
    court.spawns.push(row === 0
      ? { x: X(-7.8 + k * 2.2), y: F1, z: 2.4, yaw: yawFor(0, -1) }
      : { x: X(-0.6 + (k % 4) * 1.3), y: F1, z: 5.9 + Math.floor(k / 4) * 1.0, yaw: yawFor(0, 1) });
  }
  // the corrupted rise out of the fissure; out of the graves from wave 3; from the woods on the flanks from wave 5;
  // and from behind the courthouse from wave 8
  for (let k = 0; k < 14; k++) court.zspawns.push({ x: X(-13 + k * 2), z: FZ - 3 - (k % 3) * 1.5, from: 1 });
  for (const g of court.graves) court.zspawns.push({ x: g.x, z: g.z + 1.6, from: 3 });
  for (let k = 0; k < 6; k++) {
    court.zspawns.push({ x: X(B.x0 + 3), z: 42 + k * 10, from: 5 });
    court.zspawns.push({ x: X(B.x1 - 3), z: 42 + k * 10, from: 5 });
  }
  for (let k = 0; k < 6; k++) court.zspawns.push({ x: X(-30 + k * 12), z: B.z0 + 3, from: 8 });
  // where the garrison's bots take post: inside the windows and doors, upstairs, and on the balcony
  for (const [x, y, z] of [
    [-7.5, F1, 7.0], [-4.5, F1, 6.7], [0.0, F1, 6.6], [3.2, F1, 6.9], [7.0, F1, 7.0],
    [-7.0, F1, -6.6], [-8.5, F1, -1.9], [2.8, F1, 2.5], [-3.0, F1, 2.5],
    [-4.5, F2, 7.2], [4.5, F2, 7.2], [-7.5, F2, -6.9], [7.5, F2, -6.9],
    [-5.0, F2, 11.2], [-1.5, F2, 11.2], [1.5, F2, 11.2], [5.0, F2, 11.2],
    [-3.5, F1, 11.4], [3.5, F1, 11.4],
  ]) court.defend.push({ x: X(x), y, z });
  info.courtNav = { x0: X(B.x0), x1: X(B.x1), z0: B.z0, z1: B.z1 };
}
