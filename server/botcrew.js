// Bot artillerymen serve their side's field guns: swab the bore (with their own brass-bound swab), fetch a round shot
// from the pile of balls (or canister from the crate, when the enemy is close in front), load it at the muzzle, ram
// it home, then take the trail, lay the gun on the enemy and fire. Then round again.
//
// Each gun has at most one bot crewman (`room.botCrew`: gun id -> bot id); a soldier serving it as well is welcome,
// and the bot leaves the firing to him when he is at the trail.
import { CANNON, CSTATE, workSpot, breechPos, muzzlePos, clampElev, fwdOf, isCanLoad, SHOT_GRAPE } from '../shared/cannon.js';
import { MUSKET, SHOT_W, raycastWorld } from '../shared/combat.js';
import { STRUCTS } from '../shared/structures.js';
import { rand, faceXZ, goTo } from './botsense.js';
import { hoverMagic } from './botmagic.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// how far the bot will walk to a gun, and how far it will shoot
const GUN_REACH = 150, SHOOT = { min: 12, max: 320, canister: 45 };

function crewOf(room) {
  return room.botCrew || (room.botCrew = new Map());
}
// is this bot's claim on gun c (still) good?
function claimed(room, c, b) {
  const id = crewOf(room).get(c.id);
  if (!id || id === b.id) return false;
  const q = room.players.get(id);
  return !!q && !q.dead && q.ai && q.ai.gun === c.id && room.canFight(q);
}
export function releaseGun(room, b) {
  if (!b.ai.gun) return;
  if (room.botCrew && room.botCrew.get(b.ai.gun) === b.id) room.botCrew.delete(b.ai.gun);
  b.ai.gun = 0;
}

// the gun this bot serves (picking the nearest free one of its side, if it has none)
function myGun(room, b) {
  const ai = b.ai;
  let c = ai.gun ? room.cannons.find((q) => q.id === ai.gun) : null;
  if (c && (c.team !== b.team || claimed(room, c, b) || Math.hypot(c.x - b.x, c.z - b.z) > GUN_REACH * 1.3)) { releaseGun(room, b); c = null; }
  if (!c) {
    let bd = GUN_REACH;
    for (const q of room.cannons) {
      if (q.team !== b.team || q.parked || claimed(room, q, b) || room.cannonAlight(q)) continue;
      const d = Math.hypot(q.x - b.x, q.z - b.z);
      if (d < bd) { bd = d; c = q; }
    }
    if (!c) return null;
    ai.gun = c.id;
    ai.gunIdle = 0;
    crewOf(room).set(c.id, b.id);
  }
  return c;
}

// Walk to (tx, tz) by gun c: round the side of the carriage rather than into it, when it stands between.
function walkBy(room, b, c, tx, tz, now) {
  const dx = tx - b.x, dz = tz - b.z, L = Math.hypot(dx, dz);
  if (L > 0.1) {
    // how close the straight line passes to the gun's middle
    const t = Math.max(0, Math.min(1, ((c.x - b.x) * dx + (c.z - b.z) * dz) / (L * L)));
    const px = b.x + dx * t - c.x, pz = b.z + dz * t - c.z;
    if (Math.hypot(px, pz) < CANNON.hz + 0.8 && t > 0.05 && t < 0.95) {
      // the near side of the carriage
      const [fx, fz] = fwdOf(c.ry);
      const rx = -fz, rz = fx;
      const s = (b.x - c.x) * rx + (b.z - c.z) * rz >= 0 ? 1 : -1;
      return goTo(room, b, c.x + rx * s * (CANNON.hx + 1.5), c.z + rz * s * (CANNON.hx + 1.5), b.speed, now, c.y);
    }
  }
  // (at the gun's own height: an ironclad's guns are up on her gun deck)
  return goTo(room, b, tx, tz, b.speed * (L > 12 ? 1.35 : 1), now, c.y);
}

// the best thing in front of the gun to shoot at: {x, y, z, d, id} (a soldier, or an enemy work), or null
function gunTarget(room, b, c) {
  const [fx, fz] = fwdOf(c.ry);
  const ox = c.x + fx * CANNON.trunnion, oz = c.z + fz * CANNON.trunnion, oy = c.y + CANNON.barrelY + 0.3;
  const inArc = (x, z) => c.floating || Math.abs(wrap(Math.atan2(-(x - ox), -(z - oz)) - c.ry)) <= CANNON.traverse - 0.02;
  const seen = (x, y, z) => {
    const dx = x - ox, dy = y - oy, dz = z - oz, d = Math.hypot(dx, dy, dz);
    return raycastWorld(room.env, ox, oy, oz, dx / d, dy / d, dz / d, d, -1) >= d - 0.6;
  };
  let best = null, bs = Infinity;
  for (const o of room.players.values()) {
    if (!room.validTarget(b, o) || room.isHidden(o)) continue;
    const d = Math.hypot(o.x - ox, o.z - oz);
    if (d < (c.naval ? 4 : SHOOT.min) || d > SHOOT.max || !inArc(o.x, o.z) || !seen(o.x, o.y + 1.1, o.z)) continue;
    // a knot of them is worth more than one
    let n = 0;
    for (const q of room.players.values()) if (q !== o && q.team === o.team && !q.dead && Math.hypot(q.x - o.x, q.z - o.z) < 4) n++;
    const s = d - n * 25 - (o.id === b.ai.gunTg ? 15 : 0);
    if (s < bs) { bs = s; best = { x: o.x, y: o.y, z: o.z, d, id: o.id }; }
  }
  if (best) return best;
  // an ironclad's gun, and nobody in sight through the ports: the enemy are on their gun deck, though (the crew can
  // hear them), so let fly through the port opposite, where the shot gets in among them
  if (c.naval) {
    let n = 0;
    for (const o of room.players.values()) {
      if (!room.validTarget(b, o) || o.y < c.y - 1 || Math.abs(Math.abs(o.z) - 10) > 6.5 || Math.abs(o.x - c.x) > 14) continue;
      n++;
    }
    if (n) {
      const ez = -Math.sign(c.z) * 3.75, d = Math.abs(ez - oz);
      return { x: c.x + rand(-0.4, 0.4), y: c.y + CANNON.barrelY - 0.75, z: ez, d, id: 0 };
    }
  }
  // nobody in sight: the enemy's barricades
  for (const s of room.structs) {
    if (s.team === b.team || !s.done || !STRUCTS[s.kind].shots) continue;
    const d = Math.hypot(s.x - ox, s.z - oz);
    if (d < SHOOT.min || d > 160 || !inArc(s.x, s.z)) continue;
    if (d < bs) { bs = d; best = { x: s.x, y: s.y + 0.2, z: s.z, d, id: 0 }; }
  }
  return best;
}
// is an enemy close in front of the gun (worth canister)?
function closeInFront(room, b, c) {
  const [fx, fz] = fwdOf(c.ry);
  for (const o of room.players.values()) {
    if (!room.validTarget(b, o)) continue;
    const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
    if (d < SHOOT.canister && (dx * fx + dz * fz) / (d || 1) > 0.8) return true;
  }
  return false;
}

// Lay the gun on (x, y, z): the turn of the barrel on the carriage and its elevation for a ball at CANNON.speed to come
// down there, leading a man who is moving. Returns {a, e, ry?} or null if it can't bear.
function lay(room, b, c, t, now) {
  const ai = b.ai;
  let tx = t.x, tz = t.z;
  // lead a moving target (from where he was the last time we looked)
  const seen = ai.gunSeen;
  if (t.id && seen && seen.id === t.id && now - seen.at > 80 && now - seen.at < 1500) {
    const vx = (t.x - seen.x) / ((now - seen.at) / 1000), vz = (t.z - seen.z) / ((now - seen.at) / 1000);
    const T = t.d / (CANNON.speed * 0.97);
    tx += vx * T * rand(0.5, 1); tz += vz * T * rand(0.5, 1);
  }
  ai.gunSeen = { id: t.id, x: t.x, z: t.z, at: now };
  const [fx, fz] = fwdOf(c.ry);
  const ox = c.x + fx * CANNON.trunnion, oz = c.z + fz * CANNON.trunnion;
  const yaw = Math.atan2(-(tx - ox), -(tz - oz));
  const a = c.floating ? 0 : wrap(yaw - c.ry);
  if (Math.abs(a) > CANNON.traverse) return null;
  // the elevation: the flatter arc that lands on it (the ball skips on, so a little short is no loss)
  const v = CANNON.speed, g = CANNON.gravity;
  let e = c.e;
  for (let k = 0; k < 2; k++) {
    const m = muzzlePos({ ...c, a, e, ry: c.floating ? yaw : c.ry });
    const x = Math.hypot(tx - m.x, tz - m.z), dy = t.y + 0.7 - m.y;
    const disc = v ** 4 - g * (g * x * x + 2 * dy * v * v);
    e = disc < 0 ? CANNON.elevMax : Math.atan((v * v - Math.sqrt(disc)) / (g * x));
  }
  // a gunner's eye isn't perfect
  const err = 1 + t.d / 120;
  return { a: Math.max(-CANNON.traverse, Math.min(CANNON.traverse, a + rand(-0.008, 0.008) * err)), e: clampElev(e + rand(-0.005, 0.005) * err, c), ry: c.floating ? yaw : undefined };
}

// Serve the gun. Returns a movement command, or null when there's no gun to serve (or nothing to do at it for now).
export function crewGun(room, b, dt, now) {
  const ai = b.ai;
  if (!room.cannons || !room.cannons.length || room.siege || !room.canFight(b) || !room.canAttack(b)) return null;
  if (ai.gunRest > now) return null;
  const c = myGun(room, b);
  if (!c) return null;
  // a gun burning in ghostly fire can't be served: find another
  if (room.cannonAlight(c, now)) { releaseGun(room, b); return null; }
  const home = MUSKET; // the artilleryman's own swab is his slot 1
  const ws = workSpot(c);
  const atWork = Math.hypot(ws.x - b.x, ws.z - b.z) < 1.1 && Math.abs(b.y - c.y) < 1.5;
  if (c.state === CSTATE.FOUL || c.state === CSTATE.LOADED) {
    // someone else is at the muzzle with a swab: let him get on with it, and wait by the trail
    if (c.work && c.work.by !== b.id) return standBy(room, b, c, dt, now);
    if (b.carryShot && c.state === CSTATE.FOUL) { /* (keep it in the arms till the bore is clean) */ }
    if (!atWork) return walkBy(room, b, c, ws.x, ws.z, now);
    if (b.weapon !== home) room.switchWeapon(b, home);
    faceXZ(b, c.x, c.z, dt);
    b.pitch += (-0.25 - b.pitch) * Math.min(1, dt * 5);
    if (!c.work) room.workCannon(b, c);
    ai.gunIdle = 0;
    return { mx: 0, mz: 0 };
  }
  if (c.state === CSTATE.CLEAN) {
    if (b.carryShot) {
      if (!atWork) return walkBy(room, b, c, ws.x, ws.z, now);
      if (b.weapon !== SHOT_W) room.switchWeapon(b, SHOT_W);
      faceXZ(b, c.x, c.z, dt);
      room.workCannon(b, c);
      return { mx: 0, mz: 0 };
    }
    // an ironclad's gun: grapeshot (it carries its own charge), or an empty charge and then chain or bar shot on it
    if (c.naval) {
      if (!ai.navLoad) ai.navLoad = Math.random() < 0.5 ? 'grape' : Math.random() < 0.5 ? 'chain' : 'bar';
      const kind = c.charged ? (ai.navLoad === 'grape' ? 'chain' : ai.navLoad) : ai.navLoad === 'grape' ? 'grape' : 'charge';
      const at = c.racks[kind];
      if (Math.hypot(at.x - b.x, at.z - b.z) > CANNON.crateReach - 0.4 || Math.abs(b.y - c.y) > 1.5) return walkBy(room, b, c, at.x, at.z, now);
      faceXZ(b, at.x, at.z, dt);
      if (room.takeKit(b, c, kind) && kind !== 'charge') ai.navLoad = '';
      return { mx: 0, mz: 0 };
    }
    // canister for an enemy close in front, round shot otherwise
    const can = closeInFront(room, b, c);
    const at = can ? c.crate : c.balls;
    if (Math.hypot(at.x - b.x, at.z - b.z) > CANNON.crateReach - 0.4) return walkBy(room, b, c, at.x, at.z, now);
    faceXZ(b, at.x, at.z, dt);
    room.takeKit(b, c, can ? 'canister' : 'shot');
    return { mx: 0, mz: 0 };
  }
  // READY: take the trail, lay the gun and fire (unless a soldier is already there to do it)
  const bp = breechPos(c);
  for (const q of room.players.values()) {
    if (q.bot || q.team !== b.team || q.dead) continue;
    if (Math.hypot(q.x - bp.x, q.z - bp.z) < 2.6) return standBy(room, b, c, dt, now);
  }
  if (Math.hypot(bp.x - b.x, bp.z - b.z) > 1.0 || Math.abs(b.y - c.y) > 1.5) return walkBy(room, b, c, bp.x, bp.z, now);
  if (b.weapon !== home) room.switchWeapon(b, home);
  const t = gunTarget(room, b, c);
  const m = t ? lay(room, b, c, t, now) : null;
  if (!m) {
    // the enemy is there, but round to the side where the gun can't bear: lift it (Float + Ignis), and it turns freely
    if (!c.floating && gunTarget(room, b, { ...c, floating: true }) && hoverMagic(room, b, c, now)) return { mx: 0, mz: 0 };
    // nothing in front of the gun: watch down the barrel a while, then go and do something else for a bit
    faceXZ(b, c.x + fwdOf(c.ry)[0] * 10, c.z + fwdOf(c.ry)[1] * 10, dt);
    ai.gunIdle = (ai.gunIdle || 0) + dt;
    if (ai.gunIdle > 25) { ai.gunIdle = 0; ai.gunRest = now + rand(10000, 18000); }
    return { mx: 0, mz: 0 };
  }
  ai.gunIdle = 0;
  // the gun swings round to bear (the barrel turns on the carriage) and the gunner sights along it
  if (t.id !== ai.gunTg) { ai.gunTg = t.id; ai.gunAim = 0; ai.gunAimNeed = rand(0.9, 1.8); }
  room.aimCannon(b, c, m);
  faceXZ(b, c.x + Math.sin(-(c.ry + c.a)) * 10, c.z - Math.cos(c.ry + c.a) * 10, dt);
  ai.gunAim = (ai.gunAim || 0) + dt;
  // canister is wasted on anything far off: wait for them to come on (or fire at a work, whatever is there)
  if ((isCanLoad(c.load) && t.d > 70 && t.id) || (c.load === SHOT_GRAPE && t.d > 140 && t.id)) return { mx: 0, mz: 0 };
  if (ai.gunAim >= ai.gunAimNeed) {
    ai.gunAim = 0;
    room.fireCannon(b, c, m, now);
  }
  return { mx: 0, mz: 0 };
}
// waiting on a comrade at the gun: stand off to the side of the trail
function standBy(room, b, c, dt, now) {
  const [fx, fz] = fwdOf(c.ry);
  const rx = -fz, rz = fx;
  const tx = c.x + rx * (CANNON.hx + 1.6) - fx * 1.2, tz = c.z + rz * (CANNON.hx + 1.6) - fz * 1.2;
  if (Math.hypot(tx - b.x, tz - b.z) > 1.2) return walkBy(room, b, c, tx, tz, now);
  faceXZ(b, c.x, c.z, dt);
  return { mx: 0, mz: 0 };
}
