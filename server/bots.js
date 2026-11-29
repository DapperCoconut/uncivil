// Server-side bots: they mingle in the saloon, board trains, ride, and fight on the battlefield.
import { stepCharacter, stepClimb } from '../shared/physics.js';
import { regionOf, BAR_X, PLAYER, TOWN_X, NAVAL_X, FORT_X, CONVOY_X } from '../shared/constants.js';
import { CONVOY, CARS, CONVOY_REAR, CONVOY_FRONT, trainZ, innerSide } from '../shared/convoyplan.js';
import { steamFor } from '../shared/train.js';
import { TRAINS, CAR_CENTERS, secondsToDeparture } from '../shared/train.js';
import { groundHeight } from '../shared/terrain.js';
import {
  WEAPONS, MUSKET, SABRE, BLUNDERBUSS, REVOLVER, CARBINE, NAVY_PISTOL, DOUBLE_PISTOL, RIFLE, CLASSES, CHARGE, raycastWorld, SHOT_REACH,
  F, FIRE, powderPlan, SPELLBOOK, AXE, kitOf, hasGun, meleeIn, MEND_S, FLOAT_S, TEMPO_S, castCost, CASTS, FIFE, QUICKMEND,
  HAND_AXE, HORSE_PISTOL, MOUSQUETON, FUSIL, BRASS_PISTOL, bladeStats, AFFLICT, REVIVE, DOPPEL, bayonetFor,
  REPEATER, DBL_BUSS, AXE_GUN, itemSpeedK, WINGS, BRIDGE,
} from '../shared/combat.js';
import { STRUCTS, BUILD, CALTROP, caltropsAt, placeProblem, structMax, wallKind, canMelt, moltenCover, onFootprint, MOLTEN } from '../shared/structures.js';
import { findRoute, findTrainRoute, walkable, nearestFloor } from './nav.js';
import { canSee, face, faceXZ, goTo, dropRoute } from './botsense.js';
import { stepCast, reloadMagic, meleeMagic, rangedMagic, siegeMagic, travelMagic, doctor, musicMagic, stickMagic, climbable, chargeSeq, meltMagic } from './botmagic.js';
import { crewGun, releaseGun } from './botcrew.js';

export const BOT_NAMES = [
  ['Pvt. Hobbs', 'Cpl. Whitfield', 'Sgt. Abernathy', 'Pvt. McCready', 'Lt. Fairbanks', 'Pvt. O\'Malley', 'Sgt. Pettibone', 'Pvt. Lindqvist', 'Cpl. Thaddeus', 'Pvt. Greenleaf', 'Pvt. Cobb', 'Sgt. Hollister',
    'Pvt. Brewster', 'Cpl. Danforth', 'Pvt. Kowalski', 'Lt. Sterling', 'Pvt. Hatch', 'Sgt. Merriweather', 'Pvt. Quimby', 'Cpl. Ransom'],
  ['Pvt. Beauregard', 'Cpl. Ashby', 'Sgt. Clayborne', 'Pvt. Tolliver', 'Lt. Ravenscroft', 'Pvt. Duvall', 'Sgt. Blackwood', 'Pvt. Haskins', 'Cpl. Mortimer', 'Pvt. Crowe', 'Pvt. Grimsby', 'Sgt. Vex',
    'Pvt. Thibodeaux', 'Cpl. Pickett', 'Pvt. Huckabee', 'Lt. Marchbanks', 'Pvt. Fontaine', 'Sgt. Wolcott', 'Pvt. Cutler', 'Cpl. Lockhart'],
];

const F_MOVE = 1, F_GROUND = 2, F_SIT = 4, F_DANCE = 8, F_SPRINT = 16, F_RELOAD = 512;
const rand = (a, b) => a + Math.random() * (b - a);

export function resetBotAI(b) {
  b.ai = {
    path: [], wait: rand(0.2, 2), seat: null, seatKey: null, stuckT: 0, lastX: b.x, lastZ: b.z, checkT: 1,
    // steering: which way to go round things (+1 left / -1 right), how long to keep that side, and a sidestep while stuck in a fight
    side: Math.random() < 0.5 ? 1 : -1, sideT: 0, evadeT: 0, evadeX: 0, evadeZ: 0, dance: 0, unloadDelay: -1, holdT: 0, propTarget: -1,
    // combat
    target: 0, scanT: rand(0, 0.5), aimT: 0, aimNeed: rand(0.9, 1.8), reloadAt: 0, slashAt: 0, strafe: rand(-1, 1), strafeT: 0, hurtBy: 0,
    // the newer classes: a structure being built, when to next try building or casting, a structure being attacked
    build: 0, buildT: rand(4, 12), castAt: 0, siege: 0,
    // most bots with a bayonet to hand fix it at close quarters rather than draw the sabre
    bayo: Math.random() < 0.65,
    // magic (see botmagic.js): a spell being worked, a Float leap in the air, this bot's knack for spells (how readily
    // it casts), when it may next cast anything, and each spell's cooldown
    cast: null, leap: null, knack: rand(0.35, 1), magicAt: 0, cd: {},
    // a route round the walls to wherever the fight takes it (see goTo); a target given up on ({id, until}); the field
    // gun an artilleryman serves (its id)
    route: null, ignore: null, gun: 0,
  };
  b.weapon = homeSlot(b);
  b.fifeOn = false;
  b.pitch = 0;
  b.vy = 0;
  b.ground = true;
}

// the slot a bot holds when it isn't fighting: its gun (or axe, or fife), or the sabre for a Warlock
const homeSlot = (b) => (kitOf(b.cls).slot1 === 'none' ? SABRE : MUSKET);
// the slot holding this bot's blade: an engineer's axe (or a pike, pickaxe or spade) is in slot 1, everyone else's in slot 2
const bladeSlot = (room, b) => (room.melee(b, MUSKET) >= 0 ? MUSKET : SABRE);

// one swing of the blade in hand (mw) at enemy o, if he is in reach. Returns true if it swung.
function botSwing(room, b, o, mw, d, off, now, buffed) {
  const ai = b.ai;
  const W0 = WEAPONS[mw];
  // a boarding axe is turned about to the spike now and then; a pocket knife cracks its hilt into the face now and then
  const alt = !!W0.alt && Math.random() < 0.45;
  const MW = bladeStats(mw, alt);
  if (W0.bash && d < W0.bash.reach && now - b.lastBash > W0.bash.cooldown * 1000 && now >= ai.slashAt && off < 0.5 && Math.random() < 0.3) {
    ai.slashAt = now + rand(300, 700);
    room.bash(b, Math.random() < 0.55 ? o : null, now);
    return true;
  }
  if (d >= MW.reach + 0.3 || now < ai.slashAt || off >= 0.5) return false;
  ai.slashAt = now + (MW.cooldown * 1000 + rand(100, 600)) / (buffed ? CHARGE.attack : 1);
  let dir = Math.floor(Math.random() * 4);
  // a pike thrusts; a fixed sword bayonet thrusts, or cuts to the side now and then
  if (MW.thrust) dir = MW.cuts && Math.random() < 0.35 ? (Math.random() < 0.5 ? 0 : 1) : 3;
  // a charging blow is harder to land
  const charging = !!MW.charge && (b.f & F.SPRINT) !== 0;
  const hit = Math.random() < (mw === AXE ? 0.45 : mw === HAND_AXE ? 0.47 : 0.5) * (charging ? 0.55 : 1);
  const head = hit && Math.random() < (dir === 2 ? 0.55 : 0.2);
  if (room.startSlash(b, dir, alt) && hit) room.slashDamage(b, o, head, null);
  return true;
}

function wp(room, p) {
  if (p.train) {
    const tr = room.env.trains[p.train];
    return [tr.wx + p.lx, tr.wz + p.lz];
  }
  return [p.x, p.z];
}

function standUp(room, b) {
  if (b.ai.seatKey) room.seatTaken.delete(b.ai.seatKey);
  b.ai.seat = null;
  b.ai.seatKey = null;
  // step off the seat onto open floor, so the bench and its back don't box us in
  stepToFloor(room, b, 0.45, 1.2);
}

// Move a bot onto the nearest open floor of the nav grid, if there's some within `maxD` m. `drop` is how far
// above the floor the bot is standing (on a seat, say). Returns whether it moved.
function stepToFloor(room, b, drop, maxD) {
  const rider = room.env.riderOf(b);
  const tr = rider ? room.env.trains[rider] : null;
  const ox = tr ? tr.wx : 0, oz = tr ? tr.wz : 0, oy = tr ? tr.wy : 0;
  const f = nearestFloor(b.x - ox, b.y - oy - drop, b.z - oz, tr ? TRAINS[rider].team : -1);
  if (!f) return false;
  const d = Math.hypot(f[0] + ox - b.x, f[2] + oz - b.z);
  if (d > maxD || (d < 0.05 && Math.abs(f[1] + oy - b.y) < 0.1)) return false;
  if (!room.env.isFree(f[0] + ox, f[1] + oy, f[2] + oz)) return false;
  b.x = f[0] + ox; b.y = f[1] + oy; b.z = f[2] + oz; b.vy = 0;
  return true;
}

function sit(room, b, seat, key, yaw) {
  b.ai.seat = seat;
  b.ai.seatKey = key;
  room.seatTaken.add(key);
  b.yaw = yaw;
}

function randomBarPoint(room) {
  const nav = room.world.barNav;
  for (let i = 0; i < 20; i++) {
    const inside = Math.random() < 0.75;
    const r = inside ? nav : nav.street;
    const x = rand(r.x0, r.x1), z = rand(r.z0, r.z1);
    const y = inside ? 0.3 : 0;
    if (room.env.isFree(x, y, z, 0.7) && walkable(x, y, z)) return { x, z };
  }
  return null;
}

// Fort Sumter: the Union holds the fort (its terreplein and guns, the parade behind the gates); the Confederacy holds
// the beach, the landing and the gunboat, and once a gate is down pours in through it (by way of `via`: outside the
// gate, then inside it, as the bots' grid counts every gate as open)
function fortPoint(room, team) {
  const F = room.world.fort, pick = (l) => l[Math.floor(Math.random() * l.length)];
  const jig = (q, r = 1) => ({ x: q.x + rand(-r, r), y: q.y, z: q.z + rand(-r, r) });
  if (team === 0) return jig(pick(F.posts[0]), 0.8);
  const down = F.gates.filter((g) => room.env.burned.has(g.id));
  if (down.length && Math.random() < 0.7) {
    const g = pick(down), q = pick(F.posts[0].filter((p) => p.y < 2));
    return { ...jig(q, 1.5), via: [{ x: g.out.x, z: g.out.z }, { x: g.in.x, z: g.in.z }] };
  }
  return jig(Math.random() < 0.6 ? pick(F.beach) : pick(F.posts[1]), Math.random() < 0.6 ? 2 : 0.8);
}

// The March: most of the time hold our own works (the fire step behind the barricade, behind the wagons, the guns);
// often go down to our own bank of the river to fight across it; now and then carry the fight over the river (wading
// it, or by a bridge) to the enemy's bank under his works.
function marchPoint(room, team) {
  const M = room.world.march, pick = (l) => l[Math.floor(Math.random() * l.length)], r = Math.random();
  const q = r < 0.55 ? pick(M.posts[team]) : r < 0.85 ? pick(M.front[team]) : pick(M.front[1 - team]);
  return { x: q.x + rand(-1.2, 1.2), y: q.y, z: q.z + rand(-0.4, 0.4) };
}

// The Convoy: stay aboard our own train, somewhere along it (the caboose or one of the cars), and walk there down
// the middle of the cars, round the side of a cannon car's gun (and jump the gaps between the cars: see updateBot).
const CONVOY_CARS = CARS.filter((c) => c.kind === 'slot' || c.kind === 'caboose');
// how far (along x) from a point to the nearest car's floor, a little in from its end
function toNearestCar(x, m = 0.6) {
  const lx = x - CONVOY_X;
  let bd = Infinity;
  for (const c of CARS) {
    const t = Math.max(c.x0 + m, Math.min(c.x1 - m, lx));
    if (Math.abs(t - lx) < Math.abs(bd)) bd = t - lx;
  }
  return bd === Infinity ? 0 : bd;
}
function convoyPoint(room, team) {
  const c = CONVOY_CARS[Math.floor(Math.random() * CONVOY_CARS.length)];
  return { x: CONVOY_X + c.b0 + 1.6 + Math.random() * (c.b1 - c.b0 - 3.2), y: CONVOY.floor, z: trainZ(team) + rand(-0.3, 0.3) };
}
function convoyPath(room, b, t, run) {
  const zc = trainZ(b.team), inn = innerSide(b.team), dir = Math.sign(t.x - b.x) || 1, out = [];
  const pt = (x, z, r = 0.6) => out.push({ x, z, r, via: [], run });
  if (Math.abs(b.z - zc) > 0.6) pt(b.x, zc, 0.45);
  const lo = Math.min(b.x, t.x), hi = Math.max(b.x, t.x);
  const guns = CARS.filter((c) => c.kind === 'slot' && room.convoy && room.convoy[b.team][c.slot] === 'cannon' && CONVOY_X + c.cx > lo - 2 && CONVOY_X + c.cx < hi + 2)
    .sort((p, q) => dir * (p.cx - q.cx));
  for (const c of guns) {
    const x = CONVOY_X + c.cx, zd = zc - inn * 1.6;
    pt(x - dir * 3.2, zc, 0.5); pt(x - dir * 1.6, zd, 0.45); pt(x + dir * 1.6, zd, 0.45); pt(x + dir * 3.2, zc, 0.5);
  }
  out.push({ x: t.x, y: t.y, z: t.z, r: 1.2, via: [], run });
  return out;
}

function randomFieldPoint(room, team) {
  if (room.env.map === 'convoy') return convoyPoint(room, team);
  if (room.env.map === 'fort') return fortPoint(room, team);
  if (room.env.map === 'march') return marchPoint(room, team);
  // the Naval map: take post aboard her own ship (a gun, the decks), or carry the fight across the planks to the
  // enemy's, or hold the quay and the pier
  if (room.env.map === 'naval') {
    const N = room.world.naval, r = Math.random();
    const list = r < 0.5 ? N.posts[team] : r < 0.85 ? N.posts[1 - team] : null;
    if (list && list.length) {
      const q = list[Math.floor(Math.random() * list.length)];
      return { x: q.x + rand(-1, 1), y: q.y, z: q.z + rand(-0.6, 0.6) };
    }
    return { x: NAVAL_X + rand(-3, 3), y: 1.1, z: (team === 0 ? -1 : 1) * rand(25, 66) };
  }
  // the town map: somewhere in its streets and houses (a bot's own half more often than not)
  if (room.env.map === 'town') {
    for (let i = 0; i < 40; i++) {
      const x = TOWN_X + rand(-112, 112);
      const z = team === 0 ? rand(-155, 110) : rand(-110, 155);
      for (const y of [0, 0.25]) if (room.env.isFree(x, y, z, 0.7) && walkable(x, y, z)) return { x, z };
    }
    return { x: TOWN_X + rand(-100, 100), z: rand(-1.5, 1.5) }; // (Caroline Street)
  }
  for (let i = 0; i < 30; i++) {
    const x = rand(-150, 150);
    const z = team === 0 ? rand(-130, 110) : rand(-110, 130);
    const y = groundHeight(x, z);
    if (room.env.isFree(x, y, z, 0.9) && walkable(x, y, z)) return { x, z };
  }
  return { x: rand(-50, 50), z: 0 };
}

export function updateBot(room, b, dt, now, t) {
  const ai = b.ai;
  const env = room.env;
  if (b.dead) {
    b.f = F_GROUND;
    return;
  }
  // gone up in flames: flat on the back until someone stamps it out
  if (b.burn && b.burn.kind === 'major') {
    b.f = F_GROUND;
    ai.path = [];
    return;
  }
  // bandaging a comrade (or pouring powder for him): stand still with him until it is done, unless the enemy comes close
  if (b.tend) {
    const v = room.players.get(b.tend.pid);
    if (v) b.yaw = Math.atan2(-(v.x - b.x), -(v.z - b.z));
    for (const o of room.players.values()) {
      if (o.team !== b.team && !o.dead && Math.hypot(o.x - b.x, o.z - b.z) < 9 && room.canFight(o)) { room.endTend(b, 'stop'); break; }
    }
    if (b.tend) {
      b.f = F_GROUND;
      ai.path = [];
      return;
    }
  }
  // being bandaged (or given red powder) by a comrade: stand still until it is done
  if (b.tendBy) {
    b.f = F_GROUND;
    ai.path = [];
    return;
  }
  const region = regionOf(b.x);
  const rider = env.riderOf(b);
  let flags = 0;

  // ------------------------------------------------- seated: hold position (trains carry us)
  if (ai.seat) {
    flags |= F_SIT | F_GROUND;
    if (rider) {
      const tr = env.trains[rider];
      // re-anchor in case the train swapped (station <-> field)
      b.x = tr.wx + ai.seat.x;
      b.z = tr.wz + ai.seat.z;
      b.y = tr.wy + ai.seat.y;
      // unload at the battlefield
      if (TRAINS[rider].kind === 'field' && tr.open > 0.9) {
        if (ai.unloadDelay < 0) ai.unloadDelay = rand(0.3, 3);
        ai.unloadDelay -= dt;
        if (ai.unloadDelay <= 0) {
          ai.unloadDelay = -1;
          standUp(room, b);
          planUnload(room, b, rider);
        }
      }
    } else {
      b.x = ai.seat.wx; b.z = ai.seat.wz; b.y = ai.seat.y;
      ai.wait -= dt;
      if (ai.wait <= 0 || (region === 'station' && boardingOpen(env, b.team, t))) {
        standUp(room, b);
        ai.wait = rand(0.2, 1);
      }
    }
    b.f = flags;
    return;
  }

  // ------------------------------------------------- react to the train schedule
  if (region === 'station' && !rider) {
    const open = boardingOpen(env, b.team, t);
    if (open !== (ai.pathTag === 'board') && ai.path.length) { ai.path = []; ai.wait = 0; }
  }
  if (rider && TRAINS[rider].kind === 'field' && env.trains[rider].open > 0.9 && ai.pathTag !== 'unload') {
    ai.path = [];
    planUnload(room, b, rider);
  }

  // ------------------------------------------------- decide what to do when idle
  if (ai.path.length === 0) {
    ai.pathTag = '';
    ai.wait -= dt;
    if (ai.dance > 0) {
      ai.dance -= dt;
      flags |= F_DANCE;
    }
    if (ai.holdT > 0) {
      ai.holdT -= dt;
      if (ai.holdT <= 0) throwHeld(room, b);
    }
    if (ai.wait <= 0) {
      if (rider) planRider(room, b, rider, t);
      else if (region === 'bar') planBar(room, b);
      else if (region === 'station') planStation(room, b, t);
      else planField(room, b);
    }
  }

  // ------------------------------------------------- fight (or help a comrade who is burning)
  let mx = 0, mz = 0;
  const onField = !rider && region === 'field' && room.phase === 'match';
  // a spell being worked comes first (the book is out), then a comrade on fire, then the fight
  if (!onField && ai.cast) stepCast(room, b, dt, now);
  if (!onField && ai.gun) releaseGun(room, b);
  const fight = onField ? stepCast(room, b, dt, now) || helpBurning(room, b, dt, now) || botCombat(room, b, dt, now) : null;
  // nothing to fight, and a long walk across the field ahead: a Float leap
  if (onField && !fight && ai.path.length && room.env.map !== 'convoy') travelMagic(room, b, now);
  if (fight) {
    mx = fight.mx;
    mz = fight.mz;
    if (mx || mz) flags |= F_MOVE;
    if (fight.run) flags |= F_SPRINT;
    if (fight.reload) flags |= F_RELOAD;
    if (fight.stamp) flags |= F.STAMP;
  } else if (b.pitch) b.pitch *= 0.9;

  // ------------------------------------------------- follow path
  let look = 1.8, steerOK = true;
  if (ai.path.length && !fight) {
    const p = ai.path[0];
    let [tx, tz] = wp(room, p);
    // on foot (not on a train), and the way there isn't a straight line: plan a route round the walls first
    // (inside a train car the route is in the train's own coordinates, as it moves)
    if (p.via === undefined && now >= (ai.routeAt || 0)) {
      if (!p.train && !rider) {
        ai.routeAt = now + 400;
        p.via = findRoute(b.x, b.y, b.z, tx, tz, p.y);
      } else if (p.train && rider === p.train) {
        ai.routeAt = now + 250;
        const tr = env.trains[rider];
        p.via = findTrainRoute(TRAINS[rider].team, b.x - tr.wx, b.y - tr.wy, b.z - tr.wz, p.lx, p.lz);
      }
    }
    const via = p.via && p.via.length ? p.via[0] : null;
    if (via) {
      const tr = p.train ? env.trains[p.train] : null;
      tx = via[0] + (tr ? tr.wx : 0);
      tz = via[1] + (tr ? tr.wz : 0);
    }
    const dx = tx - b.x, dz = tz - b.z;
    const d = Math.hypot(dx, dz);
    if (via && d < (p.train ? 0.45 : 0.75)) p.via.shift();
    // (on the Naval map a route may climb a ladder to a gun deck right over a corner: follow it to its end)
    else if (d < (p.r || 0.6) && !(via && (room.env.map === 'naval' || room.env.map === 'fort'))) {
      ai.path.shift();
      if (p.seat) {
        const tr = p.train ? env.trains[p.train] : null;
        const key = p.train ? `t${p.train}:${p.seatIdx}` : `s${p.seatIdx}`;
        if (!room.seatTaken.has(key)) {
          const seatObj = p.train ? { x: p.seat.x, y: p.seat.y, z: p.seat.z } : { wx: p.seat.x, wz: p.seat.z, y: p.seat.y };
          sit(room, b, seatObj, key, p.seat.yaw);
          b.x = (tr ? tr.wx : 0) + p.seat.x;
          b.z = (tr ? tr.wz : 0) + p.seat.z;
          b.y = (tr ? tr.wy : 0) + p.seat.y;
          ai.wait = rand(6, 20);
        } else stepToFloor(room, b, 0.45, 1.2); // someone beat us to it: get down off the bench
      }
      if (p.pick != null) tryPick(room, b, p.pick);
      if (ai.path.length === 0) ai.wait = p.wait != null ? p.wait : rand(0.5, 3);
    } else {
      const sp = p.run ? b.speed * 1.5 : b.speed;
      mx = (dx / d) * sp;
      mz = (dz / d) * sp;
      flags |= F_MOVE;
      if (p.run) flags |= F_SPRINT;
      // don't steer off a seat or a prop we mean to walk right up to, or in the tight aisles of a train
      look = Math.min(look, d);
      steerOK = via || (!p.seat && p.pick == null && !p.train);
    }
  }
  // a sidestep picked while stuck in a fight overrides the fight's own movement for a moment
  if (fight && ai.evadeT > 0) {
    ai.evadeT -= dt;
    const sp = b.speed * 1.2;
    mx = ai.evadeX * sp; mz = ai.evadeZ * sp;
    flags |= F_MOVE;
  }
  if (ai.leap) {
    mx = ai.leap.vx; mz = ai.leap.vz;
    ai.leap.t += dt;
    flags |= F.LEAP | F_MOVE;
  }
  const wantMove = Math.hypot(mx, mz) > 0.5 && !ai.leap;
  // ------------------------------------------------- steer round whatever is in the way
  if (wantMove && !rider && steerOK) [mx, mz] = steer(env, b, mx, mz, look, dt);
  if (wantMove && !fight) {
    // face where we're actually walking
    const want = Math.atan2(-mx, -mz);
    let dy = want - b.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    b.yaw += dy * Math.min(1, dt * 8);
  }
  // ------------------------------------------------- stuck detection (roaming or fighting)
  if (wantMove) {
    ai.checkT -= dt;
    if (ai.checkT <= 0) {
      ai.checkT = 0.6;
      const moved = Math.hypot(b.x - ai.lastX, b.z - ai.lastZ);
      ai.lastX = b.x; ai.lastZ = b.z;
      // (going up a wall on sticky hands isn't being stuck)
      if (moved < 0.45 && !ai.clung) {
        ai.stuckT++;
        // try going round the other way, and plan the route afresh from here
        if (ai.stuckT === 3) { ai.side = -ai.side; ai.sideT = 2; }
        if (ai.path[0]) ai.path[0].via = undefined;
        dropRoute(b);
        // wedged on something for a couple of seconds: shuffle onto the nearest open floor
        if (ai.stuckT === 3) stepToFloor(room, b, 0, 1);
        if (rider) {
          if (ai.stuckT >= 4) { ai.path = []; ai.stuckT = 0; ai.wait = rand(0.1, 0.6); }
        } else if (ai.stuckT >= 5) {
          // still wedged: give up on this goal and think again
          ai.path = [];
          ai.stuckT = 0;
          ai.wait = rand(0.1, 0.4);
          // whoever we were going after can't be got at from here: leave him be a while
          if (ai.target) ai.ignore = { id: ai.target, until: now + rand(5000, 9000) };
          if (ai.docTg) ai.shun = { id: ai.docTg, until: now + rand(6000, 10000) };
          ai.target = 0;
          ai.scanT = rand(0.8, 1.5);
          // and whatever work we were going to (a frame to hammer, a gun to serve) waits too
          ai.build = 0;
          if (ai.gun) { releaseGun(room, b); ai.gunRest = now + rand(6000, 10000); }
        } else if (ai.stuckT === 2 && onField && stickMagic(room, b, now)) {
          // wedged against a wall low enough to climb: Stick, and up it
          ai.stuckT = 0;
        } else if (ai.stuckT >= 2) unstick(env, b, mx, mz, !!fight);
      } else ai.stuckT = 0;
    }
  } else {
    ai.checkT = 0.6;
    ai.lastX = b.x; ai.lastZ = b.z;
  }
  if (b.buffUntil > now) { mx *= CHARGE.speed; mz *= CHARGE.speed; }
  else if (b.flyUntil > now) { mx *= CHARGE.fly.speed; mz *= CHARGE.fly.speed; }
  // the Other slot: a comrade's standard nearby quickens him; malt does, then the crash slows him
  const ik = itemSpeedK(b.rally, b.maltUntil > now, b.crashUntil > now);
  if (ik !== 1) { mx *= ik; mz *= ik; }
  // hamstrung by a heavy sabre, or stunned by a knife's hilt
  if (b.stunUntil > now) { mx = 0; mz = 0; } else if (b.slowUntil > now) { mx *= AFFLICT.slow; mz *= AFFLICT.slow; }
  // the enemy's caltrops slow anyone crossing them
  if (caltropsAt(room.structs, b.team, b.x, b.y, b.z)) { mx *= CALTROP.slow; mz *= CALTROP.slow; }
  // hop over low clutter when wedged, or when steering finds no way round
  let jump = (ai.stuckT > 0 || ai.blocked) && b.ground && Math.random() < 0.15 && !ai.leap;
  // the Convoy: no hopping about (out of a window is under the wheels); a gap between the cars ahead, going along the
  // train, is jumped; any other drop ahead (off the side of a car) he won't walk into
  const convoy = room.env.map === 'convoy' && !rider && regionOf(b.x) === 'field';
  if (convoy) {
    jump = false;
    const sp = Math.hypot(mx, mz);
    if (ai.hop) {
      // across a gap: committed to it till he lands
      if (b.ground && ai.hop.t > 0.15) ai.hop = null;
      else { ai.hop.t += dt; mx = ai.hop.vx; mz = 0; }
    } else if (sp > 0.5 && b.ground) {
      const ax = b.x + (mx / sp) * 0.9, az = b.z + (mz / sp) * 0.9;
      if (env.groundAt(ax, az, b.y + PLAYER.STEP) < b.y - 0.8) {
        // (only on his way somewhere, down the middle of the train: in a fight he holds his car)
        if (!fight && Math.abs(mx) > sp * 0.85 && Math.abs(b.z - trainZ(b.team)) < 0.7) {
          jump = true;
          ai.hop = { vx: Math.sign(mx) * b.speed * 1.3, t: 0 };
          mx = ai.hop.vx; mz = 0;
        } else { mx = 0; mz = 0; }
      }
    }
  }
  // Float's leap carries him at its own pace (nothing slows him in the air)
  if (ai.leap) { mx = ai.leap.vx; mz = ai.leap.vz; }
  b.rider = rider;
  // Stick: up a wall he walks into (one low enough to climb), and hauled over the top when the wall runs out
  let clung = null;
  if (b.stickUntil > now && !rider && !ai.leap && !ai.mantle && b.stunUntil <= now && !(b.wingsUntil > now)) {
    const sp = Math.hypot(mx, mz);
    const c = sp > 0.5 ? env.contact(b, PLAYER.R + 0.14, 0.3, Math.min(1.5, (b.h || PLAYER.H) - 0.2)) : null;
    if (c && !(c.train > 0) && -(mx * c.nx + mz * c.nz) / sp > 0.5 && (ai.clung || climbable(room, b))) clung = c;
  }
  if (!clung && ai.clung) {
    if (!b.ground) { b.vy = 4.6; ai.mantle = { vx: -ai.clung.nx * 3.2, vz: -ai.clung.nz * 3.2, t: 0.4 }; }
    ai.clung = null;
  }
  if (ai.mantle) {
    mx = ai.mantle.vx; mz = ai.mantle.vz;
    ai.mantle.t -= dt;
    if (ai.mantle.t <= 0 || b.stickUntil <= now) ai.mantle = null;
  }
  if (clung) {
    ai.clung = { nx: clung.nx, nz: clung.nz };
    const mdn = mx * clung.nx + mz * clung.nz;
    stepClimb(env, b, (mx - mdn * clung.nx) * 0.4 - clung.nx * 0.9, 3.4, (mz - mdn * clung.nz) * 0.4 - clung.nz * 0.9, dt);
    b.vy = 0;
    flags |= F.CLING | F_MOVE;
  } else
  // Wings: fly as a soldier does (across at the wings' pace, up and down at their climb)
  if (b.wingsUntil > now && !rider && !ai.leap && b.stunUntil <= now) {
    const sp = Math.hypot(mx, mz);
    if (sp > 0.5) { const k = Math.min(WINGS.speed, sp * WINGS.speed / b.speed) / sp; mx *= k; mz *= k; }
    const gy = env.groundAt(b.x, b.z, b.y + PLAYER.STEP);
    // cruise a few metres up when going somewhere or fighting at range; rise to the enemy's height (or drop to it)
    // when closing on him; climb over whatever we're stuck on; come down to earth as the wings fade
    let wantY = gy + (sp > 0.5 || fight ? 3.5 : 0);
    const o = fight && ai.target ? room.players.get(ai.target) : null;
    if (o && !o.dead && Math.hypot(o.x - b.x, o.z - b.z) < 9) wantY = o.y;
    if (ai.stuckT > 0 || ai.blocked) wantY = Math.max(wantY, b.y + 2);
    if (b.wingsUntil - now < 1800) wantY = gy;
    // (the Convoy: never down into a gap, or off the train: under the wheels)
    if (convoy && gy < CONVOY.floor - 0.3) wantY = Math.max(wantY, b.y, CONVOY.floor + 0.4);
    if (convoy && (gy < CONVOY.floor - 0.3 || b.wingsUntil - now < 2500)) {
      const d = toNearestCar(b.x, 1.2);
      if (Math.abs(d) > 0.05) { mx = Math.sign(d) * Math.min(WINGS.speed, Math.abs(d) * 6 + 1); mz = 0; }
    }
    const vy = Math.max(-WINGS.climb, Math.min(WINGS.climb, (wantY - b.y) * 2.5)) + Math.sin(now * 0.0022 + b.id) * 0.25;
    stepClimb(env, b, mx, vy, mz, dt);
    b.vy = 0;
  } else stepCharacter(env, b, mx, mz, jump, dt);
  if (ai.leap && ((b.ground && ai.leap.t > 0.12) || ai.leap.t > 3)) { ai.leap = null; ai.lastX = b.x; ai.lastZ = b.z; }
  // the Convoy: a bot keeps to his own train (off its side is under the wheels)
  if (convoy && !env.riderOf(b)) {
    const zc = trainZ(b.team), lim = CONVOY.hw - 0.45;
    if (Math.abs(b.z - zc) < CONVOY.hw + 2 && Math.abs(b.z - zc) > lim) b.z = zc + Math.sign(b.z - zc) * lim;
    b.x = Math.max(CONVOY_X + CONVOY_REAR + 0.5, Math.min(CONVOY_X + CONVOY_FRONT - 0.5, b.x));
    // in the air over a gap (and not jumping it): drift on to the nearest car
    if (!b.ground && !ai.hop && env.groundAt(b.x, b.z, b.y + PLAYER.STEP) < CONVOY.floor - 0.3) {
      const d = toNearestCar(b.x);
      b.x += Math.sign(d) * Math.min(Math.abs(d), 6 * dt);
    }
  }
  if (b.y < -30) {
    const sp = room.spawnPoint(room.siege ? 'court' : region === 'bar' ? 'bar' : 'station', b.team);
    b.x = sp.x; b.y = sp.y; b.z = sp.z; b.vy = 0;
    ai.path = [];
  }
  if (b.ground) flags |= F_GROUND;
  b.f = flags;
}

// ============================================================== steering
// Is a body standing at (x, z) (at the bot's height) pushed by any wall? A slightly slimmer probe than the body
// itself, so sliding along a wall we're touching still counts as free.
const PROBE_R = PLAYER.R * 0.92;
const _probe = { x: 0, y: 0, z: 0, rider: 0 };
function blockedAt(env, b, x, z) {
  _probe.x = x; _probe.y = b.y; _probe.z = z; _probe.rider = b.rider || 0;
  env.resolve(_probe, PROBE_R);
  return Math.abs(_probe.x - x) > 0.02 || Math.abs(_probe.z - z) > 0.02;
}
// Is the straight line from the bot out `dist` m along (ux, uz) clear?
function clearRay(env, b, ux, uz, dist) {
  for (let s = 0.45; s < dist + 0.01; s += 0.45) if (blockedAt(env, b, b.x + ux * s, b.z + uz * s)) return false;
  return true;
}
// fan of headings to try, either side of the one we want (radians)
const STEER_FAN = [0.35, 0.7, 1.05, 1.4, 1.75, 2.2, 2.7];
// Bend the wanted velocity (mx, mz) round obstacles: probe ahead, and if the way is blocked fan out to either side
// (favouring the side we've been going round, so we follow a wall instead of dithering) and take the first clear
// heading. Returns the new velocity at the same speed.
export function steer(env, b, mx, mz, look, dt) {
  const ai = b.ai;
  ai.blocked = false;
  if (ai.sideT > 0) ai.sideT -= dt;
  const sp = Math.hypot(mx, mz);
  const ux = mx / sp, uz = mz / sp;
  const dist = Math.max(0.45, Math.min(1.8, look));
  if (clearRay(env, b, ux, uz, dist)) return [mx, mz];
  let fallback = null;
  for (const a of STEER_FAN) {
    for (const side of [ai.side, -ai.side]) {
      const c = Math.cos(a * side), s = Math.sin(a * side);
      const vx = ux * c - uz * s, vz = ux * s + uz * c;
      if (clearRay(env, b, vx, vz, dist)) {
        if (side !== ai.side && ai.sideT <= 0) ai.side = side;
        ai.sideT = Math.max(ai.sideT, 0.8);
        return [vx * sp, vz * sp];
      }
      // at least a step's worth of room that way
      if (!fallback && !blockedAt(env, b, b.x + vx * 0.5, b.z + vz * 0.5)) fallback = [vx * sp, vz * sp];
    }
  }
  if (fallback) return fallback;
  ai.blocked = true;
  return [mx, mz];
}
// Wedged for a second or more: pick a clear spot a few metres off to the side (or behind) and go there first.
export function unstick(env, b, mx, mz, fighting) {
  const ai = b.ai;
  const sp = Math.hypot(mx, mz) || 1;
  const ux = mx / sp, uz = mz / sp;
  for (let i = 0; i < 12; i++) {
    const a = ai.side * rand(Math.PI * 0.4, Math.PI * 0.95);
    const c = Math.cos(a), s = Math.sin(a);
    const vx = ux * c - uz * s, vz = ux * s + uz * c;
    const d = rand(2, 4.5);
    if (!clearRay(env, b, vx, vz, d)) continue;
    if (fighting) {
      ai.evadeT = rand(0.6, 1.1);
      ai.evadeX = vx; ai.evadeZ = vz;
    } else {
      // a detour waypoint ahead of the rest of the path
      if (ai.path[0] && ai.path[0].detour) ai.path.shift();
      ai.path.unshift({ x: b.x + vx * d, z: b.z + vz * d, r: 0.7, detour: true, run: ai.path[0] && ai.path[0].run });
    }
    return;
  }
}

function boardingOpen(env, team, t) {
  if (t < 0) return false;
  const tr = env.trains[team === 0 ? 1 : 2];
  return tr.open > 0.9 && secondsToDeparture(t) > 2.5;
}

function freeTrainSeat(room, trainId, car) {
  const seats = room.world.trains[TRAINS[trainId].team].seats;
  const opts = [];
  seats.forEach((s, i) => {
    if (car != null && Math.sign(s.x) !== Math.sign(car)) return;
    if (!room.seatTaken.has(`t${trainId}:${i}`)) opts.push(i);
  });
  if (!opts.length) return -1;
  return opts[Math.floor(Math.random() * opts.length)];
}

function planStation(room, b, t) {
  const ai = b.ai;
  const trainId = b.team === 0 ? 1 : 2;
  if (boardingOpen(room.env, b.team, t)) {
    const side = TRAINS[trainId].platformSide;
    const tr = room.env.trains[trainId];
    // nearest car door
    const cx = CAR_CENTERS.reduce((best, c) => (Math.abs(tr.wx + c - b.x) < Math.abs(tr.wx + best - b.x) ? c : best), CAR_CENTERS[0]);
    ai.pathTag = 'board';
    ai.path = [
      { train: trainId, lx: cx + rand(-0.3, 0.3), lz: side * 3.0, r: 0.8, run: true },
      { train: trainId, lx: cx, lz: side * 1.2, r: 0.5 },
      { train: trainId, lx: cx, lz: 0, r: 0.5 },
    ];
    const si = freeTrainSeat(room, trainId, cx);
    if (si >= 0) {
      const seat = room.world.trains[b.team].seats[si];
      ai.path.push({ train: trainId, lx: seat.x, lz: 0, r: 0.5 });
      ai.path.push({ train: trainId, lx: seat.x, lz: seat.z, r: 0.45, seat, seatIdx: si });
    } else {
      ai.path.push({ train: trainId, lx: cx + rand(-3, 3), lz: rand(-0.3, 0.3), r: 0.6, wait: 99 });
    }
    return;
  }
  // mill about on the platform (the port's wharf, on the Naval map) or sit on a bench
  const s = b.team === 0 ? -1 : 1;
  const steam = steamFor(room.env.map, b.team);
  if (Math.random() < 0.3) {
    const seats = room.world.seats;
    const idx = [];
    seats.forEach((st, i) => { if (st.region === (steam ? 'port' : 'station') && Math.sign(st.z) === s && !room.seatTaken.has(`s${i}`)) idx.push(i); });
    if (idx.length) {
      const i = idx[Math.floor(Math.random() * idx.length)];
      ai.path = [{ x: room.world.seats[i].x, z: room.world.seats[i].z, r: 0.5, seat: room.world.seats[i], seatIdx: i }];
      return;
    }
  }
  ai.path = [{ x: (steam ? room.world.spawns.port : room.world.spawns.station)[b.team][0].x + rand(0, 64), z: s * rand(12, 22), r: 0.8 }];
  ai.wait = rand(1, 4);
}

function planRider(room, b, rider, t) {
  const ai = b.ai;
  const tr = room.env.trains[rider];
  const def = TRAINS[rider];
  if (def.kind === 'field' && tr.open > 0.9) {
    planUnload(room, b, rider);
    return;
  }
  // aboard but not seated: find a seat in this train
  const si = freeTrainSeat(room, rider, null);
  const lx = b.x - tr.wx;
  if (si >= 0) {
    const seat = room.world.trains[def.team].seats[si];
    if (Math.sign(seat.x) === Math.sign(lx) || tr.open > 0.9) {
      ai.path = [
        { train: rider, lx, lz: 0, r: 0.5 },
        { train: rider, lx: seat.x, lz: 0, r: 0.5 },
        { train: rider, lx: seat.x, lz: seat.z, r: 0.45, seat, seatIdx: si },
      ];
      return;
    }
  }
  ai.wait = rand(1, 3);
}

function planUnload(room, b, rider) {
  const ai = b.ai;
  const tr = room.env.trains[rider];
  const def = TRAINS[rider];
  const lx = b.x - tr.wx;
  const cx = CAR_CENTERS.reduce((best, c) => (Math.abs(lx - c) < Math.abs(lx - best) ? c : best), CAR_CENTERS[0]);
  const side = def.platformSide;
  const target = randomFieldPoint(room, b.team);
  ai.pathTag = 'unload';
  // the Convoy: across from the train's door into the caboose, then along our own train
  if (room.env.map === 'convoy') {
    ai.path = [
      { train: rider, lx, lz: 0, r: 0.5 },
      { train: rider, lx: cx, lz: 0, r: 0.45 },
      { train: rider, lx: cx, lz: side * 2.8, r: 0.6 },
      { x: tr.wx + cx, z: trainZ(b.team) - innerSide(b.team) * 0.4, r: 0.6, via: [] },
      ...convoyPath(room, { x: tr.wx + cx, z: trainZ(b.team), team: b.team }, target, Math.random() < 0.5),
    ];
    return;
  }
  ai.path = [
    { train: rider, lx, lz: 0, r: 0.5 },
    { train: rider, lx: cx, lz: 0, r: 0.45 },
    { train: rider, lx: cx, lz: side * 2.8, r: 0.6 },
    { x: tr.wx + cx + rand(-4, 4), z: tr.wz + side * 13.5, r: 1.2, run: true },
    ...(target.via || []).map((q) => ({ x: q.x, z: q.z, r: 1.2, run: true })),
    { x: target.x, y: target.y, z: target.z, r: 2, run: Math.random() < 0.5 },
  ];
}

function planField(room, b) {
  // holding the courthouse (Corrupted mode): take post at a window, a door or on the balcony, and keep it a while
  if (room.siege) {
    const pt = room.siege.postFor(b);
    b.ai.path = [{ x: pt.x, y: pt.y, z: pt.z, r: 0.7, wait: rand(25, 50) }];
    b.ai.wait = rand(0, 1);
    return;
  }
  const target = randomFieldPoint(room, b.team);
  if (room.env.map === 'convoy') {
    b.ai.path = convoyPath(room, b, target, Math.random() < 0.4);
    b.ai.wait = rand(0, 3);
    return;
  }
  b.ai.path = [...(target.via || []).map((q) => ({ x: q.x, z: q.z, r: 1.2, run: true })), { x: target.x, y: target.y, z: target.z, r: 2, run: Math.random() < 0.4 }];
  b.ai.wait = rand(0, 3);
}

function planBar(room, b) {
  const ai = b.ai;
  const r = Math.random();
  if (r < 0.3) {
    const opts = [];
    room.world.seats.forEach((s, i) => { if (s.region === 'bar' && !room.seatTaken.has(`s${i}`)) opts.push(i); });
    if (opts.length) {
      const i = opts[Math.floor(Math.random() * opts.length)];
      const s = room.world.seats[i];
      ai.path = [{ x: s.x, z: s.z, r: 0.7, seat: s, seatIdx: i }];
      return;
    }
  }
  if (r < 0.45 && !room.holding(b.id)) {
    // go grab a mug or bottle and throw it at someone
    let best = null, bd = 12 * 12;
    for (const pr of room.props) {
      if (pr.holder || pr.broken) continue;
      const d = (pr.x - b.x) ** 2 + (pr.z - b.z) ** 2;
      if (d < bd) { bd = d; best = pr; }
    }
    if (best) {
      ai.path = [{ x: best.x, z: best.z, r: 1.1, pick: best.id, wait: 0.2 }];
      return;
    }
  }
  if (r < 0.6) {
    ai.dance = rand(2, 5);
    ai.wait = ai.dance;
    return;
  }
  const p = randomBarPoint(room);
  if (p) ai.path = [{ x: p.x, z: p.z, r: 0.8 }];
  ai.wait = rand(0.5, 3);
}

function tryPick(room, b, propId) {
  const pr = room.props[propId];
  if (!pr || pr.holder || pr.broken || room.holding(b.id)) return;
  if ((pr.x - b.x) ** 2 + (pr.z - b.z) ** 2 > 2.5 ** 2) return;
  pr.holder = b.id;
  pr.rest = false;
  b.ai.holdT = rand(1.5, 4);
}

function throwHeld(room, b) {
  const pr = room.holding(b.id);
  if (!pr) return;
  // aim at a random nearby person (or just across the room)
  const others = [...room.players.values()].filter((p) => p !== b && regionOf(p.x) === 'bar' && Math.hypot(p.x - b.x, p.z - b.z) < 14);
  let dx, dy, dz;
  if (others.length) {
    const o = others[Math.floor(Math.random() * others.length)];
    dx = o.x - b.x; dz = o.z - b.z;
    const d = Math.hypot(dx, dz);
    dy = (o.y + 1.2 - (b.y + 1.15)) + d * 0.05;
    b.yaw = Math.atan2(-dx, -dz);
  } else {
    dx = -Math.sin(b.yaw); dz = -Math.cos(b.yaw); dy = 0.2;
  }
  const L = Math.hypot(dx, dy, dz) || 1;
  room.dropProp(pr, (dx / L) * 13, (dy / L) * 13 + 1.5, (dz / L) * 13);
  pr.thrower = b.id;
  pr.throwAt = Date.now();
}

export { BAR_X };

// ============================================================== combat
function pickTarget(room, b, now) {
  const ai = b.ai;
  let best = null, bd = Infinity;
  for (const o of room.players.values()) {
    if (o.team === b.team || o.dead || regionOf(o.x) !== 'field') continue;
    // one we gave up on (we couldn't get at him): leave him be a while
    if (ai.ignore && ai.ignore.id === o.id && now < ai.ignore.until) continue;
    let d = Math.hypot(o.x - b.x, o.z - b.z);
    if (d > 110) continue;
    // a hidden soldier (Hide, or a dark cloud) can't be seen, unless he walks right into you
    if (d > 2.5 && room.isHidden(o)) continue;
    if (o.id === ai.hurtBy) d *= 0.5; // fight back
    if (o.id === ai.target) d *= 0.8; // stick with a target
    if (d < bd && canSee(room, b, o)) { bd = d; best = o; }
  }
  return best;
}

function startReload(room, b, now) {
  return room.startReload(b, now);
}

// A comrade on fire nearby takes priority over the enemy: run over and stamp it out.
function helpBurning(room, b, dt, now) {
  if (b.burn) return null;
  let best = null, bd = 28;
  for (const o of room.players.values()) {
    if (o === b || o.team !== b.team || o.dead || !o.burn || o.burn.kind !== 'major') continue;
    if (o.burn.stampBy && o.burn.stampBy !== b.id && room.players.has(o.burn.stampBy)) continue;
    const d = Math.hypot(o.x - b.x, o.z - b.z);
    if (d < bd && Math.abs(o.y - b.y) < 2) { bd = d; best = o; }
  }
  if (!best) return null;
  const dx = best.x - b.x, dz = best.z - b.z;
  b.yaw = Math.atan2(-dx, -dz);
  b.pitch += (-0.7 - b.pitch) * Math.min(1, dt * 5);
  if (bd > FIRE.reach - 0.6) {
    if (b.weapon !== MUSKET && b.weapon !== SABRE) b.weapon = homeSlot(b);
    b.fifeOn = false;
    const m = goTo(room, b, best.x, best.z, b.speed * 1.45, now);
    return { mx: m.mx, mz: m.mz, run: true };
  }
  room.startStamp(b, best, now);
  return { mx: 0, mz: 0, stamp: best.burn && best.burn.stampBy === b.id };
}
// how close each gun wants to be before it shoots, and how long it takes to aim
const GUN_AI = {
  [MUSKET]: { engage: 60, aim: [0.8, 1.8], falloff: 100 },
  [BLUNDERBUSS]: { engage: 18, aim: [0.45, 0.9], falloff: 30 },
  [REVOLVER]: { engage: 38, aim: [0.3, 0.65], falloff: 70 },
  [CARBINE]: { engage: 50, aim: [0.6, 1.4], falloff: 85 },
  [NAVY_PISTOL]: { engage: 13, aim: [0.35, 0.7], falloff: 22 },
  [DOUBLE_PISTOL]: { engage: 30, aim: [0.35, 0.7], falloff: 60 },
  [RIFLE]: { engage: 90, aim: [1.3, 2.4], falloff: 150 },
  [HORSE_PISTOL]: { engage: 45, aim: [0.4, 0.8], falloff: 90 },
  [MOUSQUETON]: { engage: 28, aim: [0.5, 1.0], falloff: 60 },
  [FUSIL]: { engage: 55, aim: [0.5, 1.2], falloff: 95 },
  [BRASS_PISTOL]: { engage: 12, aim: [0.3, 0.6], falloff: 20 },
  [DOPPEL]: { engage: 75, aim: [1.0, 2.0], falloff: 125 },
  [REPEATER]: { engage: 65, aim: [0.55, 1.1], falloff: 110 },
  [DBL_BUSS]: { engage: 16, aim: [0.3, 0.6], falloff: 26 },
  [AXE_GUN]: { engage: 32, aim: [0.45, 0.9], falloff: 55 },
};

// the nearest enemy structure within `r` m that this bot could do something about
function nearEnemyStruct(room, b, r, melee) {
  let best = null, bd = r;
  for (const s of room.structs) {
    if (s.team === b.team) continue;
    // a gun is only any use against a finished barricade; a blade can hack at anything
    if (!melee && !(s.done && STRUCTS[s.kind].shots)) continue;
    const d = Math.hypot(s.x - b.x, s.z - b.z);
    if (d < bd && Math.abs(s.y - b.y) < 3) { bd = d; best = s; }
  }
  return best;
}
// no enemy in sight: tear down the enemy's works instead
function siege(room, b, dt, now, melee) {
  const ai = b.ai;
  const s = nearEnemyStruct(room, b, melee ? 14 : 45, melee);
  if (!s) return null;
  const S = STRUCTS[s.kind];
  const off = faceXZ(b, s.x, s.z, dt);
  const d = Math.hypot(s.x - b.x, s.z - b.z);
  // a knife's Ghost Fire burns it down quicker than any blade
  if (siegeMagic(room, b, s.x, s.z, now)) return { mx: 0, mz: 0 };
  if (melee) {
    const slot = bladeSlot(room, b), mw = room.melee(b, slot);
    if (b.weapon !== slot) { room.cancelReload(b, now); b.weapon = slot; b.fifeOn = false; }
    const reach = WEAPONS[mw].reach + Math.max(S.w, S.d) / 2 - 0.2;
    if (d > reach) return goTo(room, b, s.x, s.z, b.speed, now);
    if (now >= ai.slashAt && off < 0.5 && room.startSlash(b, Math.floor(Math.random() * 4))) {
      ai.slashAt = now + WEAPONS[mw].cooldown * 1000 + rand(80, 300);
      room.slashStruct(b, s, now);
    }
    return { mx: 0, mz: 0 };
  }
  // a gun: stand off and put rounds into the barricade
  const G = room.gun(b);
  if (b.weapon !== MUSKET) b.weapon = MUSKET;
  if (!(b.ammo > 0 && !b.reloadDone)) return room.startReload(b, now) || b.reloadDone ? { mx: 0, mz: 0, reload: true } : null;
  if (d > 30) return goTo(room, b, s.x, s.z, b.speed, now);
  ai.aimT += dt;
  if (ai.aimT >= ai.aimNeed && off < 0.1) {
    ai.aimT = 0;
    ai.aimNeed = rand(1.2, 2.4);
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    room.fireGun(b, [b.x + fx * 0.9, b.y + 1.45, b.z + fz * 0.9], [s.x, s.y + 0.8, s.z], [], null, 0, [{ s, n: G.pellets ? Math.ceil(G.pellets * 0.7) : 1 }]);
  }
  return { mx: 0, mz: 0 };
}

// ---------------------------------------------------------------- the engineer: digging in
// a work of this engineer's own side that wants hammering: a frame still going up, or one knocked about
function workToMend(room, b, r) {
  let best = null, bd = r;
  for (const s of room.structs) {
    if (s.team !== b.team || (s.done && s.hp >= structMax(s) * 0.7)) continue;
    // a half-built frame of a comrade's is as good as one of my own; a damaged work too
    const d = Math.hypot(s.x - b.x, s.z - b.z) - (s.owner === b.id ? 6 : 0);
    if (d < bd && Math.abs(s.y - b.y) < 3) { bd = d; best = s; }
  }
  return best;
}
// Where to put a new work, and which: across the way the enemy will come, a few paces ahead. `foe`: the enemy in sight
// (or null: the enemy's side of the field). Returns {kind, x, z, ry}, or null if there's nowhere (or no need).
function siteFor(room, b, foe) {
  const yaw = foe ? Math.atan2(-(foe.x - b.x), -(foe.z - b.z)) : b.team === 0 ? Math.PI : 0;
  const dFoe = foe ? Math.hypot(foe.x - b.x, foe.z - b.z) : 999;
  // close: stakes or caltrops to break their rush; further: a barricade for the regiment to shoot from
  const want = dFoe < 30 ? ['stakes', 'caltrops', 'barricade'] : Math.random() < 0.6 ? ['barricade', 'stakes', 'caltrops'] : Math.random() < 0.6 ? ['stakes', 'barricade', 'caltrops'] : ['caltrops', 'barricade', 'stakes'];
  for (const kind0 of want) {
    // the Naval map's piers, ladders and boarding doors are narrow: a bot would only wall its own side in, so on the
    // water it strews caltrops (slowing the boarders) and leaves the walls to the players
    if (room.env.map === 'naval' && kind0 !== 'caltrops') continue;
    const kind = kind0 === 'barricade' ? wallKind(room.kit(b).trowel) : kind0;
    const S = STRUCTS[kind];
    // all of this kind already standing close by: no need of another (the oldest of a far-off lot comes down instead)
    const mine = room.structs.filter((s) => s.owner === b.id && s.kind === kind);
    if (mine.length >= S.max && mine.every((s) => Math.hypot(s.x - b.x, s.z - b.z) < 45)) continue;
    // don't crowd a comrade's work
    if (room.structs.some((s) => s.team === b.team && Math.hypot(s.x - b.x, s.z - b.z) < 3.5)) continue;
    for (const da of [0, 0.45, -0.45, 0.9, -0.9]) {
      for (const r of [2.6, 3.4]) {
        const a = yaw + da;
        const x = b.x - Math.sin(a) * r, z = b.z - Math.cos(a) * r;
        if (placeProblem(room.env, room.structs, kind, x, z, yaw, b.y)) continue;
        // never wall a comrade in
        let blocked = false;
        for (const q of room.players.values()) if (q !== b && !q.dead && Math.hypot(q.x - x, q.z - z) < Math.max(S.w, S.d) / 2 + 0.6) { blocked = true; break; }
        if (!blocked) return { kind, x, z, ry: yaw };
      }
    }
  }
  return null;
}
// An engineer digs in: it lays out a work across the enemy's way and hammers it up, finishes a comrade's frame, and
// mends works that have been knocked about. `foe`: the enemy in sight, `dFoe` how far. Returns a movement command, or null.
function engineerBuild(room, b, dt, now, foe, dFoe) {
  const ai = b.ai;
  let s = ai.build ? room.structs.find((q) => q.id === ai.build) : null;
  if (s && s.done && s.hp >= structMax(s) - 1) {
    // finished: now and then, a Flame Trap cast onto it to turn it molten (once per work)
    if (canMelt(s) && ai.meltTried !== s.id && dFoe > 14) {
      ai.meltTried = s.id;
      if (Math.random() < 0.65 && onFootprint(s, b.x, b.y, b.z, MOLTEN.reach) && meltMagic(room, b, s, now)) return { mx: 0, mz: 0 };
    }
    ai.build = 0; s = null; ai.buildT = rand(3, 8);
  }
  // the enemy on top of us: down tools
  if (dFoe < 10) { ai.build = 0; ai.bridge = -1; return null; }
  // the March: a bridge not yet across (or knocked down) near us is the first work wanted
  if (room.env.map === 'march' && !s) {
    const m = bridgeWork(room, b, dt, now, dFoe);
    if (m) return m;
  }
  if (!s) {
    s = workToMend(room, b, dFoe < 25 ? 10 : 30);
    if (s) ai.build = s.id;
  }
  if (!s) {
    ai.buildT -= dt;
    if (ai.buildT > 0 || dFoe < 18) return null;
    ai.buildT = rand(2, 5);
    const site = siteFor(room, b, foe);
    if (!site) { ai.buildT = rand(6, 12); return null; }
    if (b.weapon !== SABRE) room.switchWeapon(b, SABRE);
    b.yaw = site.ry;
    if (!room.placeStruct(b, site.kind, site.x, site.z, site.ry, now)) return null;
    s = room.structs[room.structs.length - 1];
    ai.build = s.id;
  }
  if (b.weapon !== SABRE) room.switchWeapon(b, SABRE);
  const S = STRUCTS[s.kind];
  const d = Math.hypot(s.x - b.x, s.z - b.z);
  const reach = BUILD.hammerReach + Math.max(S.w, S.d) / 2 - 0.4;
  if (d > reach) {
    // stand on our own side of it to hammer
    const yaw = s.ry, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const side = (b.x - s.x) * fx + (b.z - s.z) * fz >= 0 ? 1 : -1;
    return goTo(room, b, s.x + fx * side * (S.d / 2 + 1.4), s.z + fz * side * (S.d / 2 + 1.4), b.speed * (d > 12 ? 1.35 : 1), now);
  }
  faceXZ(b, s.x, s.z, dt);
  b.pitch += (-0.5 - b.pitch) * Math.min(1, dt * 5);
  room.hammerStruct(b, s, now);
  return { mx: 0, mz: 0 };
}

// The March: an engineer throwing a bridge across. Picks a site with a span unbuilt within 45 m (keeping to it once
// chosen), walks to the end of what's built of it, and hammers. Returns a movement command, or null.
function bridgeWork(room, b, dt, now, dFoe) {
  const ai = b.ai, sites = room.world.march.bridges;
  const open = (i) => sites[i].spans.some((sp) => room.env.burned.has(sp.id));
  if (ai.bridge == null || ai.bridge < 0 || !open(ai.bridge)) {
    ai.bridge = -1;
    if (dFoe < 22 || (ai.bridgeT = (ai.bridgeT || 0) - dt) > 0) return null;
    ai.bridgeT = rand(4, 9);
    let bd = 45;
    sites.forEach((q, i) => {
      const d = Math.hypot(q.x - b.x, q.zc - b.z);
      if (d < bd && open(i)) { bd = d; ai.bridge = i; }
    });
    if (ai.bridge < 0) return null;
  }
  const site = sites[ai.bridge];
  // the unbuilt span nearest our own bank (built from our side outward)
  const s = b.team === 0 ? 1 : -1;
  const todo = site.spans.filter((sp) => room.env.burned.has(sp.id)).sort((p, q) => (p.z - q.z) * s);
  const sp = todo[0];
  if (!sp) { ai.bridge = -1; return null; }
  if (b.weapon !== SABRE) room.switchWeapon(b, SABRE);
  const tz = sp.z - s * 2.6;
  const d = Math.hypot(sp.x - b.x, tz - b.z);
  if (d > 1.2 && Math.hypot(sp.x - b.x, sp.z - b.z) > BRIDGE.reach - 0.8) return goTo(room, b, sp.x, tz, b.speed * (d > 12 ? 1.35 : 1), now);
  faceXZ(b, sp.x, sp.z, dt);
  b.pitch += (-0.4 - b.pitch) * Math.min(1, dt * 5);
  room.hammerBridge(b, ai.bridge, now);
  return { mx: 0, mz: 0 };
}

// Close quarters (bayonet, sabre, axe...): swing at him, run him down, circle a little in the clinch.
function closeIn(room, b, o, d, dt, now, ux, uz) {
  const ai = b.ai;
  if (d > 4) {
    const m = goTo(room, b, o.x, o.z, b.speed * 1.45, now, o.y);
    return { mx: m.mx, mz: m.mz, run: true };
  }
  if (d > 1.6) return { mx: ux * b.speed * 1.45, mz: uz * b.speed * 1.45, run: true };
  ai.strafeT -= dt;
  if (ai.strafeT <= 0) { ai.strafeT = rand(0.5, 1.2); ai.strafe = rand(-1, 1); }
  return { mx: -uz * ai.strafe * 2, mz: ux * ai.strafe * 2 };
}
// hidden and hurt: get away from him for a while
function retreat(room, b, o, now) {
  const dx = b.x - o.x, dz = b.z - o.z, L = Math.hypot(dx, dz) || 1;
  const m = goTo(room, b, b.x + (dx / L) * 12, b.z + (dz / L) * 12, b.speed * 1.45, now);
  return { mx: m.mx, mz: m.mz, run: true };
}

// Where to stand behind one of our molten barricades to shoot at o across it: {x, z, d (how far off it is)}, or null
// when there is none worth the walk, or we are behind it already. Worked out afresh every so often.
function moltenSpot(room, b, o, engage, now) {
  const ai = b.ai;
  if (moltenCover(room.structs, b.team, b.x, b.y, b.z, o.x - b.x, o.z - b.z)) { ai.cover = null; return null; }
  if (!ai.cover || now >= ai.cover.at) {
    ai.cover = { at: now + rand(700, 1100), spot: null };
    let bd = Infinity;
    for (const s of room.structs) {
      if (!s.molten || !s.done || s.kind !== 'barricade' || s.team !== b.team || Math.abs(s.y - b.y) > 4) continue;
      const S = STRUCTS[s.kind];
      // its face (nx, nz) and its length (ax, az); the foe must be off one face, not along its line
      const nx = Math.sin(s.ry), nz = Math.cos(s.ry), ax = Math.cos(s.ry), az = -Math.sin(s.ry);
      const foeSide = (o.x - s.x) * nx + (o.z - s.z) * nz;
      if (Math.abs(foeSide) < 2) continue;
      // three places along it, so a few comrades can share it
      const slot = ((b.id % 3) - 1) * (S.w / 2 - 0.45);
      const k = -Math.sign(foeSide) * (S.d / 2 + 0.7);
      const x = s.x + nx * k + ax * slot, z = s.z + nz * k + az * slot;
      const dFoe = Math.hypot(o.x - x, o.z - z), dMe = Math.hypot(x - b.x, z - b.z);
      if (dFoe > engage + 3 || dFoe < 6 || dMe > 24) continue;
      if (dMe < bd) { bd = dMe; ai.cover.spot = { x, z }; }
    }
  }
  const sp = ai.cover.spot;
  if (!sp) return null;
  const d = Math.hypot(sp.x - b.x, sp.z - b.z);
  return d < 0.7 ? null : { x: sp.x, z: sp.z, d };
}

// Returns a movement command while fighting, or null to carry on roaming.
function botCombat(room, b, dt, now) {
  // a bayonet fixed last tick comes off unless the fight below still wants it
  const wasFixed = b.fix;
  b.fix = false;
  if (!room.carriesGun(b)) return bladeCombat(room, b, dt, now);
  const ai = b.ai;
  const gid = room.gunId(b), G = WEAPONS[gid], GA = GUN_AI[gid] || GUN_AI[MUSKET];
  room.settleReload(b, now);
  const loaded = b.ammo > 0 && !b.reloadDone;
  const buffed = b.buffUntil > now;

  ai.scanT -= dt;
  if (ai.scanT <= 0) {
    ai.scanT = rand(0.35, 0.6);
    const tg = pickTarget(room, b, now);
    if ((tg ? tg.id : 0) !== ai.target) { ai.aimT = 0; ai.aimNeed = rand(GA.aim[0] + 0.1, GA.aim[1] + 0.1); }
    ai.target = tg ? tg.id : 0;
  }
  let o = ai.target ? room.players.get(ai.target) : null;
  if (o && room.isHidden(o) && Math.hypot(o.x - b.x, o.z - b.z) > 2.5) o = null;
  // out of powder: nothing for it but the sabre
  const dry = !loaded && !b.reloadDone && powderPlan(G, b.ammo, b.powder).n === 0;
  if (!o || o.dead || regionOf(o.x) !== 'field') {
    ai.target = 0;
    // reload whenever there's a lull
    if (b.weapon === MUSKET && b.ammo < G.cap && (b.reloadDone || startReload(room, b, now))) return { mx: 0, mz: 0, reload: true };
    if (b.weapon === SABRE) b.weapon = MUSKET;
    // then go after the enemy's works
    return dry ? siege(room, b, dt, now, true) : siege(room, b, dt, now, false);
  }
  const dx = o.x - b.x, dz = o.z - b.z;
  const d = Math.hypot(dx, dz);
  const off = face(b, o, dt);
  const ux = dx / (d || 1), uz = dz / (d || 1);
  // stall rounds hanging in the air: let them fly at him
  if (b.stalls.length) letStallsFly(room, b, o, now);
  if (ai.retreatUntil > now) return retreat(room, b, o, now);

  // an officer with his mana full sounds the Charge (a spell now) and leads it with the sabre
  const canCharge = CLASSES[b.cls].charge && d < 16 && !(b.buffUntil > now) && room.canCharge(b, now);
  // a floating reload loads itself while the blade does the work
  const floating = b.reloadDone && b.reloadFloat;
  // close quarters, an empty gun with the enemy near, or a charge in progress: draw the sabre
  const wantSabre = canCharge || dry || d < (G.pellets && loaded ? 2.5 : 4) || (buffed && d < 20) || (floating && d < 16)
    || (!loaded && d < 16 && (!b.reloadDone || b.reloadDone - now > 3500));
  // a spell for the moment: hurry the empty gun (or float it, and fight), Anger on closing in, something to throw
  if (!loaded && !b.reloadDone && !dry && reloadMagic(room, b, o, d, GA.engage, now)) return { mx: 0, mz: 0 };
  if (wantSabre && meleeMagic(room, b, o, d, now)) return { mx: 0, mz: 0 };
  if (!wantSabre && rangedMagic(room, b, o, d, now, loaded)) return { mx: 0, mz: 0 };
  // an infantryman fixes his bayonet instead (the officer's charge still wants the sabre)
  const bayo = wantSabre && !canCharge && ai.bayo && bayonetFor(gid, room.bladeId(b), room.plugged(b)) >= 0 && !floating;
  if (bayo) {
    if (!wasFixed || b.weapon !== MUSKET) { room.cancelReload(b, now); b.weapon = MUSKET; ai.slashAt = Math.max(ai.slashAt, now + rand(300, 600)); }
    b.fix = true;
  }
  if (wantSabre) {
    if (!bayo && b.weapon !== SABRE) { room.cancelReload(b, now); b.weapon = SABRE; ai.slashAt = now + rand(200, 500); }
    if (canCharge) room.botCharge(b, now, chargeSeq(room, b, o, d, now));
    const sw = room.melee(b, bayo ? MUSKET : SABRE);
    if (sw >= 0) botSwing(room, b, o, sw, d, off, now, buffed);
    return closeIn(room, b, o, d, dt, now, ux, uz);
  }

  if (b.weapon !== MUSKET) b.weapon = MUSKET;
  // a molten barricade of ours near enough: get behind it (loading on the way), and every round flies as hotshot
  const cov = moltenSpot(room, b, o, GA.engage, now);
  if (cov) {
    if (!loaded) startReload(room, b, now);
    const run = loaded && cov.d > 6;
    const m = goTo(room, b, cov.x, cov.z, b.speed * (run ? 1.35 : 1), now);
    return { mx: m.mx, mz: m.mz, run, reload: !loaded };
  }
  if (!loaded) {
    startReload(room, b, now);
    return { mx: 0, mz: 0, reload: true };
  }
  if (d > GA.engage) {
    // close the distance before shooting (but a garrison holds its post and lets them come)
    return room.siege ? { mx: 0, mz: 0 } : goTo(room, b, o.x, o.z, b.speed, now, o.y);
  }
  // stand, aim, fire
  ai.aimT += dt;
  if (ai.aimT >= ai.aimNeed && off < 0.08) {
    ai.aimT = 0;
    ai.aimNeed = rand(GA.aim[0], GA.aim[1]);
    const seen = canSee(room, b, o);
    if (!seen) { ai.target = 0; return { mx: 0, mz: 0 }; }
    // only the head shows over a barricade: a much harder shot, but a deadly one
    const headOnly = seen === 1;
    const moving = (o.f & 1) !== 0;
    const pHit = Math.max(0.15, Math.min(0.85, 0.95 - d / GA.falloff)) * (moving ? 0.7 : 1) * (headOnly ? 0.3 : 1);
    let hit, head, hits;
    if (G.pellets) {
      // how much of the cone lands on the target
      const frac = Math.max(0, Math.min(0.9, 1.05 - d / (G.falloff ? G.falloff[1] * 0.7 : 22))) * rand(0.55, 1.1) * (moving ? 0.8 : 1);
      const n = Math.min(G.pellets, Math.round(G.pellets * frac * (headOnly ? 0.3 : 1)));
      const nh = headOnly ? n : Math.round(n * rand(0, 0.25));
      hit = n > 0;
      head = nh > 0;
      hits = hit ? [{ target: o, n, nh }] : [];
      // buck and ball: the heavy ball goes where the bot aimed
      if (G.slug && Math.random() < pHit) {
        const sh = headOnly || Math.random() < 0.12 ? 2 : 1;
        if (hits.length) { hits[0].n = Math.min(G.pellets, hits[0].n + 1); hits[0].s = sh; if (sh === 2) hits[0].nh++; } else hits = [{ target: o, n: 1, nh: sh === 2 ? 1 : 0, s: sh }];
        hit = true;
        head = head || sh === 2;
      }
    } else {
      hit = Math.random() < pHit;
      head = hit && (headOnly || Math.random() < 0.12);
      hits = hit ? [{ target: o, n: 1, nh: head ? 1 : 0 }] : [];
    }
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    const mo = [b.x + fx * 0.9 + fz * -0.2, b.y + 1.45, b.z + fz * 0.9 - fx * -0.2];
    let e;
    if (hit) e = [o.x, o.y + (head ? 1.55 : 1.0), o.z];
    else {
      // miss: aim at a point beside the target and see where the ball lands
      const tx = o.x + rand(-2.5, 2.5), ty = o.y + rand(-0.6, 2.4), tz = o.z + rand(-2.5, 2.5);
      let vx = tx - mo[0], vy = ty - mo[1], vz = tz - mo[2];
      const L = Math.hypot(vx, vy, vz) || 1;
      vx /= L; vy /= L; vz /= L;
      const tt = raycastWorld(room.env, mo[0], mo[1], mo[2], vx, vy, vz, SHOT_REACH, b.team);
      e = [mo[0] + vx * tt, mo[1] + vy * tt, mo[2] + vz * tt];
    }
    room.fireGun(b, mo, e, hits);
  }
  return { mx: 0, mz: 0 };
}

// Stall rounds a bot has fired hang in the air till it lets them fly together at the enemy: a moment after the first
// (sooner once the gun has no more of them to fire, or there are a few up).
function letStallsFly(room, b, o, now) {
  const ai = b.ai;
  const mine = b.stalls.filter((st) => !st.ts);
  if (!mine.length) { ai.stallAt = 0; return; }
  if (!ai.stallAt) ai.stallAt = now + rand(1500, 3500);
  if (now < ai.stallAt && b.stallRounds > 0 && mine.length < 3) return;
  if (now < ai.stallAt - 1200) return;
  const seen = canSee(room, b, o), moving = (o.f & 1) !== 0;
  const shots = mine.map((st) => {
    const d = Math.hypot(o.x - st.x, o.z - st.z);
    const G = WEAPONS[st.w] || {};
    const hit = !!seen && Math.random() < Math.max(0.2, Math.min(0.85, 0.95 - d / 160)) * (moving ? 0.7 : 1) * (seen === 1 ? 0.3 : 1);
    const head = hit && (seen === 1 || Math.random() < 0.12);
    const n = G.pellets ? Math.max(1, Math.round(G.pellets * rand(0.3, 0.7))) : 1;
    const e = hit ? [o.x, o.y + (head ? 1.55 : 1.0), o.z] : [o.x + rand(-2.5, 2.5), o.y + rand(-0.5, 2), o.z + rand(-2.5, 2.5)];
    return { s: st.id, ex: e[0], ey: e[1], ez: e[2], hits: hit ? [[o.id, n, head ? 1 : 0, 0, 0]] : [] };
  });
  room.releaseStalls(b, shots, now);
  ai.stallAt = 0;
}

// The classes without a gun fight with a blade: an engineer's axe, or the sabre. A musician plays the fife while
// the enemy is far off; a Warlock tends the wounded; an engineer builds; an artilleryman serves his gun.
function bladeCombat(room, b, dt, now) {
  const ai = b.ai;
  const kit = kitOf(b.cls);
  const buffed = b.buffUntil > now;
  ai.scanT -= dt;
  if (ai.scanT <= 0) {
    ai.scanT = rand(0.35, 0.6);
    const tg = pickTarget(room, b, now);
    ai.target = tg ? tg.id : 0;
  }
  let o = ai.target ? room.players.get(ai.target) : null;
  if (o && room.isHidden(o) && Math.hypot(o.x - b.x, o.z - b.z) > 2.5) o = null;
  const d = o && !o.dead && regionOf(o.x) === 'field' ? Math.hypot(o.x - b.x, o.z - b.z) : Infinity;
  if (d === Infinity) o = null;
  // he has just hurt us from close by: that comes first
  const pressed = d < 7 || (o && ai.hurtBy === o.id && now - (ai.hurtAt || 0) < 2500 && d < 14);
  if (o && ai.retreatUntil > now) return retreat(room, b, o, now);
  // the Warlock: the wounded, the fallen and his comrades' wants come before the enemy, unless he is set upon
  if (kit.grimoire && !pressed) {
    const doc = doctor(room, b, dt, now, d);
    if (doc) { b.fifeOn = false; return doc; }
    if (o && d > 7 && rangedMagic(room, b, o, d, now, false)) return { mx: 0, mz: 0 };
  }
  // the artilleryman serves his gun until the enemy is on top of him
  if (kit.slot1 === 'swab' && !pressed) {
    const cr = crewGun(room, b, dt, now);
    if (cr) return cr;
  } else if (kit.slot1 === 'swab') releaseGun(room, b);
  // the engineer digs in while the enemy is still a way off
  if (kit.slot2 === 'hammer' && !pressed) {
    const bld = engineerBuild(room, b, dt, now, o, d);
    if (bld) return bld;
  }
  // a musician about to be in the thick of it: his instrument floats up and plays itself while he cuts
  if (kit.slot1 === 'fife' && o && musicMagic(room, b, o, d, now)) { b.fifeOn = false; return { mx: 0, mz: 0 }; }
  // a musician keeps playing until the enemy is close
  if (d > (kit.slot1 === 'fife' ? 20 : 32)) {
    ai.target = 0;
    if (kit.slot1 === 'fife') {
      let near = false;
      for (const q of room.players.values()) if (q !== b && q.team === b.team && !q.dead && Math.hypot(q.x - b.x, q.z - b.z) < FIFE.radius) near = true;
      if (b.weapon !== MUSKET) b.weapon = MUSKET;
      b.fifeOn = near;
      // marching about playing the tune
      if (near) return null;
    }
    // a fireball (or lightning) for an enemy coming on, while there's still ground between
    if (o && rangedMagic(room, b, o, d, now, false)) return { mx: 0, mz: 0 };
    return siege(room, b, dt, now, true);
  }
  b.fifeOn = false;
  ai.build = 0;
  const off = face(b, o, dt);
  const dx = o.x - b.x, dz = o.z - b.z;
  const ux = dx / (d || 1), uz = dz / (d || 1);
  if (meleeMagic(room, b, o, d, now) || (d > 9 && rangedMagic(room, b, o, d, now, false))) return { mx: 0, mz: 0 };
  const slot = bladeSlot(room, b), mw = room.melee(b, slot);
  if (b.weapon !== slot) { room.switchWeapon(b, slot); ai.slashAt = now + rand(200, 500); }
  botSwing(room, b, o, mw, d, off, now, buffed);
  return closeIn(room, b, o, d, dt, now, ux, uz);
}
