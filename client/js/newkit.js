// New kit, as procedural models (wired in from weapons.js / items.js / main.js):
//   makeSteelRevolver   - a long bright-steel army revolver with a pistol bayonet under the barrel
//   makeRevolverStock   - a detachable walnut shoulder stock, a brass yoke at its front (clips to a revolver's butt)
//   makeSpontoon        - an officer's half-pike (a drop-in for makePike)
//   makeOrnamentalKnife - an officer's dirk: gilt hilt, jewelled pommel, blued-and-gilt blade (a drop-in for makeKnife)
//   makeMagicianPistol  - a stage magician's single-shot pistol: black lacquer, gilt filigree, a violet-glowing bell
//   makeAmmoBox         - the artilleryman's ammo box, held in the hand like an Other-slot item, with its fire pot
//   makePortableMortar  - a coehorn mortar on its block bed, set on the ground
//   makeMortarBomb, makeCaseShot, makeHotShot - its projectiles
// Units are metres. Guns point along -Z with the origin at the wrist/grip; blades stand along +Y from the grip.
import * as THREE from 'three';

const PI = Math.PI;
const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSph = new THREE.SphereGeometry(0.5, 16, 12);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const geoOct = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const geoCone = new THREE.ConeGeometry(0.5, 1, 12);
const geoJewel = new THREE.OctahedronGeometry(0.5, 0);
const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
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
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const anchor = (parent, x, y, z) => {
  const a = new THREE.Object3D();
  a.position.set(x, y, z);
  parent.add(a);
  return a;
};
function bladeMeta(g, tip, mid, hold2, axe = false) {
  g.userData.tip = anchor(g, tip[0], tip[1], tip[2]);
  g.userData.mid = new THREE.Vector3(...mid);
  g.userData.hold2 = hold2 ? new THREE.Vector3(...hold2) : null;
  g.userData.axe = axe;
  return g;
}

const WALNUT = 0x5e3519, IRON = 0x3a3b40, BRASS = 0xc8a046, GILT = 0xe8c15a;
const brightSteel = () => std(0xc9cfd6, 0.92, 0.2);
const bladeSteel = () => std(0xe0e5ea, 0.95, 0.14);

// ---- textures (made once, on first use)
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
let _flameTex = null;
function flameTexture() {
  if (_flameTex) return _flameTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 92, 2, 32, 80, 60);
  g.addColorStop(0, 'rgba(255,250,210,1)');
  g.addColorStop(0.25, 'rgba(255,190,70,0.95)');
  g.addColorStop(0.6, 'rgba(240,80,20,0.6)');
  g.addColorStop(1, 'rgba(150,20,0,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(32, 4);
  x.bezierCurveTo(46, 40, 62, 70, 58, 96);
  x.bezierCurveTo(54, 122, 10, 122, 6, 96);
  x.bezierCurveTo(2, 70, 18, 40, 32, 4);
  x.fill();
  _flameTex = new THREE.CanvasTexture(c);
  _flameTex.colorSpace = THREE.SRGBColorSpace;
  return _flameTex;
}
// a flame sprite standing on its base (the sprite's centre is set low, so its position is the flame's foot)
function flameSprite(size) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.scale.set(size, size * 2, 1);
  sp.center.set(0.5, 0.2);
  return sp;
}
function glowSprite(color, size, opacity = 1) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.scale.setScalar(size);
  return sp;
}
// the dirk's blade decoration: a blued panel with a gilt vine climbing it (transparent around the panel)
let _engrTex = null;
function engravingTexture() {
  if (_engrTex) return _engrTex;
  const c = document.createElement('canvas');
  c.width = 48; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(30,50,110,0)');
  g.addColorStop(0.08, 'rgba(34,56,120,0.92)');
  g.addColorStop(0.9, 'rgba(24,40,96,0.92)');
  g.addColorStop(1, 'rgba(24,40,96,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(24, 2); x.quadraticCurveTo(44, 30, 42, 128); x.quadraticCurveTo(42, 230, 24, 254);
  x.quadraticCurveTo(6, 230, 6, 128); x.quadraticCurveTo(4, 30, 24, 2);
  x.fill();
  x.strokeStyle = '#f2cf6a'; x.lineWidth = 2.2; x.lineCap = 'round';
  x.beginPath();
  for (let y = 18; y <= 238; y += 2) { const xx = 24 + Math.sin(y / 15) * 9; y === 18 ? x.moveTo(xx, y) : x.lineTo(xx, y); }
  x.stroke();
  // curls off the vine, alternating sides, and leaves
  x.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const y = 34 + i * 30, s = i % 2 ? 1 : -1, cx = 24 + Math.sin(y / 15) * 9;
    x.beginPath(); x.arc(cx + s * 7, y - 4, 5, 0, PI * 1.6 * s, s < 0); x.stroke();
    x.fillStyle = '#f2cf6a';
    x.beginPath(); x.ellipse(cx - s * 6, y + 9, 2.2, 4.5, s * 0.6, 0, PI * 2); x.fill();
  }
  x.strokeStyle = 'rgba(255,240,190,0.9)'; x.lineWidth = 1;
  x.beginPath(); x.moveTo(24, 2); x.quadraticCurveTo(44, 30, 42, 128); x.quadraticCurveTo(42, 230, 24, 254);
  x.quadraticCurveTo(6, 230, 6, 128); x.quadraticCurveTo(4, 30, 24, 2); x.stroke();
  _engrTex = new THREE.CanvasTexture(c);
  _engrTex.colorSpace = THREE.SRGBColorSpace;
  return _engrTex;
}

// ---- shared geometries
// A flat blade standing along +Y from y = 0, its flats facing +-X (thickness t along x), its width along z.
// The shape is the flat; the bevel grinds it out to the edge (edge wider all round than the shape).
function bladeGeo(shape, t, edge) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: t * 0.2, bevelEnabled: true, bevelThickness: t * 0.4, bevelSize: edge, bevelSegments: 1, curveSegments: 10 });
  g.translate(0, 0, -t * 0.1);
  g.rotateY(PI / 2);
  return g;
}
function daggerShape(len, w) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w * 0.44, len * 0.68);
  s.quadraticCurveTo(-w * 0.3, len * 0.9, 0, len);
  s.quadraticCurveTo(w * 0.3, len * 0.9, w * 0.44, len * 0.68);
  s.lineTo(w / 2, 0);
  s.closePath();
  return s;
}
function leafShape(len, w) {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.1, 0);
  s.bezierCurveTo(-w * 0.6, len * 0.12, -w * 0.58, len * 0.45, -w * 0.22, len * 0.74);
  s.quadraticCurveTo(-w * 0.06, len * 0.9, 0, len);
  s.quadraticCurveTo(w * 0.06, len * 0.9, w * 0.22, len * 0.74);
  s.bezierCurveTo(w * 0.58, len * 0.45, w * 0.6, len * 0.12, w * 0.1, 0);
  s.closePath();
  return s;
}
let _bayoGeo = null, _dirkGeo = null, _leafGeo = null, _stockGeo = null, _starGeo = null, _scrollGeo = null, _tubeGeo = null;
const bayoGeo = () => (_bayoGeo ||= bladeGeo(daggerShape(0.178, 0.015), 0.004, 0.0022));
const dirkGeo = () => (_dirkGeo ||= bladeGeo(daggerShape(0.148, 0.019), 0.005, 0.0022));
const leafGeo = () => (_leafGeo ||= bladeGeo(leafShape(0.31, 0.072), 0.012, 0.0035));
// a five-pointed star, flat, facing +X
function starGeo() {
  if (_starGeo) return _starGeo;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = PI / 2 + (i * PI) / 5, r = i % 2 ? 0.42 : 1;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  _starGeo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 1 });
  _starGeo.rotateY(PI / 2);
  return _starGeo;
}
// gilt filigree: an S-scroll of gold wire lying in the YZ plane (lay it on a face that looks along +-X)
function scrollGeo() {
  if (_scrollGeo) return _scrollGeo;
  const s = 0.009, n = 18, pts = [];
  const spiral = (cz, sign) => {
    const out = [];
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * 2.3 * PI, r = s * (1 - (k / n) * 0.82);
      out.push(new THREE.Vector3(0, sign * r * Math.sin(a), cz - sign * r * Math.cos(a)));
    }
    return out;
  };
  pts.push(...spiral(-s, -1).reverse(), ...spiral(s, 1).slice(1));
  _scrollGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.0009, 4, false);
  return _scrollGeo;
}

// ====================================================================== the steel army revolver
// Longer and heavier than makeRevolver, all bright steel with a walnut grip and a brass guard; a short dagger
// bayonet clamped under the barrel by a ring round the muzzle. Muzzle at z = -0.42, the bayonet's point at z = -0.566.
// rig: {cyl (turns on z), hammer (turns on x), anchors: {muzzle, cyl, tip}}
export function makeSteelRevolver() {
  const g = new THREE.Group();
  const wood = lam(WALNUT), steel = brightSteel(), cylSteel = std(0xaab0b8, 0.9, 0.25), blued = std(0x2a2d35, 0.8, 0.35);
  const brass = std(BRASS, 0.8, 0.35), edge = bladeSteel();
  // the grip, raked back, with a steel backstrap, butt cap and lanyard ring
  const grip = new THREE.Group();
  grip.position.set(0, -0.032, 0.024);
  grip.rotation.x = -0.35;
  grip.add(mesh(geoBox, wood, 0.032, 0.11, 0.045));
  grip.add(mesh(geoBox, steel, 0.034, 0.1, 0.006, 0, 0.002, 0.024)); // backstrap
  grip.add(mesh(geoBox, steel, 0.035, 0.008, 0.049, 0, -0.057, 0)); // butt cap
  grip.add(rot(mesh(geoCyl, brass, 0.008, 0.036, 0.008, 0, -0.01, 0), 0, 0, PI / 2)); // grip screw escutcheons
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0018, 6, 12), steel);
  ring.position.set(0, -0.068, 0.006);
  ring.rotation.y = PI / 2;
  grip.add(ring);
  g.add(grip);
  // the frame: the body behind the cylinder, the top strap over it, the bottom under it, the barrel lug before it
  g.add(mesh(geoBox, steel, 0.028, 0.056, 0.085, 0, 0.05, -0.058));
  g.add(mesh(geoBox, steel, 0.022, 0.008, 0.104, 0, 0.091, -0.118));
  g.add(mesh(geoBox, steel, 0.026, 0.016, 0.08, 0, 0.02, -0.115));
  g.add(mesh(geoBox, steel, 0.028, 0.044, 0.03, 0, 0.066, -0.165));
  for (const x of [-0.006, 0.006]) g.add(mesh(geoBox, blued, 0.004, 0.008, 0.008, x, 0.098, -0.072)); // rear sight notch
  for (const [y, z] of [[0.062, -0.034], [0.036, -0.07], [0.028, -0.03]]) g.add(rot(mesh(geoCyl, blued, 0.006, 0.031, 0.006, 0, y, z), 0, 0, PI / 2)); // frame screws
  // the cylinder: six chambers, the stop notches round its middle, the arbor pin before it
  const cyl = new THREE.Group();
  cyl.position.set(0, 0.056, -0.115);
  cyl.add(rot(mesh(geoCyl, cylSteel, 0.062, 0.062, 0.062), PI / 2));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const ch = rot(mesh(geoCyl, black, 0.013, 0.004, 0.013, Math.cos(a) * 0.019, Math.sin(a) * 0.019, -0.0302), PI / 2);
    ch.castShadow = false;
    cyl.add(ch);
    const b = a + PI / 6;
    cyl.add(rot(mesh(geoBox, blued, 0.004, 0.003, 0.009, Math.cos(b) * 0.0305, Math.sin(b) * 0.0305, 0.012), 0, 0, b));
  }
  cyl.add(rot(mesh(geoCyl, steel, 0.009, 0.012, 0.009, 0, 0, -0.035), PI / 2));
  g.add(cyl);
  // the octagonal barrel, its bore, the front sight
  g.add(rot(mesh(geoOct, steel, 0.025, 0.24, 0.025, 0, 0.074, -0.3), PI / 2, PI / 8, 0));
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 10), black);
  bore.position.set(0, 0.074, -0.4205);
  bore.rotation.y = PI;
  g.add(bore);
  g.add(mesh(geoBox, brass, 0.003, 0.012, 0.014, 0, 0.09, -0.408));
  // the loading lever under the barrel, its link at the frame and its catch at the muzzle
  g.add(rot(mesh(geoCyl, steel, 0.01, 0.18, 0.01, 0, 0.052, -0.28), PI / 2));
  g.add(mesh(geoBox, steel, 0.009, 0.014, 0.024, 0, 0.046, -0.178));
  g.add(mesh(geoBox, blued, 0.008, 0.01, 0.01, 0, 0.056, -0.372));
  // the hammer, with a cocking spur
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.078, -0.012);
  hammer.add(mesh(geoBox, blued, 0.01, 0.034, 0.012, 0, 0.012, 0));
  hammer.add(rot(mesh(geoBox, blued, 0.011, 0.008, 0.02, 0, 0.03, 0.01), -0.5));
  g.add(hammer);
  // trigger guard and trigger
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0032, 6, 14, PI), brass);
  guard.position.set(0, 0.02, -0.045);
  guard.rotation.set(0, PI / 2, PI);
  g.add(guard);
  g.add(rot(mesh(geoBox, blued, 0.004, 0.02, 0.005, 0, 0.014, -0.042), 0.3));
  // the pistol bayonet: a ring round the muzzle, a bracket down to the clamp and guard, the dagger blade
  const mring = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0026, 6, 16), steel);
  mring.position.set(0, 0.074, -0.398);
  g.add(mring);
  g.add(mesh(geoBox, steel, 0.006, 0.026, 0.01, 0, 0.056, -0.398));
  g.add(mesh(geoBox, steel, 0.011, 0.024, 0.026, 0, 0.038, -0.38));
  g.add(mesh(geoBox, steel, 0.008, 0.046, 0.006, 0, 0.034, -0.394)); // the little crossguard
  const blade = new THREE.Mesh(bayoGeo(), edge);
  blade.position.set(0, 0.034, -0.386);
  blade.rotation.x = -PI / 2;
  blade.castShadow = true;
  g.add(blade);
  g.add(mesh(geoBox, std(0x7e8792, 0.9, 0.3), 0.0046, 0.0028, 0.1, 0, 0.034, -0.455)); // fuller
  const anchors = { muzzle: anchor(g, 0, 0.074, -0.425), cyl: anchor(g, 0.022, 0.056, -0.115), tip: anchor(g, 0, 0.034, -0.566) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}

// ====================================================================== the revolver's shoulder stock
// Where to parent the stock on a revolver (the butt of the grip), in the pistol's own frame.
// STOCK_MOUNT fits makeRevolver (grip box at (0,-0.03,0.022) rx -0.35, half-height 0.05);
// STOCK_MOUNT_STEEL fits makeSteelRevolver (grip at (0,-0.032,0.024) rx -0.35, half-height 0.055).
// Add the stock with no rotation of its own: its yoke is already raked at -0.35 to match those grips.
export const STOCK_MOUNT = { x: 0, y: -0.077, z: 0.039 };
export const STOCK_MOUNT_STEEL = { x: 0, y: -0.084, z: 0.043 };
function stockGeo() {
  if (_stockGeo) return _stockGeo;
  // the profile in (back = +Z, up = +Y): a slim neck behind the yoke swelling to a tall butt 0.32 back
  const s = new THREE.Shape();
  s.moveTo(0.012, 0.012);
  s.lineTo(0.1, -0.001);
  s.lineTo(0.3, -0.036);
  s.lineTo(0.313, -0.08);
  s.lineTo(0.31, -0.13);
  s.quadraticCurveTo(0.2, -0.074, 0.11, -0.052);
  s.quadraticCurveTo(0.05, -0.034, 0.012, -0.016);
  s.closePath();
  const depth = 0.022;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 });
  g.rotateY(-PI / 2); // shape x -> +Z, extrusion -> -X
  g.translate(depth / 2, 0, 0);
  _stockGeo = g;
  return g;
}
// Origin: the attach point at the grip's butt. Runs back along +Z and a little down, 0.32 long, 0.13 deep at the butt.
export function makeRevolverStock() {
  const g = new THREE.Group();
  const wood = lam(WALNUT), brass = std(BRASS, 0.8, 0.32), steel = std(0x8e959e, 0.85, 0.3);
  const body = new THREE.Mesh(stockGeo(), wood);
  body.castShadow = true;
  g.add(body);
  // the brass yoke: two cheek plates hugging the butt (raked with the grip), the heel block, the clamp screw and its wing
  for (const x of [-0.0185, 0.0185]) g.add(rot(mesh(geoBox, brass, 0.004, 0.042, 0.036, x, 0.017, -0.006), -0.35));
  g.add(mesh(geoBox, brass, 0.041, 0.012, 0.03, 0, -0.004, 0.008));
  g.add(mesh(geoBox, brass, 0.037, 0.04, 0.012, 0, -0.002, 0.02)); // the ferrule round the neck
  g.add(rot(mesh(geoCyl, steel, 0.007, 0.05, 0.007, 0, 0.02, -0.006), 0, 0, PI / 2));
  g.add(mesh(geoBox, steel, 0.004, 0.02, 0.007, 0.027, 0.02, -0.006));
  // a brass tang along the comb, a side screw, the buttplate, a sling ring underneath
  g.add(rot(mesh(geoBox, brass, 0.008, 0.003, 0.075, 0, 0.0115, 0.062), 0.158));
  g.add(rot(mesh(geoCyl, brass, 0.008, 0.032, 0.008, 0, -0.03, 0.12), 0, 0, PI / 2));
  g.add(rot(mesh(geoBox, brass, 0.032, 0.102, 0.006, 0, -0.083, 0.313), -0.126));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0018, 6, 12), brass);
  ring.position.set(0, -0.088, 0.21);
  ring.rotation.y = PI / 2;
  g.add(ring);
  g.add(mesh(geoBox, brass, 0.008, 0.006, 0.02, 0, -0.077, 0.21));
  return g;
}

// ====================================================================== the spontoon
// Like makePike: the grip at the origin, the shaft up +Y (from -0.35 to 1.6), the leaf head to its point at y = 2.05.
export function makeSpontoon() {
  const g = new THREE.Group();
  const ash = lam(0x9a7448), iron = std(0x50535a, 0.75, 0.4), edge = bladeSteel(), brass = std(BRASS, 0.85, 0.3);
  g.add(mesh(geoCyl, ash, 0.032, 1.95, 0.032, 0, 0.625, 0));
  // the brass ferrule and its point
  g.add(mesh(geoCyl, brass, 0.037, 0.09, 0.037, 0, -0.35, 0));
  g.add(rot(mesh(geoCone, brass, 0.037, 0.06, 0.037, 0, -0.425, 0), PI));
  // brass bands either side of the hands
  for (const y of [0.32, 0.72]) g.add(mesh(geoCyl, brass, 0.037, 0.014, 0.037, 0, y, 0));
  // langets, the socket, its brass collar, the knop
  g.add(mesh(geoBox, iron, 0.01, 0.22, 0.04, 0, 1.5, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.4, 0.5, 1, 12), iron, 0.044, 0.09, 0.044, 0, 1.645, 0));
  g.add(mesh(geoCyl, brass, 0.048, 0.016, 0.048, 0, 1.6, 0));
  g.add(mesh(geoSph, brass, 0.042, 0.034, 0.042, 0, 1.7, 0));
  // the crossbar in the plane of the blade, ball finials on its ends
  g.add(mesh(geoBox, iron, 0.012, 0.014, 0.16, 0, 1.73, 0));
  for (const z of [-0.085, 0.085]) g.add(mesh(geoSph, brass, 0.024, 0.024, 0.024, 0, 1.73, z));
  // the leaf-shaped head and its midrib
  const leaf = new THREE.Mesh(leafGeo(), edge);
  leaf.position.set(0, 1.738, 0);
  leaf.castShadow = true;
  g.add(leaf);
  g.add(mesh(geoBox, edge, 0.016, 0.24, 0.007, 0, 1.87, 0));
  // a crimson-and-gold tassel tied below the socket
  g.add(mesh(geoSph, std(GILT, 0.8, 0.35), 0.03, 0.022, 0.03, 0, 1.575, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const cord = mesh(geoBox, i % 2 ? std(GILT, 0.6, 0.5) : lam(0xa01a22), 0.006, 0.13, 0.006, Math.cos(a) * 0.022, 1.505, Math.sin(a) * 0.022);
    cord.rotation.set(-Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12);
    g.add(cord);
  }
  return bladeMeta(g, [0, 2.05, 0], [0, 1.72, 0], [0, 0.55, 0]);
}

// ====================================================================== the officer's dirk
// Like makeKnife: the grip at the origin, the blade up +Y, its flats facing +-X, the point at y = 0.23.
export function makeOrnamentalKnife() {
  const g = new THREE.Group();
  const gilt = std(GILT, 0.95, 0.22), ebony = std(0x140e0c, 0.1, 0.3), edge = bladeSteel();
  const ruby = std(0xd0102a, 0.2, 0.08, { emissive: 0x3a0008 }), sapphire = std(0x2040d0, 0.2, 0.08, { emissive: 0x060c30 });
  // the ebony grip bound with gilt wire
  g.add(mesh(geoOct, ebony, 0.022, 0.11, 0.028, 0, 0, 0));
  for (const y of [-0.036, -0.012, 0.012, 0.036]) g.add(mesh(geoOct, gilt, 0.0235, 0.0045, 0.0295, 0, y, 0));
  // the gilt ferrule and crossguard with ball finials and a jewel at its centre (each face)
  g.add(mesh(geoOct, gilt, 0.026, 0.012, 0.032, 0, 0.061, 0));
  g.add(mesh(geoBox, gilt, 0.013, 0.011, 0.074, 0, 0.072, 0));
  g.add(mesh(geoBox, gilt, 0.017, 0.02, 0.022, 0, 0.072, 0));
  for (const z of [-0.04, 0.04]) g.add(mesh(geoSph, gilt, 0.016, 0.016, 0.016, 0, 0.074, z));
  for (const x of [-0.0088, 0.0088]) g.add(mesh(geoJewel, sapphire, 0.004, 0.009, 0.009, x, 0.072, 0));
  // the pommel: a gilt collar, a gilt ball, a ruby in its end and small ones in its sides
  g.add(mesh(geoOct, gilt, 0.027, 0.008, 0.033, 0, -0.058, 0));
  g.add(mesh(geoSph, gilt, 0.03, 0.026, 0.034, 0, -0.071, 0));
  g.add(mesh(geoJewel, ruby, 0.014, 0.012, 0.014, 0, -0.085, 0));
  for (const x of [-0.0148, 0.0148]) g.add(mesh(geoJewel, ruby, 0.004, 0.008, 0.008, x, -0.071, 0));
  // the ricasso, the double-edged blade, the blued-and-gilt panels etched on its flats
  g.add(mesh(geoBox, gilt, 0.0062, 0.01, 0.021, 0, 0.082, 0));
  const blade = new THREE.Mesh(dirkGeo(), edge);
  blade.position.set(0, 0.08, 0);
  blade.castShadow = true;
  g.add(blade);
  const etch = new THREE.MeshStandardMaterial({ map: engravingTexture(), transparent: true, metalness: 0.6, roughness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.0125, 0.1), etch);
    p.position.set(s * 0.0027, 0.142, 0);
    p.rotation.y = (s * PI) / 2;
    g.add(p);
  }
  return bladeMeta(g, [0, 0.23, 0], [0, 0.12, 0], null);
}

// ====================================================================== the magician's pistol
// A single-shot pistol like makeBrassPistol: grip at the origin, along -Z, the bell's mouth at z = -0.29.
// rig: {cyl (an empty group), hammer, anchors: {muzzle, cyl}}; userData.glow: the violet ring (MeshBasic),
// userData.glowSprite: a soft violet glow at the mouth (pulse their opacity if you like).
export function makeMagicianPistol() {
  const g = new THREE.Group();
  const lacquer = std(0x0c0a10, 0.15, 0.18), gilt = std(GILT, 0.95, 0.22), brass = std(0xd8b050, 0.85, 0.28);
  // the grip (a group so its star and filigree rake with it) and its gilt butt cap
  const grip = new THREE.Group();
  grip.position.set(0, -0.03, 0.026);
  grip.rotation.x = -0.45;
  grip.add(mesh(geoBox, lacquer, 0.032, 0.1, 0.044));
  grip.add(mesh(geoSph, gilt, 0.04, 0.028, 0.052, 0, -0.05, 0.004));
  for (const s of [1, -1]) {
    const star = mesh(starGeo(), gilt, 0.0012, 0.013, 0.013, s * 0.0166, -0.008, 0);
    if (s < 0) star.rotation.y = PI;
    grip.add(star);
    const sc = mesh(scrollGeo(), gilt, 1, 0.9, 0.9, s * 0.0165, 0.03, 0.002);
    sc.rotation.x = PI / 2;
    grip.add(sc);
  }
  g.add(grip);
  // the stock, lock plate and the gilt filigree scrolls along both sides
  g.add(mesh(geoBox, lacquer, 0.03, 0.03, 0.12, 0, 0.03, -0.06));
  g.add(mesh(geoBox, gilt, 0.005, 0.028, 0.058, 0.017, 0.035, -0.03));
  for (const s of [1, -1]) {
    for (const z of [-0.085, -0.06]) g.add(mesh(scrollGeo(), gilt, 1, 0.9, 1, s * 0.0158, 0.027, z));
  }
  g.add(mesh(scrollGeo(), gilt, 1, 0.9, 1, -0.0158, 0.033, -0.025));
  // the frizzen and pan on the lock, the hammer
  g.add(mesh(geoBox, gilt, 0.008, 0.022, 0.008, 0.014, 0.058, -0.04));
  const hammer = new THREE.Group();
  hammer.position.set(0.012, 0.05, -0.005);
  hammer.add(mesh(geoBox, gilt, 0.009, 0.034, 0.012, 0, 0.014, 0));
  hammer.add(rot(mesh(geoBox, gilt, 0.009, 0.006, 0.016, 0, 0.03, 0.008), -0.4));
  g.add(hammer);
  // the guard and trigger
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.003, 6, 12, PI), gilt);
  guard.position.set(0, 0.012, -0.04);
  guard.rotation.set(0, PI / 2, PI);
  g.add(guard);
  g.add(mesh(geoBox, gilt, 0.004, 0.02, 0.005, 0, 0.008, -0.038));
  // the lacquered barrel, gilt bands, the flared brass bell and its bore
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.17, 14), lacquer);
  barrel.rotation.x = -PI / 2;
  barrel.position.set(0, 0.05, -0.17);
  barrel.castShadow = true;
  g.add(barrel);
  for (const [z, r] of [[-0.095, 0.0165], [-0.15, 0.0175], [-0.205, 0.0185]]) g.add(rot(mesh(geoCyl, gilt, r * 2.25, 0.007, r * 2.25, 0, 0.05, z), PI / 2));
  g.add(rot(mesh(scrollGeo(), gilt, 1, 0.75, 1.4, 0, 0.0695, -0.15), 0, 0, PI / 2)); // filigree along the top of the barrel
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.021, 0.05, 16, 1, true), std(0xd8b050, 0.85, 0.28, { side: THREE.DoubleSide }));
  bell.rotation.x = -PI / 2;
  bell.position.set(0, 0.05, -0.263);
  g.add(bell);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.003, 6, 20), brass);
  lip.position.set(0, 0.05, -0.288);
  g.add(lip);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.028, 14), new THREE.MeshBasicMaterial({ color: 0x0a0410 }));
  bore.position.set(0, 0.05, -0.276);
  bore.rotation.y = PI;
  g.add(bore);
  g.add(mesh(geoBox, gilt, 0.004, 0.01, 0.006, 0, 0.071, -0.228)); // front sight
  // the violet glow ring at the mouth, and a soft violet halo
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0035, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xb070ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(0, 0.05, -0.292);
  g.add(glow);
  const halo = glowSprite(0x9a50ff, 0.09, 0.55);
  halo.position.set(0, 0.05, -0.296);
  g.add(halo);
  g.userData.glow = glow;
  g.userData.glowSprite = halo;
  const cyl = new THREE.Group();
  g.add(cyl);
  const anchors = { muzzle: anchor(g, 0, 0.05, -0.3), cyl: anchor(g, 0.02, 0.05, -0.08) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}

// ====================================================================== the artilleryman's ammo box
// Held like an Other-slot item (items.js makeItemModel): origin at the palm, under the middle of the box's bottom;
// in first-person units. 0.17 wide (x), 0.075 tall, 0.11 deep (z), the lid hinged at the far (-Z) edge and thrown
// open; three rows inside (far to near): round shot, tin canister cans, spherical case shot, five of each.
// A little iron fire pot hangs off the -X end (towards the middle of the screen), glowing coals in it.
// userData: { coals (the coals mesh; its material is its own, flicker .emissiveIntensity), flame (a flame sprite,
//   its foot at the coals: animateItem's flicker suits it), glow (a soft orange sprite over the pot),
//   ammo: { round: [5 meshes], can: [5 groups], caseShot: [5 groups] } (hide the ones used, listed -X to +X),
//   lid (the lid's hinge group: rotation.x = 0 closes it, the default -1.9 has it open) }
export function makeAmmoBox() {
  const g = new THREE.Group();
  const ud = (g.userData = { key: 'ammobox' });
  const wood = lam(0x6e4626), dark = lam(0x2e1c0e), iron = std(IRON, 0.7, 0.45), brass = std(BRASS, 0.8, 0.35);
  const W = 0.17, H = 0.075, D = 0.11, t = 0.007;
  // the chest: floor, sides and ends, the dark tray the shot sits in, two partitions
  g.add(mesh(geoBox, wood, W, t, D, 0, t / 2, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(geoBox, wood, W, H, t, 0, H / 2, s * (D / 2 - t / 2)));
    g.add(mesh(geoBox, wood, t, H, D - 2 * t, s * (W / 2 - t / 2), H / 2, 0));
  }
  g.add(mesh(geoBox, dark, W - 2 * t, 0.004, D - 2 * t, 0, 0.044, 0));
  for (const z of [-0.0155, 0.0155]) g.add(mesh(geoBox, wood, W - 2 * t, 0.018, 0.003, 0, 0.055, z));
  // iron corner straps, rim bands front and back, the hasp, an iron handle on the +X end
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(geoBox, iron, 0.012, H + 0.002, 0.012, sx * (W / 2 - 0.004), H / 2, sz * (D / 2 - 0.004)));
  for (const s of [-1, 1]) g.add(mesh(geoBox, iron, W + 0.002, 0.008, 0.009, 0, H - 0.006, s * (D / 2 - 0.003)));
  g.add(mesh(geoBox, iron, 0.016, 0.022, 0.004, 0, H - 0.014, D / 2 + 0.002));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0022, 6, 12, PI), iron);
  handle.position.set(W / 2 + 0.002, H * 0.62, 0);
  handle.rotation.set(0, 0, -PI / 2);
  g.add(handle);
  // the lid, open: a panel, two iron bands, a hasp staple
  const lid = new THREE.Group();
  lid.position.set(0, H, -D / 2);
  lid.rotation.x = -1.9;
  lid.add(mesh(geoBox, wood, W + 0.004, 0.009, D + 0.004, 0, 0.0045, D / 2));
  for (const x of [-0.05, 0.05]) lid.add(mesh(geoBox, iron, 0.012, 0.011, D + 0.006, x, 0.005, D / 2));
  lid.add(mesh(geoBox, iron, 0.012, 0.012, 0.022, 0, 0.0, D - 0.004));
  g.add(lid);
  ud.lid = lid;
  // the ammunition
  const ballM = std(0x2c2d31, 0.7, 0.45), tin = std(0xb8bcc2, 0.75, 0.4), tinLid = std(0x8e9298, 0.7, 0.45), caseM = std(0x3a3b40, 0.7, 0.45);
  ud.ammo = { round: [], can: [], caseShot: [] };
  for (let i = 0; i < 5; i++) {
    const x = -0.06 + i * 0.03;
    const ball = mesh(geoSph, ballM, 0.026, 0.026, 0.026, x, 0.059, -0.031);
    g.add(ball);
    ud.ammo.round.push(ball);
    const can = new THREE.Group();
    can.position.set(x, 0.046, 0);
    can.add(mesh(geoCyl, tin, 0.024, 0.036, 0.024, 0, 0.018, 0));
    can.add(mesh(geoCyl, tinLid, 0.025, 0.004, 0.025, 0, 0.037, 0));
    g.add(can);
    ud.ammo.can.push(can);
    const cs = new THREE.Group();
    cs.position.set(x, 0.058, 0.031);
    cs.add(mesh(geoSph, caseM, 0.024, 0.024, 0.024));
    cs.add(mesh(geoCyl, brass, 0.008, 0.005, 0.008, 0, 0.0125, 0));
    g.add(cs);
    ud.ammo.caseShot.push(cs);
  }
  // the fire pot on the -X end: a bracket, the pot and its rim, the coals, a flame and a glow
  g.add(mesh(geoBox, iron, 0.022, 0.006, 0.014, -W / 2 - 0.011, 0.036, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.36, 1, 12), iron, 0.044, 0.03, 0.044, -W / 2 - 0.028, 0.048, 0));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0025, 6, 14), iron);
  rim.position.set(-W / 2 - 0.028, 0.063, 0);
  rim.rotation.x = PI / 2;
  g.add(rim);
  const coalGeo = new THREE.IcosahedronGeometry(0.5, 1);
  const p = coalGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 37.1 + p.getY(i) * 19.7 + p.getZ(i) * 53.3));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  coalGeo.computeVertexNormals();
  const coals = new THREE.Mesh(coalGeo, new THREE.MeshStandardMaterial({ color: 0x2a1008, emissive: 0xff5a10, emissiveIntensity: 1.4, roughness: 0.9, flatShading: true }));
  coals.scale.set(0.038, 0.014, 0.038);
  coals.position.set(-W / 2 - 0.028, 0.062, 0);
  g.add(coals);
  ud.coals = coals;
  ud.flame = flameSprite(0.04);
  ud.flame.position.set(-W / 2 - 0.028, 0.066, 0);
  g.add(ud.flame);
  ud.glow = glowSprite(0xff7a2a, 0.07, 0.6);
  ud.glow.position.set(-W / 2 - 0.028, 0.072, 0);
  g.add(ud.glow);
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

// ====================================================================== the coehorn mortar
// Set on the ground: origin at the ground under its centre, facing -Z. About 0.66 long, 0.46 wide over the handles,
// 0.5 tall at the usual elevation. userData.tube: the tube's group, pivoting on its trunnions (y 0.23, z 0.04):
// tube.rotation.x = elevation (0 = level, pointing -Z; positive raises the muzzle; about 0.8 in use).
// userData.muzzle: an anchor at the mouth (child of the tube); userData.bomb: a bomb sitting in the bore (hidden).
const TRUNNION_Y = 0.23, TRUNNION_Z = 0.04;
function mortarTubeGeo() {
  if (_tubeGeo) return _tubeGeo;
  // the outer profile (radius, distance forward of the trunnions): cascabel button, breech, base ring,
  // the reinforce and its ring, the chase, the muzzle swell and lip, then the mouth's inner rim
  const P = [
    [0, -0.17], [0.018, -0.168], [0.024, -0.158], [0.018, -0.148], [0.03, -0.142], [0.07, -0.13], [0.1, -0.105],
    [0.118, -0.07], [0.126, -0.04], [0.131, -0.036], [0.131, -0.012], [0.125, -0.008], [0.124, 0.06], [0.12, 0.112],
    [0.127, 0.116], [0.127, 0.138], [0.119, 0.142], [0.117, 0.185], [0.124, 0.195], [0.135, 0.21], [0.139, 0.228],
    [0.139, 0.243], [0.131, 0.248], [0.117, 0.248],
  ].map(([r, h]) => new THREE.Vector2(r, h));
  _tubeGeo = new THREE.LatheGeometry(P, 28);
  _tubeGeo.rotateX(-PI / 2); // forward (+h) -> -Z
  return _tubeGeo;
}
export function makePortableMortar() {
  const g = new THREE.Group();
  const oak = lam(0x7a5a38), endGrain = lam(0x5e4428), iron = std(0x2f3136, 0.7, 0.45), bronze = std(0xa8783e, 0.75, 0.38);
  const part = (geo, m, sx, sy, sz, x, y, z, parent = g) => {
    const o = mesh(geo, m, sx, sy, sz, x, y, z);
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  // the bed: a base plank, two cheeks the trunnions rest on, a transom behind the breech
  part(geoBox, oak, 0.37, 0.07, 0.66, 0, 0.035, 0);
  for (const s of [-1, 1]) part(geoBox, oak, 0.05, 0.13, 0.36, s * 0.16, 0.135, 0.06);
  part(geoBox, endGrain, 0.27, 0.07, 0.05, 0, 0.105, 0.215);
  // iron: end straps on the plank, trunnion plates and capsquares, bolt heads, the two carry handles
  for (const s of [-1, 1]) part(geoBox, iron, 0.375, 0.074, 0.008, 0, 0.035, s * 0.331);
  const capGeo = new THREE.TorusGeometry(0.031, 0.007, 6, 10, PI);
  for (const s of [-1, 1]) {
    const x = s * 0.16;
    part(geoBox, iron, 0.054, 0.006, 0.09, x, 0.203, TRUNNION_Z);
    const cap = part(capGeo, iron, 1, 1, 1, x, TRUNNION_Y, TRUNNION_Z);
    cap.rotation.y = PI / 2;
    for (const z of [-0.06, 0.18]) part(geoCyl, iron, 0.022, 0.012, 0.022, s * 0.19, 0.15, z).rotation.z = PI / 2;
    const h = part(new THREE.TorusGeometry(0.045, 0.008, 6, 12, PI), iron, 1, 1, 1, s * 0.185, 0.04, 0);
    h.rotation.set(PI / 2, 0, -s * PI / 2);
  }
  // the tube, pivoting on its trunnions
  const tube = new THREE.Group();
  tube.position.set(0, TRUNNION_Y, TRUNNION_Z);
  tube.rotation.x = 0.8;
  g.add(tube);
  const body = new THREE.Mesh(mortarTubeGeo(), bronze);
  body.castShadow = body.receiveShadow = true;
  tube.add(body);
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x0a0806, side: THREE.DoubleSide });
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.1165, 0.1165, 0.177, 20, 1, true), boreMat);
  bore.rotation.x = -PI / 2;
  bore.position.z = -0.1585;
  tube.add(bore);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.117, 20), boreMat);
  floor.position.z = -0.07;
  floor.rotation.y = PI;
  tube.add(floor);
  part(geoCyl, bronze, 0.056, 0.37, 0.056, 0, 0, 0, tube).rotation.z = PI / 2; // trunnions
  part(geoCyl, bronze, 0.08, 0.27, 0.08, 0, 0, 0, tube).rotation.z = PI / 2; // rimbases
  part(geoBox, bronze, 0.034, 0.012, 0.034, 0, 0.118, 0.075, tube); // the vent field
  const vent = part(geoCyl, black, 0.008, 0.004, 0.008, 0, 0.1245, 0.075, tube);
  vent.castShadow = false;
  const dolphin = part(new THREE.TorusGeometry(0.024, 0.005, 6, 10, PI), bronze, 1, 1, 1, 0, 0.122, -0.03, tube);
  dolphin.rotation.y = PI / 2;
  const bomb = makeMortarBomb();
  bomb.position.z = -0.15;
  bomb.visible = false;
  tube.add(bomb);
  g.userData.tube = tube;
  g.userData.muzzle = anchor(tube, 0, 0, -0.25);
  g.userData.bomb = bomb;
  return g;
}
// The coehorn's bomb: an iron shell 0.22 across with lifting ears and a wooden fuse; userData.flame: the fuse's spark.
// Origin at its centre; scale multiplies its size.
export function makeMortarBomb(scale = 1) {
  const g = new THREE.Group();
  const iron = std(0x2a2b30, 0.7, 0.45);
  g.add(mesh(geoSph, iron, 0.22, 0.22, 0.22));
  g.add(mesh(geoCyl, lam(0x8a6a40), 0.03, 0.024, 0.03, 0, 0.112, 0));
  const ear = new THREE.TorusGeometry(0.014, 0.004, 5, 10, PI);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(ear, iron);
    e.position.set(s * 0.042, 0.098, 0);
    e.rotation.set(0, PI / 2, s * 0.4);
    g.add(e);
  }
  const spark = glowSprite(0xffb040, 0.1);
  spark.position.set(0, 0.13, 0);
  g.add(spark);
  g.userData.flame = spark;
  g.scale.setScalar(scale);
  return g;
}
// Spherical case shot: an iron ball 0.17 across with its casting seam and a brass fuse plug on top. Origin at its centre.
export function makeCaseShot(scale = 1) {
  const g = new THREE.Group();
  const iron = std(0x3a3b40, 0.7, 0.45), brass = std(BRASS, 0.85, 0.3);
  g.add(mesh(geoSph, iron, 0.17, 0.17, 0.17));
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.0015, 4, 32), std(0x222327, 0.6, 0.6));
  seam.rotation.x = 0.35;
  g.add(seam);
  g.add(mesh(geoCyl, brass, 0.032, 0.014, 0.032, 0, 0.083, 0));
  g.add(mesh(geoCyl, brass, 0.014, 0.006, 0.014, 0, 0.092, 0));
  g.scale.setScalar(scale);
  return g;
}
// Hot shot: a round shot the size of weapons.js makeRoundShot (0.19 across at scale 1), glowing red-orange from the
// furnace, with a soft glow sprite (userData.glow). Like makeRoundShot it has userData.setCanister(on), which swaps
// the ball for a glowing canister can. userData.mat: the glowing material (shared by ball and can; flicker it).
export function makeHotShot(scale = 1) {
  const g = new THREE.Group();
  const hot = new THREE.MeshStandardMaterial({ color: 0x6a1c08, emissive: 0xff4a12, emissiveIntensity: 1.3, metalness: 0.3, roughness: 0.6 });
  const ball = mesh(geoSph, hot, 0.19 * scale, 0.19 * scale, 0.19 * scale);
  const can = new THREE.Group();
  can.add(mesh(geoCyl, hot, 0.26 * scale, 0.3 * scale, 0.26 * scale, 0, 0.02 * scale, 0));
  can.add(mesh(geoCyl, lam(0x2a140a), 0.27 * scale, 0.06 * scale, 0.27 * scale, 0, -0.15 * scale, 0));
  can.add(mesh(geoCyl, hot, 0.27 * scale, 0.02 * scale, 0.27 * scale, 0, 0.17 * scale, 0));
  can.visible = false;
  const glow = glowSprite(0xff6020, 0.5 * scale, 0.8);
  g.add(ball, can, glow);
  g.userData.glow = glow;
  g.userData.mat = hot;
  g.userData.setCanister = (on) => { ball.visible = !on; can.visible = !!on; };
  return g;
}
