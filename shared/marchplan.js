// The plan of the March map (Sherman's March to the Sea, Georgia, November 1864): the river between the two sides,
// its banks and fords, the bridge sites, and the lines of the two fortifications. Kept apart from shared/march.js
// (which builds it) so the terrain, the water and the trains can know it without importing the builders.
//
// Local coordinates, about MARCH_X. The Union holds the south bank (z < 0) behind its laager of carts and wagons; the
// Confederacy the north bank (z > 0) behind its great sloped barricade of whatever wood it could find. Between them,
// a river running east and west: shallow enough to wade anywhere (it soaks your powder, but nobody drowns in it),
// with three bridge sites where engineers can throw a bridge across.
import { noise2, smoothstep } from './util.js';

export const MARCH = {
  // the river: its surface, its bed, how far out from its middle the bed is flat (`flat`) and where the bank tops out
  // at the level of the fields (`bank`)
  river: { surface: -0.55, bed: -1.25, flat: 5.5, bank: 10.5 },
  // the bridge sites (x of each); each bridge spans its river in `spans` lengths of timber, `deck` m up, between two
  // earth abutments that run `abut` m out from the river's middle
  bridges: [-64, 0, 64], spans: 5, deck: 0.9, abut: 8.5, abutLen: 3.6, bridgeW: 3.6,
  // the two fortifications: the Confederate barricade along z = barricade, the Union laager along z = laager; both
  // are opened by a road gap at every bridge site (`gap` m wide), and each side's guns stand behind embrasures in them
  barricade: 26, laager: -26, gap: 3.4, ends: 104,
  conGuns: [-32, 32], unionGun: 20,
  // the trains: the Confederacy's runs behind its camp at z = +rail; the Union's golem train walks along the road
  // at z = -road (its coaches set lower than a train's: `golemY`, so their floors are a step off the ground)
  rail: 55, road: 55, golemY: -0.7,
  // the edge of the field (|x|), and the walls behind the tracks (|z|)
  edge: 118, back: 61,
};

// the middle of the river at local x: it winds a little
export const riverZ = (x) => 3 * Math.sin(x * 0.021 + 0.6) + 1.2 * Math.sin(x * 0.057 - 1.3);

// The ground (local x, z): the river's bed, its banks climbing to the fields, and the fields themselves almost flat
// (a little roll to them), dead level by the tracks at either end.
export function marchGround(x, z) {
  const R = MARCH.river;
  const d = Math.abs(z - riverZ(x));
  let h = R.bed + (0 - R.bed) * smoothstep(R.flat, R.bank, d);
  if (d > R.bank) {
    const roll = noise2(x * 0.035 + 11.2, z * 0.035 - 4.4) * 0.22 + noise2(x * 0.11, z * 0.11) * 0.05;
    h += roll * smoothstep(R.bank, R.bank + 8, d) * (1 - smoothstep(42, 48, Math.abs(z)));
  }
  return h;
}

// the river's surface over (local x, z), or -Infinity where it is dry ground
export function marchWater(x, z) {
  if (Math.abs(x) > 260 || Math.abs(z - riverZ(x)) > MARCH.river.bank) return -Infinity;
  return marchGround(x, z) < MARCH.river.surface ? MARCH.river.surface : -Infinity;
}
