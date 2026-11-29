import { marchWater } from './marchplan.js';

export const TEAM_SIZE = 15;
export const MAX_PLAYERS = TEAM_SIZE * 2;
export const MATCH_SECONDS = 300;
export const INTERMISSION_SECONDS = 30;
export const FIRST_INTERMISSION_SECONDS = 30;
// Duels: a private match for up to `max` players, no bots. A challenge stands for `invite` s; the duel room waits up to
// `gather` s for everyone to arrive before its countdown (`start` s in the saloon), and shows the results for `after` s
// before sending everyone back to the public battle.
export const DUEL = { max: 6, invite: 30, reach: 3.2, gather: 20, start: 12, after: 15 };
export const TICK_RATE = 20;

export const TEAMS = [
  { id: 0, name: 'Union', short: 'USA', color: '#3d6be0' },
  { id: 1, name: 'Confederacy', short: 'CSA', color: '#c8332a' },
];

// World regions live far apart in one coordinate space.
export const STATION_X = 2000;
export const BAR_X = -2000;
// The Fallen update: the Appomattox courthouse, where the Corrupted mode is fought. For the rules it is a battlefield
// ('field': weapons work, bodies fall, works can be built); it is drawn, lit and navigated as a place of its own
// (viewRegion: 'court').
export const COURT_X = 6000;
// The town map (Fredericksburg, December 1862): a second battlefield, fought street by street through tight alleys
// with field guns at the alleys' ends. It is drawn and navigated as its own place (viewRegion: 'town'); for the rules
// it is the battlefield, just as the fields of Gettysburg are. Each battle is fought on one of MAPS, chosen by a vote
// in the saloon during the intermission.
export const TOWN_X = 9000;
// The Naval map (Hampton Roads, March 1862): the Monitor and the Virginia moored broadside to broadside, planks
// thrown across between them, in open water with a quay at either end. It is fought like any battlefield; it is drawn
// and navigated as its own place (viewRegion: 'naval'). Its soldiers don't come by train but by steamship, from the
// port (PORT_X, in the station's region: for the rules it is the station) instead of the train station.
export const NAVAL_X = 12000;
export const PORT_X = 3300;
// The Fort map (Fort Sumter, Charleston harbour, April 1861): the Union holds the fort, airlifted into it over the gorge
// wall by a train of flying golems; the Confederacy comes by steamer to the landing off the beach in front of it, where
// its wooden gunboat lies moored. The fort's masonry can't be harmed; only the three wooden gates on its sea face can.
// Drawn and navigated as its own place (viewRegion: 'fort'); for the rules it is the battlefield.
export const FORT_X = 15000;
// The March map (Sherman's March to the Sea, Georgia, November 1864): a river between two burning fortifications, the
// Confederates' great barricade of every kind of wood they could lay hands on, and the Union's laager of carts and
// wagons. The Confederacy comes by train to behind its barricade; the Union by a train of golems that walk (these
// don't fly) along the road behind its wagons. The river can be waded anywhere (it soaks your powder), and engineers
// can throw bridges across at three sites. Drawn and navigated as its own place (viewRegion: 'march').
export const MARCH_X = 18000;
// The Convoy map: two great armoured trains running side by side across the country, the Union's and the
// Confederacy's, each with a magic engineer on its engine conjuring the track ahead of it. Each side's soldiers come
// up by train to their own convoy's caboose and cross over to it. The cars (drawn at random for every battle) are
// coupled link-and-pin, a gap between each to jump; fall, and you are under the wheels. Drawn as its own place
// (viewRegion: 'convoy'); for the rules it is the battlefield. See shared/convoyplan.js.
export const CONVOY_X = 21000;
export const MAPS = {
  gettysburg: { id: 'gettysburg', name: 'Gettysburg', blurb: 'Open fields, ridges, stone walls and orchards' },
  town: { id: 'town', name: 'Fredericksburg', blurb: 'A town at war: tight alleys, guns at their ends, barricades and stakes in the streets' },
  naval: { id: 'naval', name: 'Hampton Roads', blurb: 'Two ironclads lashed together by planks: board, swim, row, and mind the water' },
  fort: { id: 'fort', name: 'Fort Sumter', blurb: 'The Union flies in by golem to hold the fort; the Confederacy storms the beach and breaks its three gates' },
  march: { id: 'march', name: 'The March', blurb: 'A river between a barricade and a laager of wagons, both of them tinder: bridge it, burn them, and bring buckets' },
  convoy: { id: 'convoy', name: 'The Convoy', blurb: 'Two armoured trains racing side by side: jump the gaps between the cars, climb to the roofs, and mind the wheels' },
};
// the x of the battlefield origin a point belongs to (the town is built about TOWN_X; Gettysburg about 0)
export const fieldOX = (x) => (x > 20000 ? CONVOY_X : x > 17000 ? MARCH_X : x > 14000 ? FORT_X : x > 11000 ? NAVAL_X : x > 8000 ? TOWN_X : 0);

export function regionOf(x) {
  if (x < -1000) return 'bar';
  if (x > 4000) return 'field';
  if (x > 1000) return 'station';
  return 'field';
}
// the place as it is drawn and walked: the courthouse is its own scene (and nav grid), though it fights like the field
export function viewRegion(x) {
  return x > 20000 ? 'convoy' : x > 17000 ? 'march' : x > 14000 ? 'fort' : x > 11000 ? 'naval' : x > 8000 ? 'town' : x > 4000 ? 'court' : x > 2900 && x <= 4000 ? 'port' : regionOf(x);
}

// The Naval map's water (in its local coordinates about NAVAL_X): open water everywhere inside the harbour but the
// quays at either end (|z| > `quay`), and the steamers' slips behind them (|z - slip| < `slipW`). The surface is at y =
// `surface`; the bed `bed` m down. A soldier in water deeper than `swim` (feet below the surface) swims: slowly, and
// he can't climb out by himself (the docks and decks are too high). Anyone in the water at all is soggy for `soggy`
// s after he is out of it (his powder won't take: no reloading, no Ignis, no loading a charge into a gun). After
// `breath` s swimming he starts to drown, `drown` blood a second, until a comrade on a boat or a deck hauls him out
// (E, within `haul` m). The edge of the harbour (`edge`: |x|) is an invisible wall.
export const WATER = {
  surface: 0, bed: -7, quay: 70, slip: 90, slipW: 2.9, edge: 118, swim: 0.9, float: 1.25, swimSpeed: 0.38,
  soggy: 25, breath: 5, drown: 18, haul: 3.2, haulY: 3.4,
};
// the water's surface under (x, z), or -Infinity where there is none
export function waterAt(x, z) {
  if (x < 11000) return -Infinity;
  // the Convoy: dry country (and nobody is ever down on it for long)
  if (x > 20000) return -Infinity;
  // the March: the river between the two sides (shallow: it can be waded anywhere)
  if (x > 17000) return marchWater(x - MARCH_X, z);
  // Fort Sumter: the harbour all round its island (the island's ground stands above it; see shared/fortplan.js)
  if (x > 14000) return Math.abs(x - FORT_X) < 260 && Math.abs(z) < 260 ? WATER.surface : -Infinity;
  const lx = x - NAVAL_X, az = Math.abs(z);
  if (Math.abs(lx) > 220) return -Infinity;
  if (az < WATER.quay || Math.abs(az - WATER.slip) < WATER.slipW) return WATER.surface;
  return -Infinity;
}
// The dinghies (rowing boats) about the ironclads and the quays: `seats` in all (the first at the oars), rowed at up
// to `speed` m/s (`back` backing water), turned at `turn` rad/s. Boarded with E within `reach` m; `r` is its radius
// against the docks, the ships and the other boats.
export const BOAT = { seats: 4, speed: 4.2, back: 2.0, turn: 1.1, accel: 2.2, reach: 2.6, r: 1.25, len: 4.2, beam: 1.5, seatY: 0.35 };

// Corrupted mode: Union soldiers (up to `players` real ones, with bots making the garrison up to `garrison`) hold the
// courthouse against waves of the corrupted. Wave n sends `count(n)` of them (no more than `alive` on the field at
// once), each with `hp(n)` blood, shuffling at `speed(n)` m/s and clawing for `claw(n)` every `clawCd` s within
// `reach` m. Between waves there are `rest` s to breathe (and change class at the courthouse's recruiting officer);
// the first wave comes `first` s after the room opens. The fallen rise again at the start of the next wave. Beat
// `waves` waves and the Juggernaut is yours. A corrupted soldier drops bandages (`drop.bandage`) or a powder horn
// (`drop.powder`) now and then; they lie `drop.life` s, and walking over one picks it up.
export const CORRUPT = {
  players: 8, garrison: 4, waves: 10, first: 20, rest: 18, alive: 26, after: 15,
  count: (n) => Math.round(6 + n * 3.2 + n * n * 0.35),
  hp: (n) => Math.round(55 + n * 9),
  speed: (n) => 1.9 + Math.min(1.3, n * 0.11),
  claw: (n) => 10 + n * 1.4,
  clawCd: 1.25, reach: 1.55,
  drop: { bandage: 0.07, powder: 0.07, life: 40, reach: 1.5, heal: 35, powder_n: 45 },
};

export const PLAYER = {
  CROUCH_H: 1.25,
  CROUCH_EYE: 1.08,
  CROUCH: 0.5, // speed factor
  R: 0.38,
  H: 1.85,
  STEP: 0.55,
  EYE: 1.6,
  WALK: 5.5,
  SPRINT: 8.5,
  JUMP: 7.0,
  G: 20,
};
