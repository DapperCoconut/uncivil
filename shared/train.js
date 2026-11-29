import { STATION_X, TOWN_X, NAVAL_X, PORT_X, FORT_X, MARCH_X, CONVOY_X } from './constants.js';
import { FORT } from './fortplan.js';
import { MARCH } from './marchplan.js';
import { CONVOY, CABOOSE } from './convoyplan.js';

// Train timeline (seconds within a 30s cycle). Every cycle:
//  0-8     arrive (decelerate from 40 m/s out of a tunnel)
//  8-21.5  doors open, boarding / unloading
//  21.5    doors shut, 22.5 depart (accelerate into the far tunnel)
//  30      riders in the station train appear in the field train (and vice versa)
export const TRAIN_CYCLE = 30;
export const ARRIVE_END = 8;
export const DOORS_OPEN = 8.4;
export const DOORS_CLOSE = 21.5;
export const DEPART = 22.5;
const V = 40;
const A_IN = V / ARRIVE_END; // 5
const A_OUT = V / (TRAIN_CYCLE - DEPART); // 5.333
const D_IN = (V * ARRIVE_END) / 2; // 160

export function cycleTime(t) {
  return ((t % TRAIN_CYCLE) + TRAIN_CYCLE) % TRAIN_CYCLE;
}
export function cycleIndex(t) {
  return Math.floor(t / TRAIN_CYCLE);
}

// Offset of the train along its track (x). t < 0 means "no match running": parked.
// back: it leaves by dropping back the way it came (the train that brings the soldiers up to the Convoy: it comes up
// from behind faster than the convoy runs, keeps pace alongside the caboose, then slows and falls away behind).
export function trainOffset(t, back = false) {
  if (t < 0) return 0;
  const ct = cycleTime(t);
  if (ct < ARRIVE_END) return -D_IN + V * ct - 0.5 * A_IN * ct * ct;
  if (ct < DEPART) return 0;
  const u = ct - DEPART;
  return (back ? -0.5 : 0.5) * A_OUT * u * u;
}

export function trainSpeed(t, back = false) {
  if (t < 0) return 0;
  const ct = cycleTime(t);
  if (ct < ARRIVE_END) return V - A_IN * ct;
  if (ct < DEPART) return 0;
  return (back ? -1 : 1) * A_OUT * (ct - DEPART);
}

// 0 = closed, 1 = fully open
export function doorOpenAmount(t) {
  if (t < 0) return 0;
  const ct = cycleTime(t);
  if (ct < DOORS_OPEN) return 0;
  if (ct < DOORS_OPEN + 1) return ct - DOORS_OPEN;
  if (ct < DOORS_CLOSE - 0.6) return 1;
  if (ct < DOORS_CLOSE) return (DOORS_CLOSE - ct) / 0.6;
  return 0;
}

export function secondsToDeparture(t) {
  if (t < 0) return -1;
  const ct = cycleTime(t);
  if (ct < DEPART) return DEPART - ct;
  return TRAIN_CYCLE - ct + DEPART;
}

// id -> train placement. Station trains (1,2) and field trains (3,4) swap riders each cycle.
export const TRAINS = [
  null,
  { id: 1, team: 0, kind: 'station', ox: STATION_X, oz: -8, pair: 3, platformSide: -1 },
  { id: 2, team: 1, kind: 'station', ox: STATION_X, oz: 8, pair: 4, platformSide: 1 },
  { id: 3, team: 0, kind: 'field', ox: 0, oz: -200, pair: 1, platformSide: 1 },
  { id: 4, team: 1, kind: 'field', ox: 0, oz: 200, pair: 2, platformSide: -1 },
];

// The field trains run to the depots of whichever battlefield the room is fighting on: the same depots and tracks
// (z = +-200) at each map's origin. A room's PhysEnv carries its own copy of the field trains' defs (setMap).
export const MAP_OX = { gettysburg: 0, town: TOWN_X, naval: NAVAL_X, fort: FORT_X, march: MARCH_X, convoy: CONVOY_X };
// What carries each side's soldiers to the battle (by team): the train ('rail'), a steamship ('steam': the Naval map
// is fought from the water, and at Fort Sumter the Confederates come by sea), or a train of flying golems ('golem':
// the Union is airlifted into Fort Sumter; on the March they walk, drawing the Union's coaches along the road). A side that goes by steamer boards at the port (PORT_X) instead of the
// station. All three share the train's cabins (its seats, doors and every collider a rider meets).
const RIDES = { naval: ['steam', 'steam'], fort: ['golem', 'steam'], march: ['golem', 'rail'] };
export const rideOf = (map, team) => (RIDES[map] || ['rail', 'rail'])[team];
export const steamFor = (map, team) => rideOf(map, team) === 'steam';
// Where the field trains stop on each map that doesn't use the depots at z = +-200 (by team): `oz` how far out from
// the middle (on its own side), `oy` how high its track runs. The Naval map's steamers come in to the quays at z =
// +-90; at Fort Sumter the golems fly in along the top of the gorge wall, and the steamer to the landing stage. On the
// March both sides stop just behind their camps (the golems' coaches riding low, on the road).
const FIELD_AT = {
  naval: [{ oz: 90 }, { oz: 90 }], fort: [{ oz: -FORT.land.z, oy: FORT.land.y }, { oz: FORT.steam.z }],
  march: [{ oz: MARCH.road, oy: MARCH.golemY }, { oz: MARCH.rail }],
  // the Convoy: each side's train comes up alongside its own convoy's caboose (on the outer side), its floor level
  // with the caboose's, and drops back again (`back`)
  convoy: [{ oz: CONVOY.dock.oz, oy: CONVOY.dock.oy, ox: CABOOSE.cx, back: true }, { oz: CONVOY.dock.oz, oy: CONVOY.dock.oy, ox: CABOOSE.cx, back: true }],
};
export function fieldTrainDef(id, map) {
  const def = TRAINS[id];
  if (def.kind === 'station') return steamFor(map, def.team) ? { ...def, ox: PORT_X } : def;
  const at = FIELD_AT[map] && FIELD_AT[map][def.team];
  const oz = at ? Math.sign(def.oz) * at.oz : def.oz;
  return { ...def, ox: (MAP_OX[map] ?? 0) + (at && at.ox ? at.ox : 0), oz, oy: at && at.oy ? at.oy : 0, back: !!(at && at.back) };
}

// Interior volume (train-local) that counts as "aboard".
export const RIDE_BOUNDS = { x0: -15.1, x1: 15.1, z: 1.72, y0: 0.6, y1: 4.0 };
export const CAR_CENTERS = [-8, 8];
export const TRAIN_EXTENT = { x0: -15.6, x1: 33, z: 2.2 };
