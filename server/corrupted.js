// Corrupted mode (the Fallen update): a room whose Union garrison holds the Appomattox courthouse against waves of
// corrupted soldiers. The corrupted are players on team 1 (`bot` and `zombie`), so every weapon, hitbox and spell
// works on them as on anyone; this module raises them, walks them (they shuffle at the nearest defender and claw
// him), runs the waves, and scatters the bandages and powder they drop.
import { CORRUPT, regionOf } from '../shared/constants.js';
import { CLAW_W, F, raycastWorld, wavesFor } from '../shared/combat.js';
import { stepCharacter } from '../shared/physics.js';
import { findRoute } from './nav.js';
import { steer } from './bots.js';

const rand = (a, b) => a + Math.random() * (b - a);
const r2 = (v) => Math.round(v * 100) / 100;
// seconds a corrupted soldier takes to claw his way up out of the earth (he can't move or strike meanwhile)
const RISE = 1.4;
// how long a fallen corrupted soldier lies before he crumbles to ash (and leaves the roster)
const CRUMBLE = 4;
const ZNAMES = ['Corrupted Private', 'Corrupted Corporal', 'Corrupted Sergeant', 'Hollow Rifleman', 'Fallen Picket', 'Blighted Drummer',
  'Ashen Zouave', 'Withered Trooper', 'Grave-Risen Gunner', 'Lost Skirmisher', 'Faceless Sapper', 'Rotted Color Guard'];
// nickels: a corrupted soldier put down (paid when the wave is beaten), each wave beaten, and the whole stand won
const PAY = { kill: 1, head: 1, wave: 3, win: 25 };

export class Siege {
  constructor(room) {
    this.room = room;
    this.court = room.world.court;
    this.nextDrop = 1;
    this.drops = [];
    this.reset(Date.now());
  }
  // a fresh stand: back to before the first wave
  reset(now) {
    this.state = 'wait';
    this.wave = 0;
    this.next = now + CORRUPT.first * 1000;
    this.toSpawn = 0;
    this.spawnAt = 0;
    this.result = null;
    this.lastLeft = -1;
    this.sentAt = 0;
    for (const d of [...this.drops]) this.endDrop(d, 0);
    // the posts the garrison's bots have taken: post index -> bot id
    this.posts = new Map();
  }

  // ---------------------------------------------------------------- who is who
  zombies() {
    const out = [];
    for (const p of this.room.players.values()) if (p.zombie) out.push(p);
    return out;
  }
  defenders(alive = false) {
    const out = [];
    for (const p of this.room.players.values()) if (!p.zombie && p.team === 0 && (!alive || (!p.dead && regionOf(p.x) === 'field'))) out.push(p);
    return out;
  }
  // corrupted still to come or still standing this wave
  left() {
    let n = this.toSpawn;
    for (const p of this.room.players.values()) if (p.zombie && !p.dead) n++;
    return n;
  }
  msg() {
    return { t: 'siege', st: this.state, w: this.wave, n: CORRUPT.waves, next: this.next, left: this.left(), res: this.result || undefined };
  }
  dropMsg(d) {
    return { id: d.id, k: d.kind, x: r2(d.x), y: r2(d.y), z: r2(d.z) };
  }
  broadcast() {
    this.lastLeft = this.left();
    this.sentAt = Date.now();
    this.room.broadcast(this.msg());
  }
  // a post (a window, a door, the balcony) for a garrison bot: his own if he has one, else a free one
  postFor(b) {
    const list = this.court.defend;
    for (const [i, id] of this.posts) if (id === b.id) { if (Math.random() < 0.7) return list[i]; this.posts.delete(i); }
    for (const [i, id] of this.posts) if (!this.room.players.has(id)) this.posts.delete(i);
    const free = list.map((p, i) => i).filter((i) => !this.posts.has(i));
    const i = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * list.length);
    this.posts.set(i, b.id);
    return list[i];
  }

  // ---------------------------------------------------------------- the waves
  tick(now, dt) {
    const room = this.room;
    let crumbled = 0;
    for (const z of this.zombies()) {
      if (z.dead) {
        if (now >= z.removeAt) { this.removeZombie(z); crumbled++; }
        continue;
      }
      if (room.frozen(z, now)) { z.f &= ~F.MOVE; continue; }
      updateZombie(this, z, dt, now);
    }
    if (crumbled) room.broadcastRoster();
    this.stepDrops(now);
    if ((this.state === 'wait' || this.state === 'rest') && now >= this.next) this.startWave(this.wave + 1, now);
    else if (this.state === 'fight') {
      // they come in a trickle, a few at a time, never more than so many on the field at once
      if (this.toSpawn > 0 && now >= this.spawnAt) {
        let alive = 0;
        for (const p of room.players.values()) if (p.zombie && !p.dead) alive++;
        const n = Math.min(this.toSpawn, Math.max(0, CORRUPT.alive - alive), 1 + Math.floor(Math.random() * (1 + Math.min(3, this.wave / 3))));
        if (n > 0) {
          for (let i = 0; i < n; i++) this.spawnZombie(now);
          this.toSpawn -= n;
          room.broadcastRoster();
        }
        this.spawnAt = now + rand(500, 1400) / (1 + this.wave * 0.06);
      }
      if (this.toSpawn === 0 && this.left() === 0) this.waveBeaten(now);
      else if (this.defenders().length && !this.defenders(true).length) this.fallen(now);
    } else if (this.state === 'over' && now >= this.next) this.restart(now);
    // keep everyone's count of the corrupted left up to date (a few times a second at most)
    if (this.state === 'fight' && this.left() !== this.lastLeft && now - this.sentAt > 250) this.broadcast();
  }
  startWave(n, now) {
    const room = this.room;
    this.wave = n;
    this.state = 'fight';
    this.toSpawn = CORRUPT.count(n);
    this.spawnAt = now + 1500;
    // the fallen rise again for the new wave
    for (const p of this.defenders()) if (p.dead) { p.respawnAt = now; room.placeForPhase(p); }
    room.broadcast({ t: 'fx', k: 'wave', w: n });
    this.broadcast();
    console.log(`[room ${room.id}] corrupted wave ${n}: ${this.toSpawn}`);
  }
  waveBeaten(now) {
    const room = this.room;
    // the nickels earned this wave: the kills, and the wave itself
    for (const p of this.defenders()) {
      if (p.bot) continue;
      const n = (p.siegeN || 0) + PAY.wave;
      p.siegeN = 0;
      room.award(p, n, `holding the courthouse through wave ${this.wave}`);
    }
    if (this.wave >= CORRUPT.waves) {
      this.state = 'over';
      this.next = now + CORRUPT.after * 1000;
      this.result = { win: 1, w: this.wave, players: this.report() };
      for (const p of this.defenders()) {
        if (p.bot) continue;
        // the Juggernaut is earned: ten waves beaten in one stand
        if (!p.fallen) {
          p.fallen = true;
          room.send(p, { t: 'unlock', c: 8, waves: wavesFor(8) });
        }
        room.award(p, PAY.win, 'the courthouse holds');
      }
      room.broadcast({ t: 'fx', k: 'siegeWin' });
    } else {
      this.state = 'rest';
      this.next = now + CORRUPT.rest * 1000;
      // the fallen are back on their feet for the breather, too
      for (const p of this.defenders()) if (p.dead) { p.respawnAt = now; room.placeForPhase(p); }
    }
    this.broadcast();
  }
  // every defender is down: the courthouse falls
  fallen(now) {
    const room = this.room;
    this.state = 'over';
    this.next = now + CORRUPT.after * 1000;
    this.result = { win: 0, w: this.wave, players: this.report() };
    // what was earned in the waves beaten is still paid (the kills of the lost wave too)
    for (const p of this.defenders()) if (!p.bot && p.siegeN) { room.award(p, p.siegeN, 'the corrupted you put down'); p.siegeN = 0; }
    room.broadcast({ t: 'fx', k: 'siegeLost' });
    this.broadcast();
    console.log(`[room ${room.id}] the courthouse fell at wave ${this.wave}`);
  }
  report() {
    return this.defenders().map((p) => ({ id: p.id, name: p.name, team: 0, bot: p.bot, k: p.kills, d: p.deaths }));
  }
  // after the results: clear the field and begin again from the first wave
  restart(now) {
    const room = this.room;
    for (const z of this.zombies()) this.removeZombie(z);
    room.clearTraps();
    room.clearStructs();
    room.grenades = [];
    room.clearNewSpells();
    for (const p of room.players.values()) { p.kills = 0; p.deaths = 0; p.siegeN = 0; }
    room.scores = [0, 0];
    this.reset(now);
    for (const p of room.players.values()) room.placeForPhase(p);
    room.broadcastRoster();
    this.broadcast();
  }

  // ---------------------------------------------------------------- the corrupted
  spawnZombie(now) {
    const room = this.room;
    const pts = this.court.zspawns.filter((s) => s.from <= this.wave);
    let sp = null;
    for (let i = 0; i < 8 && !sp; i++) {
      const s = pts[Math.floor(Math.random() * pts.length)];
      const x = s.x + rand(-1.2, 1.2), z = s.z + rand(-1.2, 1.2);
      if (room.env.isFree(x, 0, z, 0.5)) sp = { x, z };
    }
    if (!sp) { const s = pts[0]; sp = { x: s.x, z: s.z }; }
    const z = room.newPlayer(1, ZNAMES[Math.floor(Math.random() * ZNAMES.length)], true);
    z.zombie = true;
    z.x = sp.x; z.y = 0; z.z = sp.z; z.vy = 0;
    z.yaw = Math.atan2(-(this.court.x - sp.x), -(0 - sp.z));
    z.hp = CORRUPT.hp(this.wave);
    z.powder = 0;
    z.speed = CORRUPT.speed(this.wave) * rand(0.85, 1.15);
    z.ai = {
      riseUntil: now + RISE * 1000, target: 0, blow: null, scanAt: 0, via: null, viaAt: 0, tx: 0, tz: 0, clawAt: now + RISE * 1000 + rand(200, 800),
      side: Math.random() < 0.5 ? 1 : -1, sideT: 0, blocked: false, lastX: z.x, lastZ: z.z, checkT: 1, stuckT: 0, hurtBy: 0,
      // a shamble: each one lurches at his own pace
      sway: rand(0, Math.PI * 2),
    };
    room.broadcast({ t: 'fx', k: 'rise', id: z.id, x: r2(z.x), z: r2(z.z) });
    return z;
  }
  removeZombie(z) {
    this.room.broadcast({ t: 'fx', k: 'ash', id: z.id, x: r2(z.x), y: r2(z.y), z: r2(z.z) });
    this.room.removePlayer(z);
  }
  // a death in the courthouse: the corrupted crumble, the garrison waits for the next wave
  onKill(v, a, head, now) {
    if (v.zombie) {
      v.removeAt = now + CRUMBLE * 1000;
      v.respawnAt = now + 864e5;
      if (a && !a.bot && a.team === 0) a.siegeN = (a.siegeN || 0) + PAY.kill + (head ? PAY.head : 0);
      // now and then he drops something worth having
      const r = Math.random();
      if (r < CORRUPT.drop.bandage) this.addDrop('bandage', v.x, v.y, v.z, now);
      else if (r < CORRUPT.drop.bandage + CORRUPT.drop.powder) this.addDrop('powder', v.x, v.y, v.z, now);
    } else {
      // no respawning in the middle of a wave: you rise again with the next one
      v.respawnAt = now + 864e5;
    }
  }

  // ---------------------------------------------------------------- what the corrupted drop
  addDrop(kind, x, y, z, now) {
    const d = { id: this.nextDrop++, kind, x, y: this.room.env.groundAt(x, z, y + 0.8) + 0.05, z, until: now + CORRUPT.drop.life * 1000 };
    this.drops.push(d);
    this.room.broadcast({ t: 'drop', d: this.dropMsg(d) });
  }
  endDrop(d, by) {
    this.drops = this.drops.filter((q) => q !== d);
    this.room.broadcast({ t: 'dropGone', id: d.id, by: by ? by.id : 0, k: d.kind });
  }
  stepDrops(now) {
    if (!this.drops.length) return;
    const R = CORRUPT.drop.reach, room = this.room;
    for (const d of [...this.drops]) {
      if (now > d.until) { this.endDrop(d, null); continue; }
      for (const p of this.defenders(true)) {
        if (Math.hypot(p.x - d.x, p.z - d.z) > R || Math.abs(p.y - d.y) > 1.6) continue;
        // bandages close every wound and give back some blood; a powder horn tops up the flask
        if (d.kind === 'bandage') {
          if (p.hp >= room.hpMax(p) - 0.5 && !p.bleeds.length) continue;
          p.bleeds = [];
          room.heal(p, CORRUPT.drop.heal);
        } else {
          const max = room.powderMax(p);
          if (p.powder >= max - 0.5) continue;
          p.powder = Math.min(max, p.powder + CORRUPT.drop.powder_n);
        }
        this.endDrop(d, p);
        break;
      }
    }
  }
}

// ================================================================== the corrupted's wits (such as they are)
const EYE = 1.4;
function sees(room, z, o) {
  const ox = z.x, oy = z.y + EYE, oz = z.z;
  const tx = o.x - ox, ty = o.y + 1.1 - oy, tz = o.z - oz;
  const d = Math.hypot(tx, ty, tz);
  if (d < 0.05) return true;
  return raycastWorld(room.env, ox, oy, oz, tx / d, ty / d, tz / d, d, z.team) >= d - 0.35;
}
function pickVictim(siege, z) {
  let best = null, bd = Infinity;
  for (const o of siege.defenders(true)) {
    // up or down a floor counts for a good deal: the stairs are a long way round
    let d = Math.hypot(o.x - z.x, o.z - z.z) + Math.abs(o.y - z.y) * 4;
    if (o.id === z.ai.hurtBy) d *= 0.7;
    if (o.id === z.ai.target) d *= 0.85;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function updateZombie(siege, z, dt, now) {
  const room = siege.room, ai = z.ai, env = room.env;
  z.rider = 0;
  // a claw already swinging lands a moment into the swing, if he is still in reach
  if (ai.blow && now >= ai.blow.at) {
    const v = room.players.get(ai.blow.id), dmg = ai.blow.dmg;
    ai.blow = null;
    if (v && !v.dead && room.validTarget(z, v) && Math.hypot(v.x - z.x, v.z - z.z) < CORRUPT.reach + 0.6 && Math.abs(v.y - z.y) < 1.8) {
      room.damage(v, z, CLAW_W, false, [v.x, v.y + 1.1, v.z], dmg, 2, 3);
    }
  }
  // still clawing up out of the earth
  if (now < ai.riseUntil) { z.f = F.GROUND; return; }
  // a little fire on him: he flails at it (and goes on coming); engulfed, he burns where he falls
  if (z.burn && z.burn.kind === 'major') { z.f = F.GROUND; return; }
  if (now >= ai.scanAt) {
    ai.scanAt = now + rand(500, 900);
    const o = pickVictim(siege, z);
    if ((o ? o.id : 0) !== ai.target) ai.via = null;
    ai.target = o ? o.id : 0;
  }
  const o = ai.target ? room.players.get(ai.target) : null;
  // nobody left to hunt: drift toward the courthouse
  const tx = o ? o.x : siege.court.x, tz = o ? o.z : 0;
  const dx = tx - z.x, dz = tz - z.z, dh = Math.hypot(dx, dz);
  const dy = o ? o.y - z.y : 0;
  let mx = 0, mz = 0;
  const stunned = z.stunUntil > now;
  // in reach: claw at him
  if (o && dh < CORRUPT.reach && Math.abs(dy) < 1.6 && !stunned) {
    z.yaw = Math.atan2(-dx, -dz);
    if (now >= ai.clawAt && !z.burn && sees(room, z, o)) {
      ai.clawAt = now + CORRUPT.clawCd * 1000 * rand(0.85, 1.15);
      room.broadcast({ t: 'fx', k: 'claw', id: z.id });
      ai.blow = { at: now + 280, id: o.id, dmg: CORRUPT.claw(siege.wave) };
    }
  } else if (!stunned) {
    // walk: straight at him when the way is open (and on his floor), else along a route round the walls
    let gx = tx, gz = tz;
    const direct = o && dh < 16 && Math.abs(dy) < 0.8 && sees(room, z, o);
    if (!direct) {
      const moved = Math.hypot(tx - ai.tx, tz - ai.tz) + (o && Math.abs(o.y - (ai.ty || 0)) > 2 ? 5 : 0);
      if (!ai.via || now >= ai.viaAt || moved > 4) {
        ai.viaAt = now + (dh > 30 ? rand(2800, 4200) : rand(1100, 2000));
        ai.tx = tx; ai.tz = tz; ai.ty = o ? o.y : 0;
        ai.via = findRoute(z.x, z.y, z.z, tx, tz, o ? o.y : 0) || [];
      }
      while (ai.via.length && Math.hypot(ai.via[0][0] - z.x, ai.via[0][1] - z.z) < 0.7) ai.via.shift();
      if (ai.via.length) { gx = ai.via[0][0]; gz = ai.via[0][1]; }
    } else ai.via = null;
    const ex = gx - z.x, ez = gz - z.z, ed = Math.hypot(ex, ez) || 1;
    // a lurching, swaying shuffle
    ai.sway += dt * 2.2;
    const lurch = 0.75 + 0.35 * Math.sin(ai.sway * 1.7);
    const sp = z.speed * lurch * (z.slowUntil > now ? 0.5 : 1);
    mx = (ex / ed) * sp + (-ez / ed) * Math.sin(ai.sway) * 0.35;
    mz = (ez / ed) * sp + (ex / ed) * Math.sin(ai.sway) * 0.35;
    // keep from piling into one another
    for (const q of room.players.values()) {
      if (!q.zombie || q === z || q.dead) continue;
      const sx = z.x - q.x, sz = z.z - q.z, s2 = sx * sx + sz * sz;
      if (s2 > 0.0001 && s2 < 0.81 && Math.abs(q.y - z.y) < 1) { const s = Math.sqrt(s2); mx += (sx / s) * (0.9 - s) * 2.5; mz += (sz / s) * (0.9 - s) * 2.5; }
    }
    if (Math.hypot(mx, mz) > 0.3) [mx, mz] = steer(env, z, mx, mz, Math.min(1.5, ed), dt);
    // face the way he shambles
    let dyaw = Math.atan2(-mx, -mz) - z.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    z.yaw += dyaw * Math.min(1, dt * 4);
    // wedged: plan the route again, and try going round the other side
    ai.checkT -= dt;
    if (ai.checkT <= 0) {
      ai.checkT = 1;
      if (Math.hypot(z.x - ai.lastX, z.z - ai.lastZ) < 0.35) {
        ai.stuckT++;
        ai.via = null;
        ai.viaAt = 0;
        if (ai.stuckT >= 2) { ai.side = -ai.side; ai.sideT = 1.5; }
      } else ai.stuckT = 0;
      ai.lastX = z.x; ai.lastZ = z.z;
    }
  }
  z.pitch = 0;
  stepCharacter(env, z, mx, mz, false, dt);
  // fell out of the world somehow: back to the fissure
  if (z.y < -20) {
    const s = siege.court.zspawns[0];
    z.x = s.x; z.y = 0; z.z = s.z; z.vy = 0;
  }
  z.f = (Math.hypot(mx, mz) > 0.3 ? F.MOVE : 0) | (z.ground ? F.GROUND : 0);
}
