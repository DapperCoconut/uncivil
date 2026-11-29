// The Naval map: Hampton Roads, Virginia, March 1862. The USS Monitor and the CSS Virginia lie moored broadside to
// broadside in the middle of the roads, so close that planks have been thrown across between them, and the fight is
// for the ships themselves. Built with world.js's PartBuilder offset to NAVAL_X, in the 'naval' region (drawn and
// navigated as a place of its own; for the rules it is the battlefield, as Gettysburg is).
//
// Local coordinates. Open water fills |z| < 70 (WATER.quay); at either end a stone quay (Union south at z < -70,
// Confederate north at z > 70) where the steamships come in to their slips (z = -+90) and let their soldiers off.
// From each quay a long pier runs out to its own ship, and dinghies lie at the quays and at the ships' docks.
//
// Each ironclad is 60 m long and 13 m in the beam, its centre line at z = -10 (the Monitor) or +10 (the Virginia),
// with 7 m of water between them. Two decks:
//   the lower deck (floor y = 1.1): its outer side (away from the enemy) has three open doors onto little docks,
//     where the dinghies come alongside (and the pier joins at the middle one). The engine, the magazine, the bunks.
//   the gun deck (floor y = 4.4): three guns at their ports on the side facing the enemy, two boarding doors between
//     them with a plank across to the enemy's, and the ladders down at either end.
// The iron (`iron`: hull, walls, ports, roof, the lower deck's floor) can't be harmed: cannon shot stops dead on it,
// fire can't catch it and no spell harms it. Everything wooden inside (the bulkheads, the bunks, the stores, the
// planks between the ships) burns and breaks like any cover on the field.
import { NAVAL_X, PORT_X, WATER } from './constants.js';
import { mulberry32, yawFor } from './util.js';

const PI = Math.PI;
const flat = () => 0;

export const NAVAL = {
  half: 30, beam: 6.5, wall: 0.5, lower: 1.1, upper: 4.4, roof: 7.4, gap: 3.5,
  // the ships' centre lines (by team), the guns' x along them, the boarding doors' x, the lower deck's doors' x
  zc: [-10, 10], guns: [-16, 0, 16], boards: [-8, 8], doors: [-18, 0, 18],
  // the ladders between the decks: their x (the foot; they rise toward the middle), across at `stairOff` (outer half)
  stairs: [-26.6, 26.6], stairOff: -3, stairW: 1.4,
  // what each gun's ammunition rack holds, in order from the gun's trail toward its port: see shared/cannon.js
  rack: ['charge', 'chain', 'bar', 'grape'],
};

// ---------------------------------------------------------------------------------------------
// THE PORT (local coords, offset by PORT_X): the station's twin, for the Naval map. The same platforms, desks, benches
// and spawn points in the same places (so the trains' routines hold), but the tracks are slips of harbour water where
// the steamships lie, the divider a stone mole, the tunnels covered boathouses.
// ---------------------------------------------------------------------------------------------
export function buildPort(b, info) {
  const rnd = mulberry32(1861);
  // the harbour water (and the bottom of the slips, under it)
  b.box(0, -0.6, 0, 420, 0.4, 100, 'seaDeep', { c: false });
  b.box(0, -0.2, 0, 420, 0.25, 100, 'sea', { c: false });
  for (const tz of [-8, 8]) {
    // the slips' stone sides, at the platforms' edges and along the mole
    for (const e of [-1, 1]) b.box(0, -0.3, tz + e * 2.2, 260, 0.35, 0.3, 'stone', { c: false });
  }
  // the mole between the two slips: a long stone breakwater with bollards and lamps
  b.box(0, 0, 0, 150, 1.4, 1.6, 'stone');
  b.box(0, 1.4, 0, 150.4, 0.2, 1.8, 'stone2', { c: false });
  for (let x = -70; x <= 70; x += 10) {
    b.cyl(x, 1.6, 0, 0.45, 0.7, 'black', { c: false });
    if (x % 20 === 0) { b.cyl(x + 5, 1.6, 0, 0.14, 3.4, 'iron', { c: false }); b.sph(x + 5, 5.1, 0, 0.4, 0.5, 0.4, 'lamp'); }
  }
  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1;
    const pc = s * 17;
    const tc = team === 0 ? 'navy' : 'maroon';
    // the wharf (the platform), its stone kerb and the bollards along its edge
    b.box(0, 0, pc, 90, 1.1, 14.2, 'deck');
    b.box(0, 0, s * 10.1, 90, 1.12, 0.3, 'stone', { c: false });
    for (let x = -42; x <= 42; x += 6) if (Math.abs(x + 8) > 2 && Math.abs(x - 8) > 2) b.cyl(x, 1.1, s * 10.45, 0.36, 0.55, 'black', { c: false });
    // stairs at both ends down to the water stairs
    for (const ex of [-1, 1])
      for (let i = 1; i <= 4; i++) b.box(ex * (45 + i * 0.6 - 0.3), 0, pc, 0.6, 1.1 - i * 0.275, 14.2, 'stone2');
    // a timber shed roof on iron posts, as a wharf's
    for (let x = -40; x <= 40; x += 10)
      for (const dz of [12.6, 21.4]) b.cyl(x, 1.1, s * dz, 0.3, 5.4, 'darkwood', { c: true });
    b.box(0, 6.5, pc, 92, 0.3, 15, tc, { c: false });
    b.box(0, 6.35, pc, 91, 0.15, 14, 'darkwood', { c: false });
    for (let x = -44; x <= 44; x += 2) b.box(x, 6.15, s * 9.8, 1.0, 0.35, 0.06, 'canvas', { c: false });
    // the harbour office (back wall with doors into its hall)
    const wz = s * 24.4;
    for (const [a, c] of [[-60, -9], [-6, 6], [9, 60]]) b.box((a + c) / 2, 0, wz, c - a, 7.5, 0.6, 'clapboard');
    for (const x of [-7.5, 7.5]) {
      b.box(x, 4.1, wz, 3, 3.4, 0.6, 'clapboard');
      b.box(x, 0, wz, 3, 1.1, 0.62, 'plank');
    }
    b.box(0, 7.5, wz, 120, 0.4, 0.9, 'darkwood', { c: false });
    b.sign(0, 5.4, wz - s * 0.35, 14, 1.8, team === 0 ? 'UNION NAVY YARD' : 'GOSPORT NAVY YARD', {
      ry: team === 0 ? 0 : PI, sub: team === 0 ? 'Arcane Corps Packets to Hampton Roads' : 'Shadow Brigade Packets to Hampton Roads', bg: team === 0 ? '#1a2a4a' : '#3a1414',
    });
    const posters = team === 0
      ? [['JOIN THE NAVY', 'Iron hulls, iron men'], ['REMEMBER THE CUMBERLAND', 'Avenge her at Hampton Roads'], ['MIND THE GANGWAY', 'Steamers every 30 seconds']]
      : [['IRON AND SHADOW', 'The Virginia sails at dawn'], ['NO QUARTER ON THE WATER', 'Sink the cheesebox'], ['MIND THE GANGWAY', 'Steamers every 30 seconds']];
    posters.forEach(([t, sub], i) => {
      b.sign(-30 + i * 25, 3.2, wz - s * 0.33, 3.2, 4.2, t, {
        ry: team === 0 ? 0 : PI, sub, bg: team === 0 ? '#e6d8b0' : '#2a1414', fg: team === 0 ? '#1e3577' : '#d83a2a', border: team === 0 ? '#1e3577' : '#d83a2a',
      });
    });
    // sailing boards hanging from the shed (the same boards as the station's, showing the steamer)
    for (const x of [-22, 22]) {
      b.box(x - 1.5, 5.2, s * 16, 0.06, 1.3, 0.06, 'iron', { c: false });
      b.box(x + 1.5, 5.2, s * 16, 0.06, 1.3, 0.06, 'iron', { c: false });
      b.board(x, 4.6, s * 16, 4, 1.4, 'train', team, { ry: team === 0 ? PI : 0 });
      b.board(x, 4.6, s * 16 + s * 0.06, 4, 1.4, 'train', team, { ry: team === 0 ? 0 : PI });
    }
    // benches along the back wall, lamps, and the stores waiting on the wharf: coils of rope, kegs, cotton, shot
    for (const x of [-38, -28, -18, 18, 28, 38]) {
      b.box(x, 1.1, s * 23.4, 2.6, 0.5, 0.7, 'wood');
      b.box(x, 1.1, s * 23.9, 2.6, 1.2, 0.12, 'wood');
      for (const dx of [-0.8, 0, 0.8]) info.seats.push({ x: PORT_X + x + dx, y: 1.6, z: s * 23.35, yaw: yawFor(0, -s), region: 'port' });
    }
    for (const x of [-30, -10, 10, 30]) {
      b.cyl(x, 1.1, s * 13.5, 0.16, 3.4, 'iron', { c: true });
      b.sph(x, 4.75, s * 13.5, 0.4, 0.5, 0.4, 'lamp');
    }
    for (let i = 0; i < 10; i++) {
      const x = (rnd() - 0.5) * 80, z = s * (14 + rnd() * 8);
      if (Math.abs(x) < 4) continue;
      const k = rnd();
      if (k < 0.3) b.cyl(x, 1.1, z, 1.1, 0.5, 'rope', { c: true });
      else if (k < 0.6) b.cyl(x, 1.1, z, 0.8, 1.0, 'barrel', { c: true });
      else if (k < 0.8) b.box(x, 1.1, z, 1.4, 1.0, 0.9, team === 0 ? 'crate' : 'cotton', { ry: rnd() });
      else for (let j = 0; j < 4; j++) b.sph(x + (j % 2) * 0.3, 1.25 + (j > 1 ? 0.25 : 0), z + (j % 2 ? 0 : 0.3), 0.3, 0.3, 0.3, 'iron');
    }
    // the hall of the harbour office
    const h0 = s * 24.7, h1 = s * 36;
    const hc = (h0 + h1) / 2, hd = Math.abs(h1 - h0);
    b.box(0, 0, hc, 30, 1.1, hd, 'plank');
    b.box(0, 1.1, h1 + s * 0.3, 30.6, 6, 0.6, 'clapboard');
    for (const ex of [-15.3, 15.3]) b.box(ex, 1.1, hc, 0.6, 6, hd + 0.6, 'clapboard');
    b.box(0, 7.1, hc, 31, 0.4, hd + 1.2, 'darkwood', { c: false });
    for (let row = 0; row < 3; row++)
      for (const x of [-9, -3, 3, 9]) {
        const z = s * (27.5 + row * 2.6);
        b.box(x, 1.1, z, 3.6, 0.48, 0.65, 'wood');
        b.box(x, 1.1, z + s * 0.38, 3.6, 1.15, 0.1, 'wood');
        for (const dx of [-1.1, 0, 1.1]) info.seats.push({ x: PORT_X + x + dx, y: 1.58, z, yaw: yawFor(0, -s), region: 'port' });
      }
    // the purser's counter, charts and a ship's wheel on the wall
    b.box(0, 1.1, s * 35, 8, 1.2, 1.0, 'darkwood');
    b.box(0, 2.3, s * 35.45, 8, 2.0, 0.1, 'glassDark', { c: false });
    b.sign(0, 4.7, s * 35.6 - s * 0.05, 4.5, 0.8, 'PASSAGE', { ry: team === 0 ? 0 : PI });
    b.cylC(9, 3.6, s * 35.6 - s * 0.1, 1.6, 0.12, 'darkwood', { rx: PI / 2 });
    b.box(-9, 2.6, s * 35.6 - s * 0.08, 3.2, 2.0, 0.04, 'paper', { c: false });
    b.cyl(-12.5, 1.1, s * 34, 0.8, 1.2, 'iron', { c: true });
    b.cylC(-12.5, 4.0, s * 34, 0.18, 4.6, 'iron');
    b.box(-12.45, 1.4, s * 34 - s * 0.36, 0.3, 0.3, 0.05, 'fire', { c: false });
    for (const x of [-8, 8]) b.sph(x, 6.4, hc, 0.4, 0.5, 0.4, 'lamp');
    // the recruiting officer's desk (talk to him to change class), as at the station
    b.box(0, 1.1, s * 22.2, 2.4, 0.78, 0.85, 'darkwood');
    b.box(0, 1.88, s * 22.2, 2.5, 0.05, 0.95, 'felt', { c: false });
    b.box(-0.5, 1.93, s * 22.15, 0.5, 0.01, 0.36, 'paper', { c: false, ry: 0.15 });
    b.cyl(1.55, 1.1, s * 23.4, 0.07, 3.6, 'darkwood', { c: false });
    b.box(2.25, 3.75, s * 23.4, 1.3, 0.8, 0.04, tc, { c: false });
    b.col(0, 1.1, s * 23.2, 0.8, 1.85, 0.8);
    info.officers.push({ team, x: PORT_X, y: 1.1, z: s * 23.2, yaw: yawFor(0, -s), port: true });
    for (let i = 0; i < 18; i++) info.spawns.port[team].push({ x: PORT_X + (-32 + (i % 9) * 8), y: 1.1, z: s * (15 + Math.floor(i / 9) * 4), yaw: yawFor(0, -s) });
  }
  // the boathouses the steamers come and go by (riders pass through their walls, as through the tunnels)
  for (const side of [-1, 1]) {
    const xa = side * 125, cx = side * 162.5;
    b.box(cx, -0.5, 0, 75, 10, 30, 'darkwood', { nr: 1 });
    b.boxC(cx, 11.2, -8, 75.6, 0.3, 17.5, 'shingle', { rx: -0.45 });
    b.boxC(cx, 11.2, 8, 75.6, 0.3, 17.5, 'shingle', { rx: 0.45 });
    for (const tz of [-8, 8]) {
      b.box(cx, 0.05, tz, 74.5, 5.4, 4.8, 'tunnelIn', { c: false });
      b.box(xa - side * 0.25, 0, tz + 3.3, 0.6, 6.6, 1.4, 'plank', { c: false });
      b.box(xa - side * 0.25, 0, tz - 3.3, 0.6, 6.6, 1.4, 'plank', { c: false });
      b.box(xa - side * 0.25, 5.4, tz, 0.6, 1.4, 8.0, 'darkwood', { c: false });
      b.plane(xa - side * 0.08, 2.7, tz, 5.2, 5.4, 'void', { ry: side > 0 ? -PI / 2 : PI / 2 });
    }
    b.sign(xa - side * 0.6, 7.6, 0, 6, 1.0, 'BOATHOUSE', { ry: side > 0 ? -PI / 2 : PI / 2 });
  }
  // the yard walls
  for (const s of [-1, 1]) b.box(0, 0, s * 46, 260, 6, 1, 'brick');
  for (const s of [-1, 1]) for (const zs of [-1, 1]) b.box(s * 127, 0, zs * 30.5, 1, 6, 31, 'brick');
  // ships at anchor out in the harbour, beyond the yard (seen over the walls)
  for (const [x, z, k] of [[-60, 70, 0], [40, -75, 1], [110, 64, 0]]) {
    b.box(x, -0.5, z, 26, 2.6, 5, 'darkwood', { c: false });
    for (const mx of [-7, 2, 9]) b.cyl(x + mx, 2, z, 0.35, 18 - Math.abs(mx), 'darkwood', { c: false });
    if (k) b.cyl(x - 1, 2, z, 1.2, 6, 'black', { c: false });
  }
}

// ---------------------------------------------------------------------------------------------
// HAMPTON ROADS (local coords, offset by NAVAL_X)
// kit: world.js's builders ({ coverKit, cannon, stables, PartBuilder })
// ---------------------------------------------------------------------------------------------
export function buildNaval(b, info, kit) {
  const rnd = mulberry32(1862 + 3 * 8);
  const avoid = [];
  const { group, burnable } = kit.coverKit(b, info, rnd, flat, avoid);
  const N = NAVAL;
  const naval = (info.naval = {
    x: NAVAL_X, name: 'Hampton Roads',
    // the dinghies' moorings (world coords), the ladders between each ship's decks (for the bots' routes), the ships,
    // points known to be walkable (the bots' nav grid) and where the bots go to fight
    boats: [], stairs: [], ships: [], seeds: [], posts: [[], []],
  });
  const W = (x, z) => ({ x: NAVAL_X + x, z });
  const seed = (x, z, y) => naval.seeds.push({ x: NAVAL_X + x, y, z });

  // ---- the quays at either end, and the steamers' slips behind them
  for (const team of [0, 1]) {
    const s = team === 0 ? -1 : 1;
    const q0 = WATER.quay, q1 = 90 - 1.95, qc = (q0 + q1) / 2;
    b.box(0, -7.5, s * qc, 236, 8.6, q1 - q0, 'stone2');
    b.box(0, 1.08, s * qc, 236, 0.04, q1 - q0 - 0.6, 'brickpath', { c: false });
    b.box(0, -7.5, s * (q0 + 0.2), 236.4, 8.62, 0.5, 'stone', { c: false });
    // the slip: the water lies behind the quay, with the harbour wall beyond it
    b.box(0, -7.5, s * 94.5, 236, 13, 3, 'stone');
    for (let x = -110; x <= 110; x += 7) b.cyl(x, 1.1, s * (q0 + 0.6), 0.36, 0.55, 'black', { c: false });
    // a chain along the quay's edge (knee high: a soldier hops it, but nobody walks off into the water unawares),
    // open where the pier runs out and at the dinghies' landing steps
    const gaps = [[-1.7, 1.7], [-35.4, -32.6], [28.6, 31.4]].sort((p, q) => p[0] - q[0]);
    let cx0 = -117.5;
    for (const [ga, gc] of [...gaps, [117.5, 117.5]]) {
      if (ga - cx0 > 0.2) {
        b.col((cx0 + ga) / 2, 1.1, s * (q0 + 0.6), ga - cx0, 0.85, 0.12);
        b.boxC((cx0 + ga) / 2, 1.6, s * (q0 + 0.6), ga - cx0, 0.05, 0.05, 'iron');
      }
      cx0 = gc;
    }
    for (const lx of [-34, 30]) for (let i = 1; i <= 2; i++) b.box(lx, 1.1 - i * 0.35, s * (q0 - i * 0.5 + 0.25), 2.6, 0.35, 0.5, 'stone');
    for (const x of [-100, -60, -20, 20, 60, 100]) { b.cyl(x, 1.1, s * (q1 - 0.8), 0.15, 3.6, 'iron', { c: true }); b.sph(x, 4.9, s * (q1 - 0.8), 0.4, 0.5, 0.4, 'lamp'); }
    b.sign(0, 4.2, s * (q1 - 0.4), 10, 1.4, team === 0 ? 'FORT MONROE · OLD POINT COMFORT' : "SEWELL'S POINT", { ry: team === 0 ? PI : 0, bg: team === 0 ? '#1a2a4a' : '#3a1414' });
    // stores on the quay: crates, barrels, cotton bales (wooden cover, as on any field), a crane, cannon balls
    for (let i = 0; i < 16; i++) {
      const x = (rnd() < 0.5 ? -1 : 1) * (20 + rnd() * 92), z = s * (q0 + 3 + rnd() * (q1 - q0 - 8));
      if (Math.abs(x - 44) < 9 || Math.abs(x) < 26) continue;
      burnable(x, z, 1.2, () => {
        if (rnd() < 0.5) b.box(x, 1.1, z, 1.3, 1.0, 1.1, team === 0 ? 'crate' : 'cotton', { ry: rnd() });
        else for (let j = 0; j < 3; j++) b.cyl(x + j * 0.85, 1.1, z, 0.8, 1.0, 'barrel', { c: true });
      }, 1, { y0: 1.1, fh: 1.4 });
    }
    for (const cx of [-70, 80]) {
      b.cyl(cx, 1.1, s * 74, 0.6, 7, 'darkwood', { c: true });
      b.boxC(cx, 8.2, s * 72, 0.4, 0.4, 7, 'darkwood', { rx: s * 0.5 });
      b.cylC(cx, 7, s * 69.5, 0.04, 4.5, 'rope');
    }
    kit.stables(b, info, team, 44, s * 81.5, s, b.ox);
    // the boathouses the steamers come and go by (riders pass through)
    for (const side of [-1, 1]) {
      const xa = side * 125, cx = side * 162.5, tz = s * 90;
      b.box(cx, -3, tz, 75, 11, 9, 'darkwood', { nr: 1 });
      b.boxC(cx, 8.8, tz, 75.6, 0.3, 10, 'shingle');
      b.box(cx, 0.05, tz, 74.5, 5.4, 4.8, 'tunnelIn', { c: false });
      b.plane(xa - side * 0.08, 2.7, tz, 5.2, 5.4, 'void', { ry: side > 0 ? -PI / 2 : PI / 2 });
      b.box(xa - side * 0.25, 5.4, tz, 0.6, 1.4, 6.0, 'plank', { c: false });
    }
    for (let x = -100; x <= 100; x += 25) seed(x, s * 78, 1.1);
    // the quay's dinghies (any side's soldiers may take them)
    for (const x of [-34, 30]) naval.boats.push({ ...W(x, s * (q0 - 1.9)), yaw: -PI / 2 });
  }
  // the edge of the roads: an invisible wall (not across the slips, where the steamers run out to their boathouses)
  for (const sx of [-1, 1]) b.col(sx * (WATER.edge + 1), -9, 0, 2, 40, 2 * 87);

  // ---- the two ironclads
  for (const team of [0, 1]) buildShip(b, info, naval, team, { group, burnable, rnd, seed, W });

  // ---- the roads: wrecks and a far shore
  // the Cumberland, sunk by the Virginia the day before: her masts stand up out of the water, flags still flying
  for (const [mx, h] of [[-62, 22], [-50, 25], [-39, 19]]) {
    b.cyl(mx, -2, 40, 0.5, h, 'darkwood', { c: false });
    b.boxC(mx, h - 6, 40, 0.25, 0.25, 9, 'darkwood', { c: false, rz: 0.08 });
  }
  b.box(-50.5, h0(), 40, 3, 0.6, 1.8, 'ublue', { c: false });
  b.boxC(-38.6, 15, 40, 0.04, 1.2, 2.0, 'ublue', { c: false });
  // a burning frigate drifting far off (the Congress)
  b.box(80, -1.5, 44, 32, 3.2, 7, 'charred', { c: false });
  for (const mx of [-8, 4]) b.cyl(80 + mx, 1.7, 44, 0.45, 12, 'charred', { c: false });
  naval.smoke = [{ x: NAVAL_X + 80, z: 44 }, { x: NAVAL_X + 72, z: 46 }];
  // the far shores east and west (and a lighthouse on the Union side)
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) b.sph(sx * (190 + i * 6), -4, -150 + i * 60, 70, 14 + (i % 3) * 5, 50, 'grass', { c: false });
  b.cyl(108, 1.1, -82, 2.6, 16, 'whitepaint', { c: true });
  b.cyl(108, 17.1, -82, 2.2, 2.4, 'glass', { c: false });
  b.sph(108, 18.2, -82, 1.4, 1.4, 1.4, 'lamp');
  b.cone(108, 19.4, -82, 3, 2, 'black');
}
const h0 = () => 2.6;

// One ironclad: team 0 the Monitor (z = -10, the enemy to +z), team 1 the Virginia (z = +10, the enemy to -z).
// `off` measures across the ship from its centre line, positive toward the enemy.
function buildShip(b, info, naval, team, k) {
  const N = NAVAL, { group, burnable, rnd, seed, W } = k;
  const zc = N.zc[team], sIn = team === 0 ? 1 : -1;
  const Z = (off) => zc + sIn * off;
  const H = N.half, B = N.beam, T = N.wall, LF = N.lower, UF = N.upper, RF = N.roof;
  const IRON = { iron: 1 };
  // an iron box (y = its bottom), `off` across the ship, `d` its depth across
  const ib = (x, y, off, w, h, d, m = 'ironclad', o = {}) => b.box(x, y, Z(off), w, h, d, m, { ...IRON, ...o });
  const name = team === 0 ? 'U.S.S. MONITOR' : 'C.S.S. VIRGINIA';
  naval.ships.push({ team, name, x: NAVAL_X, z: zc, half: H, beam: B });

  // ---- the hull below the water, the lower deck's (iron) floor
  b.box(0, -2.8, zc, 2 * H, 2.8, 2 * B, team === 0 ? 'ironclad' : 'hullRed', { c: false });
  ib(0, -0.4, 0, 2 * H - 0.2, LF + 0.4, 2 * B - 0.2, 'deck');
  // the ends: iron to the roof
  for (const ex of [-1, 1]) b.box(ex * (H - T / 2), -0.4, zc, T, RF + 0.7, 2 * B, 'ironclad', IRON);
  // ---- the lower deck's sides: solid toward the enemy; three doors onto the docks on the outer side
  ib(0, -0.4, B - T / 2, 2 * H, UF + 0.4, T);
  const dw = 2.4, dh = 2.2;
  let x0 = -H;
  for (const dx of N.doors) {
    const a = dx - dw / 2;
    if (a > x0) ib((x0 + a) / 2, -0.4, -(B - T / 2), a - x0, UF + 0.4, T);
    ib(dx, LF + dh, -(B - T / 2), dw, UF - LF - dh, T);
    x0 = dx + dw / 2;
  }
  ib((x0 + H) / 2, -0.4, -(B - T / 2), H - x0, UF + 0.4, T);
  // ---- the gun deck: its floor (with the two ladder hatches), its sides and the roof
  const hz0 = N.stairOff - N.stairW / 2 - 0.05, hz1 = N.stairOff + N.stairW / 2 + 0.05;
  const iw = B - T; // the inside face of the sides
  const floor = (xa, xc, oa, oc) => b.box((xa + xc) / 2, UF - 0.3, Z((oa + oc) / 2), xc - xa, 0.3, oc - oa, 'deck');
  const fx = H - T, hx0 = 21.8, hx1 = 27;
  floor(-fx, fx, -iw, hz0);
  floor(-fx, fx, hz1, iw);
  floor(-fx, -hx1, hz0, hz1);
  floor(-hx0, hx0, hz0, hz1);
  floor(hx1, fx, hz0, hz1);
  // the outer side: solid, with narrow sighting slits
  ib(0, UF, -(B - T / 2), 2 * H, RF - UF, T);
  // the inner side (toward the enemy): a gun port at each gun, a boarding door between them
  const ports = N.guns.map((x) => [x, 'port']).concat(N.boards.map((x) => [x, 'door'])).sort((p, q) => p[0] - q[0]);
  const pw = 2.2, sill = UF + 0.62, ptop = UF + 1.95, dtop = UF + 2.25;
  x0 = -H;
  for (const [px, kind] of ports) {
    const a = px - pw / 2;
    if (a > x0) ib((x0 + a) / 2, UF, B - T / 2, a - x0, RF - UF, T);
    if (kind === 'port') {
      ib(px, UF, B - T / 2, pw, sill - UF, T);
      ib(px, ptop, B - T / 2, pw, RF - ptop, T);
      // the port's heavy iron shutter, swung up and open over it
      b.boxC(px, ptop + 0.15, Z(B + 0.25), pw + 0.2, 0.12, 0.9, 'rivet', { rx: sIn * 0.9 });
    } else ib(px, dtop, B - T / 2, pw, RF - dtop, T);
    x0 = px + pw / 2;
  }
  ib((x0 + H) / 2, UF, B - T / 2, H - x0, RF - UF, T);
  ib(0, RF, 0, 2 * H, 0.3, 2 * B);
  // ---- the ladders between the decks: twelve steps each, rising toward the middle of the ship
  for (const sx of N.stairs) {
    const dir = sx < 0 ? 1 : -1;
    for (let i = 1; i <= 12; i++) {
      const x = sx + dir * ((i - 1) * 0.4 + 0.2);
      b.box(x, LF, Z(N.stairOff), 0.4, i * 0.275, N.stairW, 'stair');
    }
    // a rail round the hatch on the gun deck (open at the top of the ladder)
    const xa = Math.min(sx - dir * 0.4, sx + dir * 4.8), xc = Math.max(sx - dir * 0.4, sx + dir * 4.8);
    for (const o of [hz0 - 0.06, hz1 + 0.06]) b.box((xa + xc) / 2, UF, Z(o), xc - xa, 1.0, 0.1, 'darkwood');
    b.box(sx - dir * 0.45, UF, Z(N.stairOff), 0.1, 1.0, N.stairW + 0.2, 'darkwood');
    // (world coords) the foot, the first step and the top, for the bots' routes between the decks
    naval.stairs.push({ team, foot: [NAVAL_X + sx - dir * 1.0, Z(N.stairOff)], step: [NAVAL_X + sx + dir * 0.6, Z(N.stairOff)], top: [NAVAL_X + sx + dir * 5.6, Z(N.stairOff)], f1: LF, f2: UF });
  }
  // ---- the guns: three at their ports, laid across at the enemy, each with its rack of ammunition beside it
  for (const gx of N.guns) {
    const gz = Z(iw - 3.25);
    const ry = team === 0 ? PI : 0;
    const rx = gx + 2.6;
    const racks = {};
    N.rack.forEach((kind, i) => { racks[kind] = W(rx, Z(iw - 3.25 - 1.6 + i * 1.05)); });
    // the rack: a low timber frame with four bins
    b.box(rx, UF, Z(iw - 3.25), 0.75, 0.55, 4.6, 'darkwood');
    N.rack.forEach((kind, i) => {
      const z = Z(iw - 3.25 - 1.6 + i * 1.05);
      if (kind === 'charge') for (let j = 0; j < 3; j++) b.cylC(rx - 0.15 + j * 0.15, UF + 0.72, z, 0.22, 0.5, 'canvas', { rx: PI / 2 });
      else if (kind === 'chain') {
        for (const e of [-0.22, 0.22]) b.sph(rx, UF + 0.74, z + e, 0.3, 0.3, 0.3, 'iron');
        b.boxC(rx, UF + 0.68, z, 0.05, 0.05, 0.5, 'rivet');
      } else if (kind === 'bar') {
        for (const e of [-0.2, 0.2]) b.sph(rx, UF + 0.74, z + e, 0.26, 0.26, 0.2, 'iron');
        b.cylC(rx, UF + 0.74, z, 0.08, 0.4, 'iron', { rx: PI / 2 });
      } else {
        b.cyl(rx, UF + 0.55, z, 0.42, 0.06, 'darkwood');
        for (let j = 0; j < 7; j++) b.sph(rx + Math.cos(j) * 0.12, UF + 0.68 + (j > 3 ? 0.14 : 0), z + Math.sin(j) * 0.12, 0.14, 0.14, 0.14, 'iron');
        b.cylC(rx, UF + 0.75, z, 0.05, 0.4, 'darkwood');
      }
    });
    b.sign(rx + 0.39, UF + 0.3, Z(iw - 3.25), 1.6, 0.22, 'CHARGE · CHAIN · BAR · GRAPE', { ry: PI / 2, bg: '#24160c', font: 'serif' });
    info.cannons.push({ id: info.cannons.length + 1, team, x: NAVAL_X + gx, z: gz, ry, y: UF, naval: true, racks,
      crate: racks.grape, balls: racks.charge });
    naval.posts[team].push({ x: NAVAL_X + gx - 1.5, y: UF, z: Z(iw - 5) });
  }
  // ---- the planks across to the enemy (the Monitor lays them, both crews use them): wood, and they break
  if (team === 0) for (const bx of N.boards) {
    burnable(bx, 0, 4, () => {
      b.box(bx, UF - 0.15, 0, 1.3, 0.15, 2 * N.gap + 1.2, 'plank');
      for (const e of [-0.6, 0.6]) b.cylC(bx + e, UF + 0.9, 0, 0.04, 2 * N.gap + 1, 'rope', { rx: PI / 2 });
      for (const e of [-0.6, 0.6]) for (const z of [-2.5, 0, 2.5]) b.cyl(bx + e, UF, z, 0.06, 0.95, 'darkwood', { c: false });
    }, 1, { y0: UF - 0.2, fh: 0.6, fuel: 14, kind: 'plank' });
    seed(bx, 0, UF);
  }
  // ---- the docks at the lower deck's doors (and the pier home from the middle one)
  for (const dx of N.doors) {
    b.box(dx, -0.4, Z(-(B + 1.5)), 3.4, LF + 0.4, 3.0, 'deck');
    for (const e of [-1.5, 1.5]) for (const o of [B + 0.3, B + 2.8]) b.cyl(dx + e, -3, Z(-o), 0.32, 4.6, 'darkwood', { c: false });
    seed(dx, Z(-(B + 1.5)), LF);
    if (dx !== 0) naval.boats.push({ ...W(dx, Z(-(B + 4.3))), yaw: -PI / 2 });
  }
  {
    const za = Z(-(B + 3)), zq = sIn > 0 ? -WATER.quay : WATER.quay, len = Math.abs(zq - za), zm = (za + zq) / 2;
    b.box(0, -0.4, zm, 3.2, LF + 0.4, len + 0.4, 'deck');
    for (let t = 0; t < len; t += 4.5) for (const e of [-1.5, 1.5]) b.cyl(e, -4, za + Math.sign(zq - za) * t, 0.36, 5.5, 'darkwood', { c: false });
    for (const e of [-1.55, 1.55]) b.box(e, LF, zm, 0.1, 0.9, len, 'darkwood');
    for (let t = 5; t < len; t += 10) seed(0, za + Math.sign(zq - za) * t, LF);
    for (let t = 8; t < len; t += 14) burnable(0.9, za + Math.sign(zq - za) * t, 0.6, () => b.cyl(0.9, LF, za + Math.sign(zq - za) * t, 0.75, 0.95, 'barrel', { c: true }), 1, { y0: LF, fh: 1 });
  }
  // ---- inside, the lower deck: the engine and its boiler (iron), the magazine, the bunks, the mess
  ib(8, LF, 1.5, 7, 2.6, 3.4, 'iron');
  b.cylC(8, LF + 2.6, Z(1.5), 1.1, 1.0, 'black');
  b.box(8, LF + 0.4, Z(-0.25), 1.2, 0.5, 0.08, 'fire', { c: false });
  for (const ox of [-6, -2]) burnable(ox - 10, Z(3.5), 2, () => {
    // the magazine: a timber room of powder kegs against the inner side
    b.box(ox - 10, LF, Z(3.5), 3.6, 2.4, 0.15, 'plank');
    for (let i = 0; i < 6; i++) b.cyl(ox - 11.2 + (i % 3) * 1.1, LF, Z(4.3 + Math.floor(i / 3) * 0.95), 0.75, 0.95, 'barrel', { c: true });
  }, 2, { y0: LF, fh: 2.4, fuel: 20 });
  for (let i = 0; i < 5; i++) {
    const x = -24 + i * 2.4;
    burnable(x, Z(-4.8), 1.2, () => {
      b.box(x, LF, Z(-4.8), 0.9, 0.5, 2.0, 'darkwood');
      b.box(x, LF + 0.5, Z(-4.8), 0.85, 0.12, 1.9, 'blanket', { c: false });
      b.box(x, LF + 1.5, Z(-4.8), 0.9, 0.08, 1.9, 'darkwood');
    }, 1, { y0: LF, fh: 1.6 });
  }
  for (const x of [17, 23]) burnable(x, Z(1.2), 1.6, () => {
    b.box(x, LF, Z(1.2), 3.0, 0.8, 1.0, 'wood');
    for (const e of [-0.85, 0.85]) b.box(x, LF, Z(1.2 + e), 3.0, 0.45, 0.35, 'wood');
  }, 1, { y0: LF, fh: 1.2 });
  // a wooden bulkhead across the lower deck amidships (a door in it), and crates of shot by the doors
  for (const [oa, oc] of [[-B + T, -2.2], [-0.6, B - T]]) burnable(-4, Z((oa + oc) / 2), 3, () => b.box(-4, LF, Z((oa + oc) / 2), 0.2, UF - LF - 0.3, oc - oa, 'plank'), 2, { y0: LF, fh: 2.8, fuel: 22 });
  for (const dx of [-15.2, 2.6, 20.8]) burnable(dx, Z(-4.6), 0.8, () => b.box(dx, LF, Z(-4.6), 1.0, 0.8, 1.0, 'crate', { ry: rnd() * 0.4 }), 1, { y0: LF, fh: 1 });
  for (let x = -24; x <= 24; x += 8) b.sph(x, UF - 0.65, Z(0.5), 0.3, 0.38, 0.3, 'lamp');
  // ---- the gun deck: splinter screens of timber between the gun stations, shot, the captain's flag locker
  for (const sx of [-11.5, 11.5]) burnable(sx, Z(-2.5), 2.5, () => b.box(sx, UF, Z(-3.25), 0.25, 2.0, 5.5, 'plank'), 2, { y0: UF, fh: 2.0, fuel: 18 });
  for (const sx of [-24, -5, 5, 24]) burnable(sx, Z(1), 0.8, () => b.box(sx, UF, Z(1), 1.0, 0.9, 1.2, 'crate', { ry: 0.2 }), 1, { y0: UF, fh: 1 });
  for (let x = -20; x <= 20; x += 10) b.sph(x, RF - 0.5, Z(0), 0.3, 0.38, 0.3, 'lamp');
  for (const x of [-20, -4, 4, 20]) { seed(x, Z(-2.5), LF); seed(x, Z(-1), UF); }
  naval.posts[team].push({ x: NAVAL_X - 20, y: UF, z: Z(-1) }, { x: NAVAL_X + 20, y: UF, z: Z(-1) }, { x: NAVAL_X, y: LF, z: Z(-3) }, { x: NAVAL_X - 12, y: LF, z: Z(-2) });

  // ---- outside: how each looked
  if (team === 0) {
    // the Monitor: a raft of a hull, low and flat, with her "cheesebox" turret amidships on the roof, the pilothouse
    // forward and two stubby funnels aft
    b.box(0, -0.2, zc, 2 * H + 6, 0.6, 2 * B + 1.2, 'ironclad', { c: false });
    for (const ex of [-1, 1]) b.boxC(ex * (H + 3.2), 0.1, zc, 1.0, 0.6, 2 * B + 1.2, 'ironclad', { ry: 0 });
    b.cyl(0, RF + 0.3, zc, 9, 3.4, 'ironclad', { c: false });
    b.cyl(0, RF + 3.7, zc, 9.2, 0.25, 'rivet', { c: false });
    for (let a = 0; a < 8; a++) b.cylC(Math.cos(a * PI / 4) * 4.55, RF + 2, zc + Math.sin(a * PI / 4) * 4.55, 0.18, 3.4, 'rivet');
    b.box(-16, RF + 0.3, zc, 2.6, 1.4, 2.6, 'ironclad', { c: false });
    for (const ex of [-1, 1]) b.box(-16 + ex * 1.31, RF + 1.0, zc, 0.04, 0.12, 1.6, 'glassDark', { c: false });
    for (const fz of [-1.5, 1.5]) b.box(20, RF + 0.3, zc + fz, 1.6, 2.2, 1.6, 'ironclad', { c: false });
    b.cyl(-24, RF + 0.3, zc, 0.12, 7, 'darkwood', { c: false });
    b.box(-23.2, RF + 5.4, zc, 1.8, 1.0, 0.04, 'ublue', { c: false });
    b.box(-23.2, RF + 5.0, zc, 1.8, 0.35, 0.04, 'red', { c: false });
  } else {
    // the Virginia: her casemate's sloping iron sides (the old Merrimack's hull under them), her ram at the bow, one
    // great funnel and the Confederate ensign aft
    for (const side of [-1, 1]) {
      const o = side * (B + 0.7);
      b.boxC(0, (UF + RF) / 2 + 0.6, Z(o), 2 * H - 1, 0.4, 4.6, 'ironclad', { rx: side * sIn * -0.6 });
    }
    b.box(0, -0.2, zc, 2 * H + 8, 0.7, 2 * B + 2.4, 'hullRed', { c: false });
    b.boxC(H + 5, -0.1, zc, 3.6, 0.6, 1.2, 'ironclad', { ry: 0 });
    b.box(0, RF + 0.3, zc, 2 * H - 2, 0.12, 2 * B - 3, 'rivet', { c: false });
    b.cyl(4, RF + 0.3, zc, 2.6, 7.5, 'black', { c: false });
    b.cyl(4, RF + 7.8, zc, 2.8, 0.3, 'rivet', { c: false });
    b.cyl(-26, RF + 0.3, zc, 0.12, 7, 'darkwood', { c: false });
    b.box(-25.2, RF + 5.0, zc, 1.8, 1.2, 0.04, 'red', { c: false });
    b.boxC(-25.2, RF + 5.6, zc, 2.1, 0.12, 0.05, 'navy', { rz: 0.58 });
    b.boxC(-25.2, RF + 5.6, zc, 2.1, 0.12, 0.05, 'navy', { rz: -0.58 });
  }
  b.sign(0, 1.6, Z(-(B + 0.02)), 6, 0.8, name, { ry: sIn > 0 ? PI : 0, bg: '#141414', fg: '#e8dcb8', border: '#8a7a5a' });
}
