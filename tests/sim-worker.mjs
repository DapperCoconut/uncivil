// The simulation itself (tests/sim.mjs runs this in a worker thread and kills it if it hangs).
// Headless match simulator: runs the real server Room (bots, combat, spells, structures, trains)
// on a fake clock, so full matches take seconds instead of minutes, with no browser.
// Fake human clients join and fire every kind of message at the server, valid and junk.
//
// Run: npm run sim                    (2 full matches, random seed)
//      npm run sim -- --matches 5 --seed 123 --humans 4 --verbose
// Fails (exit 1) on: any exception thrown by the server, NaN/Infinity in a broadcast,
// a match that never starts or ends, or a match where nobody dies.
// Then a Corrupted-mode room (the Fallen update) is held for --siege-minutes (default 6) game-minutes: it fails if the
// waves never advance, no corrupted rise or fall, or anything above goes wrong there.
import { writeSync } from 'node:fs';
import { workerData } from 'node:worker_threads';
import { MATCH_SECONDS, INTERMISSION_SECONDS, FIRST_INTERMISSION_SECONDS, TICK_RATE } from '../shared/constants.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const MATCHES = Number(arg('matches', 2));
const HUMANS = Number(arg('humans', 3));
const SEED = Number(arg('seed', Math.floor(Math.random() * 1e9)));
const VERBOSE = process.argv.includes('--verbose');
const SIEGE_MIN = Number(arg('siege-minutes', 6));
const PROGRESS = VERBOSE || process.argv.includes('--progress');

// ---- deterministic randomness and a fake clock
let s = SEED >>> 0;
Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let clock = 1_700_000_000_000;
Date.now = () => clock;
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = () => 0; // the Room's own timer: we drive tick() ourselves
// output and progress go straight to the fd / shared memory, so they survive the watchdog killing us
const log = (...a) => writeSync(1, a.join(' ') + '\n');
const shared = workerData?.progress ? new Int32Array(workerData.progress) : new Int32Array(2);
const crumb = workerData?.crumb ? new Uint8Array(workerData.crumb) : new Uint8Array(512);
const enc = new TextEncoder();
const leaveCrumb = (str) => { crumb.fill(0); enc.encodeInto(str.slice(0, 500), crumb); };
if (!VERBOSE) console.log = () => {};

const { Room } = await import('../server/room.js');
const { CLASSES, SPELLS, SABRE, SPELLBOOK, MUSKET } = await import('../shared/combat.js');
const { STRUCTS } = await import('../shared/structures.js');
const CANNON_FNS = await import('../shared/cannon.js');

const problems = [];
const problem = (msg) => { if (problems.length < 30) problems.push(msg); };

// ---- a fake websocket that inspects everything the server sends
class FakeWS {
  constructor(name) { this.name = name; this.readyState = 1; this.count = 0; this.types = {}; this.last = {}; }
  send(str) {
    this.count++;
    if (/\bNaN\b|\bInfinity\b|null,null/.test(str) && !this.nanReported) {
      this.nanReported = true;
      problem(`NaN/Infinity/null in a broadcast to ${this.name}: ${str.slice(0, 300)}`);
    }
    const m = JSON.parse(str);
    this.types[m.t] = (this.types[m.t] || 0) + 1;
    this.last[m.t] = m;
  }
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const JUNK = [null, undefined, 'x', -1, 1e9, NaN, {}, [], [[1, 2, 3]], true];

// ---- what a fake human does each tick
function act(room, me, ws) {
  const enemies = [...room.players.values()].filter((p) => p.team !== me.team && !p.dead);
  const foe = enemies.length ? pick(enemies) : null;
  const send = (m) => {
    leaveCrumb(`${me.name} sent ${JSON.stringify(m)}`);
    try { room.onMessage(me, m); } catch (e) { problem(`onMessage ${JSON.stringify(m).slice(0, 120)} threw: ${e.stack}`); }
  };
  const r = Math.random();
  // move near a foe now and then, so shots and slashes are in range
  if (foe && Math.random() < 0.02) send({ t: 'st', x: foe.x + rnd(-6, 6), y: foe.y, z: foe.z + rnd(-6, 6), yw: rnd(-3, 3), pt: 0, f: 0, r: 0 });
  else send({ t: 'st', x: me.x + rnd(-0.3, 0.3), y: me.y, z: me.z + rnd(-0.3, 0.3), yw: rnd(-3, 3), pt: rnd(-1, 1), f: 0, r: 0 });
  if (r < 0.01) send({ t: 'cls', c: Math.floor(Math.random() * CLASSES.length) });
  else if (r < 0.03) send({ t: 'wep', w: pick([MUSKET, SABRE, SPELLBOOK]) });
  else if (r < 0.08 && foe) send({ t: 'fire', ox: me.x, oy: me.y + 1.5, oz: me.z, ex: foe.x, ey: foe.y + 1, ez: foe.z, hits: [[foe.id, 3, Math.random() < 0.3 ? 1 : 0, 0]], n: Math.floor(rnd(1, 99)) });
  else if (r < 0.1) send({ t: 'reload' });
  else if (r < 0.12) send({ t: 'cast', s: Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => Math.floor(Math.random() * SPELLS.length)), tg: foe ? foe.id : 0 });
  else if (r < 0.13) send({ t: 'launch', ox: me.x, oy: me.y + 1.5, oz: me.z, dx: rnd(-1, 1), dy: rnd(0, 0.5), dz: rnd(-1, 1), n: 1 });
  else if (r < 0.14) send({ t: 'cook' });
  else if (r < 0.15) send({ t: 'lob', ox: me.x, oy: me.y + 1.5, oz: me.z, dx: rnd(-1, 1), dy: 0.4, dz: rnd(-1, 1), n: 1 });
  else if (r < 0.16) send({ t: 'place', k: pick(Object.keys(STRUCTS)), x: me.x + rnd(-3, 3), z: me.z + rnd(-3, 3), ry: rnd(0, 6) });
  else if (r < 0.18 && room.structs.length) send({ t: 'hammer', id: pick(room.structs).id });
  else if (r < 0.19) send({ t: 'fife', on: Math.random() < 0.5 });
  else if (r < 0.21) send({ t: 'slash', d: Math.floor(Math.random() * 4) });
  else if (r < 0.23 && foe) send({ t: 'slashHit', hit: foe.id, head: Math.random() < 0.2, hx: foe.x, hy: foe.y + 1, hz: foe.z });
  else if (r < 0.235) {
    // the officer's update: Charge (and its variants), the stock, the pistol bayonet, bracing
    const k = Math.random();
    if (k < 0.3) { send({ t: 'wep', w: SPELLBOOK }); send({ t: 'cast', s: pick([[6], [6, 0], [6, 1], [6, 2], [6, 3], [6, 5]]) }); }
    else if (k < 0.5) send({ t: 'stock', on: Math.random() < 0.5 ? 1 : 0 });
    else if (k < 0.7) send({ t: 'stab', hit: foe ? foe.id : 0, head: Math.random() < 0.2 ? 1 : 0 });
    else send({ t: 'brace', on: Math.random() < 0.5 ? 1 : 0 });
  } else if (r < 0.2375) {
    // the artilleryman: the ammo box, the portable mortar
    const k = Math.random(), m = room.pmortars.length ? pick(room.pmortars) : null;
    if (k < 0.2) send({ t: 'wep', w: 54 });
    else if (k < 0.45) send({ t: 'box', a: Math.random() < 0.4 ? 'heat' : 'take', k: pick(['round', 'can', 'case']) });
    else if (k < 0.55) send({ t: 'item', a: 'use' });
    else if (m) send({ t: 'pm', id: m.id, a: pick(['man', 'leave', 'aim', 'fire', 'fire', 'pack']), ry: rnd(-3, 3), e: rnd(0.4, 1.4), d: [rnd(-1, 1), rnd(0.3, 1), rnd(-1, 1)], n: 1 });
  }
  else if (r < 0.24) send({ t: 'release', shots: [Math.floor(rnd(1, 99))] });
  else if (r < 0.245 && foe) send({ t: 'stamp', id: foe.id });
  else if (r < 0.25) send({ t: 'pick', id: Math.floor(Math.random() * room.props.length) });
  else if (r < 0.255) send({ t: 'throw', id: Math.floor(Math.random() * room.props.length), dx: 1, dy: 0.2, dz: 0 });
  else if (r < 0.26) send({ t: 'buy', g: Math.floor(Math.random() * 91) });
  else if (r < 0.265) send({ t: 'equip', g: Math.floor(Math.random() * 91) });
  else if (r < 0.27) send({ t: 'note', n: 3 });
  // the saloon's map vote (and some junk): the town, the roads and the fort win now and then, so the sim fights there too
  if (Math.random() < 0.01) send({ t: 'vote', m: pick(['town', 'town', 'naval', 'naval', 'fort', 'fort', 'march', 'march', 'convoy', 'convoy', 'convoy', 'gettysburg', 'nowhere', 7]) });
  // the Naval map: a dinghy (into one, rowing her, out again), hauling a comrade out of the water, an ironclad's rack
  // and a charge torn open; and junk
  else if (r < 0.28 && room.boats && room.boats.length && Math.random() < 0.5) {
    const q = pick(room.boats), k = Math.random();
    const friends = [...room.players.values()].filter((p) => p.team === me.team && p !== me);
    if (k < 0.25) { send({ t: 'st', x: q.x + rnd(-1.5, 1.5), y: 1.1, z: q.z + rnd(-1.5, 1.5), yw: 0, pt: 0, f: 0, r: 0 }); send({ t: 'boat', k: 'sit', id: q.id }); }
    else if (k < 0.5) send({ t: 'st', x: me.x, y: me.y, z: me.z, yw: 0, pt: 0, f: 4, r: 0, bt: Math.random() < 0.8 ? { x: q.x + rnd(-0.4, 0.4), z: q.z + rnd(-0.4, 0.4), yw: rnd(-4, 4), v: rnd(-3, 5) } : pick(JUNK) });
    else if (k < 0.62) send({ t: 'boat', k: pick(['stand', 'sit', 'junk', undefined]), id: pick([q.id, 999, 'x', undefined]) });
    else if (k < 0.75) send({ t: 'haul', id: friends.length ? pick(friends).id : pick(JUNK) });
    else if (k < 0.85) send({ t: 'st', x: me.x + rnd(-3, 3), y: -1.25, z: me.z + rnd(-3, 3), yw: 0, pt: 0, f: 0, r: 0 });
    else if (k < 0.95) {
      const c = room.cannons.find((g) => g.naval);
      if (c) send({ t: 'ctake', id: c.id, k: pick(['charge', 'chain', 'bar', 'grape']) });
      send({ t: 'cext' });
    } else send({ t: pick(['boat', 'haul', 'cext']), id: pick(JUNK), k: pick(JUNK) });
  }
  else if (r < 0.295 && room.cannons.length) {
    // serve a field gun: stand at it, take the swab or a ball, work the muzzle, lay it, fire, or float it
    const { workSpot, breechPos } = CANNON_FNS;
    const c = pick(room.cannons), q = Math.random();
    const spot = q < 0.5 ? workSpot(c) : q < 0.8 ? breechPos(c) : { x: c.crate.x, z: c.crate.z };
    send({ t: 'st', x: spot.x + rnd(-0.5, 0.5), y: c.y, z: spot.z + rnd(-0.5, 0.5), yw: rnd(-3, 3), pt: 0, f: 0, r: 0 });
    const k = Math.random();
    if (k < 0.15) send({ t: 'ctake', id: c.id, k: pick(c.naval ? ['swab', 'charge', 'chain', 'bar', 'grape', 'shot'] : ['swab', 'shot', 'canister']) });
    else if (k < 0.25) send({ t: 'wep', w: pick([17, 18]) });
    else if (k < 0.55) send({ t: 'cwork', id: c.id });
    else if (k < 0.75) send({ t: 'caim', id: c.id, a: rnd(-1, 1), e: rnd(-0.2, 0.5), ry: rnd(-4, 4) });
    else if (k < 0.92) send({ t: 'cfire', id: c.id, a: rnd(-1, 1), e: rnd(0, 0.4), ry: rnd(-4, 4) });
    else { send({ t: 'wep', w: SPELLBOOK }); send({ t: 'cast', s: [0, 1], tg: c.id }); }
  } else if (r < 0.305) {
    // junk: wrong types everywhere must never crash the server
    const t = pick(['st', 'fire', 'cast', 'place', 'hammer', 'launch', 'lob', 'release', 'slashHit', 'cls', 'buy', 'pick', 'throw', 'stamp', 'wep', 'ctake', 'cwork', 'caim', 'cfire',
      'zap', 'offer', 'accept', 'tendStop', 'drink', 'fix', 'plug', 'bugle', 'tripod', 'reloadStop', 'mcook', 'mortar', 'item', 'boat', 'haul', 'cext']);
    const m = { t };
    for (const k of ['x', 'y', 'z', 'ox', 'oy', 'oz', 'dx', 'dy', 'dz', 'ex', 'ey', 'ez', 'hits', 'sh', 'pts', 's', 'k', 'id', 'hit', 'c', 'g', 'w', 'shots', 'n', 'r', 'tg', 'a', 'e', 'ry', 'o', 'd']) if (Math.random() < 0.4) m[k] = pick(JUNK);
    send(m);
  } else if (r < 0.335) {
    // the newer spells: Lightning, Anger, and the Warlock's Mend casts (bandages, red powder, Quick Mend, wings,
    // a tonic), offered to a comrade standing close, accepted, stopped, drunk
    const friends = [...room.players.values()].filter((p) => p.team === me.team && p !== me && !p.dead);
    const pal = friends.length ? pick(friends) : null;
    const k = Math.random();
    if (k < 0.3) {
      send({ t: 'wep', w: SPELLBOOK });
      // Float+Stick, Ignis+Tempo+Stick, then Mend (4) alone and with Ignis, Tempo, Float, Stick
      send({ t: 'cast', s: pick([[1, 3], [0, 2, 3], [4], [4, 0], [4, 2], [4, 1], [4, 3]]), tg: pal ? pal.id : 0 });
    } else if (k < 0.4) {
      // the newest: the Warlock's three-glyph Mends (whiskey, premium powder, flight, garden, blood dagger, revive) and
      // the pocket knife's Hide (5) alone and with each of the others, aimed or not; and junk aims
      send({ t: 'wep', w: SPELLBOOK });
      const body = room.corpses.length ? pick(room.corpses).id : 0;
      const aim = Math.random() < 0.8 ? { o: [me.x, me.y + 1.5, me.z], d: [rnd(-1, 1), rnd(-0.3, 0.3), rnd(-1, 1)] } : { o: pick(JUNK), d: pick(JUNK) };
      send({ t: 'cast', s: pick([[4, 0, 3], [4, 0, 2], [4, 1, 3], [4, 3, 2], [4, 0, 1], [4, 1, 2], [5], [5, 4], [5, 0], [5, 1], [5, 3], [5, 2], [5, 5]]), tg: body || (pal ? pal.id : 0), ...aim });
    } else if (k < 0.45) send({ t: 'zap', ox: me.x, oy: me.y + 1.5, oz: me.z, dx: rnd(-1, 1), dy: rnd(-0.2, 0.3), dz: rnd(-1, 1), hit: foe ? foe.id : 0, head: Math.random() < 0.2 ? 1 : 0 });
    else if (k < 0.65 && pal) {
      send({ t: 'st', x: pal.x + rnd(-1, 1), y: pal.y, z: pal.z + rnd(-1, 1), yw: rnd(-3, 3), pt: 0, f: 0, r: 0 });
      send({ t: 'offer', id: pal.id });
    } else if (k < 0.8) send({ t: 'accept', id: me.offer ? me.offer.from : pal ? pal.id : 0 });
    else if (k < 0.9) send({ t: 'tendStop' });
    else send({ t: 'drink', k: pick(['tonic', 'whiskey', undefined, 7]) });
  } else if (r < 0.35) {
    // bayonets: an infantryman with the musket, the rifle and its sword bayonet, or the doppel (plugged or not) fixes
    // his bayonet, stabs and cuts with it, charges, takes it off; junk values too
    const k = Math.random();
    if (k < 0.15) { me.nickels = 999; send({ t: 'buy', g: pick([38, 40, 7]), c: 0 }); send({ t: 'equip', g: pick([0, 7, 40, 38, 1]), c: 0 }); }
    else if (k < 0.3) send({ t: 'wep', w: MUSKET });
    else if (k < 0.5) send({ t: 'fix', on: pick([1, 0, 1, true, 'x', undefined]) });
    else if (k < 0.62) send({ t: 'plug', on: pick([1, 0, true, null]) });
    else if (k < 0.8) send({ t: 'slash', d: Math.floor(Math.random() * 4) });
    else if (k < 0.9 && foe) send({ t: 'slashHit', hit: foe.id, head: Math.random() < 0.2, hx: foe.x, hy: foe.y + 1, hz: foe.z });
    else if (foe) send({ t: 'fire', ox: me.x, oy: me.y + 1.5, oz: me.z, ex: foe.x, ey: foe.y + 1, ez: foe.z, hits: [[foe.id, 1, Math.random() < 0.3 ? 1 : 0, 0]], n: Math.floor(rnd(1, 99)) });
  } else if (r < 0.37) {
    // the newest pieces: an infantryman's repeating rifle; a seaman's repeating blunderbuss, axe gun (Q: the axe),
    // volley gun (barrel by barrel, R stops; Q: the tripod) and hand mortar (light the fuse, fire); a Warlock's
    // surgical knife; a musician's drum, bugle and French horn
    const k = Math.random();
    me.nickels = 999;
    if (k < 0.12) {
      const [c, g] = pick([[0, 44], [1, 45], [1, 46], [1, 48], [1, 49], [4, 50], [5, 51], [5, 52], [5, 53], [5, 14]]);
      send({ t: 'cls', c });
      send({ t: 'buy', g, c });
      send({ t: 'equip', g, c });
    } else if (k < 0.2) send({ t: 'wep', w: MUSKET });
    else if (k < 0.3) send({ t: 'reload' });
    else if (k < 0.36) send({ t: 'reloadStop' });
    else if (k < 0.44) send({ t: 'tripod', on: pick([1, 0, 1, true, 'x']) });
    else if (k < 0.52) send({ t: 'mcook' });
    else if (k < 0.6) send({ t: 'mortar', ox: me.x, oy: me.y + 1.5, oz: me.z, dx: rnd(-1, 1), dy: rnd(0, 0.5), dz: rnd(-1, 1), n: Math.floor(rnd(1, 99)) });
    else if (k < 0.66) send({ t: 'fix', on: pick([1, 0]) });
    else if (k < 0.72) send({ t: 'fife', on: Math.random() < 0.7 });
    else if (k < 0.78) { me.charge = Math.random() < 0.5 ? 200 : me.charge; send({ t: 'bugle' }); }
    else if (k < 0.86 && foe) send({ t: 'fire', ox: me.x, oy: me.y + 1.5, oz: me.z, ex: foe.x, ey: foe.y + 1, ez: foe.z, hits: [[foe.id, Math.floor(rnd(1, 10)), 0, 0]], n: Math.floor(rnd(1, 99)) });
    else if (k < 0.93) send({ t: 'slash', d: Math.floor(Math.random() * 4) });
    else if (foe) send({ t: 'slashHit', hit: foe.id, head: Math.random() < 0.2, hx: foe.x, hy: foe.y + 1, hz: foe.z });
  } else if (r < 0.39) {
    // the Other slot (slot 4): buy and equip an item for a class (or clear it with 54), take it up, and use it: a tar
    // bottle thrown, a canteen drunk or thrown over a comrade, bandages, malt, the spyglass on an enemy, the standard held
    const friends = [...room.players.values()].filter((p) => p.team === me.team && p !== me && !p.dead);
    const pal = friends.length ? pick(friends) : null;
    const k = Math.random();
    me.nickels = 999;
    if (k < 0.12) {
      const [c, g] = pick([[0, 55], [1, 56], [6, 57], [2, 58], [2, 59], [5, 60], [3, 61], [4, 62], [0, 54], [2, 61]]);
      send({ t: 'cls', c });
      send({ t: 'buy', g, c });
      send({ t: 'equip', g, c });
    } else if (k < 0.3) send({ t: 'wep', w: 54 });
    else if (k < 0.5) send({ t: 'item', a: 'use', o: [me.x, me.y + 1.5, me.z], d: [rnd(-1, 1), rnd(0, 0.5), rnd(-1, 1)], n: Math.floor(rnd(1, 99)) });
    else if (k < 0.62 && pal) {
      // (set him alight first, sometimes, so there is something to put out)
      if (!pal.burn && room.canFight(pal) && Math.random() < 0.5) room.ignite(pal, foe, 'minor', Date.now());
      send({ t: 'st', x: pal.x + rnd(-2, 2), y: pal.y, z: pal.z + rnd(-2, 2), yw: rnd(-3, 3), pt: 0, f: 0, r: 0 });
      send({ t: 'item', a: 'alt', id: pal.id });
    } else if (k < 0.78 && foe) send({ t: 'item', a: 'mark', id: foe.id });
    else if (k < 0.9) send({ t: 'item', a: pick(['use', 'alt', 'mark', 7, null]), id: pick([foe ? foe.id : 0, pal ? pal.id : 0, 'x']), o: pick(JUNK), d: pick(JUNK) });
    else send({ t: 'wep', w: pick([MUSKET, SABRE, SPELLBOOK, 54]) });
  } else if (r < 0.405) {
    // the Fallen update: the Juggernaut (earned, or refused when not), his poleaxe and knight's sword, the shield held
    // up and bashed with, and the spellbook he doesn't have
    const k = Math.random();
    if (k < 0.15) { if (Math.random() < 0.7) me.fallen = true; send({ t: 'cls', c: 8 }); }
    else if (k < 0.3) send({ t: 'wep', w: 54 });
    else if (k < 0.45) send({ t: 'item', a: 'use' });
    else if (k < 0.55) { send({ t: 'wep', w: SPELLBOOK }); send({ t: 'cast', s: [0, 2] }); }
    else if (k < 0.65) send({ t: 'equip', g: pick([77, 1, 78, 79, 54]), c: 8 });
    else if (k < 0.75) send({ t: 'wep', w: pick([MUSKET, SABRE]) });
    else if (k < 0.88) send({ t: 'slash', d: Math.floor(Math.random() * 4) });
    else if (foe) send({ t: 'slashHit', hit: foe.id, head: Math.random() < 0.2, hx: foe.x, hy: foe.y + 1, hz: foe.z });
  } else if (r < 0.43) {
    // the engineer's update: the forgehammer (wound up, swung, parrying), the trowel's sandbags, the infernal dug in
    // (and walked over by a foe)
    const k = Math.random();
    me.nickels = 999;
    if (k < 0.08) {
      send({ t: 'cls', c: 3 });
      for (const g of [82, 83, 84]) { send({ t: 'buy', g, c: 3 }); send({ t: 'equip', g, c: 3 }); }
      if (Math.random() < 0.3) send({ t: 'equip', g: 13, c: 3 });
    } else if (k < 0.2) send({ t: 'wep', w: pick([MUSKET, SABRE, 54]) });
    else if (k < 0.32) send({ t: 'wind', on: Math.random() < 0.7 ? 1 : 0 });
    else if (k < 0.44) send({ t: 'slash', d: Math.floor(Math.random() * 4), c: pick([0, 0.5, 1, 7, -3, 'x', null]) });
    else if (k < 0.52 && foe) send({ t: 'slashHit', hit: foe.id, head: Math.random() < 0.5, hx: foe.x, hy: foe.y + 1.5, hz: foe.z });
    else if (k < 0.62) send({ t: 'parry', on: Math.random() < 0.6 ? 1 : 0 });
    else if (k < 0.72) send({ t: 'place', k: pick(['barricade', 'sandbags', 'stakes']), x: me.x + rnd(-3, 3), z: me.z + rnd(-3, 3), ry: rnd(0, 6) });
    else if (k < 0.84) send({ t: 'item', a: pick(['use', 'use', 'stop']) });
    else if (k < 0.92 && foe && room.mines.length) {
      const q = pick(room.mines);
      foe.x = q.x + rnd(-0.5, 0.5); foe.z = q.z + rnd(-0.5, 0.5); foe.y = q.y;
    } else if (foe) {
      // a parried bot swing
      if (me.parry) room.slashSabre(foe, 0, me, false);
    }
  }
}

// ---- run
const t0 = performance.now();
const room = new Room(1, () => {});
const humans = [];
for (let i = 0; i < HUMANS; i++) {
  const ws = new FakeWS(`Tester${i}`);
  humans.push({ ws, p: room.addHuman(ws, `Tester${i}`, null) });
}

const stats = [];
let cur = null, ticks = 0;
const limit = (FIRST_INTERMISSION_SECONDS + MATCHES * (MATCH_SECONDS + INTERMISSION_SECONDS) + 10) * TICK_RATE;
while (stats.filter((m) => m.ended).length < MATCHES && ticks < limit) {
  clock += 1000 / TICK_RATE;
  ticks++;
  const was = room.phase;
  shared[0] = ticks;
  leaveCrumb(`room.tick() during ${room.phase}`);
  try { room.tick(); } catch (e) { problem(`tick at ${room.phase} t=${room.matchTime().toFixed(1)}s threw: ${e.stack}`); }
  if (was !== 'match' && room.phase === 'match') { cur = { kills: 0, ended: false, scores: null }; stats.push(cur); }
  if (was === 'match' && room.phase !== 'match' && cur) {
    cur.ended = true; cur.scores = room.results?.scores;
    cur.kills = room.results?.players.reduce((a, p) => a + p.k, 0) ?? 0;
  }
  for (const h of humans) act(room, h.p, h.ws);
  if (PROGRESS && ticks % (TICK_RATE * 10) === 0)
    writeSync(2, `  [${(ticks / TICK_RATE).toFixed(0)}s ${room.phase} real ${((performance.now() - t0) / 1000).toFixed(1)}s structs=${room.structs.length} traps=${room.traps.length} balls=${room.fireballs.length} cshots=${room.shots.length} grenades=${room.grenades.length} players=${room.players.size}]\n`);
  // mid-run churn: a human leaves and another joins
  if (ticks % (TICK_RATE * 97) === 0) {
    const h = humans.shift();
    room.removeHuman(h.p);
    const ws = new FakeWS(`Late${ticks}`);
    humans.push({ ws, p: room.addHuman(ws, `Late${ticks}`, null) });
  }
  for (const p of room.players.values())
    if (![p.x, p.y, p.z, p.hp].every(Number.isFinite)) { problem(`player ${p.name} (bot=${p.bot}, cls=${p.cls}) has non-finite state x=${p.x} y=${p.y} z=${p.z} hp=${p.hp}`); p.x = p.y = p.z = 0; p.hp = 1; }
}
// ---- Corrupted mode: hold the courthouse for a while
const siegeStats = { maxWave: 0, rose: 0, fell: 0, overs: 0, claws: 0, drops: 0 };
{
  const sroom = new Room(2, () => {}, { siege: true });
  const sh = [];
  for (let i = 0; i < 2; i++) {
    const ws = new FakeWS(`Holder${i}`);
    sh.push({ ws, p: sroom.addHuman(ws, `Holder${i}`, i ? { fz: 1 } : null) });
  }
  const seen = new Set();
  const sticks = SIEGE_MIN * 60 * TICK_RATE;
  for (let k = 0; k < sticks; k++) {
    clock += 1000 / TICK_RATE;
    ticks++;
    shared[0] = ticks;
    leaveCrumb(`siege tick: wave ${sroom.siege.wave} ${sroom.siege.state}, ${sroom.players.size} players`);
    try { sroom.tick(); } catch (e) { problem(`siege tick at wave ${sroom.siege.wave} (${sroom.siege.state}) threw: ${e.stack}`); }
    for (const h of sh) act(sroom, h.p, h.ws);
    // a marksman on the balcony: the corrupted come down steadily, so the waves move on
    if (k % 7 === 0) {
      const zs = [...sroom.players.values()].filter((p) => p.zombie && !p.dead && sroom.canFight(p));
      const a = sh[0].p;
      if (zs.length && !a.dead) try { sroom.damage(pick(zs), a, MUSKET, Math.random() < 0.2, null, 22, 0); } catch (e) { problem(`siege damage threw: ${e.stack}`); }
    }
    for (const p of sroom.players.values()) {
      if (p.zombie && !seen.has(p.id)) { seen.add(p.id); siegeStats.rose++; }
      if (![p.x, p.y, p.z, p.hp].every(Number.isFinite)) { problem(`siege: ${p.name} (zombie=${p.zombie}) has non-finite state x=${p.x} y=${p.y} z=${p.z} hp=${p.hp}`); p.x = p.y = p.z = 0; p.hp = 1; }
    }
    siegeStats.maxWave = Math.max(siegeStats.maxWave, sroom.siege.wave);
  }
  siegeStats.fell = [...seen].filter((id) => !sroom.players.has(id) || sroom.players.get(id).dead).length;
  siegeStats.claws = sh[0].ws.types.fx ? sh.reduce((a, h) => a + (h.ws.types.hurt || 0), 0) : 0;
  siegeStats.drops = sh[0].ws.types.drop || 0;
  siegeStats.overs = sh[0].ws.last.siege && sh[0].ws.last.siege.res ? 1 : 0;
  sroom.close();
}
globalThis.setInterval = realSetInterval;
if (siegeStats.maxWave < 2) problem(`Corrupted mode: the waves never advanced (reached wave ${siegeStats.maxWave})`);
if (!siegeStats.rose) problem('Corrupted mode: no corrupted ever rose');
else if (!siegeStats.fell) problem('Corrupted mode: none of the corrupted ever fell');

if (!stats.length) problem('no match ever started');
stats.forEach((m, i) => {
  if (!m.ended) problem(`match ${i + 1} never ended`);
  else if (m.kills === 0) problem(`match ${i + 1} ended with zero kills (bots not fighting?)`);
});

const secs = ((performance.now() - t0) / 1000).toFixed(1);
const simMin = ((ticks / TICK_RATE) / 60).toFixed(1);
const types = Object.entries(humans[0].ws.types).map(([k, v]) => `${k}:${v}`).join(' ');
log(`sim: seed ${SEED}, ${HUMANS} fake humans, ${simMin} game-minutes in ${secs}s real time`);
stats.forEach((m, i) => log(`  match ${i + 1}: ${m.ended ? `scores ${m.scores?.join('-')}, ${m.kills} kills` : 'unfinished'}`));
log(`  messages seen by one client: ${types}`);
log(`  corrupted mode: reached wave ${siegeStats.maxWave}, ${siegeStats.rose} corrupted rose and ${siegeStats.fell} fell, ${siegeStats.drops} drops, ${siegeStats.claws} wounds taken`);
if (problems.length) {
  log(`\nsim: FAILED with ${problems.length} problem(s) (rerun the same case with --seed ${SEED}):`);
  for (const p of problems) log(`  - ${p}`);
  process.exit(1);
}
log('sim: ok');
