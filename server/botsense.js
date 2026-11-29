// What the bots see and how they get about in a fight: line of sight, facing, and walking somewhere round the walls.
// Shared by the bots' fighting (bots.js), their magic (botmagic.js) and the gun crews (botcrew.js).
import { raycastWorld, F } from '../shared/combat.js';
import { findRoute } from './nav.js';

export const EYE = 1.5;
export const rand = (a, b) => a + Math.random() * (b - a);

// line of sight from the bot's eye to a point `h` above o's feet. Every wall blocks it, the bot's own side's
// barricades too: its balls would fly through them, but it can't see through them, so it never shoots at what it
// can't see.
export function sightTo(room, b, o, h) {
  const ox = b.x, oy = b.y + EYE, oz = b.z;
  const tx = o.x - ox, ty = o.y + h - oy, tz = o.z - oz;
  const d = Math.hypot(tx, ty, tz);
  if (d < 0.01) return true;
  return raycastWorld(room.env, ox, oy, oz, tx / d, ty / d, tz / d, d, -1) >= d - 0.4;
}
// 2: the body is in view; 1: only the head (behind a barricade, say); 0: hidden
export function canSee(room, b, o) {
  if (sightTo(room, b, o, 1.0)) return 2;
  return sightTo(room, b, o, o.f & F.CROUCH ? 1.08 : 1.55) ? 1 : 0;
}
const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// turn toward (x, z); returns how far off we still are (radians)
export function faceXZ(b, x, z, dt, rate = 7) {
  const dy = wrapA(Math.atan2(-(x - b.x), -(z - b.z)) - b.yaw);
  b.yaw += dy * Math.min(1, dt * rate);
  return Math.abs(dy);
}
// turn toward soldier o, and tip the head toward his chest
export function face(b, o, dt) {
  const off = faceXZ(b, o.x, o.z, dt);
  const h = Math.hypot(o.x - b.x, o.z - b.z);
  b.pitch += (Math.atan2(o.y + 1.2 - (b.y + EYE), h) - b.pitch) * Math.min(1, dt * 6);
  return off;
}

// Walk toward (tx, tz) at speed `sp`, round the walls: when the straight line there is blocked, a route is planned on
// the nav grid and its corners followed. The route is kept while the goal stays put (a moving goal, a soldier, has it
// planned afresh now and then). Returns a movement command {mx, mz}, plus `far`: the metres left to go.
export function goTo(room, b, tx, tz, sp, now, ty = b.y) {
  const ai = b.ai;
  let r = ai.route;
  // (planned afresh when it runs stale, or the goal has moved off: not more than every 0.6 s, as routes cost)
  if (!r || now >= r.at || (Math.hypot(r.tx - tx, r.tz - tz) > 3 && now - r.made > 600)) {
    const via = findRoute(b.x, b.y, b.z, tx, tz, ty);
    r = ai.route = { tx, tz, via: via || [], made: now, at: now + (via && via.length ? 2200 : 900) + Math.random() * 400 };
  }
  let gx = tx, gz = tz;
  while (r.via.length) {
    const [vx, vz] = r.via[0];
    if (Math.hypot(vx - b.x, vz - b.z) < 0.85) { r.via.shift(); continue; }
    gx = vx; gz = vz;
    break;
  }
  const dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz) || 1;
  return { mx: (dx / d) * sp, mz: (dz / d) * sp, far: Math.hypot(tx - b.x, tz - b.z) };
}
// forget the route (stuck, say): the next goTo plans afresh from where we are
export const dropRoute = (b) => { b.ai.route = null; };

// the nearest soldier of the other side (alive, on the field) within r m, or null; with `seen`, only one in view
export function nearestEnemy(room, b, r, seen = false) {
  let best = null, bd = r;
  for (const o of room.players.values()) {
    if (o.team === b.team || o.dead || !room.canFight(o)) continue;
    const d = Math.hypot(o.x - b.x, o.z - b.z);
    if (d >= bd || (d > 2.5 && room.isHidden(o))) continue;
    if (seen && !canSee(room, b, o)) continue;
    bd = d; best = o;
  }
  return best;
}
