// The field guns as the client sees them: a bronze barrel on a wheeled carriage, the swab hung on it (until
// someone takes it), the red cloud it rides on under Float + Ignis, their colliders in the local physics, and
// the round shot in flight (simulated here exactly as on the server, from the moment it is fired).
import * as THREE from 'three';
import { MATS } from './materials.js';
import { makeSwab } from './weapons.js';
import { CANNON, cannonCollider, stepRoundShot, SHOT_STEP } from '../shared/cannon.js';
import { groundHeight } from '../shared/terrain.js';
import { viewRegion } from '../shared/constants.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const geoSph = new THREE.SphereGeometry(0.5, 14, 10);
const geoBarrel = new THREE.CylinderGeometry(0.125, 0.2, 2.5, 18);
const geoRim = new THREE.TorusGeometry(0.6, 0.05, 6, 22);
const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
const ballMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2f, metalness: 0.7, roughness: 0.4 });
const hotBallMat = new THREE.MeshStandardMaterial({ color: 0xff7a30, emissive: 0xff4a10, emissiveIntensity: 1.6, roughness: 0.5 });
const wheelWood = new THREE.MeshLambertMaterial({ color: 0x5a3a20 });
const TEAM_PAINT = [0x4a5a3a, 0x5a4a3a];

function part(parent, g, m, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

// a soft round puff for the red cloud
let _puff = null;
function puffTexture() {
  if (_puff) return _puff;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  _puff = new THREE.CanvasTexture(c);
  return _puff;
}

const CLOUD_N = 22;
const lerpAng = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export class CannonViews {
  // defs: the world's cannon list (shared/world.js info.cannons)
  constructor(scene, defs, regionObjects) {
    this.scene = scene;
    this.list = defs.map((d) => this.build(d));
    this.byId = new Map(this.list.map((c) => [c.id, c]));
    for (const c of this.list) {
      scene.add(c.root);
      if (regionObjects) regionObjects.push(c.root);
    }
    this.balls = new Map();
    this.local = null; // the gun I am laying myself: {id, ry, a, e} (drawn from my aim, not the snapshots)
    // hooks for main.js's particles and sounds
    this.onBounce = null;
    this.onTrail = null;
    this.onRest = null;
  }

  build(d) {
    const root = new THREE.Group();
    // (drawn where it stands: the fields of Gettysburg, or the town's streets)
    root.userData.region = viewRegion(d.x);
    // an ironclad's gun (the Naval map): a black Dahlgren on a low truck carriage of oak, with little iron trucks
    const paint = new THREE.MeshLambertMaterial({ color: d.naval ? 0x4a3420 : TEAM_PAINT[d.team] || TEAM_PAINT[0] });
    const iron = MATS.iron;
    // the carriage: two cheeks, the axle, the trail sloping to the ground behind
    for (const sx of [-1, 1]) part(root, geoBox, paint, 0.11, 0.34, 1.5, sx * 0.27, 0.78, 0.35, 0.12);
    part(root, geoBox, iron, 1.62, 0.09, 0.09, 0, 0.65, 0);
    part(root, geoBox, paint, 0.34, 0.2, 2.3, 0, 0.42, 1.45, 0.3);
    part(root, geoBox, iron, 0.36, 0.06, 0.2, 0, 0.1, 2.5, 0.3);
    // wheels: rim, hub and spokes
    const wheels = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(sx * 0.78, 0.65, 0);
      part(w, geoRim, wheelWood, 1, 1, 1, 0, 0, 0, 0, Math.PI / 2);
      part(w, geoCyl, iron, 0.2, 0.16, 0.2, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) part(w, geoBox, wheelWood, 0.04, 1.14, 0.06, 0, 0, 0, (i / 6) * Math.PI);
      root.add(w);
      wheels.push(w);
    }
    // the barrel turns and elevates on its trunnions
    const pivot = new THREE.Group();
    pivot.position.set(0, CANNON.barrelY, -CANNON.trunnion);
    root.add(pivot);
    const tube = new THREE.Group();
    pivot.add(tube);
    part(tube, geoBarrel, MATS.bronze, 1, 1, 1, 0, 0, 0.5 - 1.25, -Math.PI / 2);
    part(tube, geoCyl, MATS.bronze, 0.33, 0.12, 0.33, 0, 0, -CANNON.muzzle + 0.05, -Math.PI / 2);
    part(tube, geoCyl, MATS.bronze, 0.44, 0.1, 0.44, 0, 0, 0.45, -Math.PI / 2);
    part(tube, geoSph, MATS.bronze, 0.17, 0.17, 0.17, 0, 0, 0.62);
    part(tube, geoCyl, MATS.bronze, 0.1, 0.62, 0.1, 0, 0, 0, 0, 0, Math.PI / 2);
    const bore = part(tube, geoCyl, black, 0.17, 0.02, 0.17, 0, 0, -CANNON.muzzle - 0.012, -Math.PI / 2);
    bore.castShadow = false;
    // the swab, hung along the carriage
    const swab = makeSwab(false);
    swab.scale.setScalar(0.95);
    swab.position.set(0.5, 0.42, 0.6);
    swab.rotation.set(-0.12, 0, 0);
    root.add(swab);
    // the red cloud a floating gun rides on
    const cloud = [];
    for (let i = 0; i < CLOUD_N; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: i % 3 ? 0xd8141e : 0xff4a3a, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false;
      sp.userData = { ox: (Math.random() - 0.5) * 2.0, oz: (Math.random() - 0.5) * 3.2, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 0.8, s: 0.9 + Math.random() * 0.7 };
      root.add(sp);
      cloud.push(sp);
    }
    if (d.naval) {
      for (const w of wheels) w.scale.setScalar(0.42);
      for (const w of wheels) w.position.y = 0.28;
      part(root, geoBox, paint, 1.2, 0.55, 1.6, 0, 0.3, 0.25);
      tube.traverse((o) => { if (o.material === MATS.bronze) o.material = MATS.iron; });
      tube.scale.set(1.25, 1.25, 1.05);
    }
    const y0 = d.y ?? groundHeight(d.x, d.z);
    const c = {
      id: d.id, team: d.team, crate: d.crate, balls: d.balls, racks: d.racks || null, naval: !!d.naval, fixed: !!d.fixed, dep: d.dep, root, pivot, tube, swab, cloud, wheels,
      x: d.x, z: d.z, y: y0, ry: d.ry, a: 0, e: 0.08, charged: false,
      // the latest snapshot
      tx: d.x, tz: d.z, ty: y0, tr: d.ry, ta: 0, te: 0.08,
      state: 0, workBy: 0, prog: 0, swabBy: 0, floatLeft: 0, floating: false, kick: 0,
    };
    c.col = cannonCollider(c);
    return c;
  }
  // put every gun's collider into the local physics (again, after the world's colliders are cleared)
  attach(env) {
    for (const c of this.list) if (!env.dyn.includes(c.col)) env.addDyn([c.col]);
  }
  get(id) {
    return this.byId.get(id) || null;
  }
  // a snapshot row: [id, x, y, z, ry, a, e, state, workBy, prog%, swabBy, floatLeft, canister loaded]
  onSnap(rows) {
    if (!Array.isArray(rows)) return;
    for (const r of rows) {
      const c = this.byId.get(r[0]);
      if (!c) continue;
      const jump = Math.hypot(r[1] - c.x, r[3] - c.z) > 6;
      c.tx = r[1]; c.ty = r[2]; c.tz = r[3]; c.tr = r[4]; c.ta = r[5]; c.te = r[6];
      if (jump) { c.x = c.tx; c.y = c.ty; c.z = c.tz; c.ry = c.tr; }
      c.state = r[7]; c.workBy = r[8]; c.prog = r[9] / 100; c.swabBy = r[10];
      c.floatLeft = r[11];
      c.floating = r[11] > 0;
      c.canister = !!r[12];
      // burning with ghostly fire (seconds left): it can't be served or fired
      c.fire = r[13] || 0;
      // an ironclad's gun: an empty charge waiting in the bore
      c.charged = !!r[15];
    }
  }
  // the barrel jumps back as it fires
  recoil(id) {
    const c = this.byId.get(id);
    if (c) c.kick = 1;
  }

  update(dt, time, region) {
    const k = Math.min(1, dt * 12);
    for (const c of this.list) {
      const L = this.local && this.local.id === c.id ? this.local : null;
      // where it was last frame (so a soldier standing on it can be carried along)
      c.px = c.x; c.py = c.y; c.pz = c.z; c.pry = c.ry;
      c.x += (c.tx - c.x) * k;
      c.z += (c.tz - c.z) * k;
      c.y += (c.ty - c.y) * k;
      c.ry = L && c.floating ? L.ry : lerpAng(c.ry, c.tr, k);
      c.a = L ? L.a : c.a + (c.ta - c.a) * k;
      c.e = L ? L.e : c.e + (c.te - c.e) * k;
      const bob = c.floating ? Math.sin(time * 2.1 + c.id) * 0.025 : 0;
      c.root.position.set(c.x, c.y + bob, c.z);
      c.root.rotation.y = c.ry;
      // a hovering gun sways gently on its cloud
      c.root.rotation.z = c.floating ? Math.sin(time * 1.3 + c.id * 2) * 0.02 : 0;
      c.root.rotation.x = c.floating ? Math.sin(time * 1.7 + c.id) * 0.015 : 0;
      c.pivot.rotation.set(c.e, c.a, 0, 'YXZ');
      c.kick = Math.max(0, c.kick - dt * 2.5);
      c.tube.position.z = c.kick * c.kick * 0.32;
      c.swab.visible = !c.swabBy;
      cannonCollider(c, c.col);
      // the red cloud: thick at first, thinning as the 30 seconds run out
      const f = c.floating ? Math.max(0, Math.min(1, c.floatLeft / CANNON.floatSecs)) : 0;
      const n = Math.ceil(CLOUD_N * (0.3 + 0.7 * f));
      c.cloud.forEach((sp, i) => {
        const on = c.floating && region === 'field' && i < n;
        sp.visible = on;
        if (!on) return;
        const u = sp.userData, w = time * u.sp + u.ph;
        sp.position.set(u.ox * (0.75 + 0.25 * Math.sin(w)) + Math.sin(w * 0.7) * 0.15, -0.08 + Math.sin(w * 1.3) * 0.05 - bob, u.oz + Math.cos(w * 0.8) * 0.18);
        const s = u.s * (0.55 + 0.45 * f) * (0.9 + 0.1 * Math.sin(w * 2));
        sp.scale.set(s * 1.5, s * 0.7, 1);
        sp.material.opacity = (0.18 + 0.55 * f) * (0.75 + 0.25 * Math.sin(w * 1.7));
      });
    }
    this.updateBalls(dt);
  }

  // ---- round shot in flight
  // kind: '' a round shot, 'hot' red-hot shot (it glows), 'case' spherical case shot, 'chain' / 'bar' an ironclad's
  // chain or bar shot (sk: its load, which flies by its own rules: see shared/cannon.js)
  spawnBall(key, x, y, z, vx, vy, vz, kind = '', sk = 0) {
    let mesh;
    if (kind === 'chain' || kind === 'bar') {
      // two balls whirling about their middle, on a chain or an iron bar
      mesh = new THREE.Group();
      const span = kind === 'chain' ? 1.6 : 0.8;
      for (const e of [-1, 1]) { const m = new THREE.Mesh(geoSph, ballMat); m.scale.setScalar(CANNON.r * 2); m.position.x = e * span / 2; mesh.add(m); }
      const link = new THREE.Mesh(geoCyl, ballMat);
      link.scale.set(kind === 'chain' ? 0.035 : 0.07, span, kind === 'chain' ? 0.035 : 0.07);
      link.rotation.z = Math.PI / 2;
      mesh.add(link);
    } else {
      mesh = new THREE.Mesh(geoSph, kind === 'hot' ? hotBallMat : ballMat);
      mesh.scale.setScalar(CANNON.r * 2);
    }
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.balls.set(key, { key, mesh, kind, b: { x, y, z, vx, vy, vz, bounces: 0, roll: false, rest: false, k: sk || 0 }, acc: 0, trailT: 0, restT: 0 });
  }
  endBall(key, x, y, z) {
    const o = this.balls.get(key);
    if (!o) return;
    if (x != null) { o.b.x = x; o.b.y = y; o.b.z = z; }
    if (!o.b.rest) {
      o.b.rest = true;
      this.onRest?.(o.mesh.position.set(o.b.x, o.b.y, o.b.z));
    }
  }
  updateBalls(dt) {
    for (const o of this.balls.values()) {
      const b = o.b;
      if (b.rest) {
        // a spent ball lies on the ground a while, then is gone
        o.restT += dt;
        o.mesh.position.set(b.x, b.y, b.z);
        if (o.restT > 6) {
          this.scene.remove(o.mesh);
          this.balls.delete(o.key);
        }
        continue;
      }
      o.acc += dt;
      while (o.acc >= SHOT_STEP && !b.rest) {
        o.acc -= SHOT_STEP;
        const ev = stepRoundShot(b, SHOT_STEP);
        if (ev === 'bounce') this.onBounce?.(new THREE.Vector3(b.x, b.y - CANNON.r, b.z), Math.hypot(b.vx, b.vy, b.vz));
        if (ev === 'rest') this.onRest?.(new THREE.Vector3(b.x, b.y, b.z));
      }
      o.mesh.position.set(b.x, b.y, b.z);
      if (o.kind === 'chain' || o.kind === 'bar') o.mesh.rotation.y += dt * 24;
      else o.mesh.rotation.x += dt * 20;
      o.trailT -= dt;
      if (o.trailT <= 0 && !b.roll) {
        o.trailT = 0.025;
        this.onTrail?.(o.mesh.position);
      }
    }
  }
  clearBalls() {
    for (const o of this.balls.values()) this.scene.remove(o.mesh);
    this.balls.clear();
  }
}
