// The cuirassier's mounts: golems shaped like horses, built entirely of rough grey stone, with crystals sprouting from
// random places. Each golem's crystals have a colour of their own (its hue, from the server). The model faces -z with
// its back about 0.95 m up; the rider's model is drawn GOLEM.seat above the golem's feet.
import * as THREE from 'three';
import { glowTexture } from './weapons.js';

const rock = new THREE.DodecahedronGeometry(0.5, 0);
const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
const stoneMats = [0x8a867e, 0x77736c, 0x9a958a].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
const darkStone = new THREE.MeshLambertMaterial({ color: 0x55524d, flatShading: true });

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function stone(parent, r, sx, sy, sz, x, y, z, mat) {
  const m = new THREE.Mesh(rock, mat || stoneMats[Math.floor(r() * stoneMats.length)]);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.rotation.set(r() * 3, r() * 3, r() * 3);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export class GolemView {
  // id: the golem's id (its shape of stones and where its crystals grow); hue: 0..360, its crystals' colour
  constructor(id, hue) {
    const r = rand(id * 7919 + 13);
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const col = new THREE.Color().setHSL((hue % 360) / 360, 0.85, 0.58);
    this.crystalMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, metalness: 0.1, roughness: 0.25, transparent: true, opacity: 0.92 });
    // the barrel of the body, a chest, haunches
    stone(this.body, r, 0.82, 0.62, 1.05, 0, 0.66, -0.25);
    stone(this.body, r, 0.86, 0.66, 1.0, 0, 0.66, 0.35);
    stone(this.body, r, 0.7, 0.6, 0.6, 0, 0.72, -0.72);
    stone(this.body, r, 0.76, 0.62, 0.62, 0, 0.7, 0.75);
    // a flat slab of a saddle on its back
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.62), darkStone);
    saddle.position.set(0, 0.97, 0.05);
    saddle.castShadow = true;
    this.body.add(saddle);
    // the neck and head (the head nods as it runs)
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.92, -0.9);
    this.body.add(this.neck);
    const n = stone(this.neck, r, 0.42, 0.75, 0.42, 0, 0.25, -0.12);
    n.rotation.x = 0.5;
    stone(this.neck, r, 0.38, 0.36, 0.7, 0, 0.6, -0.45);
    stone(this.neck, r, 0.28, 0.26, 0.36, 0, 0.52, -0.78);
    // ears, and eyes glowing like its crystals
    for (const ex of [-0.11, 0.11]) stone(this.neck, r, 0.08, 0.2, 0.08, ex, 0.82, -0.32);
    const eyeMat = new THREE.MeshBasicMaterial({ color: col });
    for (const ex of [-0.17, 0.17]) {
      const e = new THREE.Mesh(crystalGeo, eyeMat);
      e.scale.setScalar(0.07);
      e.position.set(ex, 0.64, -0.6);
      this.neck.add(e);
    }
    // a tail of stacked pebbles
    for (let i = 0; i < 3; i++) stone(this.body, r, 0.16 - i * 0.03, 0.2, 0.16 - i * 0.03, 0, 0.85 - i * 0.2, 1.08 + i * 0.07);
    // four legs, swinging from the hip
    this.legs = [];
    for (const [lx, lz] of [[-0.25, -0.7], [0.25, -0.7], [-0.27, 0.72], [0.27, 0.72]]) {
      const hip = new THREE.Group();
      hip.position.set(lx, 0.55, lz);
      stone(hip, r, 0.24, 0.36, 0.26, 0, -0.14, 0);
      stone(hip, r, 0.18, 0.34, 0.2, 0, -0.38, 0);
      stone(hip, r, 0.22, 0.12, 0.26, 0, -0.52, -0.02, darkStone);
      this.body.add(hip);
      this.legs.push(hip);
    }
    // crystals sprouting from random places: the back, the flanks, the neck, the haunches
    const spots = [];
    for (let i = 0; i < 9; i++) spots.push([(r() - 0.5) * 0.7, 0.85 + r() * 0.15, (r() - 0.5) * 1.6, this.body]);
    for (let i = 0; i < 3; i++) spots.push([(r() - 0.5) * 0.3, 0.4 + r() * 0.4, -0.2 - r() * 0.4, this.neck]);
    for (let i = 0; i < 3; i++) { const s = r() < 0.5 ? -1 : 1; spots.push([s * (0.38 + r() * 0.05), 0.5 + r() * 0.3, (r() - 0.5) * 1.3, this.body]); }
    this.crystals = [];
    for (const [x, y, z, parent] of spots) {
      const c = new THREE.Mesh(crystalGeo, this.crystalMat);
      const h = 0.18 + r() * 0.3;
      c.scale.set(0.07 + r() * 0.05, h, 0.07 + r() * 0.05);
      c.position.set(x, y, z);
      // they lean out from the stone
      c.rotation.set((r() - 0.5) * 0.9 + (parent === this.neck ? -0.4 : 0), r() * 3, (r() - 0.5) * 0.9 + (Math.abs(x) > 0.3 ? Math.sign(x) * -0.7 : 0));
      parent.add(c);
      this.crystals.push(c);
    }
    // a soft glow of the crystal colour about it
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.scale.set(2.6, 2.0, 1);
    this.glow.position.set(0, 0.8, 0);
    this.root.add(this.glow);
    // wings (the bridle): slabs of stone for the arm, a fan of long crystal-tipped stone feathers; folded flat along the
    // back on the ground (hidden), spread and beating in the air
    this.wings = [];
    this.wingK = 0;
    this.wingPh = 0;
    this.wingMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, metalness: 0.1, roughness: 0.3, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const featherGeo = new THREE.BoxGeometry(1, 1, 1);
    featherGeo.translate(0, -0.5, 0);
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.3, 0.98, -0.2);
      const arm = new THREE.Group();
      pivot.add(arm);
      // the arm: three stones out along the leading edge
      for (let i = 0; i < 3; i++) stone(arm, r, 0.34 - i * 0.05, 0.16, 0.2, side * (0.2 + i * 0.36), 0.02 - i * 0.03, 0);
      // the feathers: thin slates of stone hanging back from the arm, each tipped with a shard of crystal
      for (let i = 0; i < 6; i++) {
        const f = new THREE.Mesh(featherGeo, stoneMats[i % stoneMats.length]);
        const len = 0.9 - i * 0.07;
        f.scale.set(0.16, len, 0.04);
        f.position.set(side * (0.12 + i * 0.17), 0, 0.04);
        f.rotation.set(-(Math.PI / 2 - 0.15), 0, side * (0.12 + i * 0.07));
        f.castShadow = true;
        arm.add(f);
        const tip = new THREE.Mesh(crystalGeo, this.wingMat);
        tip.scale.set(0.09, 0.22, 0.05);
        tip.position.set(0, -len - 0.08, 0);
        f.add(tip);
      }
      this.body.add(pivot);
      this.wings.push({ pivot, side });
    }
    this.color = col;
    this.phase = r() * 6;
    this.speedK = 0;
    this.rise = 0;
  }
  // speed: how fast it is going (m/s); ground: on its feet (or leaping); rise: 0..1 as it climbs up out of the earth
  // fly: the golem is in the air (the bridle): its wings spread and beat; climbing: beating hard
  update(dt, speed, ground, time, fly = false, climbing = false) {
    this.wingK += ((fly ? 1 : 0) - this.wingK) * Math.min(1, dt * 4);
    const wk = this.wingK;
    this.wingPh += dt * (fly ? (climbing ? 9 : 5) : 2);
    for (const w of this.wings) {
      w.pivot.visible = wk > 0.02;
      if (!w.pivot.visible) continue;
      const beat = Math.sin(this.wingPh) * (climbing ? 0.6 : 0.35) * wk;
      // folded: swept back along the flanks; spread: straight out to the side, beating
      w.pivot.rotation.set(0, -w.side * (1 - wk) * 1.3, w.side * (beat - (1 - wk) * 0.9));
      w.pivot.scale.setScalar(0.3 + 0.7 * wk);
    }
    this.wingMat.emissiveIntensity = 0.4 + 0.5 * wk + Math.sin(time * 3) * 0.1;
    if (fly) ground = false;
    this.speedK += (Math.min(1.6, speed / 10) - this.speedK) * Math.min(1, dt * 6);
    const k = this.speedK;
    this.phase += dt * (3 + k * 9);
    const s = Math.sin(this.phase);
    // a gallop: front and back pairs out of step, the body rocking
    const swing = ground ? 0.75 * Math.min(1, k) : 0.45;
    this.legs[0].rotation.x = s * swing;
    this.legs[1].rotation.x = Math.sin(this.phase + 0.5) * swing;
    this.legs[2].rotation.x = -Math.sin(this.phase + 0.2) * swing;
    this.legs[3].rotation.x = -Math.sin(this.phase + 0.7) * swing;
    if (!ground) for (let i = 0; i < 4; i++) this.legs[i].rotation.x = i < 2 ? -0.6 : 0.6;
    this.body.position.y = ground ? Math.abs(s) * 0.08 * k : 0.05;
    this.body.rotation.x = ground ? Math.sin(this.phase * 2) * 0.04 * k : -0.1;
    this.neck.rotation.x = Math.sin(this.phase * 2 + 1) * 0.12 * k + (k < 0.1 ? Math.sin(time * 0.8) * 0.05 : 0);
    // the crystals pulse
    this.crystalMat.emissiveIntensity = 0.7 + Math.sin(time * 2.4 + this.phase * 0.1) * 0.25 + k * 0.3;
    this.glow.material.opacity = 0.16 + k * 0.1;
    if (this.rise < 1) {
      this.rise = Math.min(1, this.rise + dt / 0.9);
      this.body.position.y -= (1 - this.rise) * 1.1;
    }
  }
  dispose() {
    this.crystalMat.dispose();
    this.wingMat.dispose();
    this.glow.material.dispose();
  }
}
