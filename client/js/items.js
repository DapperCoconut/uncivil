// The Other slot's items, as models for the first- and third-person rigs:
//   tar bottle  - a dark bottle with a burning rag in its neck (thrown, it bursts in flames)
//   canteen     - a round tin canteen in a wool cover, a cork on a chain
//   bandages    - a roll of linen
//   malt        - a tall brown bottle of strong malt
//   spyglass    - a brass telescope, drawn out
//   standard    - the side's colours on a staff (the flag waves, and tears as its bearer is hurt)
//   siege armor - plate on the chest and shoulders and a pot helmet (worn, on the character)
//   tome        - the advanced spell technique: gold light about the master grimoire
// A held item's origin is at the palm; sizes are in first-person units (the third-person rig scales them up).
import * as THREE from 'three';
import { makeAmmoBox, makePortableMortar } from './newkit.js';
import { makeInfernal } from './engkit.js';
import { glowTexture, makeFlameSprite } from './weapons.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSph = new THREE.SphereGeometry(0.5, 14, 10);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const mesh = (g, m, sx, sy, sz, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  return o;
};
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const BRASS = 0xc8a046;

// ---- the flag: Union stars and stripes, or the Confederate battle flag, painted once per side
const flagTex = [null, null];
function flagTexture(team) {
  if (flagTex[team]) return flagTex[team];
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const x = c.getContext('2d');
  if (team === 0) {
    for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#f4efe4' : '#b8202a'; x.fillRect(0, (i * 160) / 13, 256, 160 / 13 + 1); }
    x.fillStyle = '#26346e';
    x.fillRect(0, 0, 112, (7 * 160) / 13);
    x.fillStyle = '#f4efe4';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(10 + k * 18 + (r % 2) * 9, 10 + r * 16, 3, 0, Math.PI * 2); x.fill(); }
  } else {
    x.fillStyle = '#b8202a';
    x.fillRect(0, 0, 256, 160);
    x.strokeStyle = '#f4efe4'; x.lineWidth = 34;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 160); x.moveTo(256, 0); x.lineTo(0, 160); x.stroke();
    x.strokeStyle = '#26346e'; x.lineWidth = 24;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 160); x.moveTo(256, 0); x.lineTo(0, 160); x.stroke();
    x.fillStyle = '#f4efe4';
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      for (const s of [1, -1]) { x.beginPath(); x.arc(128 + i * 18, 80 + i * s * 11.2, 3.4, 0, Math.PI * 2); x.fill(); }
    }
    x.beginPath(); x.arc(128, 80, 3.4, 0, Math.PI * 2); x.fill();
  }
  // weathered cloth
  x.fillStyle = 'rgba(60,40,20,0.12)';
  for (let i = 0; i < 40; i++) x.fillRect(Math.random() * 256, Math.random() * 160, 2 + Math.random() * 8, 1 + Math.random() * 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  flagTex[team] = t;
  return t;
}

// key: an item's WEAPONS key. team: whose colours a standard flies.
export function makeItemModel(key, team = 0) {
  // the artilleryman's ammo box, and the portable mortar carried folded under the arm (newkit.js)
  if (key === 'ammobox') { const b = makeAmmoBox(); b.scale.setScalar(0.95); return b; }
  if (key === 'pmortar') {
    const w = new THREE.Group();
    const m = makePortableMortar();
    m.scale.setScalar(0.32);
    m.position.set(0, -0.02, 0);
    w.add(m);
    w.userData = { key };
    return w;
  }
  if (key === 'shield') return makeShield(team);
  // the engineer's infernal, held in the palm
  if (key === 'infernal') {
    const w = new THREE.Group();
    const m = makeInfernal(false);
    m.scale.setScalar(0.42);
    m.position.set(0, -0.03, 0);
    w.add(m);
    w.userData = { key };
    return w;
  }
  const g = new THREE.Group();
  const ud = (g.userData = { key });
  if (key === 'tar') {
    const glass = std(0x2a1a10, 0.1, 0.25, { transparent: true, opacity: 0.92 });
    g.add(mesh(geoCyl, glass, 0.06, 0.1, 0.06, 0, 0.05, 0));
    g.add(mesh(geoSph, glass, 0.06, 0.035, 0.06, 0, 0.1, 0));
    g.add(mesh(geoCyl, glass, 0.022, 0.05, 0.022, 0, 0.13, 0));
    // the black tar showing through, and a rag stuffed in the neck
    g.add(mesh(geoCyl, lam(0x0c0806), 0.052, 0.07, 0.052, 0, 0.04, 0));
    const rag = mesh(geoBox, lam(0xd8c8a0), 0.03, 0.06, 0.02, 0.006, 0.175, 0);
    rag.rotation.z = 0.3;
    g.add(rag);
    ud.flame = makeFlameSprite(0.05);
    ud.flame.position.set(0.012, 0.215, 0);
    g.add(ud.flame);
  } else if (key === 'saddle') {
    // a cavalry saddle carried by its pommel: a leather seat, raised pommel and cantle, a stirrup hanging down
    const leather = lam(0x6a3c1e), dark = lam(0x3a2010), iron = std(0x6a6e74, 0.7, 0.4);
    g.add(mesh(geoBox, leather, 0.16, 0.035, 0.24, 0, 0.0, 0.08));
    g.add(mesh(geoBox, dark, 0.13, 0.06, 0.04, 0, 0.03, -0.03));
    g.add(mesh(geoBox, dark, 0.15, 0.07, 0.04, 0, 0.035, 0.2));
    for (const sx of [-1, 1]) {
      g.add(mesh(geoBox, leather, 0.02, 0.12, 0.09, sx * 0.085, -0.055, 0.09));
      const st = mesh(geoBox, iron, 0.012, 0.012, 0.06, sx * 0.09, -0.14, 0.09);
      g.add(st);
      g.add(mesh(geoBox, dark, 0.008, 0.08, 0.012, sx * 0.09, -0.1, 0.09));
    }
  } else if (key === 'canteen') {
    // a flat round tin in a grey-blue wool cover, a pewter spout and its cork
    const body = mesh(geoCyl, lam(0x5a6878), 0.12, 0.045, 0.12, 0, 0.06, 0);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const rim = mesh(geoCyl, std(0x9aa0a8, 0.8, 0.35), 0.124, 0.012, 0.124, 0, 0.06, 0);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    g.add(mesh(geoCyl, std(0x9aa0a8, 0.8, 0.35), 0.02, 0.03, 0.02, 0, 0.13, 0));
    g.add(mesh(geoCyl, lam(0x8a5a30), 0.016, 0.02, 0.016, 0, 0.152, 0));
    // the sling
    const strap = mesh(geoBox, lam(0x3a2a1a), 0.012, 0.16, 0.008, 0.06, 0.02, 0);
    strap.rotation.z = -0.5;
    g.add(strap);
  } else if (key === 'bandages') {
    const cloth = lam(0xf2eee2);
    const roll = mesh(geoCyl, cloth, 0.07, 0.065, 0.07, 0, 0.035, 0);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    const hole = mesh(geoCyl, lam(0xd8d0bc), 0.026, 0.068, 0.026, 0, 0.035, 0);
    hole.rotation.z = Math.PI / 2;
    g.add(hole);
    const tail = mesh(geoBox, cloth, 0.06, 0.09, 0.004, 0, -0.012, -0.032);
    tail.rotation.x = 0.25;
    g.add(tail);
  } else if (key === 'malt') {
    const glass = std(0x4a2a0c, 0.1, 0.2, { transparent: true, opacity: 0.88 });
    g.add(mesh(geoCyl, glass, 0.055, 0.12, 0.055, 0, 0.06, 0));
    g.add(mesh(geoSph, glass, 0.055, 0.04, 0.055, 0, 0.12, 0));
    g.add(mesh(geoCyl, glass, 0.02, 0.06, 0.02, 0, 0.16, 0));
    g.add(mesh(geoCyl, lam(0xd8b050), 0.022, 0.012, 0.022, 0, 0.19, 0));
    // a paper label with XXX on it
    g.add(mesh(geoBox, lam(0xe8dcb0), 0.045, 0.05, 0.004, 0, 0.06, -0.029));
    g.add(mesh(geoBox, lam(0x2a1a10), 0.035, 0.012, 0.005, 0, 0.065, -0.03));
  } else if (key === 'spyglass') {
    // three brass draws along -Z (the objective forward), a leather grip on the barrel
    const brass = std(BRASS, 0.85, 0.3);
    const parts = [[0.05, 0.16, 0.0, brass], [0.042, 0.12, -0.13, brass], [0.034, 0.1, -0.23, brass]];
    for (const [r, l, z, m] of parts) {
      const t = mesh(geoCyl, m, r, l, r, 0, 0, z);
      t.rotation.x = Math.PI / 2;
      g.add(t);
    }
    const grip = mesh(geoCyl, lam(0x5a3418), 0.054, 0.08, 0.054, 0, 0, 0.02);
    grip.rotation.x = Math.PI / 2;
    g.add(grip);
    const lens = mesh(geoCyl, std(0x9fd0ff, 0.2, 0.05, { emissive: 0x203040 }), 0.046, 0.004, 0.046, 0, 0, 0.082);
    lens.rotation.x = Math.PI / 2;
    g.add(lens);
    // the eyepiece end, towards the viewer
    const eye = mesh(geoCyl, std(BRASS, 0.85, 0.3), 0.03, 0.03, 0.03, 0, 0, -0.29);
    eye.rotation.x = Math.PI / 2;
    g.add(eye);
    ud.eye = new THREE.Vector3(0, 0, -0.3);
  } else if (key === 'standard') {
    // a staff 1.5 long (grip at the origin, 0.35 below, 1.15 above), a gilt finial, and the flag off its top
    const pole = mesh(geoCyl, lam(0x6a4a2a), 0.018, 1.5, 0.018, 0, 0.4, 0);
    g.add(pole);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 8), std(0xe8c15a, 0.9, 0.3));
    tip.position.set(0, 1.19, 0);
    g.add(tip);
    g.add(mesh(geoSph, std(0xe8c15a, 0.9, 0.3), 0.035, 0.035, 0.035, 0, 1.14, 0));
    const geo = new THREE.PlaneGeometry(0.6, 0.38, 10, 4);
    geo.translate(0.3, 0, 0);
    const flag = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: flagTexture(team), side: THREE.DoubleSide }));
    flag.position.set(0.01, 0.92, 0);
    g.add(flag);
    ud.flag = flag;
    ud.base = Float32Array.from(geo.attributes.position.array);
    ud.k = 1;
    // a gold fringe along the fly
    ud.cords = mesh(geoBox, lam(0xd8ad4a), 0.008, 0.36, 0.008, 0.6, 0.92, 0);
    g.add(ud.cords);
  }
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

// the flag stirring in the wind (harder when carried at a run); k: how much is left of it (0..1)
export function animateItem(g, time, k = 1, wind = 1) {
  const ud = g.userData;
  if (ud.flame) {
    const f = 0.85 + Math.random() * 0.3;
    ud.flame.scale.set(0.045 * f, 0.09 * f, 1);
  }
  if (ud.coals && ud.coals.material) ud.coals.material.emissiveIntensity = 0.9 + Math.sin(time * 9) * 0.25 + Math.random() * 0.2;
  if (!ud.flag) return;
  const pos = ud.flag.geometry.attributes.position, b = ud.base;
  for (let i = 0; i < pos.count; i++) {
    const x = b[i * 3], y = b[i * 3 + 1];
    const a = x / 0.6;
    // tattered: the fly end shrinks back toward the staff as the flag is torn
    const w = 0.45 + 0.55 * k;
    pos.array[i * 3] = x * w;
    pos.array[i * 3 + 1] = y - a * a * 0.05 * (1.2 - k);
    pos.array[i * 3 + 2] = Math.sin(time * 5 * wind - a * 5 + y * 3) * 0.05 * a * wind;
  }
  pos.needsUpdate = true;
  ud.flag.geometry.computeVertexNormals();
  ud.cords.position.x = 0.6 * (0.45 + 0.55 * k);
  ud.cords.visible = k > 0.25;
  const shade = 0.55 + 0.45 * k;
  ud.flag.material.color.setRGB(shade, shade * (0.95 + 0.05 * k), shade * (0.9 + 0.1 * k));
}

// Siege armour on a soldier (third person): a steel breastplate and backplate, pauldrons, and a pot helmet.
// Returns {body, helmet}: add body to the character's body group and helmet to its head.
// ---- the Fallen update: the Juggernaut's kite shield and his knight's harness
// The kite shield: a steel-rimmed board, round-shouldered and coming to a point below, painted in the side's colours
// (the Union's blue with a gold star, the Confederacy's red with a dark saltire), a brass boss in the middle. Its face
// looks along -Z; the origin is the grip behind the boss. About 0.42 tall in first-person units.
const kite = (w, h, tail) => {
  const s = new THREE.Shape();
  s.moveTo(-w, h * 0.55);
  s.quadraticCurveTo(0, h * 0.72, w, h * 0.55);
  s.lineTo(w, h * 0.08);
  s.quadraticCurveTo(w * 0.85, -h * 0.25, 0, -tail);
  s.quadraticCurveTo(-w * 0.85, -h * 0.25, -w, h * 0.08);
  s.closePath();
  return s;
};
function makeShield(team) {
  const g = new THREE.Group();
  g.userData = { key: 'shield' };
  const steel = std(0xa4abb4, 0.85, 0.32), field = lam(team === 1 ? 0x9c2a22 : 0x1e3577), gold = std(0xd4a83a, 0.8, 0.35);
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry(kite(0.15, 0.3, 0.26), { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 10 }), steel);
  back.position.z = 0.0;
  const face = new THREE.Mesh(new THREE.ExtrudeGeometry(kite(0.135, 0.28, 0.235), { depth: 0.01, bevelEnabled: false, curveSegments: 10 }), field);
  face.position.z = -0.012;
  for (const m of [back, face]) { m.rotation.y = Math.PI; m.castShadow = true; }
  g.add(back, face);
  if (team === 1) {
    // a dark saltire
    for (const a of [0.62, -0.62]) {
      const bar = mesh(geoBox, lam(0x1a1430), 0.035, 0.42, 0.006, 0, 0.02, -0.024);
      bar.rotation.z = a;
      g.add(bar);
    }
  } else {
    // a gold five-pointed star
    const st = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.032 : 0.075, a = Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) st.moveTo(Math.cos(a) * r, Math.sin(a) * r); else st.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    st.closePath();
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.006, bevelEnabled: false }), gold);
    star.rotation.y = Math.PI;
    star.position.set(0, 0.07, -0.022);
    g.add(star);
  }
  // the boss, and rivets round the rim
  g.add(mesh(geoSph, gold, 0.06, 0.06, 0.03, 0, -0.02, -0.03));
  for (const [x, y] of [[-0.13, 0.14], [0.13, 0.14], [-0.12, -0.02], [0.12, -0.02], [0, -0.2]]) g.add(mesh(geoSph, gold, 0.014, 0.014, 0.008, x, y, -0.024));
  // the grip and the arm strap behind
  g.add(mesh(geoBox, lam(0x3a2414), 0.02, 0.1, 0.02, 0, 0, 0.03));
  g.add(mesh(geoBox, lam(0x3a2414), 0.18, 0.025, 0.012, 0, 0.1, 0.026));
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
// The Juggernaut's harness, on the third-person body: a polished breastplate under a tabard in the side's colours,
// faulds and tassets, broad pauldrons and a gorget; a great helm with a sight slit and breaths and a crest; and
// gauntlets (added to the hands, as children: scale 1 is the hand's own size).
export function makeKnightArmor(team) {
  const steel = std(0xb0b6be, 0.88, 0.3), dark = std(0x50555e, 0.8, 0.42), brass = std(BRASS, 0.8, 0.32);
  const cloth = lam(team === 1 ? 0x8a1f1a : 0x22408f), trim = lam(team === 1 ? 0x1a1430 : 0xd4a83a);
  const body = new THREE.Group();
  body.add(mesh(geoBox, steel, 0.86, 0.72, 0.6, 0, 0.84, 0));
  body.add(mesh(geoBox, steel, 0.06, 0.66, 0.05, 0, 0.86, -0.31));
  // the faulds: lames of plate down over the hips, and tassets hung from them
  for (let k = 0; k < 3; k++) body.add(mesh(geoBox, k % 2 ? dark : steel, 0.88 - k * 0.02, 0.1, 0.62 - k * 0.01, 0, 0.44 - k * 0.1, 0));
  for (const x of [-0.24, 0.24]) {
    const t = mesh(geoBox, steel, 0.32, 0.26, 0.05, x, 0.12, -0.3);
    t.rotation.x = -0.12;
    body.add(t);
  }
  // the tabard over it all, front and back, with a belt
  body.add(mesh(geoBox, cloth, 0.5, 0.95, 0.02, 0, 0.6, -0.315), mesh(geoBox, cloth, 0.5, 0.95, 0.02, 0, 0.6, 0.315));
  if (team === 1) for (const a of [0.55, -0.55]) { const b = mesh(geoBox, trim, 0.07, 0.62, 0.01, 0, 0.72, -0.328); b.rotation.z = a; body.add(b); }
  else { body.add(mesh(geoBox, trim, 0.06, 0.5, 0.01, 0, 0.7, -0.328), mesh(geoBox, trim, 0.34, 0.06, 0.01, 0, 0.82, -0.328)); }
  body.add(mesh(geoBox, lam(0x2a1a10), 0.9, 0.07, 0.64, 0, 0.5, 0), mesh(geoBox, brass, 0.1, 0.07, 0.02, 0, 0.5, -0.33));
  // pauldrons, layered, and the gorget at the neck
  for (const x of [-0.46, 0.46]) {
    body.add(mesh(geoSph, steel, 0.38, 0.26, 0.5, x, 1.14, 0));
    body.add(mesh(geoSph, dark, 0.34, 0.2, 0.46, x * 1.04, 1.04, 0));
  }
  body.add(mesh(geoCyl, steel, 0.6, 0.14, 0.6, 0, 1.24, 0));
  const helm = new THREE.Group();
  helm.add(mesh(geoCyl, steel, 0.74, 0.68, 0.74, 0, 0.04, 0));
  helm.add(mesh(geoCyl, steel, 0.68, 0.04, 0.68, 0, 0.4, 0));
  helm.add(mesh(geoSph, steel, 0.68, 0.2, 0.68, 0, 0.4, 0));
  // the sight: a dark slit across the face, a brass cross to strengthen it, and breaths below
  helm.add(mesh(geoBox, lam(0x050505), 0.5, 0.045, 0.05, 0, 0.1, -0.36));
  helm.add(mesh(geoBox, brass, 0.06, 0.52, 0.03, 0, 0.06, -0.375), mesh(geoBox, brass, 0.62, 0.05, 0.03, 0, 0.15, -0.375));
  for (const x of [-0.14, -0.07, 0.07, 0.14]) for (const y of [-0.08, -0.16]) helm.add(mesh(geoSph, lam(0x050505), 0.03, 0.03, 0.02, x, y, -0.366));
  // a crest of plume in the side's colours
  const plume = mesh(geoBox, cloth, 0.07, 0.3, 0.42, 0, 0.6, 0.02);
  helm.add(plume, mesh(geoSph, trim, 0.1, 0.1, 0.1, 0, 0.48, -0.2));
  const gauntlet = () => {
    const gg = new THREE.Group();
    gg.add(mesh(geoSph, steel, 1.16, 1.05, 1.2), mesh(geoBox, dark, 0.95, 0.3, 1.0, 0, -0.32, 0.08));
    gg.traverse((o) => { o.castShadow = true; });
    return gg;
  };
  body.traverse((o) => { o.castShadow = true; });
  helm.traverse((o) => { o.castShadow = true; });
  return { body, helm, gauntlets: [gauntlet(), gauntlet()] };
}

export function makeSiegeArmor() {
  const steel = std(0x8c939c, 0.85, 0.38), dark = std(0x4a4e56, 0.8, 0.45), rivet = std(0xc8a046, 0.8, 0.3);
  const body = new THREE.Group();
  body.add(mesh(geoBox, steel, 0.84, 0.7, 0.56, 0, 0.82, 0));
  body.add(mesh(geoBox, dark, 0.86, 0.06, 0.58, 0, 0.5, 0));
  // a ridge down the front of the breastplate, and rivets
  body.add(mesh(geoBox, steel, 0.06, 0.62, 0.04, 0, 0.84, -0.29));
  for (const x of [-0.3, 0.3]) for (const y of [0.62, 1.02]) body.add(mesh(geoSph, rivet, 0.035, 0.035, 0.02, x, y, -0.285));
  // tassets over the hips
  for (const x of [-0.22, 0.22]) body.add(mesh(geoBox, steel, 0.34, 0.2, 0.06, x, 0.34, -0.27));
  // pauldrons
  for (const x of [-0.45, 0.45]) {
    const p = mesh(geoSph, steel, 0.3, 0.2, 0.42, x, 1.12, 0);
    body.add(p);
  }
  const helmet = new THREE.Group();
  helmet.add(mesh(geoCyl, steel, 0.72, 0.03, 0.72, 0, 0.18, 0));
  helmet.add(mesh(geoSph, steel, 0.66, 0.5, 0.66, 0, 0.2, 0));
  helmet.add(mesh(geoBox, dark, 0.05, 0.12, 0.6, 0, 0.42, 0));
  // a nose guard
  helmet.add(mesh(geoBox, steel, 0.05, 0.22, 0.03, 0, 0.06, -0.33));
  body.traverse((o) => { o.castShadow = true; });
  helmet.traverse((o) => { o.castShadow = true; });
  return { body, helmet };
}

// The advanced spell technique: a ring of gold light over the master grimoire and gold motes circling it.
// Added to the book's group; toggled with .visible; animated by animateGild.
export function makeGild() {
  const g = new THREE.Group();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd25a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 }));
  glow.scale.setScalar(0.42);
  glow.position.y = 0.03;
  g.add(glow);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.004, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.8 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  const motes = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: i % 2 ? 0xffffff : 0xffd25a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
    m.scale.setScalar(0.03);
    g.add(m);
    motes.push(m);
  }
  g.userData = { glow, ring, motes };
  g.traverse((o) => { o.castShadow = false; });
  return g;
}
export function animateGild(g, t) {
  const { glow, ring, motes } = g.userData;
  glow.material.opacity = 0.35 + Math.sin(t * 3) * 0.1;
  ring.rotation.z = t * 0.8;
  motes.forEach((m, i) => {
    const a = t * 1.4 + (i / motes.length) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.2, 0.06 + Math.sin(t * 2 + i) * 0.03, Math.sin(a) * 0.2);
  });
}

// A marked soldier (an enemy's spyglass): a red silhouette drawn over everything, so it shows through walls.
// Each mesh in `meshes` (the torso, the head, the hands) gets a copy as its own child, sharing its geometry, so the
// silhouette follows every move.
const xrayMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.38, depthTest: false, depthWrite: false });
export function makeXray(meshes) {
  const out = [];
  for (const o of meshes) {
    if (!o || !o.isMesh) continue;
    const c = new THREE.Mesh(o.geometry, xrayMat);
    c.scale.setScalar(1.04);
    c.renderOrder = 999;
    c.castShadow = false;
    c.visible = false;
    o.add(c);
    out.push(c);
  }
  return out;
}
