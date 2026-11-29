// Field guns, shared by the server (rules, the flying ball, the hover) and the client (drawing, collision, aiming).
//
// Serving a gun takes four steps, in order:
//   FOUL    the bore is fouled with burnt powder: a soldier with a swab cleans it out
//   CLEAN   clean and empty: a soldier carrying a round shot loads it at the muzzle
//   LOADED  the shot is in the mouth of the barrel: the swab (its rammer end) rams it home
//   READY   rammed and primed: whoever mans the gun (at the trail, behind it) aims and fires
// Firing fouls the bore again. A round shot is too heavy to stop: it flies through walls, barricades, trains and
// people alike, and only the earth turns it (it skips off the ground a couple of times, then rolls to a stop).
// Canister (a tin can of musket balls, from the gun's ammunition crate) is loaded and rammed the same way, but the
// can bursts at the muzzle: a cone of balls that cuts down soldiers at close range. Walls and works stop the balls.
//
// Float + Ignis lifts a gun on a red cloud for 30 seconds. A floating gun can still be served and fired, its
// carriage turns freely with the gunner's aim, and anyone who walks into it pushes it along.
import { groundHeight, floorHeight } from './terrain.js';
import { fieldOX, viewRegion, waterAt } from './constants.js';

export const CANNON = {
  // the body collider's half-extents, and its centre above the ground
  hx: 0.9, hy: 0.7, hz: 1.3, cy: 0.5,
  // the barrel's trunnions above the ground, and the muzzle ahead of them; where the gunner stands behind
  barrelY: 0.95, muzzle: 2.0, trunnion: -0.1, breech: 2.75,
  // aim: how far the barrel turns on the carriage either way, and how low and high it elevates (radians)
  traverse: 0.6, elevMin: -0.08, elevMax: 0.42,
  // the ball: muzzle speed, gravity, radius, how long it can fly, skips off the ground
  speed: 72, gravity: 9.8, r: 0.16, life: 7, bounces: 2,
  // what it does: to soldiers it passes within `hitR` of, and to the enemy's works
  damage: 120, structDamage: 450, hitR: 0.62, killSpeed: 7,
  // serving it: seconds to clean the bore and to ram the shot, with a common swab; an artilleryman's is `fancy`x as fast
  clean: 4, ram: 3, fancy: 2.2,
  // reach (m): to work the muzzle, to man the trail, to take the swab, to take a ball from the crate
  workReach: 2.3, manReach: 1.9, takeReach: 2.6, crateReach: 2.3,
  // Float + Ignis: how high it hovers, for how long, and how near the caster must be
  hover: 0.16, floatSecs: 30, floatReach: 9,
  // dragging a floating gun with the mouse: how far off it can be grabbed and held, how hard it is pulled toward the
  // point held (per second, of the gap), its top speed while dragged, and how long a drag lasts without word
  dragReach: 6, dragHold: [2.2, 5.5], dragPull: 5, dragSpeed: 7, dragStale: 400,
};
// the height of the gun's top (where a soldier can stand on it) above c.y
export const CANNON_TOP = CANNON.cy + CANNON.hy;
// is the soldier p standing on top of gun c? (feet on its top, within its footprint)
export function onCannonTop(c, p, slack = 0.12) {
  const top = c.y + CANNON_TOP;
  if (Math.abs(p.y - top) > slack) return false;
  const dx = p.x - c.x, dz = p.z - c.z, cos = Math.cos(c.ry), sin = Math.sin(c.ry);
  const lx = cos * dx - sin * dz, lz = sin * dx + cos * dz, r = 0.38 * 0.55 + 0.05;
  return Math.abs(lx) <= CANNON.hx + r && Math.abs(lz) <= CANNON.hz + r;
}
// Canister: the balls burst from the muzzle in a cone of `spread` radians and fly no further than `range` m. How many
// balls and what each does are WEAPONS[CANISTER_W] (shared/combat.js), as for any shot gun.
export const CANISTER = { spread: 0.07, range: 85 };
// what a soldier carries from a gun's stores (p.carryShot): nothing, a round shot (the pile of balls) or canister (the crate)
export const SHOT_ROUND = 1, SHOT_CANISTER = 2;
// from an artilleryman's ammo box: spherical case shot (bursts in the air over the enemy), and round shot heated red
// hot in its fire pot (hotshot) or canister set burning
export const SHOT_CASE = 3, SHOT_HOT = 4, SHOT_HOTCAN = 5;
// is this load a canister (of either kind)? a round shot (cold or hot)?
export const isCanLoad = (k) => k === SHOT_CANISTER || k === SHOT_HOTCAN;
// The ironclads' guns (the Naval map) are served from a rack of four: an empty charge (a bag of powder and no ball),
// chain shot, bar shot and grapeshot. Grapeshot carries its own charge; chain and bar shot carry none, so an empty
// charge must go down the bore first. An empty charge rammed alone fires a blank. A charge and grapeshot can be broken
// open (Q, in hand) and their powder poured into the flask; chain and bar shot have no powder in them.
export const SHOT_CHARGE = 6, SHOT_CHAIN = 7, SHOT_BAR = 8, SHOT_GRAPE = 9;
export const NAVAL_SHOT = { charge: SHOT_CHARGE, chain: SHOT_CHAIN, bar: SHOT_BAR, grape: SHOT_GRAPE };
export const isNavalLoad = (k) => k >= SHOT_CHARGE && k <= SHOT_GRAPE;
// needs an empty charge under it
export const needsCharge = (k) => k === SHOT_CHAIN || k === SHOT_BAR;
export const SHOT_NAMES = ['', 'round shot', 'canister', 'case shot', 'red-hot shot', 'burning canister', 'empty charge', 'chain shot', 'bar shot', 'grapeshot'];
// The ship's rounds. Chain and bar shot fly like round shot, but whirling: they cut a swath `hitR` m either side of
// their line, hit every soldier in it for their weapon's damage, and every piece of timber they pass through takes
// `blows` of a round shot's; they `wobble` off the line they were laid on, drop under `gravity`, and stop at the
// first thing that turns them (the earth, the water, iron). Grapeshot bursts at the muzzle like canister, in a tighter
// cone of `spread` that reaches `range` m. A blank's blast hurts whoever stands within `reach` m before the muzzle (in a
// cone of `cone` rad). `extract`: the powder a charge or a grapeshot pours into the flask when broken open.
export const SHIP_SHOT = {
  [SHOT_CHAIN]: { speed: 52, gravity: 13, hitR: 1.7, wobble: 0.035, blows: 2, struct: 600 },
  [SHOT_BAR]: { speed: 62, gravity: 11, hitR: 1.0, wobble: 0.012, blows: 3, struct: 800 },
};
export const GRAPE = { spread: 0.045, range: 160 };
export const BLANK = { reach: 5, cone: 0.55 };
export const EXTRACT = { [SHOT_CHARGE]: 30, [SHOT_GRAPE]: 14 };
export const CSTATE = { FOUL: 0, CLEAN: 1, LOADED: 2, READY: 3 };
export const CSTATE_NAMES = ['Fouled · needs swabbing', 'Clean · load a round shot or canister', 'Loaded · ram it home', 'Ready to fire'];
// an ironclad's gun (c.charged: an empty charge is down the bore, waiting for chain or bar shot, or to be rammed as a blank)
export const navalStateName = (c) => (c.state === CSTATE.CLEAN
  ? (c.charged ? 'Charged · load chain or bar shot, or ram it for a blank' : 'Clean · load grapeshot, or an empty charge')
  : CSTATE_NAMES[c.state]);

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const clampAim = (a) => Math.max(-CANNON.traverse, Math.min(CANNON.traverse, wrap(a)));
// (c: the gun, if it depresses further than a field gun can: a barbette gun's `dep`)
export const clampElev = (e, c) => Math.max(c && c.dep ? -c.dep : CANNON.elevMin, Math.min(CANNON.elevMax, e));

// forward along the ground for a yaw (forward is -z turned by yaw, as everywhere in the world)
export const fwdOf = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];
// c: {x, y, z, ry, a, e}: y is the ground (or hover) under the gun
export function barrelDir(c, out = [0, 0, 0]) {
  const yaw = c.ry + c.a, ce = Math.cos(c.e);
  out[0] = -Math.sin(yaw) * ce;
  out[1] = Math.sin(c.e);
  out[2] = -Math.cos(yaw) * ce;
  return out;
}
export function muzzlePos(c) {
  const [fx, fz] = fwdOf(c.ry);
  const d = barrelDir(c);
  const tx = c.x + fx * CANNON.trunnion, tz = c.z + fz * CANNON.trunnion;
  return { x: tx + d[0] * CANNON.muzzle, y: c.y + CANNON.barrelY + d[1] * CANNON.muzzle, z: tz + d[2] * CANNON.muzzle };
}
// where a soldier serving the muzzle stands (just in front of it, at the ground)
export function workSpot(c) {
  const [fx, fz] = fwdOf(c.ry + c.a);
  const [cx, cz] = fwdOf(c.ry);
  return { x: c.x + cx * CANNON.trunnion + fx * (CANNON.muzzle + 0.55), z: c.z + cz * CANNON.trunnion + fz * (CANNON.muzzle + 0.55) };
}
// where the gunner stands: behind the trail
export function breechPos(c) {
  const [fx, fz] = fwdOf(c.ry);
  return { x: c.x - fx * CANNON.breech, z: c.z - fz * CANNON.breech };
}

// the gun's body: one collider (the physics format). A floating gun doesn't stop bodies (it is pushed instead).
export function cannonCollider(c, out = {}) {
  out.x = c.x; out.y = c.y + CANNON.cy; out.z = c.z;
  out.hx = CANNON.hx; out.hy = CANNON.hy; out.hz = CANNON.hz;
  out.cos = Math.cos(c.ry); out.sin = Math.sin(c.ry);
  out.nr = false; out.door = false; out.stamp = 0;
  out.dyn = true; out.cannon = true; out.cid = c.id; out.sid = -c.id;
  out.ext = Math.hypot(CANNON.hx, CANNON.hz);
  out.noMove = !!c.floating;
  // even floating, its top can be stood on (and ridden about)
  out.walk = true;
  return out;
}

// corners of a w x d footprint centred on (x,z), turned by ry
function corners(x, z, ry, hw, hd) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [x + c * lx + s * lz, z - s * lx + c * lz]);
}
function rectsOverlap(a, b) {
  for (const r of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const p = r[i], q = r[(i + 1) % 4];
      const nx = -(q[1] - p[1]), nz = q[0] - p[0];
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const [x, z] of a) { const v = x * nx + z * nz; amin = Math.min(amin, v); amax = Math.max(amax, v); }
      for (const [x, z] of b) { const v = x * nx + z * nz; bmin = Math.min(bmin, v); bmax = Math.max(bmax, v); }
      if (amax < bmin || bmax < amin) return false;
    }
  }
  return true;
}
// Would a floating gun at (x,z) turned by ry run into something solid (a wall, a fence, a tree, another gun, the
// enemy's works, the edge of the field)?
export function cannonBlocked(env, c, x, z, ry) {
  if (Math.abs(x - fieldOX(x)) > (viewRegion(x) === 'town' ? 114 : 176) || Math.abs(z) > 180) return true;
  const gy = groundHeight(x, z);
  const y0 = gy + 0.25, y1 = gy + 1.6;
  const mine = corners(x, z, ry, CANNON.hx * 0.95, CANNON.hz * 0.95);
  const n = env.gather(x, z, Math.hypot(CANNON.hx, CANNON.hz) + 0.5);
  for (let i = 0; i < n; i++) {
    const o = env._cols[i];
    if (o.cannon && o.cid === c.id) continue;
    if (o.noMove && !o.cannon) continue;
    if (o.y + o.hy < y0 || o.y - o.hy > y1) continue;
    if (rectsOverlap(mine, corners(o.x + env._ox[i], o.z + env._oz[i], Math.atan2(o.sin, o.cos), o.hx, o.hz))) return true;
  }
  return false;
}

// Advance a round shot {x,y,z,vx,vy,vz,bounces,roll,rest} by dt (identical on the server and the client).
// It passes through everything but the earth. Returns 'bounce' when it skipped off the ground, 'rest' when it
// came to a stop, or ''.
export const SHOT_STEP = 1 / 60;
export function stepRoundShot(b, dt) {
  if (b.rest) return '';
  // chain and bar shot: they whirl along under their own gravity, and the first thing below them stops them dead
  const ss = b.k ? SHIP_SHOT[b.k] : null;
  if (ss) {
    b.vy -= ss.gravity * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const f = floorHeight(b.x, b.z) + CANNON.r;
    if (b.y < f) { b.y = f; b.rest = true; b.splash = waterAt(b.x, b.z) >= f - CANNON.r - 0.01; return 'rest'; }
    if (Math.abs(b.x - fieldOX(b.x)) > 230 || Math.abs(b.z) > 240 || b.y < -40) { b.rest = true; return 'rest'; }
    return '';
  }
  let ev = '';
  if (b.roll) {
    // rolling along the ground, slowing
    const k = Math.exp(-1.1 * dt);
    b.vx *= k; b.vz *= k;
    b.x += b.vx * dt; b.z += b.vz * dt;
    b.y = groundHeight(b.x, b.z) + CANNON.r;
    if (Math.hypot(b.vx, b.vz) < 2.5) { b.rest = true; ev = 'rest'; }
  } else {
    b.vy -= CANNON.gravity * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const wet = waterAt(b.x, b.z) > groundHeight(b.x, b.z);
    const g = (wet ? waterAt(b.x, b.z) : groundHeight(b.x, b.z)) + CANNON.r;
    if (b.y < g) {
      b.y = g;
      // on the water: it skips, as a ball does off a calm sea, and sinks once it is done skipping
      if (wet) {
        b.bounces = (b.bounces || 0) + 1;
        b.splash = true;
        if (b.bounces > CANNON.bounces + 1 || -b.vy > Math.hypot(b.vx, b.vz) * 0.5) { b.rest = true; b.y = waterAt(b.x, b.z) - 0.5; return 'rest'; }
        b.vy = -b.vy * 0.45; b.vx *= 0.8; b.vz *= 0.8;
        return 'bounce';
      }
      // the slope of the earth it struck
      const e = 0.5;
      const gx = (groundHeight(b.x + e, b.z) - groundHeight(b.x - e, b.z)) / (2 * e);
      const gz = (groundHeight(b.x, b.z + e) - groundHeight(b.x, b.z - e)) / (2 * e);
      const L = Math.hypot(gx, 1, gz);
      const nx = -gx / L, ny = 1 / L, nz = -gz / L;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) {
        const tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz;
        const sp = Math.hypot(b.vx, b.vy, b.vz);
        b.bounces = (b.bounces || 0) + 1;
        if (b.bounces > CANNON.bounces || -vn > sp * 0.75) {
          // dug in, or done skipping: it rolls (or stops dead if it came down steeply)
          if (-vn > sp * 0.75) { b.rest = true; ev = 'rest'; }
          else { b.roll = true; b.vx = tx * 0.6; b.vz = tz * 0.6; b.vy = 0; ev = 'bounce'; }
        } else {
          b.vx = tx * 0.72 - vn * nx * 0.38;
          b.vy = ty * 0.72 - vn * ny * 0.38;
          b.vz = tz * 0.72 - vn * nz * 0.38;
          ev = 'bounce';
        }
      }
    }
  }
  if (Math.abs(b.x - fieldOX(b.x)) > 230 || Math.abs(b.z) > 240 || b.y < -40) { b.rest = true; ev = 'rest'; }
  return ev;
}
