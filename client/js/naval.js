// The Naval map (Hampton Roads) as the client sees it: the grey water of the roads (a gentle swell), the dinghies
// (drawn from the snapshots, and rowed here by whoever sits at the oars), and the water's own HUD: the soggy
// powder, and the breath running out of a swimmer.
import * as THREE from 'three';
import { MATS } from './materials.js';
import { WATER, BOAT, NAVAL_X } from '../shared/constants.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);

// ---------------------------------------------------------------- the water
// (ox: where it lies; o: {y, amp, color, bed} for another harbour: Fort Sumter's lies a little lower and calmer, so its
// swell never shows over the parade and the beach, which stand level with the water)
export function buildNavalWater(ox = NAVAL_X, o = {}) {
  const g = new THREE.Group();
  const Y = o.y ?? WATER.surface - 0.04, AMP = o.amp ?? 1;
  // the roads: a big sheet with a low swell (moved on the CPU, a few thousand vertices), over a dark bed
  const W = 520, D = 420, nx = 104, nz = 84;
  const geo = new THREE.PlaneGeometry(W, D, nx, nz);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: o.color ?? 0x3c5a5e, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.9 });
  const sea = new THREE.Mesh(geo, mat);
  sea.position.set(ox, Y, 0);
  sea.receiveShadow = true;
  g.add(sea);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ color: o.bed ?? 0x1a2a2c }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(ox, WATER.bed + 0.02, 0);
  g.add(bed);
  // the open sea beyond, to the horizon
  const far = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ color: 0x3a5458 }));
  far.rotation.x = -Math.PI / 2;
  far.position.set(ox, Y - 0.21, 0);
  g.add(far);
  const base = geo.attributes.position.array.slice();
  g.userData.update = (time) => {
    const a = geo.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = base[i], z = base[i + 2];
      a[i + 1] = (Math.sin(x * 0.11 + time * 0.9) * 0.06 + Math.sin(z * 0.17 - time * 1.3) * 0.05 + Math.sin((x + z) * 0.05 + time * 0.5) * 0.04) * AMP;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return g;
}

// ---------------------------------------------------------------- the dinghies
// where seat i of a dinghy at {x, z, yaw} is (the oarsman amidships, one in the bow, two in the stern): as the server has it
export function boatSeat(q, i) {
  const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), rx = Math.cos(q.yaw), rz = -Math.sin(q.yaw);
  const [lf, lr] = [[-0.1, 0], [1.35, 0], [-1.35, -0.32], [-1.35, 0.32]][i] || [0, 0];
  return { x: q.x + fx * lf + rx * lr, y: WATER.surface + BOAT.seatY, z: q.z + fz * lf + rz * lr };
}

function part(parent, g, m, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  parent.add(o);
  return o;
}
// a ship's boat: clinker planking, three thwarts, two oars in their rowlocks (local: bow toward -z)
function makeDinghy(hue) {
  const root = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(hue, 0.25, 0.32) });
  const wood = MATS.plank, dark = MATS.darkwood;
  const L = BOAT.len, B = BOAT.beam;
  part(root, geoBox, dark, B * 0.7, 0.12, L * 0.85, 0, -0.18, 0);
  for (const s of [-1, 1]) {
    part(root, geoBox, hull, 0.08, 0.5, L * 0.8, s * B * 0.46, 0.05, 0.1, 0, 0, s * 0.18);
    part(root, geoBox, hull, 0.08, 0.5, L * 0.32, s * B * 0.26, 0.05, -L * 0.44, 0, s * 0.62, s * 0.18);
    part(root, geoBox, dark, 0.1, 0.06, L * 0.8, s * B * 0.5, 0.3, 0.1);
  }
  part(root, geoBox, hull, B * 0.9, 0.5, 0.08, 0, 0.05, L * 0.5);
  part(root, geoBox, dark, 0.12, 0.55, 0.3, 0, 0.05, -L * 0.56);
  for (const z of [-1.35, 0.1, 1.35]) part(root, geoBox, wood, B * 0.86, 0.06, 0.3, 0, BOAT.seatY - 0.04, -z);
  const oars = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(s * B * 0.5, 0.34, 0.05);
    const oar = part(p, geoCyl, wood, 0.06, 2.6, 0.06, s * 0.9, -0.1, 0, 0, 0, s * (Math.PI / 2 - 0.25));
    part(oar, geoBox, wood, 1.4, 0.12, 2.5, 0, -0.42, 0);
    root.add(p);
    oars.push(p);
  }
  root.userData.oars = oars;
  return root;
}

export class BoatViews {
  // defs: the world's dinghy moorings (WORLD.naval.boats)
  constructor(scene, defs, regionObjects) {
    this.list = defs.map((d, i) => {
      const root = makeDinghy((i * 0.13) % 1);
      root.userData.region = 'naval';
      scene.add(root);
      regionObjects.push(root);
      return { id: i + 1, root, x: d.x, z: d.z, yaw: d.yaw, tx: d.x, tz: d.z, tyaw: d.yaw, v: 0, seats: new Array(BOAT.seats).fill(0), phase: 0 };
    });
    this.byId = new Map(this.list.map((q) => [q.id, q]));
    // the dinghy I'm rowing: simulated here, ahead of the snapshots ({id, x, z, yaw, v})
    this.local = null;
  }
  get(id) { return this.byId.get(id) || null; }
  // a snapshot row: [id, x, z, yaw, v, seat0..seat3]
  onSnap(rows) {
    if (!Array.isArray(rows)) return;
    for (const r of rows) {
      const q = this.byId.get(r[0]);
      if (!q) continue;
      if (Math.hypot(r[1] - q.x, r[2] - q.z) > 8) { q.x = r[1]; q.z = r[2]; q.yaw = r[3]; }
      q.tx = r[1]; q.tz = r[2]; q.tyaw = r[3]; q.v = r[4];
      q.seats = r.slice(5, 5 + BOAT.seats);
    }
  }
  // the pose to draw (and to seat soldiers in): my own rowing, or the snapshots eased toward
  pose(q) {
    return this.local && this.local.id === q.id ? this.local : q;
  }
  update(dt, time) {
    const k = Math.min(1, dt * 10);
    for (const q of this.list) {
      const L = this.local && this.local.id === q.id ? this.local : null;
      if (L) { q.x = L.x; q.z = L.z; q.yaw = L.yaw; q.v = L.v; }
      else {
        q.x += (q.tx - q.x) * k; q.z += (q.tz - q.z) * k;
        q.yaw += Math.atan2(Math.sin(q.tyaw - q.yaw), Math.cos(q.tyaw - q.yaw)) * k;
      }
      const bob = Math.sin(time * 1.6 + q.id) * 0.04;
      q.root.position.set(q.x, WATER.surface - 0.05 + bob, q.z);
      q.root.rotation.set(Math.sin(time * 1.1 + q.id) * 0.03, q.yaw, Math.sin(time * 1.3 + q.id * 2) * 0.04);
      // the oars swing while she's under way with someone at them
      const rowing = q.seats[0] && Math.abs(q.v) > 0.2;
      if (rowing) q.phase += dt * (2.2 + Math.abs(q.v) * 0.5);
      const sw = rowing ? Math.sin(q.phase) * 0.6 : 0, dip = rowing ? Math.cos(q.phase) * 0.18 : 0.25;
      q.root.userData.oars.forEach((o, i) => o.rotation.set(0, (i ? -1 : 1) * sw * Math.sign(q.v || 1), (i ? 1 : -1) * dip));
    }
  }
}

// Row the dinghy I'm at the oars of: W/S pull and back water, A/D turn her. She can't go through the ships, the
// docks or the quays (`env`: the local physics), nor out of the roads.
export function rowLocal(env, L, fwd, turn, dt) {
  const want = fwd > 0 ? BOAT.speed : fwd < 0 ? -BOAT.back : 0;
  const a = BOAT.accel * dt;
  L.v += Math.max(-a, Math.min(a, want - L.v));
  if (!fwd) L.v *= Math.exp(-0.5 * dt);
  L.yaw -= turn * BOAT.turn * dt * (0.5 + 0.5 * Math.min(1, Math.abs(L.v) / 2 + 0.3));
  const probe = { x: L.x - Math.sin(L.yaw) * L.v * dt, y: WATER.surface - 0.3, z: L.z - Math.cos(L.yaw) * L.v * dt, rider: 0 };
  env.resolve(probe, BOAT.r, 1.0);
  const moved = Math.hypot(probe.x - L.x, probe.z - L.z), meant = Math.abs(L.v) * dt;
  if (meant > 1e-4 && moved < meant * 0.6) L.v *= 0.6;
  L.x = NAVAL_X + Math.max(-WATER.edge + 1, Math.min(WATER.edge - 1, probe.x - NAVAL_X));
  L.z = Math.max(-WATER.quay + 1, Math.min(WATER.quay - 1, probe.z));
}

// ---------------------------------------------------------------- the water's HUD
export class NavalHud {
  constructor() {
    const el = (this.el = document.createElement('div'));
    el.id = 'navalHud';
    el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:6px;pointer-events:none;z-index:20;font-family:Georgia,serif;text-shadow:0 1px 2px #000';
    el.innerHTML = '<div id="nhBreathT" style="color:#cfe6ff;font-size:14px;letter-spacing:1px"></div>'
      + '<div style="width:220px;height:9px;border:1px solid rgba(200,230,255,0.7);border-radius:5px;overflow:hidden;background:rgba(10,20,30,0.5)"><div id="nhBreath" style="height:100%;width:100%;background:linear-gradient(90deg,#6ab4ff,#bfe2ff)"></div></div>';
    document.body.appendChild(el);
    const sg = (this.soggyEl = document.createElement('div'));
    sg.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);display:none;pointer-events:none;z-index:20;color:#9fd0ff;font:13px Georgia,serif;text-shadow:0 1px 2px #000;letter-spacing:1px';
    document.body.appendChild(sg);
    const ov = (this.overlay = document.createElement('div'));
    ov.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;transition:opacity 0.25s;background:radial-gradient(ellipse at center, rgba(20,60,90,0.05) 30%, rgba(10,40,70,0.75) 100%)';
    document.body.appendChild(ov);
  }
  // swim: seconds in the water (null: not swimming); soggy: seconds left soaked (0: dry); under: the eye is under water
  update(swim, soggy, under) {
    if (swim == null) this.el.style.display = 'none';
    else {
      this.el.style.display = 'flex';
      const left = Math.max(0, WATER.breath - swim);
      document.getElementById('nhBreath').style.width = `${(left / WATER.breath) * 100}%`;
      document.getElementById('nhBreathT').textContent = left > 0 ? `TREADING WATER · ${left.toFixed(1)} s of strength left · a comrade must haul you out (E)` : 'DROWNING! A comrade on a boat or a deck can haul you out';
      document.getElementById('nhBreathT').style.color = left > 0 ? '#cfe6ff' : '#ff8a7a';
    }
    if (soggy > 0) { this.soggyEl.style.display = 'block'; this.soggyEl.textContent = `SOGGY · your powder is wet: no reloading, no Ignis, no charges · dry in ${Math.ceil(soggy)} s`; }
    else this.soggyEl.style.display = 'none';
    this.overlay.style.opacity = swim == null ? (under ? 0.8 : 0) : Math.min(1, 0.35 + Math.max(0, swim - WATER.breath) * 0.25);
  }
}
