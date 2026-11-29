// The engineer's update, as procedural models (wired in from weapons.js / items.js / main.js / character.js):
//   makeForgehammer - a smith's great hammer: a long ash haft bound in leather, a huge square iron head, its face
//                     scarred, a glowing rune of the forge set in each cheek (a drop-in for the newer blades)
//   makeTrowelHead  - a mason's trowel: a turned handle, a cranked steel shank and a flat pointed blade (it rides in
//                     the engineer's hammer model in place of the hammer; see makeBuildHammer's setTrowel)
//   makeInfernal    - an infernal machine: an iron shell with a brass pressure plate on top. In the hand, and buried in
//                     the field (`buried`: sunk to its rim in a ring of turned earth)
// Units are metres. Blades stand along +Y from the grip, the striking face leading along -Z.
import * as THREE from 'three';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSph = new THREE.SphereGeometry(0.5, 16, 12);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const matCache = new Map();
function lam(color, opts = {}) {
  const k = 'L' + color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(k);
}
function std(color, metal, rough, opts = {}) {
  const k = `S${color}:${metal}:${rough}` + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...opts }));
  return matCache.get(k);
}
const mesh = (g, m, sx, sy, sz, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};
const anchor = (parent, x, y, z) => {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
};

// The forgehammer. userData: tip (an anchor at the striking face), mid, hold2 (the second hand on the haft), axe
// (it hacks at works like an axe), and glow (the runes' material: brightened as the blow is wound up).
export function makeForgehammer() {
  const g = new THREE.Group();
  const ash = lam(0x7a5a38), leather = lam(0x2a1a10), iron = std(0x3c3e44, 0.82, 0.42), dark = std(0x26272b, 0.7, 0.55), face = std(0x9aa0a8, 0.9, 0.3);
  g.add(mesh(geoCyl, ash, 0.05, 1.5, 0.055, 0, 0.45, 0));
  // leather wrapped at the two grips, an iron ring between
  g.add(mesh(geoCyl, leather, 0.06, 0.26, 0.064, 0, -0.12, 0));
  g.add(mesh(geoCyl, leather, 0.06, 0.22, 0.064, 0, 0.5, 0));
  g.add(mesh(geoCyl, iron, 0.066, 0.04, 0.066, 0, 0.2, 0));
  g.add(mesh(geoCyl, iron, 0.07, 0.06, 0.07, 0, -0.3, 0)); // the butt cap
  // the langets running down the haft from the head
  for (const sx of [-1, 1]) g.add(mesh(geoBox, iron, 0.012, 0.34, 0.04, sx * 0.03, 1.02, 0));
  // the head: a great square block, longer to the striking face (-Z), a blunted peen behind
  g.add(mesh(geoBox, iron, 0.17, 0.2, 0.46, 0, 1.24, -0.04));
  g.add(mesh(geoBox, dark, 0.19, 0.22, 0.05, 0, 1.24, -0.12)); // a band round it
  g.add(mesh(geoBox, dark, 0.19, 0.22, 0.05, 0, 1.24, 0.1));
  const f = mesh(geoBox, face, 0.2, 0.23, 0.05, 0, 1.24, -0.29); // the striking face
  g.add(f);
  g.add(mesh(geoBox, iron, 0.12, 0.14, 0.1, 0, 1.24, 0.23)); // the peen
  g.add(mesh(geoBox, dark, 0.06, 0.06, 0.04, 0, 1.37, -0.04)); // the wedge in the eye
  // a rune of the forge set in each cheek: dull at rest, white-hot as the blow is wound up
  const glow = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.35 });
  for (const sx of [-1, 1]) {
    const r1 = mesh(geoBox, glow, 0.005, 0.11, 0.025, sx * 0.087, 1.24, -0.06);
    const r2 = mesh(geoBox, glow, 0.005, 0.025, 0.12, sx * 0.087, 1.24, -0.06);
    r1.castShadow = r2.castShadow = false;
    g.add(r1, r2);
  }
  g.userData.tip = anchor(g, 0, 1.24, -0.32);
  g.userData.mid = new THREE.Vector3(0, 1.1, -0.1);
  g.userData.hold2 = new THREE.Vector3(0, 0.5, 0);
  g.userData.axe = true;
  g.userData.glow = glow;
  return g;
}
// k 0..1: how far it is wound up
export function setForgeGlow(g, k) {
  const m = g && g.userData.glow;
  if (!m) return;
  m.opacity = 0.35 + 0.65 * k;
  m.color.setRGB(1, 0.42 + 0.55 * k * k, 0.1 + 0.8 * k * k * k);
}

// The trowel, standing along +Y from the grip as the hammer does (the blade where the hammer's head is)
export function makeTrowelHead() {
  const g = new THREE.Group();
  const wood = lam(0x9a6a3a), brass = std(0xc8a046, 0.8, 0.35), steel = std(0xb8bec6, 0.88, 0.28);
  g.add(mesh(geoCyl, wood, 0.034, 0.16, 0.034, 0, 0.08, 0));
  g.add(mesh(geoSph, wood, 0.042, 0.03, 0.042, 0, 0.0, 0));
  g.add(mesh(geoCyl, brass, 0.036, 0.025, 0.036, 0, 0.17, 0)); // the ferrule
  // the cranked shank, then the blade, flat across the face
  const sh = mesh(geoBox, steel, 0.012, 0.08, 0.012, 0, 0.21, -0.012);
  sh.rotation.x = 0.5;
  g.add(sh);
  const shape = new THREE.Shape();
  shape.moveTo(-0.06, 0);
  shape.lineTo(0.06, 0);
  shape.lineTo(0.052, 0.1);
  shape.lineTo(0, 0.2);
  shape.lineTo(-0.052, 0.1);
  shape.closePath();
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false }), steel);
  blade.position.set(0, 0.24, -0.04);
  blade.castShadow = true;
  g.add(blade);
  return g;
}

// The infernal: an iron shell banded in brass, a pressure plate and its fuse on top. Origin at its base.
export function makeInfernal(buried = false) {
  const g = new THREE.Group();
  const iron = std(0x2e2f33, 0.75, 0.5), brass = std(0xc8a046, 0.8, 0.35), cap = std(0x6a5a3a, 0.6, 0.5);
  const body = new THREE.Group();
  body.add(mesh(geoSph, iron, 0.26, 0.2, 0.26, 0, 0.1, 0));
  body.add(mesh(geoCyl, brass, 0.27, 0.025, 0.27, 0, 0.1, 0)); // the band about its middle
  body.add(mesh(geoCyl, cap, 0.13, 0.03, 0.13, 0, 0.205, 0)); // the pressure plate
  body.add(mesh(geoCyl, brass, 0.03, 0.04, 0.03, 0, 0.235, 0)); // the fuse's pin
  // a little red mark on the plate, so a comrade knows to step round it
  const mark = new THREE.MeshBasicMaterial({ color: 0xc8281e });
  body.add(mesh(geoCyl, mark, 0.05, 0.005, 0.05, 0, 0.223, 0));
  g.add(body);
  if (buried) {
    body.position.y = -0.12;
    const soil = lam(0x4e3a22);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      g.add(mesh(geoSph, soil, 0.14, 0.06, 0.1, Math.cos(a) * 0.17, 0.005, Math.sin(a) * 0.17));
    }
  }
  g.userData.body = body;
  return g;
}
