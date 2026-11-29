// The newer spells' things in hand and on the body:
//   Lightning (Float + Stick)  - a hand glowing blue, arcs of electricity crackling off it
//   Mend                       - a roll of bandages wrapped in green light
//   Mend + Ignis               - a heap of red gunpowder cupped in the palm, glowing
//   Mend + Stick               - a stoppered glass tonic, green and bright
//   Mend + Float               - a pair of feathered wings on the back
//   Anger (Ignis+Tempo+Stick)  - flames running along the blade
import * as THREE from 'three';
import { glowTexture, makeFlameSprite } from './weapons.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSph = new THREE.SphereGeometry(0.5, 14, 10);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const geoCone = new THREE.ConeGeometry(0.5, 1, 14);
const mesh = (g, m, sx, sy, sz, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  return o;
};
const glow = (color, size, opacity = 0.7) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity }));
  s.scale.setScalar(size);
  return s;
};

// the colour of each held thing's light
export const CHARM_COLORS = { lightning: 0x6fd8ff, bandage: 0x6aff8a, redpowder: 0xff3a30, tonic: 0x5affb0, whiskey: 0xffb050, premium: 0x3a8aff, flight: 0xfff0c8 };
// every kind of held thing, for the rigs that show them
export const CHARM_KINDS = Object.keys(CHARM_COLORS);

// kind: 'lightning' | 'bandage' | 'redpowder' | 'tonic'. Origin at the palm.
export function makeCharm(kind, scale = 1) {
  const g = new THREE.Group();
  const ud = (g.userData = { kind, motes: [], arcs: [] });
  const color = CHARM_COLORS[kind];
  ud.glow = glow(color, kind === 'lightning' ? 0.26 : 0.18, kind === 'lightning' ? 0.85 : 0.55);
  g.add(ud.glow);
  if (kind === 'lightning') {
    ud.core = glow(0xffffff, 0.08, 0.9);
    g.add(ud.core);
    // jagged arcs leaping off the hand, redrawn every frame
    const lm = new THREE.LineBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 5; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
      const l = new THREE.Line(geo, lm);
      l.frustumCulled = false;
      g.add(l);
      ud.arcs.push(l);
    }
  } else if (kind === 'bandage') {
    const cloth = new THREE.MeshLambertMaterial({ color: 0xf2eee2 });
    const roll = mesh(geoCyl, cloth, 0.06, 0.055, 0.06, 0, 0.03, 0);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    const hole = mesh(geoCyl, new THREE.MeshLambertMaterial({ color: 0xd8d0bc }), 0.024, 0.058, 0.024, 0, 0.03, 0);
    hole.rotation.z = Math.PI / 2;
    g.add(hole);
    // a loose tail of bandage hanging off the roll
    const tail = mesh(geoBox, cloth, 0.05, 0.075, 0.004, 0, -0.01, -0.028);
    tail.rotation.x = 0.25;
    g.add(tail);
    // a green band of light wrapped round it
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0035, 6, 22), new THREE.MeshBasicMaterial({ color: 0x6aff8a }));
    band.position.y = 0.03;
    band.rotation.y = Math.PI / 2;
    g.add(band);
    ud.band = band;
  } else if (kind === 'whiskey') {
    // a squat brown bottle, a cork, and a paper label
    const glass = new THREE.MeshStandardMaterial({ color: 0x6a3a12, transparent: true, opacity: 0.8, roughness: 0.15, metalness: 0.1 });
    g.add(mesh(geoCyl, glass, 0.052, 0.085, 0.052, 0, 0.042, 0));
    g.add(mesh(geoSph, glass, 0.052, 0.03, 0.052, 0, 0.085, 0));
    g.add(mesh(geoCyl, glass, 0.018, 0.04, 0.018, 0, 0.11, 0));
    g.add(mesh(geoCyl, new THREE.MeshLambertMaterial({ color: 0x8a5a30 }), 0.016, 0.018, 0.016, 0, 0.135, 0));
    g.add(mesh(geoBox, new THREE.MeshLambertMaterial({ color: 0xe8dcb0 }), 0.04, 0.036, 0.004, 0, 0.04, -0.027));
    g.add(mesh(geoBox, new THREE.MeshLambertMaterial({ color: 0x8a1a12 }), 0.04, 0.008, 0.005, 0, 0.05, -0.028));
  } else if (kind === 'premium') {
    // a paper pack of blue powder, torn open, a heap of blue grains glowing on top
    g.add(mesh(geoBox, new THREE.MeshLambertMaterial({ color: 0xd8ccaa }), 0.07, 0.045, 0.05, 0, 0.022, 0));
    g.add(mesh(geoBox, new THREE.MeshLambertMaterial({ color: 0x1a3a8a }), 0.072, 0.012, 0.052, 0, 0.03, 0));
    g.add(mesh(geoCone, new THREE.MeshBasicMaterial({ color: 0x2a6aff }), 0.055, 0.028, 0.04, 0, 0.058, 0));
  } else if (kind === 'flight') {
    // a single white feather standing up from the palm, in a ring of light
    const fm = new THREE.MeshLambertMaterial({ color: 0xfbf6e8, side: THREE.DoubleSide });
    const vane = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.12), fm);
    vane.position.set(0, 0.07, 0);
    vane.rotation.z = 0.25;
    g.add(vane);
    g.add(mesh(geoCyl, new THREE.MeshLambertMaterial({ color: 0xd8ccaa }), 0.004, 0.14, 0.004, 0.004, 0.06, 0));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.003, 6, 22), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));
    band.position.y = 0.03;
    band.rotation.x = Math.PI / 2;
    g.add(band);
    ud.band = band;
  } else if (kind === 'redpowder') {
    // a heap of red grains in the cupped palm
    const red = new THREE.MeshBasicMaterial({ color: 0xc8141e });
    g.add(mesh(geoCone, red, 0.07, 0.04, 0.07, 0, 0.02, 0));
    g.add(mesh(geoSph, new THREE.MeshBasicMaterial({ color: 0xff4a3a }), 0.05, 0.02, 0.05, 0, 0.005, 0));
  } else {
    // the tonic: a squat glass bottle, a bright green draught, a cork and a paper label
    const glass = new THREE.MeshStandardMaterial({ color: 0xbff5e4, transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.1, depthWrite: false });
    g.add(mesh(geoCyl, new THREE.MeshBasicMaterial({ color: 0x2fe08a }), 0.046, 0.05, 0.046, 0, 0.03, 0));
    g.add(mesh(geoCyl, glass, 0.056, 0.07, 0.056, 0, 0.035, 0));
    g.add(mesh(geoCyl, glass, 0.022, 0.03, 0.022, 0, 0.085, 0));
    g.add(mesh(geoCyl, new THREE.MeshLambertMaterial({ color: 0x8a5a30 }), 0.02, 0.018, 0.02, 0, 0.105, 0));
    g.add(mesh(geoBox, new THREE.MeshLambertMaterial({ color: 0xe8dcb0 }), 0.036, 0.03, 0.004, 0, 0.035, -0.029));
  }
  // motes of light drifting round it (not for lightning: it has arcs)
  if (kind !== 'lightning') {
    for (let i = 0; i < 5; i++) {
      const m = glow(i % 2 ? 0xffffff : color, 0.025, 0.85);
      g.add(m);
      ud.motes.push(m);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

export function animateCharm(g, t) {
  const ud = g.userData;
  const flick = 0.85 + Math.random() * 0.3;
  if (ud.kind === 'lightning') {
    ud.glow.material.opacity = 0.55 + Math.random() * 0.4;
    ud.glow.scale.setScalar(0.22 + Math.random() * 0.08);
    ud.core.scale.setScalar(0.06 + Math.random() * 0.04);
    for (const l of ud.arcs) {
      l.visible = Math.random() < 0.7;
      if (!l.visible) continue;
      const pos = l.geometry.attributes.position;
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * 1.6, len = 0.06 + Math.random() * 0.08;
      const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
      for (let i = 0; i < 7; i++) {
        const k = (i / 6) * len, j = i === 0 ? 0 : 0.014;
        pos.setXYZ(i, dx * k + (Math.random() - 0.5) * j, dy * k + (Math.random() - 0.5) * j, dz * k + (Math.random() - 0.5) * j);
      }
      pos.needsUpdate = true;
    }
    return;
  }
  ud.glow.material.opacity = (0.4 + Math.sin(t * 4) * 0.12) * flick;
  if (ud.band) ud.band.rotation.x = t * 2;
  ud.motes.forEach((m, i) => {
    const a = t * (1.6 + i * 0.3) + i * 1.3, r = 0.05 + (i % 2) * 0.015;
    m.position.set(Math.cos(a) * r, 0.03 + Math.sin(t * 2 + i) * 0.03 + ((t * 0.4 + i * 0.2) % 1) * 0.04, Math.sin(a) * r);
    m.material.opacity = 0.5 + Math.sin(t * 6 + i) * 0.35;
  });
}

// ---- Wings (Mend + Float): two feathered wings on the back, folded up behind and spread to fly.
// Built for the third-person body: origin between the shoulder blades, the span runs out along ±x, the back is +z.
export function makeWings(scale = 1) {
  const g = new THREE.Group();
  const feather = new THREE.MeshLambertMaterial({ color: 0xfbf6e8, side: THREE.DoubleSide });
  const tipM = new THREE.MeshLambertMaterial({ color: 0xe2d8c0, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0.5, -0.5, 0);
  g.userData.wings = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0, 0.05);
    // the arm of the wing, then a fan of long flight feathers hanging from it
    const arm = new THREE.Group();
    pivot.add(arm);
    for (let i = 0; i < 7; i++) {
      const len = 0.95 - i * 0.08, w = 0.16;
      const f = new THREE.Mesh(geo, i > 4 ? tipM : feather);
      f.scale.set(w, len, 1);
      f.position.set(i * 0.13, 0.12 - i * 0.02, 0.01 * i);
      f.rotation.z = -0.15 - i * 0.07;
      f.castShadow = true;
      arm.add(f);
    }
    // the small covert feathers over the top
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(geo, feather);
      f.scale.set(0.2, 0.32, 1);
      f.position.set(i * 0.17, 0.16, -0.01);
      f.rotation.z = -0.4;
      arm.add(f);
    }
    if (side < 0) arm.scale.x = -1;
    g.add(pivot);
    g.userData.wings.push({ pivot, side });
  }
  g.userData.glow = glow(0xfff4d0, 1.2, 0.25);
  g.userData.glow.position.set(0, 0, 0.2);
  g.add(g.userData.glow);
  g.scale.setScalar(scale);
  g.userData.k = 0;
  return g;
}
// open: 0 folded .. 1 spread; flap: how hard they beat (0 gliding .. 1 climbing)
export function animateWings(g, dt, t, open, flap) {
  const ud = g.userData;
  ud.k += (open - ud.k) * Math.min(1, dt * 6);
  const k = ud.k;
  g.visible = k > 0.02;
  if (!g.visible) return;
  ud.ph = (ud.ph || 0) + dt * (4 + flap * 8);
  const beat = Math.sin(ud.ph) * (0.25 + flap * 0.45) * k;
  for (const w of ud.wings) {
    // folded: swept back along the spine; spread: straight out to the side and beating
    w.pivot.rotation.set(0, -w.side * (1 - k) * 1.25, w.side * (beat + (1 - k) * 0.5 - 0.15 * k));
    w.pivot.scale.setScalar(0.4 + 0.6 * k);
  }
  ud.glow.material.opacity = 0.15 + 0.15 * k;
}

// ---- Anger: flames running up the blade. Sprites hang off the blade itself, so they follow every cut.
// axe: flames round the head instead of along a sabre's length.
export function addBladeFlames(blade, axe, size) {
  const out = [];
  const n = axe ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const f = makeFlameSprite(size * (axe ? 1.2 : 1 - i * 0.05));
    const k = i / (n - 1);
    if (axe) f.position.set(0, 0.6 + k * 0.14, -0.08 - (i % 2) * 0.08);
    else {
      const y = 0.15 + k * 0.82;
      f.position.set(0, y, 0.093 * k * k);
    }
    f.visible = false;
    blade.add(f);
    out.push(f);
  }
  return out;
}
export function setBladeFlames(flames, on, size) {
  for (const f of flames) {
    f.visible = on;
    if (!on) continue;
    const s = size * (0.75 + Math.random() * 0.5);
    f.scale.set(s, s * (1.8 + Math.random() * 0.6), 1);
    f.material.opacity = 0.75 + Math.random() * 0.25;
  }
}

// ---- Duplicate (Stick + Hide): a mirror copy of whatever is in the right hand, held in the left. `parent` is the group
// the weapon models hang in (its x = 0 plane splits the body down the middle). Each frame, update(src) copies the
// model in the right hand, mirrored across that plane; update(null) hides it.
export class DualCopy {
  constructor(parent) {
    this.parent = parent;
    this.src = null;
    this.copy = null;
    this.glow = glow(0xb48cff, 0.5, 0.35);
    this.glow.visible = false;
  }
  update(src) {
    if (!src || !src.visible) {
      if (this.copy) this.copy.visible = false;
      this.glow.visible = false;
      return;
    }
    if (src !== this.src) {
      if (this.copy) this.parent.remove(this.copy);
      this.src = src;
      // (userData holds the rig's own anchors and can't be copied: leave it behind)
      const saved = [];
      src.traverse((o) => { saved.push([o, o.userData]); o.userData = {}; });
      this.copy = src.clone(true);
      for (const [o, ud] of saved) o.userData = ud;
      // no muzzle flash or flames copied in: just the piece itself
      const drop = [];
      this.copy.traverse((o) => { if (o.isSprite) drop.push(o); o.castShadow = false; });
      for (const o of drop) o.parent && o.parent.remove(o);
      this.copy.add(this.glow);
      this.parent.add(this.copy);
    }
    const c = this.copy;
    c.visible = true;
    this.glow.visible = true;
    this.glow.material.opacity = 0.2 + Math.random() * 0.1;
    c.position.set(-src.position.x, src.position.y, src.position.z);
    c.quaternion.set(src.quaternion.x, -src.quaternion.y, -src.quaternion.z, src.quaternion.w);
    c.scale.set(-src.scale.x, src.scale.y, src.scale.z);
  }
  // where the copy's muzzle is: the right gun's muzzle (an Object3D) mirrored across to the left
  muzzleWorld(muzzle, out) {
    if (!this.copy || !this.copy.visible || !muzzle) return null;
    muzzle.getWorldPosition(out);
    this.parent.worldToLocal(out);
    out.x = -out.x;
    return this.parent.localToWorld(out);
  }
}
