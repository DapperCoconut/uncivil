// The bots' magic. A bot works a spell the way a soldier does: it opens the book, inscribes the glyphs one by one,
// casts, and then does whatever the spell wants doing (throws the lit packet, looses the lightning, cooks and lobs the
// grenade, leaps, carries the gift over to a comrade) before it puts the book away again.
//
// Bots cast only where a spell earns its keep, and not too often: a Tempo when the gun is empty in a fight, a Floating
// Reload when the enemy is too close to stand and load, Anger on closing to cut, a Float leap to cross open ground
// far from the fighting, a fireball or a bolt of lightning when there's no ball to fire. Every bot has its own knack
// for it (`ai.knack`), a pause after any cast (`ai.magicAt`), and a cooldown on each spell (`ai.cd`).
//
// The Warlock is the regiment's doctor: it seeks out the hurt and heals them (Quick Mend, a Garden among several,
// bandages), raises the fallen, and with nobody to mend it goes round its comrades with gifts: red powder for an empty
// flask, premium powder, a tonic.
import {
  CASTS, SPELLS, castOf, castCost, knowsGlyph, FIREBALL, GRENADE, ZAP, DAGGER, QUICKMEND, REVIVE, TEND, GARDEN, PREMIUM,
  RAGE, WINGS, SPELLBOOK, MUSKET, SABRE, raycastWorld, kitOf, HIDE, hasBook, roundTime, GHOSTFIRE,
  BLOODMANA, CLOUD, TRAP, FIFE, DRUM, HORN, BUGLE_W, DRUM_W, HORN_W, CHARGE_S, CHARGE, F,
} from '../shared/combat.js';
import { CANNON } from '../shared/cannon.js';
import { PLAYER, regionOf } from '../shared/constants.js';
import { groundHeight } from '../shared/terrain.js';
import { walkable } from './nav.js';
import { rand, canSee, face, faceXZ, goTo, nearestEnemy } from './botsense.js';

// every cast by its key ('tempo', 'quickmend', ...): its numbers, and the glyphs that make it
const CAST = {};
for (const [k, c] of Object.entries(CASTS)) CAST[c.key] = { c, seq: k.split('+').map((n) => SPELLS.findIndex((s) => s.key === n)) };

// how long before a bot casts the same spell again (ms)
const CD = {
  tempo: 9000, hotshot: 14000, floatgun: 14000, hollow: 16000, rage: RAGE.dur * 1000 + 6000, float: 11000, ignis: 7000,
  lightning: 12000, grenade: 22000, dagger: 5000, hide: 30000, dual: 40000, ghostfire: 25000, quickmend: 1500,
  revive: 3000, garden: GARDEN.dur * 1000 + 4000, bandage: 8000, redpowder: 8000, premium: 8000, tonic: 8000, whiskey: 12000, flight: 12000,
  wings: WINGS.dur * 1000 + 10000, rico: 12000, stall: 16000, trap: 20000, stick: 8000, hover: 30000,
  cloud: CLOUD.dur * 1000 + 8000, bloodmana: BLOODMANA.dur * 1000 + 5000,
};
// the casts that load the next reload
const RELOADS = new Set(['tempo', 'hotshot', 'floatgun', 'hollow', 'rico']);
// the gifts carried over to a comrade
const GIFTS = new Set(['bandage', 'redpowder', 'tonic', 'whiskey', 'premium', 'flight']);

const grim = (b) => kitOf(b.cls).grimoire;
// does this bot's book know the cast, and could it pay for it now (keeping `spare` mana in hand)?
export function canCast(room, b, key, now, spare = 0) {
  const e = CAST[key];
  if (!e || !hasBook(b.cls)) return false;
  const kit = room.kit(b);
  if (!e.seq.every((i) => knowsGlyph(i, kit.grimoire, kit.knife, kit.officer)) || !castOf(e.seq, kit.chargeSize)) return false;
  if (e.c.charge) return false;
  if (e.c.powder && b.powder + b.premium < e.c.powder) return false;
  const have = room.mana(b, now), cost = castCost(e.c, b.cls);
  if (have >= cost + spare) return true;
  // blood magic: what mana is lacking is paid in blood (a bot keeps a good deal of it, though)
  return b.bloodManaUntil > now && b.hp - (cost - have) >= Math.max(BLOODMANA.floor, 45);
}
// is a cast under way? (the book is out, or the spell's work is still in hand)
export const casting = (b) => !!b.ai.cast;
// may this bot think about a spell now? (not straight after another; `key` off its cooldown)
export function ready(b, key, now) {
  const ai = b.ai;
  return !ai.cast && now >= (ai.magicAt || 0) && now >= ((ai.cd && ai.cd[key]) || 0);
}

// Open the book and start inscribing `key`. opt: {at: the soldier it is aimed at (id), tg: what castSpell wants as its
// target (a comrade, a body), give: the comrade a gift is for, leap: {x, y, z} where a Float leap lands, reload: start
// loading straight after, was: the slot to go back to}
export function startCast(room, b, key, now, opt = {}) {
  const ai = b.ai;
  if (!ready(b, key, now) || !canCast(room, b, key, now) || b.charm || b.flame || b.grenade || b.tend || b.tendBy) return false;
  if (!room.canFight(b) || !room.canAttack(b)) return false;
  ai.cast = { key, seq: CAST[key].seq, stage: 'draw', t: rand(0.18, 0.35), was: opt.was != null ? opt.was : b.weapon === SPELLBOOK ? -1 : b.weapon, ...opt };
  b.fix = false;
  return true;
}

// the point a spell is thrown at: a soldier's chest, a little off at range
function aimPoint(o, d, spread = 1) {
  const e = spread * Math.min(1.6, d / 30);
  return [o.x + rand(-e, e), o.y + 1.0 + rand(-e, e) * 0.4, o.z + rand(-e, e)];
}
const hand = (b) => [b.x - Math.sin(b.yaw) * 0.45, b.y + 1.45, b.z - Math.cos(b.yaw) * 0.45];
const unit = (x, y, z) => { const L = Math.hypot(x, y, z) || 1; return [x / L, y / L, z / L]; };

// the lit packet's throw, lobbed so its arc comes down on the point (as the client throws it)
function fireballDir(o, t) {
  const dx = t[0] - o[0], dz = t[2] - o[2], dy = t[1] - o[1];
  const hd = Math.hypot(dx, dz), S = FIREBALL.speed;
  if (hd < 0.5) return unit(dx, dy, dz);
  const T = Math.min(hd, 45) / S;
  const vy = (dy * Math.min(1, 45 / hd) + 0.5 * FIREBALL.gravity * T * T) / T;
  return unit((dx / hd) * S, vy, (dz / hd) * S);
}
// a grenade's lob: the flatter of the two arcs that lands on the point (or 45 degrees, as far as it goes)
function lobDir(o, t, S, g) {
  const dx = t[0] - o[0], dz = t[2] - o[2], dy = t[1] - o[1];
  const x = Math.hypot(dx, dz) || 1;
  const disc = S ** 4 - g * (g * x * x + 2 * dy * S * S);
  const th = disc < 0 ? Math.PI / 4 : Math.atan((S * S - Math.sqrt(disc)) / (g * x));
  return [(dx / x) * Math.cos(th), Math.sin(th), (dz / x) * Math.cos(th)];
}
// Float's leap: the velocity that carries a body to (tx, ty, tz) (as the client's leapVelocity)
function leapVelocity(b, tx, ty, tz) {
  const dx = tx - b.x, dz = tz - b.z, dy = ty - b.y;
  const hd = Math.hypot(dx, dz);
  const T = Math.max(0.75, Math.min(2.1, 0.75 + hd / 22 + Math.max(0, dy) / 12));
  return { vx: dx / T, vz: dz / T, vy: (dy + 0.5 * PLAYER.G * T * T) / T };
}

// put the book away (back to the slot it came from, or the bot's usual one) and end the cast
function stow(room, b, c, now) {
  const ai = b.ai;
  ai.cast = null;
  const home = kitOf(b.cls).slot1 === 'none' && !room.carriesGun(b) ? SABRE : MUSKET;
  const w = c.was != null && c.was >= 0 ? c.was : home;
  if (b.weapon !== w) room.switchWeapon(b, w);
  if (c.reload && b.weapon === MUSKET) room.startReload(b, now);
}

// Work the cast under way. Returns a movement command while it lasts (the bot is busy with its book), else null.
export function stepCast(room, b, dt, now) {
  const ai = b.ai, c = ai.cast;
  if (!c) return null;
  if (b.dead || !room.canFight(b)) { if (b.dead) ai.cast = null; else stow(room, b, c, now); return null; }
  // on fire, or stunned: the spell is lost
  if (!room.canAttack(b)) { if (c.stage !== 'give') b.charm = null; stow(room, b, c, now); return { mx: 0, mz: 0 }; }
  const o = c.at ? room.players.get(c.at) : null;
  const live = o && !o.dead && room.canFight(o);
  if (live) face(b, o, dt);
  else if (c.leap) faceXZ(b, c.leap.x, c.leap.z, dt);
  c.t -= dt;
  if (c.stage === 'draw') {
    if (b.weapon !== SPELLBOOK) room.switchWeapon(b, SPELLBOOK);
    // a floating reload needs no hands: start it before the book comes out... (it is cast below, then loaded)
    if (c.t <= 0) { c.stage = 'ink'; c.t = c.seq.length * rand(0.2, 0.36); }
    return { mx: 0, mz: 0 };
  }
  if (c.stage === 'ink') {
    if (c.t > 0) return { mx: 0, mz: 0 };
    return cast(room, b, c, o, live, now);
  }
  if (c.stage === 'hold') {
    // the lit packet, the crackling hand, the cooking grenade: wait for the moment, then let fly
    const due = c.t <= 0 && (!c.until || now >= c.until);
    if (!due) return { mx: 0, mz: 0 };
    release(room, b, c, o, live, now);
    stow(room, b, c, now);
    return { mx: 0, mz: 0 };
  }
  if (c.stage === 'give') return give(room, b, c, dt, now);
  if (c.stage === 'stow') {
    if (c.t <= 0) stow(room, b, c, now);
    return { mx: 0, mz: 0 };
  }
  ai.cast = null;
  return null;
}

function cast(room, b, c, o, live, now) {
  const ai = b.ai;
  let aim = null;
  if (live) {
    const h = hand(b), t = aimPoint(o, Math.hypot(o.x - b.x, o.z - b.z), 0.6);
    aim = { o: h, d: unit(t[0] - h[0], t[1] - h[1], t[2] - h[2]) };
  } else if (c.pt) {
    const h = hand(b);
    aim = { o: h, d: unit(c.pt[0] - h[0], c.pt[1] - h[1], c.pt[2] - h[2]) };
  }
  const ok = room.castSpell(b, c.seq, now, c.tg || 0, aim);
  if (!ok) { stow(room, b, c, now); return { mx: 0, mz: 0 }; }
  ai.cd = ai.cd || {};
  ai.cd[c.key] = now + (CD[c.key] || 8000);
  // a doctor's hands are quick; a soldier's spells come far apart
  ai.magicAt = now + (grim(b) ? rand(1200, 2600) : rand(5000, 11000));
  if (c.key === 'ignis') {
    c.stage = 'hold'; c.t = rand(0.1, 0.4); c.until = b.flame ? b.flame.readyAt + 60 : now;
  } else if (c.key === 'lightning') {
    c.stage = 'hold'; c.t = rand(0.3, 0.7);
  } else if (c.key === 'grenade') {
    room.cookGrenade(b, now);
    c.stage = 'hold'; c.t = rand(1.0, 1.7);
  } else if (c.key === 'float') {
    leap(room, b, c);
    c.stage = 'stow'; c.t = 0;
  } else if (c.key === 'floatgun') {
    // a floating reload: it loads itself over the shoulder while the blade comes out (a musician's instrument
    // floats up and plays itself instead)
    if (room.carriesGun(b)) room.startReload(b, now);
    c.reload = false;
    c.stage = 'stow'; c.t = rand(0.1, 0.25);
  } else if (GIFTS.has(c.key)) {
    c.stage = 'give'; c.until = now + rand(9000, 12000);
  } else {
    c.stage = 'stow'; c.t = rand(0.15, 0.35);
  }
  return { mx: 0, mz: 0 };
}

// let fly what the cast put in hand
function release(room, b, c, o, live, now) {
  const h = hand(b);
  const d = live ? Math.hypot(o.x - b.x, o.z - b.z) : 20;
  // aimed where he was last seen, or just ahead
  const fwd = [-Math.sin(b.yaw), 0, -Math.cos(b.yaw)];
  const t = live ? aimPoint(o, d, 1) : [b.x + fwd[0] * 20, b.y + 0.5, b.z + fwd[2] * 20];
  if (c.key === 'ignis' && b.flame) room.launchFireball(b, h, fireballDir(h, t), 0, now);
  else if (c.key === 'grenade' && b.grenade) {
    const t2 = live ? [o.x, o.y + 0.2, o.z] : t;
    room.throwGrenade(b, h, lobDir(h, t2, GRENADE.speed, GRENADE.gravity), 0, now);
  } else if (c.key === 'lightning' && b.charm && b.charm.kind === 'lightning') {
    const dir = unit(t[0] - h[0], t[1] - h[1], t[2] - h[2]);
    const pHit = live && canSee(room, b, o) ? Math.max(0.25, Math.min(0.85, 0.95 - d / ZAP.range)) * (o.f & 1 ? 0.75 : 1) : 0;
    const hit = Math.random() < pHit;
    room.zap(b, h, dir, hit ? o.id : 0, hit && Math.random() < 0.15, now);
  }
}

// carry a gift (bandages, powder, a tonic...) over to the comrade it is for, and offer it
function give(room, b, c, dt, now) {
  const ai = b.ai;
  const v = room.players.get(c.give);
  const gone = !b.charm || !v || v.dead || !room.canFight(v) || now > c.until;
  // taken (a bot takes it at once; a soldier with E), or nobody left to give it to
  if (gone) {
    if (b.charm && GIFTS.has(b.charm.kind)) b.charm = null;
    ai.gave = ai.gave || {};
    if (v) ai.gave[v.id] = now;
    stow(room, b, c, now);
    return { mx: 0, mz: 0 };
  }
  faceXZ(b, v.x, v.z, dt);
  const d = Math.hypot(v.x - b.x, v.z - b.z);
  if (d > TEND.reach - 0.4) return goTo(room, b, v.x, v.z, b.speed * 1.25, now);
  // within reach: hold it out (again now and then, if the offer lapses)
  if (!v.offer || v.offer.from !== b.id) room.offerCharm(b, v, now);
  // a soldier is offered it: wait by him a little while for him to take it
  return { mx: 0, mz: 0 };
}

// Float: up and away to the point the cast was aimed at
function leap(room, b, c) {
  if (!c.leap) return;
  const v = leapVelocity(b, c.leap.x, c.leap.y, c.leap.z);
  b.vy = v.vy;
  b.ground = false;
  b.ai.leap = { vx: v.vx, vz: v.vz, t: 0 };
  // the path's corners already passed in the air are dropped, and the route is planned afresh from where he lands
  if (c.passed) b.ai.path.splice(0, c.passed);
  if (b.ai.path[0]) b.ai.path[0].via = undefined;
  b.ai.route = null;
}

// ============================================================== when to cast

// The gun is empty and the fight is on: hurry the reload with Tempo, load hotshot, or (the enemy too close to stand and
// load) a floating reload, and draw the blade. Returns true if a cast was started.
export function reloadMagic(room, b, o, d, engage, now) {
  const ai = b.ai;
  if (!o || b.reloadDone || ai.cast || now < (ai.magicAt || 0) || kitOf(b.cls).officer || Math.random() > (ai.knack || 0.6)) return false;
  const G = room.gun(b);
  const long = (G.perRound ? roundTime(G) * G.cap : G.reload) >= 4;
  if (!long) return false;
  if (d < 13 && room.melee(b, b.ai.bayo ? MUSKET : SABRE) >= 0 && ready(b, 'floatgun', now) && canCast(room, b, 'floatgun', now)) {
    return startCast(room, b, 'floatgun', now, { at: o.id, was: room.melee(b, SABRE) >= 0 ? SABRE : MUSKET });
  }
  if (d > engage * 1.4) return false;
  const opts = [];
  if (ready(b, 'tempo', now) && canCast(room, b, 'tempo', now)) opts.push('tempo', 'tempo');
  if (G.cap === 1 && !G.pellets && ready(b, 'hotshot', now) && canCast(room, b, 'hotshot', now)) opts.push('hotshot');
  if (ready(b, 'hollow', now) && canCast(room, b, 'hollow', now)) opts.push('hollow');
  // ricochet rounds, for an enemy behind a wall or a barricade (they skip off the ground and over it)
  if (!G.pellets && ready(b, 'rico', now) && canCast(room, b, 'rico', now)) opts.push('rico', ...(canSee(room, b, o) === 1 || !canSee(room, b, o) ? ['rico', 'rico'] : []));
  // stall rounds: fired to hang in the air, then let loose all at once (see releaseStalls in bots.js)
  if (!G.volley && ready(b, 'stall', now) && canCast(room, b, 'stall', now)) opts.push('stall');
  if (!opts.length) return false;
  return startCast(room, b, opts[Math.floor(Math.random() * opts.length)], now, { at: o.id, was: MUSKET, reload: true });
}

// Closing to cut: set the blade alight (Anger)
export function meleeMagic(room, b, o, d, now) {
  // he's up in the air out of reach of the blade: take wing after him
  if (o && d < 14 && o.y - b.y > 2.2 && !o.ground && !(b.wingsUntil > now) && ready(b, 'wings', now) && canCast(room, b, 'wings', now)) {
    return startCast(room, b, 'wings', now, { at: o.id });
  }
  if (!o || d > 10 || d < 2.2 || b.rageUntil > now || b.buffUntil > now || kitOf(b.cls).officer) return false;
  if (!ready(b, 'rage', now) || Math.random() > (b.ai.knack || 0.6) * 0.7 || !canCast(room, b, 'rage', now)) return false;
  return startCast(room, b, 'rage', now, { at: o.id });
}

// A fight at a distance, with no ball to send: a fireball, lightning (it steals his powder), a blood dagger, a grenade
// into a knot of them; Duplicate for a gun; Hide to slip away when badly hurt. Checked a couple of times a second.
export function rangedMagic(room, b, o, d, now, loaded) {
  const ai = b.ai;
  if (!o || ai.cast || now < (ai.magicAt || 0) || now < (ai.thinkAt || 0) || kitOf(b.cls).officer) return false;
  ai.thinkAt = now + rand(450, 900);
  if (Math.random() > (ai.knack || 0.6)) return false;
  const seen = canSee(room, b, o);
  const gun = room.carriesGun(b);
  // (opening the book puts down a gun halfway through loading: the powder is wasted)
  if (gun && b.reloadDone && !b.reloadFloat) return false;
  // a gunman with no powder left: lightning steals some back
  const dry = gun && !loaded && b.powder + b.premium < (room.gun(b).powder || 1);
  const opts = [];
  // badly hurt and the enemy near: vanish, and get away
  if (b.hp < 35 && d < 30 && ready(b, 'hide', now) && canCast(room, b, 'hide', now)) {
    ai.retreatUntil = now + HIDE.dur * 600;
    return startCast(room, b, 'hide', now, { at: o.id });
  }
  if (seen && d > 6 && d < 15 && ready(b, 'grenade', now) && canCast(room, b, 'grenade', now)) {
    let n = 0;
    for (const q of room.players.values()) if (q.team === o.team && !q.dead && Math.hypot(q.x - o.x, q.z - o.z) < GRENADE.radius) n++;
    if (n >= 2) opts.push('grenade', 'grenade');
  }
  if (seen && grim(b) && d > 5 && d < DAGGER.range * 0.75 && ready(b, 'dagger', now) && canCast(room, b, 'dagger', now, 30)) opts.push('dagger', 'dagger');
  if (seen && !gun && d > 9 && d < 38 && ready(b, 'ignis', now) && canCast(room, b, 'ignis', now, grim(b) ? 30 : 0)) opts.push('ignis');
  if (seen && (!gun || dry) && d > 10 && d < ZAP.range * 0.8 && room.carriesGun(o) && ready(b, 'lightning', now) && canCast(room, b, 'lightning', now, grim(b) ? 30 : 0)) opts.push('lightning', ...(dry ? ['lightning'] : []));
  if (gun && loaded && d < 60 && ready(b, 'dual', now) && canCast(room, b, 'dual', now)) opts.push('dual');
  // the enemy coming on at me: a flame trap at my feet, for him to run into
  if (d > 4 && d < 14 && (b.f & F.GROUND) && coming(o, b) && ready(b, 'trap', now) && canCast(room, b, 'trap', now) && room.traps.filter((t) => t.owner === b.id).length < TRAP.max) opts.push('trap', 'trap');
  // a long walk in under their guns: a dark cloud to cross it in
  if (seen && !gun && d > 18 && d < 70 && room.carriesGun(o) && ready(b, 'cloud', now) && canCast(room, b, 'cloud', now) && !room.clouds.some((c) => c.team === b.team)) opts.push('cloud');
  if (!opts.length) return false;
  return startCast(room, b, opts[Math.floor(Math.random() * opts.length)], now, { at: o.id });
}
// is he coming at me? (moving, and facing within ~35 degrees of me)
function coming(o, b) {
  if (!(o.f & 1)) return false;
  const dx = b.x - o.x, dz = b.z - o.z, L = Math.hypot(dx, dz) || 1;
  return (-Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dz) / L > 0.82;
}

// A musician (fife, drum or horn) about to fight with comrades about him: a Floating Reload floats the instrument up
// over his shoulder to play itself while he cuts.
export function musicMagic(room, b, o, d, now) {
  const kit = room.kit(b);
  if (kit.slot1 !== 'fife' || kit.inst < 0 || kit.inst === BUGLE_W || b.floatInstUntil > now || !o || d > 24) return false;
  if (!ready(b, 'floatgun', now) || Math.random() > (b.ai.knack || 0.6) || !canCast(room, b, 'floatgun', now)) return false;
  const R = kit.inst === DRUM_W ? DRUM.radius : kit.inst === HORN_W ? HORN.radius : FIFE.radius;
  let near = 0;
  for (const q of room.players.values()) if (q !== b && q.team === b.team && !q.dead && Math.hypot(q.x - b.x, q.z - b.z) < R) near++;
  if (!near) return false;
  return startCast(room, b, 'floatgun', now, { at: o.id, was: SABRE });
}

// Stick: wedged against a wall low enough to climb (a garden wall, a barricade, a low roof): sticky hands to go up it
export function stickMagic(room, b, now) {
  if (b.stickUntil > now || b.wingsUntil > now || !ready(b, 'stick', now) || !canCast(room, b, 'stick', now, grim(b) ? 35 : 10)) return false;
  if (!climbable(room, b)) return false;
  return startCast(room, b, 'stick', now);
}
// a Flame Trap cast onto one of our own finished works (barricade, stakes, caltrops): it melts in and turns molten
export function meltMagic(room, b, s, now) {
  if (!(b.f & F.GROUND) || !ready(b, 'trap', now) || !canCast(room, b, 'trap', now, grim(b) ? 20 : 5)) return false;
  faceXZ(b, s.x, s.z, 1);
  return startCast(room, b, 'trap', now);
}
// the wall this bot is up against, if it can be climbed: {nx, nz} (its face), or null
export function climbable(room, b) {
  const c = room.env.contact(b, PLAYER.R + 0.14, 0.3, Math.min(1.5, (b.h || PLAYER.H) - 0.2));
  if (!c || c.train > 0) return null;
  const top = room.env.groundAt(b.x - c.nx * 0.8, b.z - c.nz * 0.8, b.y + 6) - b.y;
  return top > PLAYER.STEP + 0.3 && top < 5.5 ? c : null;
}

// Float + Ignis: a gun that can't swing round to bear on the enemy is lifted on its cloud, and then turns on the spot
export function hoverMagic(room, b, c, now) {
  if (c.floating || c.naval || c.fixed || Math.hypot(c.x - b.x, c.z - b.z) > CANNON.floatReach - 1 || !ready(b, 'hover', now) || !canCast(room, b, 'hover', now)) return false;
  return startCast(room, b, 'hover', now, { tg: c.id, was: b.weapon });
}

// Blood magic: a Warlock short of mana for the healing that is wanted, with blood to spare, pays in blood for a minute
export function bloodMagic(room, b, want, now) {
  if (b.bloodManaUntil > now || b.hp < 75 || !ready(b, 'bloodmana', now) || !canCast(room, b, 'bloodmana', now)) return false;
  const e = CAST[want];
  if (!e || room.mana(b, now) >= castCost(e.c, b.cls)) return false;
  return startCast(room, b, 'bloodmana', now);
}

// The officer's Charge, or (with the ornamental knife, whose Charge leaves room for another glyph) one of its variants:
// the glyphs to cast. o: the enemy he is going at, d: how far.
export function chargeSeq(room, b, o, d, now) {
  const kit = room.kit(b);
  const opts = [[[CHARGE_S], 3]];
  const g = (k) => SPELLS.findIndex((s) => s.key === k);
  const add = (glyph, w) => { const seq = [CHARGE_S, g(glyph)]; if (castOf(seq, kit.chargeSize)) opts.push([seq, w]); };
  let guns = 0, n = 0, up = 0;
  for (const q of room.players.values()) {
    if (q.dead || Math.hypot(q.x - b.x, q.z - b.z) > CHARGE.radius) continue;
    if (q.team === b.team) { n++; if (room.carriesGun(q)) guns++; } else up++;
  }
  // fire discipline for a line of muskets; stand firm against a crowd of them; wings for an enemy up high;
  // time stops when we are outnumbered
  add('ignis', guns >= 2 ? 2.5 : 0.5);
  add('stick', up >= 3 || b.hp < 50 ? 2 : 0.6);
  add('float', o && o.y - b.y > 2 ? 3 : 0.6);
  if (!(room.tstop && now < room.tstop.until)) add('tempo', up > n ? 2 : 0.5);
  let r = Math.random() * opts.reduce((t, x) => t + x[1], 0);
  for (const [seq, w] of opts) if ((r -= w) <= 0) return seq;
  return [CHARGE_S];
}

// Ghost Fire (a knife's glyph) on the enemy's works or guns, when they are close
export function siegeMagic(room, b, sx, sz, now) {
  const d = Math.hypot(sx - b.x, sz - b.z);
  if (d > GHOSTFIRE.range * 0.8 || !ready(b, 'ghostfire', now) || Math.random() > (b.ai.knack || 0.6) * 0.5 || !canCast(room, b, 'ghostfire', now)) return false;
  return startCast(room, b, 'ghostfire', now, { pt: [sx, groundHeight(sx, sz) + 0.7, sz] });
}

// Far from the fighting with a long walk ahead: Float leaps 20-odd metres along the way.
// Checked every few seconds while a bot walks its path across the field.
export function travelMagic(room, b, now) {
  const ai = b.ai;
  if (now < (ai.travelAt || 0)) return false;
  ai.travelAt = now + rand(2000, 4000);
  if (room.siege || !b.ground || ai.cast || ai.leap || !ai.path.length || ai.path[0].train || kitOf(b.cls).officer) return false;
  if (Math.random() > (ai.knack || 0.6) * 0.8) return false;
  if (nearestEnemy(room, b, 55)) return false;
  // Wings carry him a good deal further than a leap (and over whatever is in the way)
  if (!(b.wingsUntil > now) && Math.random() < 0.5 && ready(b, 'wings', now) && canCast(room, b, 'wings', now, grim(b) ? 35 : 15) && alongPath(room, b, 40)) {
    return startCast(room, b, 'wings', now);
  }
  if (b.wingsUntil > now || !ready(b, 'float', now) || !canCast(room, b, 'float', now, grim(b) ? 35 : 15)) return false;
  const pt = alongPath(room, b, rand(18, 27));
  if (!pt) return false;
  return startCast(room, b, 'float', now, { leap: pt, passed: pt.passed });
}
// a point `dist` m along the bot's path (round its corners), where a leap can land clear: {x, y, z, passed}, or null
function alongPath(room, b, dist) {
  const ai = b.ai;
  const pts = [];
  const p0 = ai.path[0];
  if (p0.via && p0.via.length) for (const v of p0.via) pts.push({ x: v[0], z: v[1], n: 0 });
  ai.path.forEach((p, i) => { if (!p.train && p.x != null) pts.push({ x: p.x, z: p.z, n: i + 1 }); });
  let x = b.x, z = b.z, left = dist, passed = 0, out = null;
  for (const p of pts) {
    const seg = Math.hypot(p.x - x, p.z - z);
    if (seg >= left) { const k = left / seg; out = { x: x + (p.x - x) * k, z: z + (p.z - z) * k }; break; }
    left -= seg; x = p.x; z = p.z; passed = p.n;
  }
  // the whole path is shorter than the leap: not worth one
  if (!out) return null;
  for (const k of [1, 0.7]) {
    const tx = b.x + (out.x - b.x) * k, tz = b.z + (out.z - b.z) * k;
    const ty = groundHeight(tx, tz);
    if (regionOf(tx) !== 'field' || !walkable(tx, ty, tz) || !room.env.isFree(tx, ty, tz, 0.6)) continue;
    // clear of walls at chest height and along the top of the arc
    const dx = tx - b.x, dz = tz - b.z, L = Math.hypot(dx, dz);
    let clear = true;
    for (const h of [1.3, 3.2]) {
      const dy = ty + h - (b.y + h);
      const D = Math.hypot(L, dy);
      if (raycastWorld(room.env, b.x, b.y + h, b.z, dx / D, dy / D, dz / D, D, -1) < D - 0.3) { clear = false; break; }
    }
    if (clear) return { x: tx, y: ty, z: tz, passed: k === 1 ? passed : 0 };
  }
  return null;
}

// ============================================================== the Warlock: doctor to the regiment

// the comrades a Warlock looks after: alive, on the field, not too far (humans get a little more attention)
function* comrades(room, b, r) {
  for (const q of room.players.values()) {
    if (q === b || q.team !== b.team || q.dead || !room.canFight(q) || q.zombie) continue;
    const d = Math.hypot(q.x - b.x, q.z - b.z);
    if (d < r && Math.abs(q.y - b.y) < 6) yield [q, d];
  }
}

// What a Warlock does when it isn't fighting for its life: heals the hurt, raises the fallen, hands out gifts, and keeps
// near its comrades. Returns a movement command, or null to carry on as a soldier (roaming, or fighting).
export function doctor(room, b, dt, now, enemyD) {
  const ai = b.ai;
  if (ai.cast || b.tend) return null;
  const mana = room.mana(b, now);
  // a comrade's body: raise him
  const rv = CAST.revive;
  if (mana >= castCost(rv.c, b.cls) && ready(b, 'revive', now)) {
    let body = null, bd = 32;
    for (const c of room.corpses) {
      if (c.team !== b.team || !room.canRevive(c)) continue;
      const d = Math.hypot(c.x - b.x, c.z - b.z);
      if (d < bd && Math.abs(c.y - b.y) < 3) { bd = d; body = c; }
    }
    if (body) {
      if (bd > REVIVE.reach - 1) return goTo(room, b, body.x, body.z, b.speed * 1.4, now);
      faceXZ(b, body.x, body.z, dt);
      if (startCast(room, b, 'revive', now, { tg: body.id })) return { mx: 0, mz: 0 };
    }
  }
  // the hurt: the worst first (the nearer the better)
  let hurt = null, hs = Infinity, nHurt = 0;
  for (const [q, d] of comrades(room, b, 48)) {
    const f = q.hp / room.hpMax(q);
    // (one we couldn't get to just now waits a little)
    if (f >= 0.75 || q.tendBy || (ai.shun && ai.shun.id === q.id && now < ai.shun.until)) continue;
    if (d < GARDEN.radius) nHurt++;
    const s = f + d / 160 - (q.bot ? 0 : 0.12);
    if (s < hs) { hs = s; hurt = q; }
  }
  if (b.hp / room.hpMax(b) < 0.75 && enemyD > 6) nHurt++;
  // two or more hurt about me: a Garden
  if (nHurt >= 2 && ready(b, 'garden', now) && canCast(room, b, 'garden', now) && !room.gardens.some((g) => g.team === b.team && Math.hypot(g.x - b.x, g.z - b.z) < GARDEN.radius)) {
    if (startCast(room, b, 'garden', now)) return { mx: 0, mz: 0 };
  }
  ai.docTg = hurt ? hurt.id : 0;
  if (hurt) {
    const d = Math.hypot(hurt.x - b.x, hurt.z - b.z);
    const inReach = d < QUICKMEND.range - 1 && Math.abs(hurt.y - b.y) < 3 && canSee(room, b, hurt);
    if (!inReach) return goTo(room, b, hurt.x, hurt.z, b.speed * (hurt.hp < 40 ? 1.45 : 1.2), now);
    faceXZ(b, hurt.x, hurt.z, dt);
    if (canCast(room, b, 'quickmend', now) && ready(b, 'quickmend', now)) {
      if (startCast(room, b, 'quickmend', now, { at: hurt.id, tg: hurt.id })) return { mx: 0, mz: 0 };
    }
    // short of mana, and a bad wound: pay for the healing in blood
    if (hurt.hp < 45 && bloodMagic(room, b, 'quickmend', now)) return { mx: 0, mz: 0 };
    // short of mana for a Quick Mend, and things are quiet: bandages (he heals while we both stand still)
    if (enemyD > 25 && hurt.hp < 55 && ready(b, 'bandage', now) && canCast(room, b, 'bandage', now)) {
      if (startCast(room, b, 'bandage', now, { give: hurt.id })) return { mx: 0, mz: 0 };
    }
    // wait by him for the mana to come
    if (d > 4) return goTo(room, b, hurt.x, hurt.z, b.speed, now);
    return { mx: 0, mz: 0 };
  }
  // nobody to mend: a gift for a comrade who could use one (keeping mana in hand for the next wound)
  if (mana > 60 && now >= (ai.giftAt || 0)) {
    ai.giftAt = now + rand(1500, 3000);
    ai.gave = ai.gave || {};
    const opts = [];
    for (const [q, d] of comrades(room, b, 38)) {
      if (q.offer || q.tend || q.tendBy || now - (ai.gave[q.id] || 0) < 30000) continue;
      const gun = room.carriesGun(q);
      const w = (q.bot ? 1 : 1.6) * (d < 15 ? 1.3 : 1);
      if (gun && q.powder < room.powderMax(q) * 0.4) opts.push(['redpowder', q, 3 * w]);
      if (gun && q.premium < PREMIUM.pack * 0.25) opts.push(['premium', q, 1.4 * w]);
      if (!q.tonic && !(q.tonicUntil > now)) opts.push(['tonic', q, (q.hp < room.hpMax(q) - 10 ? 2 : 1) * w]);
      if (!gun && !q.whiskey && enemyD < 45) opts.push(['whiskey', q, 0.5 * w]);
      if (!(q.wingsUntil > now)) opts.push(['flight', q, 0.4 * w]);
    }
    const ok = opts.filter(([k]) => ready(b, k, now) && canCast(room, b, k, now, 20));
    let tot = ok.reduce((s, o) => s + o[2], 0), r = Math.random() * tot;
    for (const [k, q, w] of ok) {
      if ((r -= w) > 0) continue;
      if (startCast(room, b, k, now, { give: q.id })) return { mx: 0, mz: 0 };
      break;
    }
  }
  // keep near the regiment: a few paces behind the comrade nearest the enemy
  if (now >= (ai.flockAt || 0)) {
    ai.flockAt = now + rand(1500, 2500);
    let lead = null, ld = Infinity;
    for (const [q] of comrades(room, b, 90)) {
      const e = nearestEnemy(room, q, 120);
      const s = e ? Math.hypot(e.x - q.x, e.z - q.z) : 200;
      if (s < ld) { ld = s; lead = q; }
    }
    ai.flock = lead ? lead.id : 0;
  }
  const lead = ai.flock ? room.players.get(ai.flock) : null;
  if (lead && !lead.dead && room.canFight(lead) && Math.hypot(lead.x - b.x, lead.z - b.z) > 14 && enemyD > 12) {
    // the side of him away from the enemy
    const e = nearestEnemy(room, lead, 120);
    let tx = lead.x, tz = lead.z;
    if (e) { const ex = lead.x - e.x, ez = lead.z - e.z, L = Math.hypot(ex, ez) || 1; tx += (ex / L) * 7; tz += (ez / L) * 7; }
    return goTo(room, b, tx, tz, b.speed, now);
  }
  return null;
}
