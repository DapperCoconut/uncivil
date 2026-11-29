import { PLAYER, MAPS, WATER, waterAt } from './constants.js';
import { groundHeight } from './terrain.js';
import {
  TRAINS, trainOffset, doorOpenAmount, cycleIndex, RIDE_BOUNDS, TRAIN_EXTENT, fieldTrainDef, rideOf,
} from './train.js';

const CELL = 10;
const key = (ix, iz) => ix * 73856093 + iz * 19349663;

function makeCollider(p) {
  return {
    x: p.x, y: p.y, z: p.z,
    hx: p.sx / 2, hy: p.sy / 2, hz: p.sz / 2,
    cos: Math.cos(p.ry || 0), sin: Math.sin(p.ry || 0),
    nr: !!p.nr, door: !!p.door,
    noShot: !!p.ns, // e.g. rail fences: they stop bodies, but a ball goes between the rails
    bg: p.bg || 0, // the burnable group it belongs to (Ghost Fire), or 0
    iron: !!p.iron, // an ironclad's armour: nothing goes through it (cannon shot, fire, magic)
  };
}

// Static collision grid built from world parts (shared between rooms).
export class StaticWorld {
  constructor(parts) {
    this.grid = new Map();
    this.count = 0;
    for (const p of parts) if (p.c) this.add(makeCollider(p));
  }
  add(c) {
    const ext = Math.abs(c.hx * c.cos) + Math.abs(c.hz * c.sin);
    const exz = Math.abs(c.hx * c.sin) + Math.abs(c.hz * c.cos);
    const x0 = Math.floor((c.x - ext) / CELL), x1 = Math.floor((c.x + ext) / CELL);
    const z0 = Math.floor((c.z - exz) / CELL), z1 = Math.floor((c.z + exz) / CELL);
    c.stamp = 0;
    for (let ix = x0; ix <= x1; ix++)
      for (let iz = z0; iz <= z1; iz++) {
        const k = key(ix, iz);
        let list = this.grid.get(k);
        if (!list) this.grid.set(k, (list = []));
        list.push(c);
      }
    this.count++;
  }
}

let STAMP = 1;

// Per-room physics environment: static colliders + moving trains.
export class PhysEnv {
  constructor(staticWorld, trainParts, steamParts = null, golemParts = null) {
    this.sw = staticWorld;
    // trainParts[team] -> parts in train-local coords
    this.trainCols = trainParts.map((parts) => parts.filter((p) => p.c).map(makeCollider));
    // the steamships that carry the soldiers on the Naval map instead (the same cabins, on a hull), and the flying
    // golems' coaches (the same cabins again) that carry the Union into Fort Sumter
    this.steamCols = steamParts ? steamParts.map((parts) => parts.filter((p) => p.c).map(makeCollider)) : this.trainCols;
    this.golemCols = golemParts ? golemParts.map((parts) => parts.filter((p) => p.c).map(makeCollider)) : this.trainCols;
    this._raised = new Map();
    // wy: the height its track runs at (0 but for the golems' flight over Fort Sumter's gorge wall). A raised train's
    // colliders are copies lifted by wy, so everything that meets them (bodies, shots, rays) needs no offset in y.
    this.trains = TRAINS.map((def) =>
      def ? { def, wx: def.ox, wz: def.oz, wy: 0, solidDoors: true, open: 0, cols: this.trainCols[def.team] } : null,
    );
    this.t = -1;
    // the battlefield this room fights on ('gettysburg' | 'town'): where its field trains run
    this.map = 'gettysburg';
    // burnable cover (world parts' group ids) that Ghost Fire has burned down in this room: gone till the next battle
    this.burned = new Set();
    // engineer structures standing on the field (their colliders: see shared/structures.js)
    this.dyn = [];
    this._cols = [];
    this._ox = [];
    this._oz = [];
    this._tr = [];
    this._n = 0;
  }

  // fight the next battle on `map`: the field trains run to its depots
  // (on the Naval map the trains are steamships, and the station's lie at the port; at Fort Sumter the Union's are
  // flying golems and the Confederacy's a steamship)
  setMap(map) {
    this.map = MAPS[map] ? map : 'gettysburg';
    for (const tr of this.trains) if (tr) {
      tr.def = fieldTrainDef(tr.def.id, this.map);
      const kind = rideOf(this.map, tr.def.team);
      tr.cols = this.colsFor(kind, tr.def.team, tr.def.oy || 0);
    }
    this.setTime(this.t);
  }
  // a team's ride's colliders, lifted by oy
  colsFor(kind, team, oy) {
    const base = (kind === 'golem' ? this.golemCols : kind === 'steam' ? this.steamCols : this.trainCols)[team];
    if (!oy) return base;
    const k = `${kind}${team}:${oy}`;
    if (!this._raised.has(k)) this._raised.set(k, base.map((c) => ({ ...c, y: c.y + oy })));
    return this._raised.get(k);
  }

  setTime(t) {
    this.t = t;
    const off = trainOffset(t), back = trainOffset(t, true);
    const open = doorOpenAmount(t);
    for (let i = 1; i < 5; i++) {
      const tr = this.trains[i];
      tr.wx = tr.def.ox + (tr.def.back ? back : off);
      tr.wz = tr.def.oz;
      tr.wy = tr.def.oy || 0;
      tr.open = open;
      tr.solidDoors = open < 0.6;
    }
  }

  // structures: add or remove every collider of structure `sid`
  addDyn(cols) {
    for (const c of cols) this.dyn.push(c);
  }
  removeDyn(sid) {
    this.dyn = this.dyn.filter((c) => c.sid !== sid);
  }
  clearDyn() {
    this.dyn = [];
  }

  gather(x, z, r) {
    let n = 0;
    const stamp = ++STAMP;
    const cols = this._cols, ox = this._ox, oz = this._oz, trn = this._tr;
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let ix = x0; ix <= x1; ix++)
      for (let iz = z0; iz <= z1; iz++) {
        const list = this.sw.grid.get(key(ix, iz));
        if (!list) continue;
        for (const c of list) {
          if (c.stamp === stamp) continue;
          c.stamp = stamp;
          if (c.bg && this.burned.size && this.burned.has(c.bg)) continue;
          cols[n] = c; ox[n] = 0; oz[n] = 0; trn[n] = 0; n++;
        }
      }
    for (let i = 1; i < 5; i++) {
      const tr = this.trains[i];
      if (x + r < tr.wx + TRAIN_EXTENT.x0 || x - r > tr.wx + TRAIN_EXTENT.x1) continue;
      if (Math.abs(z - tr.wz) > TRAIN_EXTENT.z + r) continue;
      for (const c of tr.cols) {
        if (c.door && !tr.solidDoors) continue;
        cols[n] = c; ox[n] = tr.wx; oz[n] = tr.wz; trn[n] = i; n++;
      }
    }
    for (const c of this.dyn) {
      if (Math.abs(x - c.x) > c.ext + r || Math.abs(z - c.z) > c.ext + r) continue;
      cols[n] = c; ox[n] = 0; oz[n] = 0; trn[n] = 0; n++;
    }
    this._n = n;
    return n;
  }

  // Highest walkable surface under (x,z) not above maxTop.
  groundAt(x, z, maxTop, r = PLAYER.R * 0.55) {
    let h = groundHeight(x, z);
    const n = this.gather(x, z, 1);
    for (let i = 0; i < n; i++) {
      const c = this._cols[i];
      // things that don't stop bodies aren't floors either, unless they can be stood on (a floating gun's top)
      if (c.noMove && !c.walk) continue;
      const top = c.y + c.hy;
      if (top > maxTop || top <= h) continue;
      const dx = x - (c.x + this._ox[i]), dz = z - (c.z + this._oz[i]);
      const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
      if (Math.abs(lx) <= c.hx + r && Math.abs(lz) <= c.hz + r) h = top;
    }
    return h;
  }

  ceilingAt(x, z, minBottom) {
    let h = Infinity;
    const n = this.gather(x, z, 1);
    for (let i = 0; i < n; i++) {
      const c = this._cols[i];
      if (c.noMove) continue;
      const bot = c.y - c.hy;
      if (bot < minBottom || bot >= h) continue;
      const dx = x - (c.x + this._ox[i]), dz = z - (c.z + this._oz[i]);
      const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
      if (Math.abs(lx) <= c.hx && Math.abs(lz) <= c.hz) h = bot;
    }
    return h;
  }

  // Push a vertical cylinder out of solid colliders. Returns true if anything was hit.
  resolve(p, R = PLAYER.R, H = PLAYER.H) {
    let hit = false;
    const n = this.gather(p.x, p.z, R + 1);
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < n; i++) {
        const c = this._cols[i];
        if (c.noMove || (c.nr && p.rider > 0)) continue;
        const top = c.y + c.hy, bot = c.y - c.hy;
        if (top <= p.y + PLAYER.STEP || bot >= p.y + H) continue;
        const cx = c.x + this._ox[i], cz = c.z + this._oz[i];
        const dx = p.x - cx, dz = p.z - cz;
        const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
        if (Math.abs(lx) > c.hx + R || Math.abs(lz) > c.hz + R) continue;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx));
        const qz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ex = lx - qx, ez = lz - qz;
        const d2 = ex * ex + ez * ez;
        let nlx, nlz;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          if (d >= R) continue;
          const push = R - d;
          nlx = lx + (ex / d) * push;
          nlz = lz + (ez / d) * push;
        } else {
          // center inside box: push out along shallowest axis
          const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
          if (px < pz) { nlx = (lx >= 0 ? 1 : -1) * (c.hx + R); nlz = lz; }
          else { nlz = (lz >= 0 ? 1 : -1) * (c.hz + R); nlx = lx; }
        }
        p.x = cx + c.cos * nlx + c.sin * nlz;
        p.z = cz - c.sin * nlx + c.cos * nlz;
        hit = true;
      }
    }
    return hit;
  }

  // Is a standing spot free of solid geometry?
  isFree(x, y, z, R = PLAYER.R) {
    const p = { x, y, z, rider: 0 };
    this.resolve(p, R);
    return Math.abs(p.x - x) < 1e-3 && Math.abs(p.z - z) < 1e-3;
  }

  // Nearest wall touching a standing cylinder between heights y0..y1 above the feet (floors and steps don't
  // count). Returns { nx, nz, d, train, top } with (nx,nz) pointing from the wall towards the body, or null.
  contact(p, R = PLAYER.R + 0.12, y0 = 0.35, y1 = 1.5) {
    let best = null;
    const n = this.gather(p.x, p.z, R + 1);
    for (let i = 0; i < n; i++) {
      const c = this._cols[i];
      if (c.noMove || (c.nr && p.rider > 0)) continue;
      const top = c.y + c.hy, bot = c.y - c.hy;
      if (top <= p.y + y0 || bot >= p.y + y1 || top <= p.y + PLAYER.STEP) continue;
      const cx = c.x + this._ox[i], cz = c.z + this._oz[i];
      const dx = p.x - cx, dz = p.z - cz;
      const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
      if (Math.abs(lx) > c.hx + R || Math.abs(lz) > c.hz + R) continue;
      const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
      let ex = lx - qx, ez = lz - qz;
      let d = Math.hypot(ex, ez);
      if (d < 1e-6) {
        // inside: the shallow face
        const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
        if (px < pz) { ex = lx >= 0 ? 1 : -1; ez = 0; } else { ez = lz >= 0 ? 1 : -1; ex = 0; }
        d = 0;
      } else if (d > R) continue;
      const L = Math.hypot(ex, ez) || 1;
      ex /= L; ez /= L;
      if (!best || d < best.d) {
        // back to world space
        best = { nx: c.cos * ex + c.sin * ez, nz: -c.sin * ex + c.cos * ez, d, train: this._tr[i], top };
      }
    }
    return best;
  }

  riderOf(p) {
    // hanging off the side of a train counts as riding it
    if (p.cling > 0 && this.trains[p.cling]) return p.cling;
    for (let i = 1; i < 5; i++) {
      const tr = this.trains[i];
      const lx = p.x - tr.wx, lz = p.z - tr.wz, ly = p.y - tr.wy;
      if (lx > RIDE_BOUNDS.x0 && lx < RIDE_BOUNDS.x1 && Math.abs(lz) < RIDE_BOUNDS.z && ly > RIDE_BOUNDS.y0 && ly < RIDE_BOUNDS.y1)
        return i;
    }
    return 0;
  }
}

// Advance environment time and carry anything riding a train (including the 30s station<->field swap).
// bodies: array of {x,y,z,rider}
export function advanceTrains(env, bodies, newT) {
  const oldT = env.t;
  const info = [];
  for (const b of bodies) {
    const r = env.riderOf(b);
    if (r) {
      const tr = env.trains[r];
      info.push([b, r, b.x - tr.wx, b.z - tr.wz, tr.wy]);
    } else b.rider = 0;
  }
  const wrapped = oldT >= 0 && newT >= 0 && cycleIndex(newT) !== cycleIndex(oldT);
  env.setTime(newT);
  for (const [b, r, lx, lz, wy] of info) {
    const id = wrapped ? TRAINS[r].pair : r;
    if (b.cling > 0) b.cling = id;
    const tr = env.trains[id];
    b.x = tr.wx + lx;
    b.z = tr.wz + lz;
    // (from the station onto a train that flies high, or back down)
    b.y += tr.wy - wy;
    b.rider = id;
    if (wrapped) b.teleported = true;
  }
  return wrapped;
}

// Move a character. p: {x,y,z,vy,ground,rider}; (mx,mz) desired horizontal velocity.
// p.h (optional): the body's height, lower while crouching.
// p.edge (optional): sticky feet (Stick): standing on something, he won't walk off its edge (he slides along it).
const wouldFall = (env, p) => env.groundAt(p.x, p.z, p.y + PLAYER.STEP) < p.y - 0.45;
// In the water (the Naval map): is a body with its feet at y over (x, z) swimming? (feet more than WATER.swim under)
export function swimmingAt(env, x, y, z) {
  const w = waterAt(x, z);
  if (w === -Infinity || y > w - WATER.swim) return false;
  return env.groundAt(x, z, y + PLAYER.STEP) < w - WATER.swim;
}
export function stepCharacter(env, p, mx, mz, jump, dt) {
  const H = p.h || PLAYER.H;
  // swimming: slow strokes, no jumping, and the water holds him up with his head out
  const wl = waterAt(p.x, p.z);
  if (wl > -Infinity && p.y < wl - WATER.swim && env.groundAt(p.x, p.z, p.y + PLAYER.STEP) < wl - WATER.swim) {
    p.swim = true;
    mx *= WATER.swimSpeed; mz *= WATER.swimSpeed;
    jump = false;
  } else p.swim = false;
  const dx = mx * dt, dz = mz * dt;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
  for (let i = 0; i < steps; i++) {
    const ox = p.x, oz = p.z;
    p.x += dx / steps;
    p.z += dz / steps;
    env.resolve(p, PLAYER.R, H);
    // Don't step up onto something without head room (e.g. a table under a train roof): the head
    // would end up inside the ceiling collider and get shoved sideways out through the walls.
    const gNew = env.groundAt(p.x, p.z, p.y + PLAYER.STEP);
    if (gNew > p.y + 0.01 && env.ceilingAt(p.x, p.z, p.y + PLAYER.STEP + 0.01) < gNew + H) {
      p.x = ox;
      p.z = oz;
    }
    if (p.edge && p.ground && wouldFall(env, p)) {
      // sticky feet: keep the part of the step that stays on top (slide along the edge), or none of it
      const nx = p.x, nz = p.z;
      p.z = oz;
      if (wouldFall(env, p)) {
        p.x = ox; p.z = nz;
        if (wouldFall(env, p)) p.z = oz;
      }
    }
  }
  if (jump && p.ground) {
    p.vy = PLAYER.JUMP;
    p.ground = false;
  }
  p.vy -= PLAYER.G * dt;
  if (p.vy < -45) p.vy = -45;
  const prevY = p.y;
  p.y += p.vy * dt;
  if (p.vy > 0) {
    const ceil = env.ceilingAt(p.x, p.z, prevY + PLAYER.STEP + 0.01);
    if (p.y + H > ceil) {
      p.y = Math.max(prevY, ceil - H);
      p.vy = 0;
    }
  }
  const g = env.groundAt(p.x, p.z, Math.max(prevY, p.y) + PLAYER.STEP);
  if (p.y <= g) {
    p.y = g;
    p.vy = 0;
    p.ground = true;
  } else if (p.ground && p.vy <= 0 && p.y - g < 0.45) {
    p.y = g;
    p.vy = 0;
  } else p.ground = false;
  // the water: a falling body slows as it goes in, and floats with its head out (bobbing a little)
  const w = waterAt(p.x, p.z);
  if (w > -Infinity && g < w - WATER.swim) {
    const fy = w - WATER.float;
    if (p.y < w && p.vy < 0) p.vy *= Math.exp(-6 * dt);
    if (p.y < fy) { p.y += Math.min(fy - p.y, 2.5 * dt); if (p.vy < 0) p.vy = 0; }
    if (p.y < w - WATER.swim) { p.swim = true; p.ground = false; }
  }
}

// Climbing (sticky hands): move along a wall without gravity. (mx,my,mz) is the wanted velocity.
export function stepClimb(env, p, mx, my, mz, dt) {
  const H = p.h || PLAYER.H;
  const steps = Math.max(1, Math.ceil(Math.hypot(mx * dt, mz * dt) / 0.2));
  for (let i = 0; i < steps; i++) {
    p.x += (mx * dt) / steps;
    p.z += (mz * dt) / steps;
    env.resolve(p, PLAYER.R, H);
  }
  const prevY = p.y;
  p.y += my * dt;
  p.vy = 0;
  if (my > 0) {
    const ceil = env.ceilingAt(p.x, p.z, prevY + PLAYER.STEP + 0.01);
    if (p.y + H > ceil) p.y = Math.max(prevY, ceil - H);
  }
  const g = env.groundAt(p.x, p.z, Math.max(prevY, p.y) + PLAYER.STEP);
  p.ground = p.y <= g + 0.01;
  if (p.y < g) p.y = g;
}
