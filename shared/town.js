// The town map: Fredericksburg, December 1862. A second battlefield, fought street by street: no open fields, only
// houses packed wall to wall and the tight alleys between them, with each side's field guns at the alleys' ends.
// Built with world.js's PartBuilder offset to TOWN_X, in the 'town' region (drawn and navigated as a place of its
// own; for the rules it is the battlefield, see regionOf). The depots, their tracks and tunnels are Gettysburg's own
// (the trains run here just the same), at z = -200 (Union, south) and +200 (Confederate, north).
//
// Local coordinates. The town fills x in [-119, 119], z in [-158, 158]; beyond it at each end lies a depot yard
// (the camp, the freight sheds, the battery at the mouth of every long alley). The long alleys run north-south, toward
// the enemy: five in the southern half (the Union's, with its guns at their southern ends) and five in the northern
// half (the Confederacy's), and the two sets don't line up: they meet, staggered, at Caroline Street across the
// middle of the town, so no gun can sweep the whole length of the town. Short cross alleys join them, staggered
// too. Barricades (some reinforced with sandbags and banked earth) and stakes stand in the alleys and along Caroline
// Street, and the guns sit in sandbagged batteries. Everything but the earth, the depots and the tunnels can be
// knocked down or burned: brick holds against real fire, clapboard doesn't.
import { TOWN_X } from './constants.js';
import { mulberry32 } from './util.js';

const PI = Math.PI;
const flat = () => 0;

export const TOWN = {
  // the town's edge (east and west), and how far north and south its houses run
  half: 119, edge: 158,
  // the long alleys: their centre lines (x) in the southern and the northern half, and their width
  south: [-90, -48, -6, 36, 78], north: [-78, -36, 6, 48, 90], wide: 4.4,
  // the cross alleys (|z| of their centre lines, before each block's stagger) and their width
  cross: [37, 75, 114], narrow: 3.4,
  // Caroline Street, across the middle: its half-width
  street: 2.7,
  // where each side's guns stand (|z|), just out of the mouth of its alleys
  gunZ: 161.5,
};

// kit: world.js's builders ({ coverKit, depots, building, cannon, tent })
export function buildTown(b, info, kit) {
  const rnd = mulberry32(1862);
  const g = flat;
  const avoid = [];
  const { clearOf, group, burnable, solid, palisade, cheval } = kit.coverKit(b, info, rnd, g, avoid);
  const T = TOWN;
  const town = (info.town = {
    x: TOWN_X, name: 'Fredericksburg',
    bounds: { x0: -T.half, x1: T.half, z0: -192, z1: 192 },
    // points known to be walkable (for the bots' nav grid), and where smoke rises from the shelled ruins (world coords)
    seeds: [], smoke: [],
  });
  const seed = (x, z, y = 0) => town.seeds.push({ x: TOWN_X + x, y, z });
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const rr = (a, c) => a + rnd() * (c - a);

  // ---- the depots at each end, as on every battlefield
  kit.depots(b, info, avoid, rnd);

  // ---- the town's edge: an invisible wall, and a brick wall along the depot yards
  // (it stops short of the tracks, where the trains run in and out of the tunnels with their riders)
  b.col(-T.half - 1, -5, 0, 2, 40, 395);
  b.col(T.half + 1, -5, 0, 2, 40, 395);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const z0 = sz * T.edge, z1 = sz * 196, zc = (z0 + z1) / 2;
    b.box(sx * (T.half - 0.2), 0, zc, 0.6, 3.6, Math.abs(z1 - z0), 'brickDark');
    b.box(sx * (T.half - 0.2), 3.6, zc, 0.8, 0.2, Math.abs(z1 - z0), 'stone2', { c: false });
  }

  // ---- houses. Each is world.js's building(), every wall panel and roof bay a piece of its own; brick walls (`hard`)
  // shrug off real fire (only ghostly fire burns them), clapboard and plaster burn.
  let bldN = 1000;
  const hardPiece = (x, z, r, fn, hp, extra) => group(x, z, r, fn, true, hp, extra);
  const softPiece = (x, z, r, fn, hp, extra) => burnable(x, z, r, fn, hp, extra);
  const WALLS = [['brick', true], ['brick', true], ['brickDark', true], ['clapboard', false], ['whitepaint', false], ['plaster', false], ['ochre', false]];
  const ROOFS = ['slate', 'shingle', 'roof', 'slate', 'darkwood'];
  const house = (x, z, w, d, doors, o = {}) => {
    const [wallM, brick] = o.wall || pick(WALLS);
    const h = o.h || rr(3.4, 5.4);
    kit.building(b, x, z, w, d, h, wallM, o.roof || pick(ROOFS), g, {
      doors, windows: true, loft: o.loft, piece: brick ? hardPiece : softPiece, bld: ++bldN,
    });
    // a chimney on the ridge (with the gable that holds it)
    // (a brick stack from the floor up, against one gable wall: it stands when the house burns round it)
    if (o.chimney !== false && w > 6) {
      const cx = x + (rnd() < 0.5 ? -1 : 1) * (w / 2 - 0.75);
      solid(cx, z, 0.8, () => b.box(cx, 0, z, 0.8, h + d * 0.5 + 1.4, 0.8, 'brickDark'), 2);
    }
  };
  // A shell the guns have already found: broken brick walls, rubble, charred beams (and smoke rising from it). Open
  // enough to get into from the alleys; `faces`: the sides that open onto one.
  const ruin = (x, z, w, d, faces) => {
    const walls = [['n', -1], ['s', 1]].map(([s, e]) => ({ s, horiz: true, at: z + e * d / 2, len: w }))
      .concat([['w', -1], ['e', 1]].map(([s, e]) => ({ s, horiz: false, at: x + e * w / 2, len: d })));
    for (const W of walls) {
      const n = Math.max(2, Math.round(W.len / 2.6));
      for (let k = 0; k < n; k++) {
        // broken through toward the alleys (somewhere along each open face), and here and there elsewhere
        const gap = faces[W.s] ? rnd() < 0.4 || k === Math.floor(n / 2) : rnd() < 0.12;
        if (gap) continue;
        const L = W.len / n, m = -W.len / 2 + (k + 0.5) * L;
        const hh = rr(0.7, 3.4);
        const px = W.horiz ? x + m : W.at, pz = W.horiz ? W.at : z + m;
        solid(px, pz, L / 2 + 0.3, () => {
          if (W.horiz) b.box(px, -0.2, pz, L + 0.3, hh, 0.35, 'brick');
          else b.box(px, -0.2, pz, 0.35, hh, L + 0.3, 'brick');
          // jagged tops
          if (rnd() < 0.6) b.box(px + (W.horiz ? rr(-L / 3, L / 3) : 0), hh - 0.25, pz + (W.horiz ? 0 : rr(-L / 3, L / 3)), 0.6, 0.45, 0.4, 'brickDark', { c: false, ry: rnd() * 0.4 });
        }, 2);
      }
    }
    // rubble heaps (knee-high: you can climb them) and fallen, burnt beams
    const heaps = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < heaps; i++) {
      const hx = x + rr(-w / 3, w / 3), hz = z + rr(-d / 3, d / 3), s = rr(1.4, 2.6);
      solid(hx, hz, s * 0.6, () => {
        b.sph(hx, 0.05, hz, s * 1.3, s * 0.55, s, rnd() < 0.5 ? 'brick' : 'stone2', { ry: rnd() * 3 });
        b.sph(hx + rr(-0.6, 0.6), 0.25, hz + rr(-0.6, 0.6), s * 0.6, s * 0.4, s * 0.6, 'brickDark', { ry: rnd() * 3 });
        b.col(hx, -0.3, hz, s * 0.9, 0.75, s * 0.7);
      }, 2);
    }
    for (let i = 0; i < 3; i++) {
      const bx = x + rr(-w / 3, w / 3), bz = z + rr(-d / 3, d / 3);
      burnable(bx, bz, 1.6, () => b.boxC(bx, 0.6, bz, 3.2, 0.25, 0.25, 'charred', { ry: rnd() * PI, rz: rr(0.2, 0.5) }));
    }
    if (rnd() < 0.7) town.smoke.push({ x: TOWN_X + x, z });
    seed(x, z, 0.1);
  };

  // A block of houses filling the rectangle [x0,x1] x [z0,z1]. faces: which of its sides open onto an alley or street
  // (n: -z, s: +z, w: -x, e: +x); doors open onto those, and sometimes through into the next house.
  const block = (x0, x1, z0, z1, faces, ruins = 0.1) => {
    const W = x1 - x0, D = z1 - z0;
    if (W < 4 || D < 4) return;
    // a narrow lane (about two and a half metres) through the middle of a wide block, from one alley to the next
    if (W > 25 && rnd() < 0.45) {
      const mid = (x0 + x1) / 2 + rr(-3, 3), hw = 1.25;
      block(x0, mid - hw, z0, z1, { ...faces, e: true }, ruins);
      block(mid + hw, x1, z0, z1, { ...faces, w: true }, ruins);
      for (let z = z0 + 2; z < z1 - 1; z += 5) seed(mid, z);
      // a few barrels and a cart wheel in it, against a wall
      if (rnd() < 0.5) {
        const cz = rr(z0 + 3, z1 - 3);
        burnable(mid - hw + 0.45, cz, 0.5, () => b.cyl(mid - hw + 0.45, 0, cz, 0.7, 0.95, 'barrel', { c: true }));
      }
      return;
    }
    // columns: two back to back, or one in a narrow block
    const cols = W > 15 ? [[x0, (x0 + x1) / 2], [(x0 + x1) / 2, x1]] : [[x0, x1]];
    // the same cuts along z for both columns, so doors through from one to the next line up
    const cuts = [z0];
    while (z1 - cuts[cuts.length - 1] > 19) cuts.push(cuts[cuts.length - 1] + rr(9, 14));
    cuts.push(z1);
    const G = 0.15; // half the gap between two houses back to back
    let prevS = null; // the door through from the row before (its offset across the house), if any
    // one wide building (a warehouse, a store) across both columns now and then
    for (let r = 0; r < cuts.length - 1; r++) {
      const za = cuts[r] + (r > 0 ? G : 0), zb = cuts[r + 1] - (r < cuts.length - 2 ? G : 0);
      const d = zb - za, zc = (za + zb) / 2;
      const atN = r === 0 && faces.n, atS = r === cuts.length - 2 && faces.s;
      // a door through to the house behind (n / s) and beside (e / w): decided once for both sides of the wall
      const throughS = r < cuts.length - 2 && rnd() < 0.4 ? rr(-1, 1) : null;
      const throughN = prevS;
      prevS = throughS;
      const wide = cols.length === 2 && rnd() < 0.18;
      const spans = wide ? [[x0, x1]] : cols;
      const throughE = spans.length === 2 && rnd() < 0.35 ? rr(-d / 2 + 1.4, d / 2 - 1.4) : null;
      spans.forEach(([xa0, xb0], ci) => {
        const xa = xa0 + (ci > 0 ? G : 0), xb = xb0 - (ci < spans.length - 1 ? G : 0);
        const w = xb - xa, xc = (xa + xb) / 2;
        const west = ci === 0 && faces.w, east = ci === spans.length - 1 && faces.e;
        const open = { n: atN, s: atS, w: west, e: east };
        if (!wide && rnd() < ruins && (west || east || atN || atS)) { ruin(xc, zc, w, d, open); return; }
        const doors = [];
        const along = (len) => rr(-len / 2 + 1.3, len / 2 - 1.3);
        if (atN) doors.push(['n', along(w), wide ? 2.6 : 1.6]);
        if (atS) doors.push(['s', along(w), wide ? 2.6 : 1.6]);
        if (west) doors.push(['w', along(d), 1.6]);
        if (east) doors.push(['e', along(d), 1.6]);
        if (throughN != null && !wide) doors.push(['n', throughN * (w / 2 - 1.4), 1.4]);
        if (throughS != null && !wide) doors.push(['s', throughS * (w / 2 - 1.4), 1.4]);
        if (throughE != null) doors.push([ci === 0 ? 'e' : 'w', throughE, 1.4]);
        // (a house with no way in at all stays shut: there are plenty of others)
        const sep = doors.filter((q, i) => doors.every((o, j) => j >= i || o[0] !== q[0] || Math.abs(o[1] - q[1]) > (o[2] + q[2]) / 2 + 0.6));
        house(xc, zc, w, d, sep, wide ? { h: rr(5, 6.2), loft: true } : {});
        if (sep.length) seed(xc, zc, 0.3);
      });
    }
  };

  // ---- the long alleys and the blocks between them, one half of the town at a time
  // (stagger: how far each block column's cross alleys are shifted, so no cross alley runs straight across the town)
  const STAGGER = [0, 3.5, -2.5, 3, -3.5, 2];
  const alleysIn = (half) => (half < 0 ? T.south : T.north);
  for (const half of [-1, 1]) {
    const xs = alleysIn(half);
    // block columns: from the town's edge to the first alley, between alleys, and on to the other edge
    const edges = [-T.half, ...xs.flatMap((x) => [x - T.wide / 2, x + T.wide / 2]), T.half];
    for (let j = 0; j < edges.length / 2; j++) {
      const xa = edges[j * 2], xb = edges[j * 2 + 1];
      const st = STAGGER[(j + (half > 0 ? 3 : 0)) % STAGGER.length];
      // rows: from Caroline Street out to the town's end, broken by the cross alleys
      const zs = [T.street, ...T.cross.flatMap((c) => [c + st - T.narrow / 2, c + st + T.narrow / 2]), T.edge];
      for (let r = 0; r < zs.length / 2; r++) {
        const za = zs[r * 2], zb = zs[r * 2 + 1];
        // in local terms for this half: the near side (toward the middle) and the far side (toward the depot)
        const z0 = half > 0 ? za : -zb, z1 = half > 0 ? zb : -za;
        const towardMid = half > 0 ? 'n' : 's', towardEnd = half > 0 ? 's' : 'n';
        const faces = { w: j > 0, e: j < edges.length / 2 - 1, [towardMid]: true, [towardEnd]: true };
        // the church and the market house: one great building each by Caroline Street, either side of the town
        if (r === 0 && ((half < 0 && j === 1) || (half > 0 && j === 4))) { landmark(xa, xb, z0, z1, half, faces); continue; }
        block(xa, xb, z0, z1, faces);
      }
    }
    // walkable points along every long alley, and along the cross alleys
    for (const x of xs) for (let z = T.street; z < T.gunZ + 2; z += 6) seed(x, half * z);
    for (const c of T.cross) for (let x = -T.half + 3; x < T.half - 2; x += 6) {
      const j = edges.findIndex((e, i) => i % 2 === 0 && x >= e && x <= edges[i + 1]);
      if (j < 0) continue;
      seed(x, half * (c + STAGGER[(j / 2 + (half > 0 ? 3 : 0)) % STAGGER.length]));
    }
  }
  for (let x = -T.half + 2; x < T.half - 1; x += 5) seed(x, 0);

  // St. George's church (with its steeple, seen from all over the town) and the market house, each a great building
  // across a block beside Caroline Street, with a small yard before it
  function landmark(xa, xb, z0, z1, half, faces) {
    const w = xb - xa - 0.6, xc = (xa + xb) / 2;
    const church = half < 0;
    // (the kerb of Caroline Street, and which way is away from it)
    const kerb = half > 0 ? z0 : z1, away = half > 0 ? 1 : -1;
    const dd = 22, bw = Math.min(w, church ? 18 : 24);
    // the church stands back from the street behind its tower; the market house right on it
    const back = church ? 4.8 : 0.3;
    const zc = kerb + away * (back + dd / 2);
    const front = away > 0 ? 'n' : 's';
    kit.building(b, xc, zc, bw, dd, church ? 7 : 5.6, church ? 'brick' : 'brickDark', 'slate', g, {
      doors: church ? [[front, -5, 2.4], [front, 5, 2.4], ['w', rr(-5, 5), 1.6], ['e', rr(-5, 5), 1.6]]
        : [[front, 0, 2.8], ['w', rr(-5, 5), 1.6], ['e', rr(-5, 5), 1.6]],
      windows: true, loft: !church, piece: hardPiece, bld: ++bldN,
    });
    if (church) {
      // St. George's steeple, before the door: a square brick tower, a white belfry and a tall spire, seen all over town
      const sz = kerb + away * 2.5;
      solid(xc, sz, 2.4, () => {
        b.box(xc, 0, sz, 4, 13, 4, 'brick');
        b.box(xc, 13, sz, 3.4, 3.2, 3.4, 'whitepaint', { c: false });
        for (const [ox, oz] of [[1.71, 0], [-1.71, 0], [0, 1.71], [0, -1.71]]) b.box(xc + ox, 13.6, sz + oz, ox ? 0.05 : 1.4, 2.0, oz ? 0.05 : 1.4, 'glassDark', { c: false });
        b.cone(xc, 16.2, sz, 3.6, 9, 'slate');
        b.box(xc, 25, sz, 0.12, 1.4, 0.12, 'gold', { c: false });
        b.box(xc, 25.8, sz, 0.9, 0.12, 0.12, 'gold', { c: false });
      }, 3);
      // the churchyard either side: old stones and a pair of trees
      for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
        const tx = xc + sx * rr(bw / 2 + 1.5, w / 2 - 1), tz = zc + rr(-dd / 2 + 2, dd / 2 - 2);
        solid(tx, tz, 0.5, () => b.box(tx, 0, tz, 0.7, rr(0.7, 1.2), 0.18, 'tomb', { ry: rr(-0.2, 0.2) }), 1);
      }
    } else {
      // the market house's cupola, and its name over the door
      solid(xc, zc, 2, () => {
        b.box(xc, 5.85 + dd * 0.35, zc, 3, 2.2, 3, 'whitepaint', { c: false });
        b.cone(xc, 8.05 + dd * 0.35, zc, 3.2, 2.4, 'verdigris');
      }, 2);
      b.sign(xc, 4.6, zc - away * (dd / 2 + 0.2), 6, 1, 'MARKET HOUSE', { ry: away > 0 ? PI : 0 });
    }
    seed(xc, zc, 0.3);
    // the yards either side of it
    const yard = (w - bw) / 2;
    if (yard > 2) for (const sx of [-1, 1]) for (const dz of [-6, 0, 6]) seed(xc + sx * (bw / 2 + yard / 2), zc + dz);
    // houses on the rest of the block, behind it
    const behind = zc + away * (dd / 2 + 0.3);
    const fz0 = away > 0 ? behind : z0, fz1 = away > 0 ? z1 : behind;
    if (fz1 - fz0 > 6) block(xa, xb, fz0, fz1, { ...faces, [front]: false });
  }

  // ---- stakes and barricades in the streets: the town has been fought over for days
  const across = (x, z, L, kind, ry = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    if (kind === 'sandbags') {
      // a sandbag wall with earth banked behind it: reinforced, it takes three balls and won't burn
      solid(x, z, L / 2 + 0.3, () => {
        b.box(x, -0.3, z, L, 1.0, 1.6, 'earth', { ry, c: false });
        for (let i = 0; i < 3; i++) b.box(x, 0.7 + i * 0.26 - 0.6, z, L - i * 0.15, 0.27, 0.9, 'sandbag', { ry, c: i === 0 });
        b.col(x, -0.3, z, L, 1.55, 1.0, { ry });
      }, 3);
    } else if (kind === 'furniture') {
      // a heap of what the houses had: a door, a table on its side, crates, a barrel, a bedstead
      burnable(x, z, L / 2 + 0.3, () => {
        b.box(x, 0, z, L, 1.5, 0.25, 'door', { ry, rx: 0.12 });
        b.box(x + c * (L / 2 - 0.5) + s * 0.6, 0, z - s * (L / 2 - 0.5) + c * 0.6, 0.9, 0.9, 0.9, 'crate', { ry: ry + 0.3 });
        b.cyl(x - c * (L / 2 - 0.5) + s * 0.6, 0, z + s * (L / 2 - 0.5) + c * 0.6, 0.75, 1.0, 'barrel', { c: true });
        b.boxC(x, 1.55, z, L * 0.8, 0.12, 0.9, 'darkwood', { ry, rx: 0.5 });
      }, 1);
    } else if (kind === 'planks') {
      burnable(x, z, L / 2 + 0.3, () => {
        b.box(x, -0.4, z, L, 2.5, 0.3, 'plank', { ry });
        for (const t of [-L / 2 + 0.4, L / 2 - 0.4]) b.boxC(x + c * t - s * 0.6, 0.9, z - s * t - c * 0.6, 0.15, 2.3, 0.15, 'darkwood', { ry, rx: -0.5 });
      }, 1);
    } else if (kind === 'gabions') {
      solid(x, z, L / 2 + 0.3, () => {
        const n = Math.max(2, Math.round(L / 1.05));
        for (let i = 0; i < n; i++) {
          const t = (i - (n - 1) / 2) * 1.05;
          b.cyl(x + c * t, -0.3, z - s * t, 1.0, 1.9, 'wicker', { c: true });
          b.cylC(x + c * t, 1.6, z - s * t, 0.9, 0.05, 'earth');
        }
      }, 2);
    } else if (kind === 'stakes') {
      burnable(x, z, L / 2 + 0.5, () => palisade(x, z, L, ry), 2);
    } else if (kind === 'cheval') {
      burnable(x, z, L / 2 + 0.5, () => cheval(x, z, L, ry), 1);
    }
    avoid.push({ x, z, r: L / 2 + 0.8 });
  };
  const KINDS = ['sandbags', 'furniture', 'planks', 'gabions', 'sandbags', 'cheval'];
  // in the long alleys: half-way across, from alternate walls, leaving a way past
  for (const half of [-1, 1]) {
    alleysIn(half).forEach((x, i) => {
      [20, 56, 95, 136].forEach((z, k) => {
        const side = (i + k) % 2 ? 1 : -1, L = 2.3;
        across(x + side * (T.wide / 2 - L / 2), half * z, L, KINDS[(i * 3 + k + (half > 0 ? 2 : 0)) % KINDS.length]);
      });
    });
  }
  // along Caroline Street, the front line: stakes and barricades, staggered from either kerb, with gaps between
  for (let x = -110; x <= 110; x += 13) {
    const side = Math.round(x / 13) % 2 ? 1 : -1;
    const kind = pick(['stakes', 'cheval', 'sandbags', 'furniture', 'gabions']);
    const L = kind === 'stakes' || kind === 'cheval' ? 3.6 : 3;
    // along the street (east-west), against one kerb, but never across the mouth of an alley
    const px = x + rr(-2, 2);
    if (alleysIn(side).some((ax) => Math.abs(ax - px) < T.wide / 2 + L / 2 + 0.8)) continue;
    across(px, side * (T.street - 0.9), L, kind, 0);
  }
  // here and there in the cross alleys: a cheval-de-frise or stakes half across
  for (const half of [-1, 1]) {
    const edges = [-T.half, ...alleysIn(half).flatMap((x) => [x - T.wide / 2, x + T.wide / 2]), T.half];
    for (const c of T.cross) for (let n = 0; n < 2; n++) {
      const x = rr(-108, 108);
      const j = edges.findIndex((e, i) => i % 2 === 0 && x > e + 2 && x < edges[i + 1] - 2);
      if (j < 0) continue;
      const L = 1.7, z = half * (c + STAGGER[(j / 2 + (half > 0 ? 3 : 0)) % STAGGER.length]) + (rnd() < 0.5 ? -1 : 1) * (T.narrow / 2 - L / 2);
      if (!clearOf(x, z, 2.5)) continue;
      across(x, z, L, rnd() < 0.5 ? 'cheval' : 'stakes', PI / 2);
    }
  }

  // ---- loose cover against the walls of the long alleys: barrels, crates, a handcart, a woodpile
  for (const half of [-1, 1]) for (const x of alleysIn(half)) for (let z = 8; z < T.edge - 4; z += rr(7, 13)) {
    const side = rnd() < 0.5 ? -1 : 1, px = x + side * (T.wide / 2 - 0.5), pz = half * z;
    if (!clearOf(px, pz, 1.4)) continue;
    const kind = rnd();
    burnable(px, pz, 0.7, () => {
      if (kind < 0.4) b.cyl(px, 0, pz, 0.75, 1.0, 'barrel', { c: true });
      else if (kind < 0.75) b.box(px, 0, pz, 0.8, 0.8, 0.9, 'crate', { ry: rr(-0.2, 0.2) });
      else for (let i = 0; i < 3; i++) b.cylC(px, 0.2 + i * 0.28, pz, 0.28, 1.6, 'wood', { rx: PI / 2 });
      if (kind >= 0.75) b.col(px, 0, pz, 0.8, 0.9, 1.6);
    });
    avoid.push({ x: px, z: pz, r: 0.8 });
  }

  // ---- the depot yards: each side's batteries at the mouths of its alleys, its camp, its freight sheds
  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1;
    const xs = alleysIn(s);
    // the batteries: a gun in the mouth of every long alley, laid up it toward the enemy, in a lunette of sandbags and
    // gabions open to the front (the alley) and the back
    for (const x of xs) {
      const z = s * T.gunZ;
      kit.cannon(b, x, z, team === 0 ? PI : 0, g, info, team);
      avoid.push({ x, z, r: 4.5 });
      for (const sx of [-1, 1]) {
        const wx = x + sx * 4.1, wz = z + s * 0.4;
        solid(wx, wz, 1.8, () => {
          b.box(wx, -0.3, wz, 1.4, 1.0, 3.6, 'earth', { c: false, ry: sx * s * 0.35 });
          for (let i = 0; i < 3; i++) b.box(wx, 0.4 + i * 0.27 - 0.3, wz, 0.9, 0.27, 3.4 - i * 0.2, 'sandbag', { ry: sx * s * 0.35, c: i === 0 });
          b.col(wx, -0.3, wz, 1.0, 1.55, 3.4, { ry: sx * s * 0.35 });
        }, 3);
        const gx = x + sx * 5.2, gz = z + s * 2.6;
        solid(gx, gz, 0.7, () => {
          b.cyl(gx, -0.3, gz, 1.0, 1.9, 'wicker', { c: true });
          b.cylC(gx, 1.6, gz, 0.9, 0.05, 'earth');
        }, 1);
      }
      // the battery's flag of the guns
      b.cyl(x + 6.4, 0, z + s * 3.6, 0.12, 5, 'wood', { c: true });
      b.sign(x + 7.2, 4.3, z + s * 3.6, 1.4, 0.9, team === 0 ? '★' : '☠', {
        bg: team === 0 ? '#1e3577' : '#6b1010', fg: team === 0 ? '#f2c94c' : '#120808', border: team === 0 ? '#f2c94c' : '#2a0d0d', font: 'serif', tag: 'flag',
        ry: team === 0 ? 0 : PI,
      });
      for (let z2 = T.edge; z2 < 187; z2 += 6) seed(x, s * z2);
    }
    // freight sheds in the yard's corners, open wide toward the platform
    for (const sx of [-1, 1]) {
      const fx = sx * 104, fz = s * 172;
      house(fx, fz, 20, 11, [[s > 0 ? 's' : 'n', 0, 3.4], [sx > 0 ? 'w' : 'e', 0, 2.4]], { wall: ['clapboard', false], roof: 'shingle', h: 4.6, chimney: false });
      avoid.push({ x: fx, z: fz, r: 13 });
      seed(fx, fz, 0.3);
    }
    // the camp: rows of tents behind the batteries, clear of the paths up from the platform and to the guns
    for (let i = 0; i < 26; i++) {
      const x = rr(-112, 112), z = s * rr(167, 183);
      if (x > -24 && x < 52) continue; // the platform's stairs and the stables
      if (xs.some((ax) => Math.abs(ax - x) < 7) || !clearOf(x, z, 2.6)) continue;
      burnable(x, z, 2, () => kit.tent(b, x, z, g, team));
      avoid.push({ x, z, r: 2.6 });
    }
    // stores stacked in the yard: crates, barrels, an ammunition wagon
    for (let i = 0; i < 16; i++) {
      const x = rr(-110, 110), z = s * rr(164, 185);
      if (x > -24 && x < 52 && Math.abs(z) > 176) continue;
      if (xs.some((ax) => Math.abs(ax - x) < 6) || !clearOf(x, z, 1.4)) continue;
      burnable(x, z, 0.9, () => (rnd() < 0.5 ? b.box(x, 0, z, 1, 1, 1, 'crate', { ry: rnd() }) : b.cyl(x, 0, z, 0.85, 1.05, 'barrel', { c: true })));
      avoid.push({ x, z, r: 1.2 });
    }
    // the town's name, on a board by the platform stairs
    const nz = s * 184.5;
    b.cyl(-22, 0, nz, 0.14, 3.2, 'darkwood', { c: true });
    b.cyl(-28, 0, nz, 0.14, 3.2, 'darkwood', { c: true });
    b.sign(-25, 2.8, nz, 6.6, 1.1, 'FREDERICKSBURG', { ry: team === 0 ? 0 : PI, sub: team === 0 ? 'Take the town, street by street' : 'Hold the town, street by street' });
    // walkable points over the yard
    for (let x = -110; x <= 110; x += 8) for (const z of [164, 176, 186]) seed(x, s * z);
  }

  // ---- beyond the edge: the rest of the town (roofs to look at, out of reach), and smoke over it
  for (const sx of [-1, 1]) for (let z = -186; z <= 186; z += rr(8, 12)) {
    const x = sx * rr(124, 132), w = rr(8, 12), d = rr(7, 10), h = rr(5, 9);
    b.box(x, 0, z, w, h, d, pick(['brick', 'brickDark', 'clapboard', 'whitepaint']), { c: false });
    const rh = d * 0.35, ang = Math.atan2(rh, d / 2), slope = Math.hypot(rh, d / 2);
    const rm = pick(ROOFS);
    b.boxC(x, h + rh / 2, z - d / 4, w + 0.6, 0.15, slope + 0.4, rm, { rx: -ang });
    b.boxC(x, h + rh / 2, z + d / 4, w + 0.6, 0.15, slope + 0.4, rm, { rx: ang });
    if (rnd() < 0.15) town.smoke.push({ x: TOWN_X + x, z });
  }
  // a second steeple over the far roofs, and the heights beyond the town (Marye's Heights, to the west)
  b.box(-150, 0, -40, 5, 16, 5, 'brick', { c: false });
  b.cone(-150, 16, -40, 4.4, 11, 'slate');
  for (let z = -260; z <= 260; z += 40) {
    b.sph(-230, -8, z, 90, 34 + (Math.abs(z) % 3) * 6, 60, 'grass', { ry: 0.2 });
    b.sph(230, -10, z + 20, 80, 26, 60, 'grass', { ry: -0.2 });
  }
}
