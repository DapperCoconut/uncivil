// Weapon models (Springfield-pattern rifled musket, cavalry sabre), the musket reload choreography,
// sabre swing poses, and the first-person weapon rig.
import * as THREE from 'three';
import { makeForgehammer, makeTrowelHead, setForgeGlow } from './engkit.js';
import {
  bladeDir, SLASH_ARC, SWING, WEAPONS, MUSKET, SABRE, BLUNDERBUSS, REVOLVER, CARBINE, NAVY_PISTOL, DOUBLE_PISTOL, RIFLE, GUNS, FIREARMS, roundTime,
  SPELLBOOK, CASTS, MAX_GLYPHS, SPELLS, FIRE, AXE, SWAB_W, SHOT_W, HORSE_PISTOL, MOUSQUETON, FUSIL, BRASS_PISTOL, HAND_AXE,
  bladeStats, DOPPEL, BAYONET, RIFLE_BAYONET, PLUG_BAYONET, thrustsOn,
  REPEATER, DBL_BUSS, AXE_GUN, VOLLEY, MORTAR_W, FIFE_W, ITEM_W, STEEL_REV, MAGIC_I,
  MAGICPIERCER, GATLING, CROSSBOW, BREECH_REV, PROTOTYPE,
} from '../shared/combat.js';
import { drawGlyph } from './spells.js';
import { DualCopy, CHARM_KINDS, makeCharm, animateCharm, addBladeFlames, setBladeFlames } from './charms.js';
import { makeItemModel, animateItem, makeGild, animateGild } from './items.js';
import { makeSteelRevolver, makeMagicianPistol, makeSpontoon, makeOrnamentalKnife, makeRevolverStock, STOCK_MOUNT, STOCK_MOUNT_STEEL, makeHotShot, makeCaseShot } from './newkit.js';

const SKIN = 0xf1dcc2;
const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSph = new THREE.SphereGeometry(0.5, 16, 12);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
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
  const a = new THREE.Object3D();
  a.position.set(x, y, z);
  parent.add(a);
  return a;
};

const WALNUT = 0x5e3519, IRON = 0x3a3b40, STEEL = 0xb8bec6, BRASS = 0xc8a046, COPPER = 0xb4643c, PAPER = 0xe9e0c6, LEAD = 0x6d6f74;

// ============================================================== musket
// Points along -Z with its origin at the wrist of the stock. Muzzle at z = -1.18.
export function makeMusket() {
  const g = new THREE.Group();
  const wood = lam(WALNUT), iron = std(IRON, 0.75, 0.38), steel = std(STEEL, 0.9, 0.25), brass = std(BRASS, 0.8, 0.35);
  // stock
  const butt = mesh(geoBox, wood, 0.075, 0.15, 0.4, 0, -0.05, 0.25);
  butt.rotation.x = 0.1;
  g.add(butt);
  const plate = mesh(geoBox, iron, 0.08, 0.16, 0.015, 0, -0.072, 0.452);
  plate.rotation.x = 0.1;
  g.add(plate);
  g.add(mesh(geoBox, wood, 0.055, 0.075, 0.18, 0, -0.01, 0.0)); // wrist
  g.add(mesh(geoBox, wood, 0.06, 0.065, 0.92, 0, 0.02, -0.6)); // forestock
  // lock
  g.add(mesh(geoBox, iron, 0.008, 0.055, 0.17, 0.032, 0.028, -0.08));
  const bolster = mesh(geoBox, iron, 0.022, 0.022, 0.03, 0.022, 0.066, -0.115);
  g.add(bolster);
  const nipple = mesh(geoCyl, iron, 0.012, 0.022, 0.012, 0.03, 0.084, -0.115);
  g.add(nipple);
  const cap = mesh(geoCyl, std(COPPER, 0.8, 0.35), 0.017, 0.014, 0.017, 0.03, 0.097, -0.115);
  g.add(cap);
  const hammer = new THREE.Group();
  hammer.position.set(0.036, 0.045, -0.04);
  hammer.add(mesh(geoBox, iron, 0.012, 0.08, 0.02, 0, 0.04, 0));
  hammer.add(mesh(geoBox, iron, 0.016, 0.022, 0.034, -0.002, 0.08, -0.012)); // striker
  hammer.add(mesh(geoBox, iron, 0.01, 0.012, 0.034, 0, 0.083, 0.022)); // spur
  const spur = anchor(hammer, 0, 0.09, 0.03);
  hammer.rotation.x = 0.25;
  g.add(hammer);
  // trigger & guard
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.005, 6, 12, Math.PI), brass);
  guard.position.set(0, -0.05, -0.03);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(guard);
  g.add(mesh(geoBox, iron, 0.006, 0.03, 0.008, 0, -0.058, -0.03));
  // barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 1.06, 12), iron);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.07, -0.65);
  barrel.castShadow = true;
  g.add(barrel);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.011, 10), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  bore.position.set(0, 0.07, -1.181);
  bore.rotation.y = Math.PI;
  g.add(bore);
  for (const z of [-0.42, -0.72, -1.0]) {
    const band = mesh(geoCyl, iron, 0.074, 0.02, 0.074, 0, 0.045, z);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  g.add(mesh(geoBox, iron, 0.004, 0.014, 0.01, 0, 0.098, -1.15)); // front sight
  g.add(mesh(geoBox, iron, 0.022, 0.014, 0.024, 0, 0.097, -0.3)); // rear sight
  // ramrod (separate so the reload can draw it)
  const ramrod = new THREE.Group();
  ramrod.position.set(0, 0.03, -0.66);
  const rod = mesh(geoCyl, steel, 0.011, 1.0, 0.011);
  rod.rotation.x = Math.PI / 2;
  ramrod.add(rod);
  const tulip = mesh(geoCyl, steel, 0.02, 0.035, 0.02, 0, 0, -0.49);
  tulip.rotation.x = Math.PI / 2;
  ramrod.add(tulip);
  g.add(ramrod);
  const rodTip = anchor(ramrod, 0, 0, -0.47), rodEnd = anchor(ramrod, 0, 0, 0.46), rodMid = anchor(ramrod, 0, 0, 0.1);
  // anchors for hands and effects
  const anchors = {
    grip: anchor(g, 0, -0.03, 0.04),
    fore: anchor(g, 0, -0.01, -0.55),
    barrelHold: anchor(g, 0, 0.02, -0.82),
    muzzle: anchor(g, 0, 0.07, -1.2),
    pour: anchor(g, 0, 0.13, -1.26),
    nipple: anchor(g, 0.034, 0.12, -0.115),
    hammer: spur,
    rodTip, rodEnd, rodMid,
  };
  g.userData.rig = { hammer, ramrod, cap, anchors, barrel };
  return g;
}

// Naval blunderbuss: the musket's lock and stock, cut short, with a fat brass barrel and a flared bell.
// Scale it by (1, 1, userData.zs) to get its stubby proportions.
export function makeBlunderbuss() {
  const g = makeMusket();
  const brass = std(BRASS, 0.8, 0.35);
  const barrel = g.userData.rig.barrel;
  barrel.material = brass;
  barrel.scale.set(1.45, 1, 1.45);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.032, 0.2, 16, 1, true), std(BRASS, 0.8, 0.35, { side: THREE.DoubleSide }));
  bell.rotation.x = -Math.PI / 2;
  bell.position.set(0, 0.07, -1.13);
  bell.castShadow = true;
  g.add(bell);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.008, 6, 16), brass);
  lip.position.set(0, 0.07, -1.23);
  g.add(lip);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), new THREE.MeshBasicMaterial({ color: 0x080604 }));
  bore.position.set(0, 0.07, -1.06);
  bore.rotation.y = Math.PI;
  g.add(bore);
  g.userData.rig.anchors.muzzle.position.z = -1.26;
  g.userData.zs = 0.66;
  return g;
}

// Six-shot percussion revolver (1860 Army pattern). Origin at the grip, barrel along -Z.
export function makeRevolver() {
  const g = new THREE.Group();
  const wood = lam(WALNUT), iron = std(IRON, 0.75, 0.38), brass = std(BRASS, 0.8, 0.35), steel = std(0x5d6068, 0.85, 0.3);
  const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const grip = mesh(geoBox, wood, 0.03, 0.1, 0.042, 0, -0.03, 0.022);
  grip.rotation.x = -0.35;
  g.add(grip);
  g.add(mesh(geoBox, brass, 0.032, 0.014, 0.05, 0, 0.022, 0.0)); // brass strap
  g.add(mesh(geoBox, iron, 0.026, 0.048, 0.07, 0, 0.046, -0.05)); // frame
  const cyl = new THREE.Group();
  cyl.position.set(0, 0.052, -0.1);
  const drum = mesh(geoCyl, steel, 0.054, 0.058, 0.054);
  drum.rotation.x = PI / 2;
  cyl.add(drum);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const ch = mesh(geoCyl, black, 0.012, 0.004, 0.012, Math.cos(a) * 0.017, Math.sin(a) * 0.017, -0.03);
    ch.rotation.x = PI / 2;
    ch.castShadow = false;
    cyl.add(ch);
  }
  g.add(cyl);
  const barrel = mesh(geoCyl, iron, 0.017, 0.2, 0.017, 0, 0.064, -0.23);
  barrel.rotation.x = PI / 2;
  g.add(barrel);
  g.add(mesh(geoBox, iron, 0.009, 0.013, 0.15, 0, 0.044, -0.21)); // loading lever
  g.add(mesh(geoBox, brass, 0.004, 0.01, 0.006, 0, 0.076, -0.32)); // front sight
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.066, -0.014);
  hammer.add(mesh(geoBox, iron, 0.01, 0.036, 0.012, 0, 0.014, 0));
  g.add(hammer);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.003, 6, 12, Math.PI), brass);
  guard.position.set(0, 0.02, -0.04);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(guard);
  g.add(mesh(geoBox, iron, 0.004, 0.02, 0.005, 0, 0.014, -0.038));
  const anchors = { muzzle: anchor(g, 0, 0.064, -0.34), cyl: anchor(g, 0.02, 0.052, -0.1) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}
// Cavalry carbine: the musket cut short, with brass bands and a saddle ring. Scale z by userData.zs.
export function makeCarbine() {
  const g = makeMusket();
  const brass = std(BRASS, 0.8, 0.35);
  for (const z of [-0.5, -0.95]) {
    const band = mesh(geoCyl, brass, 0.078, 0.026, 0.078, 0, 0.045, z);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  g.add(mesh(geoBox, std(IRON, 0.75, 0.38), 0.006, 0.012, 0.2, -0.034, 0.005, -0.08)); // saddle bar
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 14), brass);
  ring.position.set(-0.04, 0.005, -0.08);
  ring.rotation.y = Math.PI / 2;
  g.add(ring);
  g.userData.zs = WEAPONS[CARBINE].zs;
  return g;
}

// Sharpshooter rifle (Whitworth pattern): a heavy blued barrel and a brass telescope along the left side.
export function makeRifle() {
  const g = makeMusket();
  const blued = std(0x1f2430, 0.8, 0.3), brass = std(BRASS, 0.8, 0.3);
  const barrel = g.userData.rig.barrel;
  barrel.material = blued;
  barrel.scale.set(1.3, 1, 1.3);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.62, 12), brass);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(-0.052, 0.1, -0.42);
  scope.castShadow = true;
  g.add(scope);
  for (const z of [-0.14, -0.72]) {
    const lens = mesh(geoCyl, brass, 0.042, 0.03, 0.042, -0.052, 0.1, z);
    lens.rotation.x = Math.PI / 2;
    g.add(lens);
    g.add(mesh(geoBox, brass, 0.03, 0.02, 0.012, -0.036, 0.085, z + (z < -0.4 ? 0.06 : -0.06)));
  }
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.016, 12), std(0x6fa8c8, 0.2, 0.05));
  glass.position.set(-0.052, 0.1, -0.736);
  glass.rotation.y = Math.PI;
  g.add(glass);
  g.userData.zs = WEAPONS[RIFLE].zs;
  return g;
}

// Single-shot pistols share the revolver's handling. Origin at the grip, barrel along -Z.
// The rig mirrors the revolver's (cyl, hammer, anchors) so the same animation drives them.
function pistolFrame(g) {
  const wood = lam(WALNUT), iron = std(IRON, 0.75, 0.38), brass = std(BRASS, 0.8, 0.35);
  const grip = mesh(geoBox, wood, 0.032, 0.1, 0.044, 0, -0.03, 0.026);
  grip.rotation.x = -0.45;
  g.add(grip);
  g.add(mesh(geoSph, brass, 0.04, 0.03, 0.05, 0, -0.075, 0.05)); // butt cap
  g.add(mesh(geoBox, wood, 0.03, 0.03, 0.12, 0, 0.03, -0.06)); // stock
  g.add(mesh(geoBox, iron, 0.006, 0.03, 0.06, 0.017, 0.035, -0.03)); // lock plate
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.003, 6, 12, Math.PI), brass);
  guard.position.set(0, 0.012, -0.04);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(guard);
  g.add(mesh(geoBox, iron, 0.004, 0.02, 0.005, 0, 0.008, -0.038));
  return { iron, brass };
}
function pistolHammer(x) {
  const h = new THREE.Group();
  h.position.set(x, 0.05, -0.005);
  h.add(mesh(geoBox, std(IRON, 0.75, 0.38), 0.009, 0.034, 0.012, 0, 0.014, 0));
  return h;
}
// Navy pistol: a short brass barrel flaring to a bell, like a blunderbuss in miniature.
export function makeNavyPistol() {
  const g = new THREE.Group();
  const { brass } = pistolFrame(g);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.019, 0.22, 12), brass);
  barrel.rotation.x = -Math.PI / 2;
  barrel.position.set(0, 0.052, -0.2);
  barrel.castShadow = true;
  g.add(barrel);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.05, 14, 1, true), std(BRASS, 0.8, 0.35, { side: THREE.DoubleSide }));
  bell.rotation.x = -Math.PI / 2;
  bell.position.set(0, 0.052, -0.33);
  g.add(bell);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.034, 12), new THREE.MeshBasicMaterial({ color: 0x080604 }));
  bore.position.set(0, 0.052, -0.315);
  bore.rotation.y = Math.PI;
  g.add(bore);
  const hammer = pistolHammer(0.012);
  g.add(hammer);
  const cyl = new THREE.Group();
  g.add(cyl);
  const anchors = { muzzle: anchor(g, 0, 0.052, -0.36), cyl: anchor(g, 0.02, 0.05, -0.08) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}
// Double-barrelled pistol: two iron barrels side by side, a hammer for each.
export function makeDoublePistol() {
  const g = new THREE.Group();
  const { iron, brass } = pistolFrame(g);
  const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
  for (const x of [-0.014, 0.014]) {
    const b = mesh(geoCyl, iron, 0.026, 0.25, 0.026, x, 0.054, -0.2);
    b.rotation.x = PI / 2;
    g.add(b);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.009, 10), black);
    bore.position.set(x, 0.054, -0.3255);
    bore.rotation.y = Math.PI;
    g.add(bore);
  }
  g.add(mesh(geoBox, iron, 0.006, 0.008, 0.24, 0, 0.07, -0.2)); // rib
  g.add(mesh(geoBox, brass, 0.004, 0.01, 0.006, 0, 0.078, -0.31)); // front sight
  g.add(mesh(geoBox, brass, 0.06, 0.02, 0.03, 0, 0.044, -0.31)); // muzzle band
  const hammer = new THREE.Group();
  hammer.add(pistolHammer(0.016), pistolHammer(-0.016));
  g.add(hammer);
  const cyl = new THREE.Group();
  g.add(cyl);
  const anchors = { muzzle: anchor(g, 0, 0.054, -0.34), cyl: anchor(g, 0.02, 0.054, -0.09) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}
// Horse artillery pistol: a long horse pistol with two iron barrels, one over the other, and brass furniture.
export function makeHorsePistol() {
  const g = new THREE.Group();
  const { iron, brass } = pistolFrame(g);
  const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
  for (const y of [0.066, 0.04]) {
    const b = mesh(geoCyl, iron, 0.024, 0.36, 0.024, 0, y, -0.25);
    b.rotation.x = PI / 2;
    g.add(b);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.008, 10), black);
    bore.position.set(0, y, -0.4305);
    bore.rotation.y = Math.PI;
    g.add(bore);
  }
  g.add(mesh(geoBox, brass, 0.032, 0.056, 0.03, 0, 0.053, -0.4)); // muzzle band
  g.add(mesh(geoBox, brass, 0.03, 0.05, 0.02, 0, 0.053, -0.2)); // middle band
  g.add(mesh(geoBox, brass, 0.004, 0.01, 0.006, 0, 0.083, -0.405)); // front sight
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 12), brass); // lanyard ring
  ring.position.set(0, -0.09, 0.06);
  ring.rotation.y = PI / 2;
  g.add(ring);
  const hammer = new THREE.Group();
  hammer.add(pistolHammer(0.014));
  g.add(hammer);
  const cyl = new THREE.Group();
  g.add(cyl);
  const anchors = { muzzle: anchor(g, 0, 0.053, -0.45), cyl: anchor(g, 0.02, 0.053, -0.1) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}
// Brass pistol: a navy pistol in miniature, all brass, with a small bell.
export function makeBrassPistol() {
  const g = new THREE.Group();
  pistolFrame(g);
  const brass = std(0xd8b050, 0.85, 0.28);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.017, 0.17, 12), brass);
  barrel.rotation.x = -Math.PI / 2;
  barrel.position.set(0, 0.05, -0.17);
  barrel.castShadow = true;
  g.add(barrel);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.023, 0.04, 14, 1, true), std(0xd8b050, 0.85, 0.28, { side: THREE.DoubleSide }));
  bell.rotation.x = -Math.PI / 2;
  bell.position.set(0, 0.05, -0.27);
  g.add(bell);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), new THREE.MeshBasicMaterial({ color: 0x080604 }));
  bore.position.set(0, 0.05, -0.258);
  bore.rotation.y = Math.PI;
  g.add(bore);
  g.add(mesh(geoBox, brass, 0.036, 0.034, 0.05, 0, 0.034, -0.05)); // brass frame
  const hammer = pistolHammer(0.012);
  g.add(hammer);
  const cyl = new THREE.Group();
  g.add(cyl);
  const anchors = { muzzle: anchor(g, 0, 0.05, -0.3), cyl: anchor(g, 0.02, 0.05, -0.08) };
  g.userData.rig = { cyl, hammer, anchors };
  return g;
}
// Mousqueton: a short musketoon, a heavy iron barrel opening into a gentle flare for its buck and ball.
export function makeMousqueton() {
  const g = makeMusket();
  const iron = std(0x45474e, 0.75, 0.38), brass = std(BRASS, 0.8, 0.35);
  g.userData.rig.barrel.scale.set(1.2, 1, 1.2);
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.027, 0.12, 14, 1, true), std(0x45474e, 0.75, 0.38, { side: THREE.DoubleSide }));
  flare.rotation.x = -Math.PI / 2;
  flare.position.set(0, 0.07, -1.15);
  flare.castShadow = true;
  g.add(flare);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0x080604 }));
  bore.position.set(0, 0.07, -1.12);
  bore.rotation.y = Math.PI;
  g.add(bore);
  for (const z of [-0.45, -0.85]) {
    const band = mesh(geoCyl, brass, 0.08, 0.03, 0.08, 0, 0.045, z);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  g.add(mesh(geoBox, iron, 0.006, 0.012, 0.18, -0.034, 0.005, -0.1)); // sling bar
  g.userData.rig.anchors.muzzle.position.z = -1.24;
  g.userData.zs = WEAPONS[MOUSQUETON].zs;
  return g;
}
// Fusil: a light, slender fowling gun, its barrel browned, with brass furniture. A glow at the breech shows how
// hard it has been packed (userData.setPack(0..1)).
export function makeFusil() {
  const g = makeMusket();
  const browned = std(0x4a3a2e, 0.7, 0.4), brass = std(BRASS, 0.8, 0.3);
  const barrel = g.userData.rig.barrel;
  barrel.material = browned;
  barrel.scale.set(0.82, 1, 0.82);
  for (const z of [-0.35, -0.7, -1.05]) {
    const band = mesh(geoCyl, brass, 0.068, 0.016, 0.068, 0, 0.045, z);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  const plate = mesh(geoBox, brass, 0.082, 0.162, 0.016, 0, -0.072, 0.455);
  plate.rotation.x = 0.1;
  g.add(plate);
  g.add(mesh(geoBox, brass, 0.02, 0.012, 0.16, 0, -0.085, 0.3)); // brass tang along the butt
  // the breech glows as the charge is packed: dull red, to orange, to white-hot
  const heatMat = new THREE.MeshBasicMaterial({ color: 0xff5010, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const heat = mesh(geoCyl, heatMat, 0.034, 0.16, 0.034, 0, 0.07, -0.18);
  heat.rotation.x = Math.PI / 2;
  heat.castShadow = false;
  g.add(heat);
  const cold = new THREE.Color(0xc02008), hot = new THREE.Color(0xffd080);
  g.userData.setPack = (k, time = 0) => {
    heatMat.opacity = k <= 0.02 ? 0 : Math.min(0.9, k * 0.85) * (k > 0.7 ? 0.8 + Math.sin(time * 30) * 0.2 : 1);
    heatMat.color.copy(cold).lerp(hot, k);
  };
  g.userData.zs = WEAPONS[FUSIL].zs;
  return g;
}
// The doppel: the musket's lock and stock with a short forestock, a rifled barrel on top and a shorter smoothbore
// barrel slung under it. userData.plug: the plug bayonet pushed into the bottom barrel's muzzle (hidden until plugged).
export function makeDoppel() {
  const g = makeMusket();
  const iron = std(IRON, 0.75, 0.38), blued = std(0x262b36, 0.8, 0.3), brass = std(BRASS, 0.8, 0.35);
  const rig = g.userData.rig;
  rig.barrel.material = blued;
  // the forestock cut back to show the lower barrel
  const fore = g.children[3];
  fore.scale.z = 0.45;
  fore.position.z = -0.37;
  const low = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.95, 12), iron);
  low.rotation.x = Math.PI / 2;
  low.position.set(0, 0.022, -0.6);
  low.castShadow = true;
  g.add(low);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.01, 10), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  bore.position.set(0, 0.022, -1.076);
  bore.rotation.y = Math.PI;
  g.add(bore);
  // a brass rib joining the barrels, and a brass block at the breech
  g.add(mesh(geoBox, brass, 0.012, 0.03, 0.5, 0, 0.046, -0.82));
  g.add(mesh(geoBox, brass, 0.05, 0.08, 0.05, 0, 0.045, -0.13));
  rig.anchors.muzzle2 = anchor(g, 0, 0.022, -1.09);
  // the plug bayonet: a turned wooden grip in the bottom muzzle, a brass guard, a broad dagger blade
  const plug = new THREE.Group();
  const steel = std(0xd0d5dc, 0.92, 0.2), wood = lam(0x3e2410);
  const grip = mesh(geoCyl, wood, 0.03, 0.13, 0.03, 0, 0.022, -1.13);
  grip.rotation.x = Math.PI / 2;
  plug.add(grip);
  plug.add(mesh(geoBox, brass, 0.07, 0.016, 0.014, 0, 0.022, -1.2));
  plug.add(mesh(geoBox, steel, 0.006, 0.034, 0.34, 0, 0.022, -1.37));
  const pt = mesh(geoBox, steel, 0.006, 0.024, 0.06, 0, 0.022, -1.55);
  pt.rotation.x = Math.PI / 4;
  plug.add(pt);
  plug.visible = false;
  g.add(plug);
  g.userData.plug = plug;
  g.userData.zs = WEAPONS[DOPPEL].zs;
  return g;
}
// show or hide a doppel's plug bayonet
export function setPlug(model, on) {
  if (model && model.userData.plug) model.userData.plug.visible = !!on;
}
// ---- the repeaters and the seaman's newer pieces
// Repeating rifle: the musket's stock with a brass receiver, a lever under the wrist and a tube magazine under the barrel.
export function makeRepeater() {
  const g = makeMusket();
  const brass = std(BRASS, 0.8, 0.3), blued = std(0x23262e, 0.8, 0.3), iron = std(IRON, 0.75, 0.38);
  g.userData.rig.barrel.material = blued;
  g.add(mesh(geoBox, brass, 0.066, 0.1, 0.2, 0, 0.035, -0.12)); // the receiver
  const tube = mesh(geoCyl, iron, 0.026, 0.78, 0.026, 0, 0.032, -0.66); // the magazine
  tube.rotation.x = Math.PI / 2;
  g.add(tube);
  const lever = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 6, 14), iron);
  lever.position.set(0, -0.075, -0.02);
  lever.rotation.y = Math.PI / 2;
  g.add(lever);
  g.add(mesh(geoBox, brass, 0.07, 0.014, 0.02, 0, 0.065, -1.05)); // a brass band at the muzzle
  g.userData.zs = WEAPONS[REPEATER].zs;
  return g;
}
// The Prototype: a magic-propelled rifle. A blued barrel wound with copper coils, runes glowing along it, and a mana
// crystal set into the breech where the lock would be. No powder, so no ramrod.
export function makePrototype() {
  const g = makeMusket();
  const blued = std(0x1c2230, 0.85, 0.28), copper = std(0xb8683a, 0.85, 0.3), brass = std(BRASS, 0.82, 0.3);
  const glow = new THREE.MeshBasicMaterial({ color: 0x5fb8ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  const rig = g.userData.rig;
  rig.barrel.material = blued;
  rig.ramrod.visible = false;
  // the crystal in its brass cage, over the breech
  g.add(mesh(geoBox, brass, 0.07, 0.03, 0.16, 0, 0.03, -0.1));
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), glow);
  crystal.scale.set(0.8, 1.3, 0.8);
  crystal.position.set(0, 0.085, -0.1);
  g.add(crystal);
  // copper coils down the barrel, and a rune between each pair
  for (let i = 0; i < 4; i++) {
    const z = -0.35 - i * 0.2;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 14), copper);
    coil.position.set(0, 0.035, z);
    g.add(coil);
    if (i < 3) g.add(mesh(geoBox, glow, 0.006, 0.012, 0.05, 0, 0.066, z - 0.1));
  }
  // a glowing ring at the muzzle
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 16), glow);
  ring.position.set(0, 0.035, -1.08);
  g.add(ring);
  g.userData.crystal = crystal;
  g.userData.zs = WEAPONS[PROTOTYPE].zs;
  return g;
}
// Repeating blunderbuss: two short brass barrels side by side, each opening into a little bell, like a shotgun.
export function makeDblBuss() {
  const g = makeMusket();
  const brass = std(BRASS, 0.8, 0.35), dark = new THREE.MeshBasicMaterial({ color: 0x080604 });
  const rig = g.userData.rig;
  rig.barrel.material = brass;
  rig.barrel.scale.set(1.15, 1, 1.15);
  rig.barrel.position.x = 0.028;
  const b2 = rig.barrel.clone();
  b2.position.x = -0.028;
  g.add(b2);
  for (const x of [0.028, -0.028]) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.028, 0.16, 14, 1, true), std(BRASS, 0.8, 0.35, { side: THREE.DoubleSide }));
    bell.rotation.x = -Math.PI / 2;
    bell.position.set(x, 0.07, -1.14);
    g.add(bell);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), dark);
    bore.position.set(x, 0.07, -1.08);
    bore.rotation.y = Math.PI;
    g.add(bore);
  }
  g.add(mesh(geoBox, brass, 0.012, 0.02, 0.9, 0, 0.1, -0.66)); // the rib between them
  g.add(mesh(geoBox, std(IRON, 0.75, 0.38), 0.008, 0.055, 0.17, -0.032, 0.028, -0.08)); // the second lock
  rig.anchors.muzzle.position.z = -1.24;
  rig.anchors.muzzle2 = anchor(g, -0.028, 0.07, -1.24);
  g.userData.zs = WEAPONS[DBL_BUSS].zs;
  return g;
}
// Axe gun: a slim, long blunderbuss with a little flare, an axe head clamped under the muzzle (edge down).
export function makeAxeGun() {
  const g = makeMusket();
  const iron = std(0x45474e, 0.75, 0.38), brass = std(BRASS, 0.8, 0.35), edge = std(0xd6dbe2, 0.92, 0.22);
  const rig = g.userData.rig;
  rig.barrel.scale.set(1.12, 1, 1.12);
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.026, 0.1, 14, 1, true), std(0x45474e, 0.75, 0.38, { side: THREE.DoubleSide }));
  flare.rotation.x = -Math.PI / 2;
  flare.position.set(0, 0.07, -1.16);
  g.add(flare);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), new THREE.MeshBasicMaterial({ color: 0x080604 }));
  bore.position.set(0, 0.07, -1.13);
  bore.rotation.y = Math.PI;
  g.add(bore);
  // the head: a collar round the barrel, the bit hanging below it, flaring to a bright edge
  const collar = mesh(geoCyl, brass, 0.064, 0.09, 0.064, 0, 0.07, -0.98);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);
  g.add(mesh(geoBox, iron, 0.02, 0.12, 0.08, 0, -0.03, -0.98));
  g.add(mesh(geoBox, iron, 0.016, 0.06, 0.2, 0, -0.11, -0.98));
  g.add(mesh(geoBox, edge, 0.017, 0.016, 0.22, 0, -0.145, -0.98));
  rig.anchors.muzzle.position.z = -1.22;
  g.userData.zs = WEAPONS[AXE_GUN].zs;
  return g;
}
// the axe gun swung as an axe (Q): posed like the blades, the grip at the origin and the barrel up along +Y, so the
// axe head under the muzzle has its edge toward -Z
export function makeAxeGunMelee() {
  const m = makeAxeGun();
  const zs = m.userData.zs || 1;
  m.scale.setScalar(0.86);
  const g = fixedOnGun(m, zs * 0.86);
  return bladeMeta(g, [0, 0.98 * 0.86 * zs, -0.15 * 0.86], [0, 0.85 * 0.86 * zs, -0.08], [0, 0.5 * 0.86 * zs, 0.02], true);
}
// Volley gun: nine barrels bound in a block on a heavy stock, and a tripod folded under it.
// userData.setTripod(k, len): unfold the legs (0 folded .. 1 standing), each `len` long (gun units).
export function makeVolley() {
  const g = makeMusket();
  const iron = std(IRON, 0.75, 0.38), brass = std(BRASS, 0.8, 0.35), dark = new THREE.MeshBasicMaterial({ color: 0x050505 }), wood = lam(0x4a2a12);
  const rig = g.userData.rig;
  rig.barrel.visible = false;
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.034, y = 0.07 + (Math.floor(i / 3) - 1) * 0.034;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.9, 8), iron);
    b.rotation.x = Math.PI / 2;
    b.position.set(x, y, -0.68);
    b.castShadow = true;
    g.add(b);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.009, 8), dark);
    bore.position.set(x, y, -1.131);
    bore.rotation.y = Math.PI;
    g.add(bore);
  }
  for (const z of [-0.3, -0.7, -1.08]) g.add(mesh(geoBox, brass, 0.12, 0.12, 0.035, 0, 0.07, z));
  g.add(mesh(geoBox, wood, 0.1, 0.06, 0.3, 0, -0.01, -0.2)); // a heavier fore-end
  // the tripod: a yoke under the barrels, three legs hinged on it
  const yoke = new THREE.Group();
  yoke.position.set(0, -0.03, -0.62);
  g.add(yoke);
  yoke.add(mesh(geoBox, iron, 0.05, 0.03, 0.05, 0, 0, 0));
  const legs = [];
  for (const [ax, az] of [[0, -1], [-0.85, 0.55], [0.85, 0.55]]) {
    const pivot = new THREE.Group();
    const leg = mesh(geoCyl, wood, 0.022, 1, 0.022, 0, -0.5, 0);
    pivot.add(leg);
    pivot.add(mesh(geoCyl, iron, 0.026, 0.04, 0.026, 0, -0.99, 0)); // the iron foot
    yoke.add(pivot);
    legs.push({ pivot, ax, az });
  }
  g.userData.tripod = yoke;
  g.userData.setTripod = (k, len = 1) => {
    k = Math.max(0, Math.min(1, k));
    for (const L of legs) {
      // folded: lying forward along the barrels; standing: splayed out and down
      L.pivot.rotation.set(Math.PI / 2 * (1 - k) - L.az * 0.42 * k, 0, L.ax * 0.42 * k);
      L.pivot.scale.y = 0.45 + (len - 0.45) * k;
    }
  };
  g.userData.setTripod(0);
  rig.anchors.muzzle.position.z = -1.16;
  g.userData.zs = WEAPONS[VOLLEY].zs;
  return g;
}
// The Magicpiercer: a magical Gatling gun. Six barrels in a cluster that turns about a rune-cut iron spindle, a breech
// housing with spade grips behind, an ammunition hopper hooked on the left, and a heavy tripod folded under it.
// userData.setTripod(k, len): the setting up, 0 (packed) .. 1 (ready), in GATLING.stages: the legs unfold, the barrel
// cluster drops onto its seat, the hopper swings in and hooks on. userData.setSpin(k, dt): the barrels turning (0..1
// of full speed), their runes glowing brighter the faster they go. `tripodRate`: how quickly a third-person model
// follows the server's word that it is set up.
export function makeMagicpiercer() {
  const g = makeMusket();
  const iron = std(0x34363c, 0.8, 0.34), dark = std(0x1d1e22, 0.7, 0.45), brass = std(BRASS, 0.82, 0.3), wood = lam(0x3e2410);
  const bore = new THREE.MeshBasicMaterial({ color: 0x050505 });
  // the runes: one glowing material per gun, brightening with the spin
  const rune = new THREE.MeshBasicMaterial({ color: 0x5fd8ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const rig = g.userData.rig;
  rig.barrel.visible = false;
  rig.ramrod.visible = false;
  const Y = -0.02;
  // the breech housing, its crank and the spade grips
  g.add(mesh(geoBox, iron, 0.15, 0.13, 0.24, 0, Y, -0.24));
  g.add(mesh(geoBox, brass, 0.155, 0.02, 0.245, 0, Y + 0.07, -0.24));
  for (const x of [-0.05, 0.05]) g.add(mesh(geoBox, brass, 0.012, 0.03, 0.012, x, Y + 0.09, -0.15)); // the rear sight's ears
  const crank = mesh(geoBox, iron, 0.012, 0.012, 0.09, 0.095, Y, -0.2);
  g.add(crank);
  for (let i = 0; i < 3; i++) {
    const r = mesh(geoBox, rune, 0.004, 0.06, 0.012, 0.077, Y - 0.03 + i * 0.03, -0.32 + i * 0.05);
    r.rotation.x = 0.6 * (i - 1);
    g.add(r);
  }
  // the barrel cluster: turns about its spindle (z), sits on its seat once set up
  const seat = new THREE.Group();
  seat.position.set(0, Y, -0.36);
  g.add(seat);
  const cluster = new THREE.Group();
  seat.add(cluster);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8), dark);
  spindle.rotation.x = Math.PI / 2;
  spindle.position.z = -0.4;
  cluster.add(spindle);
  const bGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.8, 8), bore6 = new THREE.CircleGeometry(0.008, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.042, y = Math.sin(a) * 0.042;
    const b = new THREE.Mesh(bGeo, iron);
    b.rotation.x = Math.PI / 2;
    b.position.set(x, y, -0.42);
    b.castShadow = true;
    cluster.add(b);
    const h = new THREE.Mesh(bore6, bore);
    h.position.set(x, y, -0.821);
    h.rotation.y = Math.PI;
    cluster.add(h);
    // a rune cut along every barrel
    cluster.add(mesh(geoBox, rune, 0.006, 0.006, 0.22, x * 1.38, y * 1.38, -0.5));
  }
  // the clamps binding the barrels, rune-ringed
  for (const z of [-0.08, -0.45, -0.79]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 12), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = z;
    cluster.add(ring);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(0.067, 0.004, 4, 16), rune);
    glow.position.z = z;
    cluster.add(glow);
  }
  // a front post on the muzzle clamp (it doesn't turn)
  seat.add(mesh(geoBox, brass, 0.006, 0.03, 0.01, 0, 0.08, -0.79));
  // the ammunition hopper: a brass drum with a crystal window, hooked on at the left of the housing
  const hopper = new THREE.Group();
  g.add(hopper);
  hopper.add(mesh(geoBox, brass, 0.09, 0.15, 0.17, 0, 0, 0));
  hopper.add(mesh(geoBox, dark, 0.095, 0.02, 0.175, 0, 0.08, 0));
  hopper.add(mesh(geoBox, rune, 0.004, 0.08, 0.1, -0.047, 0, 0)); // the crystal window
  hopper.add(mesh(geoBox, iron, 0.05, 0.03, 0.04, 0.06, -0.03, 0)); // the feed throat
  const HOP = [-0.13, Y + 0.01, -0.26];
  // the tripod: a yoke under the housing, three legs hinged on it
  const yoke = new THREE.Group();
  yoke.position.set(0, Y - 0.07, -0.32);
  g.add(yoke);
  yoke.add(mesh(geoBox, iron, 0.07, 0.04, 0.07, 0, 0, 0));
  const legs = [];
  for (const [ax, az] of [[0, -1], [-0.85, 0.55], [0.85, 0.55]]) {
    const pivot = new THREE.Group();
    pivot.add(mesh(geoCyl, iron, 0.026, 1, 0.026, 0, -0.5, 0));
    pivot.add(mesh(geoBox, dark, 0.06, 0.03, 0.08, 0, -0.99, 0)); // a spade foot
    yoke.add(pivot);
    legs.push({ pivot, ax, az });
  }
  const [S0, S1] = GATLING.stages;
  const cl = (v) => Math.max(0, Math.min(1, v));
  g.userData.tripod = yoke;
  g.userData.setTripod = (k, len = 1) => {
    k = cl(k);
    const k1 = cl(k / S0), k2 = cl((k - S0) / (S1 - S0)), k3 = cl((k - S1) / (1 - S1));
    for (const L of legs) {
      L.pivot.rotation.set(Math.PI / 2 * (1 - k1) - L.az * 0.5 * k1, 0, L.ax * 0.5 * k1);
      L.pivot.scale.y = 0.4 + (len - 0.4) * k1;
    }
    // the barrel cluster: carried raised and canted, it drops forward onto its seat
    seat.position.y = Y + 0.09 * (1 - k2);
    seat.position.z = -0.36 + 0.12 * (1 - k2);
    seat.rotation.x = 0.35 * (1 - k2);
    // the hopper: slung low at the side, it swings up and hooks on
    hopper.position.set(HOP[0] - 0.08 * (1 - k3), HOP[1] - 0.16 * (1 - k3), HOP[2] + 0.06 * (1 - k3));
    hopper.rotation.z = -0.9 * (1 - k3);
  };
  g.userData.setTripod(0);
  let ang = 0;
  g.userData.setSpin = (k, dt = 0) => {
    ang += k * 19 * dt;
    cluster.rotation.z = ang;
    crank.rotation.z = ang * 0.5;
    rune.opacity = 0.3 + 0.7 * k;
    rune.color.setRGB(0.37 + 0.5 * k, 0.85 + 0.15 * k, 1);
  };
  g.userData.tripodRate = 0.75;
  // the hands: the right on the spade grip (the wrist), the left on a grip under the housing
  rig.anchors.fore.position.set(0, Y - 0.08, -0.22);
  rig.anchors.barrelHold.position.set(0, Y - 0.08, -0.3);
  rig.anchors.muzzle.position.set(0, Y, -1.2);
  g.userData.zs = WEAPONS[MAGICPIERCER].zs;
  return g;
}
// A crossbow bolt: an ash shaft with a square steel head and two vanes. Head toward +Z, so lookAt() points it.
export function makeBolt(scale = 1) {
  const g = new THREE.Group();
  const ash = lam(0xb08a58), steel = std(0x9aa0a8, 0.85, 0.3), vane = lam(0xe8e0cc, { side: THREE.DoubleSide }), red = lam(0x9a2a1e, { side: THREE.DoubleSide });
  const shaft = mesh(geoCyl, ash, 0.016, 0.46, 0.016, 0, 0, 0);
  shaft.rotation.x = Math.PI / 2;
  shaft.castShadow = false;
  g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.07, 4), steel);
  head.rotation.x = Math.PI / 2;
  head.position.z = 0.26;
  g.add(head);
  g.add(mesh(geoBox, vane, 0.002, 0.04, 0.1, 0, 0.012, -0.18), mesh(geoBox, red, 0.04, 0.002, 0.1, 0.012, 0, -0.18));
  g.scale.setScalar(scale);
  return g;
}
// The crossbow (the Juggernaut's): the musket's stock and lock made into a tiller, a steel prod across the front, a cord
// drawn back to the nut, a box of bolts on top and a bolt in the groove. Points along -Z, like the musket.
export function makeCrossbow() {
  const g = makeMusket();
  const rig = g.userData.rig;
  // no barrel, no ramrod, no bands: the forestock is the tiller
  rig.barrel.visible = false;
  rig.ramrod.visible = false;
  for (const c of g.children) if (c.isMesh && (c.geometry.type === 'CircleGeometry' || Math.abs(c.position.y - 0.045) < 1e-6 || c.position.z < -1.1)) c.visible = false;
  const steel = std(0x8a9098, 0.88, 0.28), dark = std(0x2d2f35, 0.8, 0.4), cord = lam(0xd8ccae), wood = lam(0x4e2d12), brass = std(0xc8a046, 0.8, 0.35);
  // the prod: two arms swept back from the stirrup, thicker at the root
  const Y = 0.07, Z0 = -1.02;
  const tips = [];
  for (const sx of [-1, 1]) {
    const a1 = mesh(geoBox, steel, 0.2, 0.03, 0.035, sx * 0.1, Y, Z0 + 0.012);
    a1.rotation.y = sx * 0.12;
    const a2 = mesh(geoBox, steel, 0.18, 0.022, 0.026, sx * 0.28, Y, Z0 + 0.05);
    a2.rotation.y = sx * 0.32;
    g.add(a1, a2);
    tips.push(new THREE.Vector3(sx * 0.37, Y, Z0 + 0.085));
  }
  // the cord, from each tip back to where it is drawn: slack against the prod after the last bolt, caught on the nut
  // when spanned (userData.setSpan(0..1)); the hands take it by `cordR` / `cordL` to span it
  const nut = new THREE.Vector3(0, Y + 0.012, -0.42), slack = new THREE.Vector3(0, Y + 0.012, Z0 + 0.1);
  const cordAt = new THREE.Object3D();
  g.add(cordAt);
  const cordR = anchor(cordAt, 0.045, 0.02, 0.02), cordL = anchor(cordAt, -0.045, 0.02, 0.02);
  const cords = tips.map(() => {
    const c = mesh(geoBox, cord, 0.006, 0.006, 1);
    c.castShadow = false;
    g.add(c);
    return c;
  });
  const _d = new THREE.Vector3(), _zf = new THREE.Vector3(0, 0, 1);
  g.userData.setSpan = (k) => {
    k = Math.max(0, Math.min(1, k));
    cordAt.position.lerpVectors(slack, nut, k);
    tips.forEach((t, i) => {
      _d.subVectors(cordAt.position, t);
      const L = Math.max(0.01, _d.length());
      cords[i].scale.z = L;
      cords[i].position.copy(t).addScaledVector(_d, 0.5);
      cords[i].quaternion.setFromUnitVectors(_zf, _d.divideScalar(L));
    });
  };
  g.userData.setSpan(1);
  // the stirrup at the front, the nut and its trigger lever, the box of bolts
  const stir = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 12), dark);
  stir.position.set(0, Y - 0.02, Z0 - 0.05);
  stir.rotation.x = Math.PI / 2;
  g.add(stir);
  g.add(mesh(geoBox, dark, 0.05, 0.035, 0.05, 0, Y + 0.01, -0.42));
  g.add(mesh(geoBox, dark, 0.012, 0.09, 0.016, 0, -0.04, -0.36));
  g.add(mesh(geoBox, wood, 0.07, 0.05, 0.24, 0, Y + 0.05, -0.62));
  g.add(mesh(geoBox, brass, 0.074, 0.012, 0.026, 0, Y + 0.05, -0.52), mesh(geoBox, brass, 0.074, 0.012, 0.026, 0, Y + 0.05, -0.72));
  // the bolts waiting in the box, their vanes showing over the top (userData.setMag(0..3))
  const mag = [];
  for (let i = 0; i < 3; i++) {
    const b = makeBolt(1.05);
    b.rotation.y = Math.PI;
    b.position.set((i - 1) * 0.018, Y + 0.065, -0.6 + i * 0.012);
    b.visible = true;
    g.add(b);
    mag.push(b);
  }
  g.userData.setMag = (n) => { mag.forEach((b, i) => { b.visible = i < n; }); };
  const box = anchor(g, 0, Y + 0.1, -0.58);
  // the bolt in the groove (shown while the crossbow is loaded: userData.setLoaded)
  const bolt = makeBolt(1.25);
  bolt.rotation.y = Math.PI;
  bolt.position.set(0, Y + 0.02, -0.72);
  g.add(bolt);
  g.userData.setLoaded = (on) => { bolt.visible = !!on; };
  rig.anchors.muzzle.position.set(0, Y + 0.02, -1.1);
  Object.assign(rig.anchors, { cordR, cordL, box });
  g.userData.crossbow = true;
  g.userData.zs = WEAPONS[CROSSBOW].zs;
  return g;
}
// The breech revolver (the officer's): the revolver with a top-break frame, a brass latch and a barrel shroud that glows
// as it heats (userData.setHeat(0..1)).
export function makeBreechRevolver() {
  const g = makeRevolver();
  const iron = std(0x2a2c32, 0.8, 0.35), brass = std(0xc8a046, 0.8, 0.35);
  const hot = new THREE.MeshStandardMaterial({ color: 0x3a3b40, metalness: 0.75, roughness: 0.35, emissive: 0xff3a10, emissiveIntensity: 0 });
  const shroud = mesh(geoCyl, hot, 0.024, 0.18, 0.024, 0, 0.064, -0.235);
  shroud.rotation.x = Math.PI / 2;
  g.add(shroud);
  g.add(mesh(geoBox, iron, 0.03, 0.012, 0.09, 0, 0.083, -0.1)); // the top strap over the cylinder
  g.add(mesh(geoBox, brass, 0.034, 0.016, 0.014, 0, 0.082, -0.04)); // the latch
  g.add(mesh(geoBox, iron, 0.02, 0.02, 0.02, 0, 0.02, -0.14)); // the hinge
  g.userData.setHeat = (k) => { hot.emissiveIntensity = Math.max(0, Math.min(1, k)) * 1.6; hot.color.setRGB(0.23 + 0.3 * k, 0.23, 0.25 - 0.1 * k); };
  return g;
}
// Hand mortar: a stubby stock with a fat iron cup at the front, a shell showing in its mouth when loaded
// (userData.setShell(on)).
export function makeMortar() {
  const g = makeMusket();
  const iron = std(0x2f3136, 0.75, 0.4), brass = std(BRASS, 0.8, 0.35);
  const rig = g.userData.rig;
  rig.barrel.scale.set(1.5, 1, 1.5);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.34, 16, 1, true), std(0x2f3136, 0.75, 0.4, { side: THREE.DoubleSide }));
  cup.rotation.x = -Math.PI / 2;
  cup.position.set(0, 0.07, -1.06);
  cup.castShadow = true;
  g.add(cup);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 18), brass);
  lip.position.set(0, 0.07, -1.23);
  g.add(lip);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshBasicMaterial({ color: 0x080604 }));
  floor.position.set(0, 0.07, -0.92);
  floor.rotation.y = Math.PI;
  g.add(floor);
  g.add(mesh(geoBox, brass, 0.1, 0.03, 0.05, 0, 0.0, -0.9)); // a brass band where the cup meets the stock
  const shell = mesh(geoSph, iron, 0.13, 0.13, 0.13, 0, 0.07, -1.12);
  g.add(shell);
  g.userData.setShell = (on) => { shell.visible = !!on; };
  rig.anchors.muzzle.position.z = -1.25;
  rig.anchors.fuse = anchor(g, 0, 0.1, -1.18);
  g.userData.zs = WEAPONS[MORTAR_W].zs;
  return g;
}
// the hand mortar's shell in flight: an iron ball with a short fuse, its spark at userData.flame
export function makeMortarShell(scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(geoSph, std(0x2a2b30, 0.7, 0.45), 0.15 * scale, 0.15 * scale, 0.15 * scale));
  g.add(mesh(geoCyl, std(BRASS, 0.8, 0.35), 0.03 * scale, 0.03 * scale, 0.03 * scale, 0, 0.075 * scale, 0));
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  spark.scale.setScalar(0.12 * scale);
  spark.position.set(0, 0.1 * scale, 0);
  g.add(spark);
  g.userData.flame = spark;
  return g;
}

// ---- the musician's instruments (the fife is above). The brass ones: the mouthpiece at the origin, the
// instrument running forward along -Z. userData.gripR / gripL: where the hands go (local); end: the bell.
export function makeBugle() {
  const g = new THREE.Group();
  const brass = std(0xe0b850, 0.85, 0.28), dbrass = std(BRASS, 0.8, 0.35);
  const mp = mesh(geoCyl, dbrass, 0.016, 0.05, 0.016, 0, 0, -0.025);
  mp.rotation.x = Math.PI / 2;
  g.add(mp);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.009, 8, 24), brass);
  coil.rotation.y = Math.PI / 2;
  coil.position.set(0, -0.055, -0.13);
  g.add(coil);
  const pipe = mesh(geoCyl, brass, 0.016, 0.1, 0.016, 0, -0.012, -0.08);
  pipe.rotation.x = Math.PI / 2;
  g.add(pipe);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.012, 0.17, 18, 1, true), std(0xe0b850, 0.85, 0.28, { side: THREE.DoubleSide }));
  bell.rotation.x = -Math.PI / 2;
  bell.position.set(0, -0.11, -0.27);
  g.add(bell);
  // a red cord with tassels hanging from the coil
  g.add(mesh(geoBox, lam(0xb0201c), 0.012, 0.09, 0.012, 0, -0.16, -0.12));
  g.userData.gripR = new THREE.Vector3(0.02, -0.07, -0.1);
  g.userData.gripL = new THREE.Vector3(-0.02, -0.09, -0.19);
  g.userData.end = anchor(g, 0, -0.11, -0.36);
  return g;
}
export function makeHorn() {
  const g = new THREE.Group();
  const brass = std(0xd8b048, 0.85, 0.28);
  const mp = mesh(geoCyl, brass, 0.016, 0.06, 0.016, 0, 0, -0.03);
  mp.rotation.x = Math.PI / 2;
  g.add(mp);
  const pipe = mesh(geoCyl, brass, 0.014, 0.16, 0.014, 0.04, -0.03, -0.1);
  pipe.rotation.set(Math.PI / 2, 0, -0.5);
  g.add(pipe);
  // the coils, standing up and facing sideways, and the valves where the left hand works
  for (const [r, t] of [[0.13, 0.012], [0.1, 0.01], [0.07, 0.009]]) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 28), brass);
    c.rotation.y = Math.PI / 2;
    c.position.set(0.07, -0.1, -0.2);
    g.add(c);
  }
  for (let i = 0; i < 3; i++) g.add(mesh(geoCyl, std(0xc8c8c0, 0.85, 0.3), 0.022, 0.05, 0.022, 0.035, -0.01, -0.15 - i * 0.03));
  // the great bell, swept out to the right and back
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.016, 0.26, 20, 1, true), std(0xd8b048, 0.85, 0.28, { side: THREE.DoubleSide }));
  bell.rotation.set(0, 0, -Math.PI / 2 - 0.35);
  bell.position.set(0.2, -0.2, -0.16);
  g.add(bell);
  g.userData.gripR = new THREE.Vector3(0.24, -0.2, -0.15);
  g.userData.gripL = new THREE.Vector3(0.0, -0.04, -0.16);
  g.userData.end = anchor(g, 0.33, -0.26, -0.16);
  return g;
}
// The side drum: a painted shell between red hoops, a white head on top, slung at the waist (origin at its centre).
// The sticks are separate (makeDrumstick), held in the hands.
export function makeDrum() {
  const g = new THREE.Group();
  const shell = mesh(geoCyl, lam(0x2a3f86), 0.34, 0.2, 0.34, 0, 0, 0);
  g.add(shell);
  for (const y of [0.1, -0.1]) g.add(mesh(geoCyl, lam(0xa0221c), 0.36, 0.035, 0.36, 0, y, 0));
  g.add(mesh(geoCyl, lam(0xf2ead8), 0.33, 0.012, 0.33, 0, 0.115, 0));
  // the brass eagle-plate and the cords zig-zagging round the shell
  g.add(mesh(geoBox, std(BRASS, 0.8, 0.35), 0.07, 0.07, 0.01, 0, 0, -0.172));
  const cord = lam(0xe8dcc0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const c = mesh(geoBox, cord, 0.008, 0.2, 0.008, Math.cos(a) * 0.172, 0, Math.sin(a) * 0.172);
    c.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
    g.add(c);
  }
  g.userData.head = new THREE.Vector3(0, 0.12, 0);
  g.userData.end = anchor(g, 0, 0.14, 0);
  return g;
}
// a drumstick along +Z from the hand (so lookAt points it at the drum head)
export function makeDrumstick(scale = 1) {
  const g = new THREE.Group();
  const s = mesh(geoCyl, lam(0xd8b888), 0.014 * scale, 0.34 * scale, 0.014 * scale, 0, 0, 0.15 * scale);
  s.rotation.x = Math.PI / 2;
  g.add(s);
  g.add(mesh(geoSph, lam(0xd8b888), 0.024 * scale, 0.024 * scale, 0.024 * scale, 0, 0, 0.32 * scale));
  return g;
}
// the instrument model for a weapon id (FIFE_W, DRUM_W, BUGLE_W, HORN_W)
export function makeInstrument(id) {
  const k = WEAPONS[id] ? WEAPONS[id].key : 'fife';
  return k === 'drum' ? makeDrum() : k === 'bugle' ? makeBugle() : k === 'horn' ? makeHorn() : makeFife();
}
// The surgical knife: a slim ebony handle, cross-hatched, and a long straight amputation blade.
export function makeScalpel() {
  const g = new THREE.Group();
  const ebony = lam(0x1e1410), steel = std(0xdde2e8, 0.95, 0.15);
  g.add(mesh(geoBox, ebony, 0.02, 0.11, 0.024, 0, 0, 0));
  g.add(mesh(geoBox, std(0xc0c4c8, 0.9, 0.25), 0.026, 0.012, 0.03, 0, 0.06, 0)); // a steel bolster
  g.add(mesh(geoBox, steel, 0.004, 0.16, 0.018, 0, 0.145, -0.002));
  const tip = mesh(geoBox, steel, 0.004, 0.04, 0.01, 0, 0.235, -0.006);
  tip.rotation.x = 0.35;
  g.add(tip);
  return bladeMeta(g, [0, 0.25, -0.008], [0, 0.13, 0], null);
}

// The revolver stock clipped to (or taken off) a pistol model: made on first use, at the butt of its grip.
export function attachStock(model, on, gunId) {
  if (!model) return;
  let st = model.userData.stock;
  if (on && !st) {
    st = model.userData.stock = makeRevolverStock();
    const m = gunId === STEEL_REV ? STOCK_MOUNT_STEEL : STOCK_MOUNT;
    st.position.set(m.x, m.y, m.z);
    model.add(st);
  }
  if (st) st.visible = !!on;
}
// A carried round shot shown as what it really is: kind '' (as it is), 'hot' (red hot, or burning canister) or 'case'
// (spherical case shot). Call after the tool's own setCanister each frame.
export function setShotKind(tool, kind, canister = false) {
  const u = tool.userData;
  if (!u.orig) u.orig = [...tool.children];
  if (kind && !u.hotM) {
    u.hotM = makeHotShot(1); u.csM = makeCaseShot(1.1);
    tool.add(u.hotM, u.csM);
  }
  if (u.hotM) {
    u.hotM.visible = kind === 'hot';
    u.csM.visible = kind === 'case';
    if (kind === 'hot') u.hotM.userData.setCanister?.(canister);
  }
  if (kind) for (const c of u.orig) c.visible = false;
}
// One model of every firearm, keyed by weapon id.
export function makeGun(id) {
  switch (id) {
    case STEEL_REV: return makeSteelRevolver();
    case MAGIC_I: return makeMagicianPistol();
    case REPEATER: return makeRepeater();
    case DBL_BUSS: return makeDblBuss();
    case AXE_GUN: return makeAxeGun();
    case VOLLEY: return makeVolley();
    case MAGICPIERCER: return makeMagicpiercer();
    case CROSSBOW: return makeCrossbow();
    case PROTOTYPE: return makePrototype();
    case BREECH_REV: return makeBreechRevolver();
    case MORTAR_W: return makeMortar();
    case DOPPEL: return makeDoppel();
    case HORSE_PISTOL: return makeHorsePistol();
    case BRASS_PISTOL: return makeBrassPistol();
    case MOUSQUETON: return makeMousqueton();
    case FUSIL: return makeFusil();
    case BLUNDERBUSS: return makeBlunderbuss();
    case REVOLVER: return makeRevolver();
    case CARBINE: return makeCarbine();
    case NAVY_PISTOL: return makeNavyPistol();
    case DOUBLE_PISTOL: return makeDoublePistol();
    case RIFLE: return makeRifle();
    default: return makeMusket();
  }
}

export const HAMMER = { rest: -0.9, half: -0.3, full: 0.25 };
const RAMROD_STOW = { x: 0, y: 0.03, z: -0.66, rx: 0 };

// ============================================================== sabre
// Origin at the grip; blade along +Y, cutting edge facing -Z, curving back toward +Z.
export function makeSabre() {
  const g = new THREE.Group();
  const brass = std(BRASS, 0.8, 0.32), steel = std(0xd0d5dc, 0.92, 0.2), leather = lam(0x1d140e);
  g.add(mesh(geoCyl, leather, 0.03, 0.12, 0.034, 0, 0, 0)); // wire-wrapped grip
  g.add(mesh(geoSph, brass, 0.036, 0.03, 0.04, 0, -0.065, 0)); // pommel cap
  g.add(mesh(geoBox, brass, 0.022, 0.014, 0.09, 0, 0.066, 0.008)); // crossguard
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0055, 6, 14, Math.PI), brass);
  bow.rotation.set(0, -Math.PI / 2, Math.PI / 2);
  bow.castShadow = true;
  g.add(bow); // knuckle bow on the edge side
  // curved blade
  let y = 0.073, z = 0, ang = 0;
  const N = 6, L = 0.155;
  for (let i = 0; i < N; i++) {
    const w = i === N - 1 ? 0.02 : 0.03 - i * 0.0012;
    const seg = mesh(geoBox, steel, 0.0045, L + 0.004, w);
    const cy = y + (Math.cos(ang) * L) / 2, cz = z + (Math.sin(ang) * L) / 2;
    seg.position.set(0, cy, cz);
    seg.rotation.x = ang;
    g.add(seg);
    y += Math.cos(ang) * L;
    z += Math.sin(ang) * L;
    ang += 0.04;
  }
  const tip = mesh(geoBox, steel, 0.0045, 0.05, 0.014, 0, y + 0.018, z + 0.004);
  tip.rotation.x = ang + 0.5;
  g.add(tip);
  g.userData.tip = anchor(g, 0, y + 0.03, z);
  return g;
}

// ============================================================== the newer classes' kit
// Felling axe (the engineer's). Posed like the sabre: origin at the grip, the haft along +Y, the bit's edge facing -Z.
export function makeAxe() {
  const g = new THREE.Group();
  const hickory = lam(0x9a7448), iron = std(0x4a4c52, 0.75, 0.4), edge = std(0xd6dbe2, 0.92, 0.22);
  const haft = mesh(geoCyl, hickory, 0.03, 0.82, 0.036, 0, 0.3, 0);
  g.add(haft);
  g.add(mesh(geoSph, hickory, 0.04, 0.035, 0.044, 0, -0.1, 0)); // swell of the knob
  // the head: an iron eye around the haft, the poll behind, the bit flaring forward to a bright edge
  g.add(mesh(geoBox, iron, 0.042, 0.1, 0.07, 0, 0.66, 0.0));
  g.add(mesh(geoBox, iron, 0.04, 0.07, 0.05, 0, 0.66, 0.055)); // poll
  const bit = mesh(geoBox, iron, 0.02, 0.12, 0.13, 0, 0.66, -0.09);
  g.add(bit);
  const flare = mesh(geoBox, iron, 0.014, 0.19, 0.05, 0, 0.66, -0.165);
  g.add(flare);
  g.add(mesh(geoBox, edge, 0.016, 0.2, 0.014, 0, 0.66, -0.195));
  g.userData.tip = anchor(g, 0, 0.66, -0.2);
  return g;
}
// Hand axe: a short tomahawk. Posed like the sabre and the felling axe: origin at the grip, haft along +Y, edge toward -Z.
export function makeHandAxe() {
  const g = new THREE.Group();
  const ash = lam(0x8a5a32), iron = std(0x4a4c52, 0.75, 0.4), edge = std(0xd6dbe2, 0.92, 0.22), hide = lam(0x3a2414);
  g.add(mesh(geoCyl, ash, 0.028, 0.56, 0.032, 0, 0.2, 0));
  g.add(mesh(geoCyl, hide, 0.034, 0.12, 0.036, 0, 0, 0)); // a leather wrap at the grip
  g.add(mesh(geoSph, ash, 0.036, 0.03, 0.04, 0, -0.08, 0));
  g.add(mesh(geoBox, iron, 0.036, 0.07, 0.05, 0, 0.44, 0.0));
  g.add(mesh(geoBox, iron, 0.03, 0.04, 0.04, 0, 0.44, 0.04)); // poll
  g.add(mesh(geoBox, iron, 0.016, 0.08, 0.09, 0, 0.44, -0.065));
  g.add(mesh(geoBox, iron, 0.012, 0.12, 0.03, 0, 0.44, -0.12));
  g.add(mesh(geoBox, edge, 0.013, 0.13, 0.012, 0, 0.44, -0.138));
  g.userData.tip = anchor(g, 0, 0.44, -0.14);
  return g;
}
// ---- the newer blades. Posed like the sabre: origin at the (right hand's) grip, along +Y, the edge or point toward -Z.
// userData: tip (an anchor, for the slash trail), mid (a point partway up, for the trail), hold2 (where the off hand
// grips a two-handed piece, or null), axe (flames sit on a head rather than along a blade), head (the boarding axe's
// head, turned about by setAlt).
function bladeMeta(g, tip, mid, hold2, axe = false) {
  g.userData.tip = anchor(g, tip[0], tip[1], tip[2]);
  g.userData.mid = new THREE.Vector3(...mid);
  g.userData.hold2 = hold2 ? new THREE.Vector3(...hold2) : null;
  g.userData.axe = axe;
  return g;
}
// the infantry pike: a long ash pole, an iron leaf-shaped head on long langets, an iron shoe at the butt
export function makePike() {
  const g = new THREE.Group();
  const ash = lam(0xa88458), iron = std(0x50535a, 0.75, 0.4), edge = std(0xd6dbe2, 0.92, 0.22);
  g.add(mesh(geoCyl, ash, 0.034, 3.0, 0.034, 0, 1.05, 0));
  g.add(mesh(geoCyl, iron, 0.04, 0.08, 0.04, 0, -0.42, 0)); // the butt's shoe
  g.add(mesh(geoBox, iron, 0.012, 0.36, 0.05, 0, 2.62, 0)); // langets
  g.add(mesh(geoCyl, iron, 0.042, 0.07, 0.042, 0, 2.8, 0)); // the socket
  const leaf = mesh(geoBox, edge, 0.016, 0.26, 0.07, 0, 2.96, 0);
  g.add(leaf);
  const point = mesh(geoBox, edge, 0.014, 0.08, 0.05, 0, 3.12, 0);
  point.rotation.y = Math.PI / 4;
  g.add(point);
  return bladeMeta(g, [0, 3.16, 0], [0, 2.7, 0], [0, 0.75, 0]);
}
// the boarding pike: shorter, a plain spike and a hook at the socket
export function makeBoardingPike() {
  const g = new THREE.Group();
  const ash = lam(0x6e4a2a), iron = std(0x4a4c52, 0.75, 0.4), edge = std(0xd0d5dc, 0.9, 0.25);
  g.add(mesh(geoCyl, ash, 0.032, 2.3, 0.032, 0, 0.8, 0));
  g.add(mesh(geoCyl, std(BRASS, 0.8, 0.35), 0.038, 0.06, 0.038, 0, -0.33, 0));
  g.add(mesh(geoCyl, iron, 0.04, 0.12, 0.04, 0, 1.98, 0)); // socket
  g.add(mesh(geoBox, edge, 0.02, 0.32, 0.02, 0, 2.18, 0)); // the spike
  const hook = mesh(geoBox, iron, 0.016, 0.12, 0.022, 0, 2.06, 0.06);
  hook.rotation.x = -0.6;
  g.add(hook);
  return bladeMeta(g, [0, 2.34, 0], [0, 1.95, 0], [0, 0.6, 0]);
}
// the sapper's pickaxe: a hickory haft, a pointed pick toward -Z and a chisel end behind
export function makePickaxe() {
  const g = new THREE.Group();
  const hickory = lam(0x9a7448), iron = std(0x4a4c52, 0.75, 0.4), edge = std(0xc8cdd4, 0.9, 0.28);
  g.add(mesh(geoCyl, hickory, 0.03, 0.84, 0.036, 0, 0.3, 0));
  g.add(mesh(geoSph, hickory, 0.04, 0.035, 0.044, 0, -0.11, 0));
  g.add(mesh(geoBox, iron, 0.05, 0.07, 0.07, 0, 0.68, 0)); // the eye
  const pick = mesh(geoBox, iron, 0.028, 0.04, 0.26, 0, 0.66, -0.16);
  pick.rotation.x = 0.18;
  g.add(pick);
  const point = mesh(geoBox, edge, 0.016, 0.022, 0.08, 0, 0.62, -0.31);
  point.rotation.x = 0.3;
  g.add(point);
  const chisel = mesh(geoBox, iron, 0.05, 0.03, 0.2, 0, 0.66, 0.13);
  chisel.rotation.x = -0.15;
  g.add(chisel);
  return bladeMeta(g, [0, 0.6, -0.34], [0, 0.45, -0.05], null, true);
}
// the sapper's spade: an ash haft with a D grip below, a flat iron blade above (its sharpened side leads)
export function makeSpade() {
  const g = new THREE.Group();
  const ash = lam(0xb08a58), iron = std(0x5a5d64, 0.7, 0.45), edge = std(0xc8cdd4, 0.9, 0.28);
  g.add(mesh(geoCyl, ash, 0.03, 0.8, 0.034, 0, 0.28, 0));
  g.add(mesh(geoBox, ash, 0.03, 0.025, 0.12, 0, -0.16, 0)); // the D grip
  g.add(mesh(geoBox, iron, 0.04, 0.1, 0.05, 0, 0.71, 0)); // the socket
  g.add(mesh(geoBox, iron, 0.012, 0.3, 0.22, 0, 0.9, 0));
  g.add(mesh(geoBox, edge, 0.014, 0.28, 0.012, 0, 0.9, -0.112));
  g.add(mesh(geoBox, edge, 0.014, 0.012, 0.2, 0, 1.055, 0));
  return bladeMeta(g, [0, 1.0, -0.11], [0, 0.6, -0.05], null, true);
}
// the heavy sabre: a broader, straighter, longer blade and a three-bar guard
export function makeHeavySabre() {
  const g = new THREE.Group();
  const iron = std(0x8a8e96, 0.85, 0.3), steel = std(0xc8cdd4, 0.92, 0.22), leather = lam(0x2a1a10);
  g.add(mesh(geoCyl, leather, 0.034, 0.14, 0.038, 0, 0, 0));
  g.add(mesh(geoSph, iron, 0.042, 0.035, 0.046, 0, -0.075, 0));
  g.add(mesh(geoBox, iron, 0.026, 0.016, 0.11, 0, 0.076, 0.006));
  for (const a of [Math.PI, Math.PI * 0.9, Math.PI * 0.8]) {
    const bar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.005, 6, 14, a), iron);
    bar.rotation.set(0, -Math.PI / 2, Math.PI / 2);
    bar.castShadow = true;
    g.add(bar);
  }
  let y = 0.085, z = 0, ang = 0;
  const N = 7, L = 0.17;
  for (let i = 0; i < N; i++) {
    const w = i === N - 1 ? 0.028 : 0.04 - i * 0.0012;
    const seg = mesh(geoBox, steel, 0.006, L + 0.004, w);
    seg.position.set(0, y + (Math.cos(ang) * L) / 2, z + (Math.sin(ang) * L) / 2);
    seg.rotation.x = ang;
    g.add(seg);
    y += Math.cos(ang) * L;
    z += Math.sin(ang) * L;
    ang += 0.02;
  }
  const tip = mesh(geoBox, steel, 0.006, 0.06, 0.02, 0, y + 0.02, z + 0.004);
  tip.rotation.x = ang + 0.5;
  g.add(tip);
  return bladeMeta(g, [0, y + 0.04, z], [0, 0.5, 0.01], null);
}
// the boarding axe: a short haft, a bearded axe head on one side and a long spike on the other. The head turns
// about (setAlt): the axe edge leads (quick), or the spike leads (heavy).
export function makeBoardingAxe() {
  const g = new THREE.Group();
  const ash = lam(0x7a5030), iron = std(0x3e4046, 0.75, 0.4), edge = std(0xd6dbe2, 0.92, 0.22), tar = lam(0x1a1410);
  g.add(mesh(geoCyl, ash, 0.028, 0.62, 0.032, 0, 0.22, 0));
  g.add(mesh(geoCyl, tar, 0.034, 0.14, 0.036, 0, 0, 0)); // tarred cord at the grip
  const head = new THREE.Group();
  head.position.y = 0.5;
  head.add(mesh(geoBox, iron, 0.04, 0.08, 0.05, 0, 0, 0));
  head.add(mesh(geoBox, iron, 0.016, 0.07, 0.08, 0, -0.01, -0.06));
  head.add(mesh(geoBox, iron, 0.013, 0.16, 0.03, 0, -0.03, -0.11)); // the bearded bit
  head.add(mesh(geoBox, edge, 0.013, 0.17, 0.012, 0, -0.03, -0.128));
  const spike = mesh(geoBox, iron, 0.022, 0.022, 0.2, 0, 0.0, 0.12);
  spike.rotation.x = 0.12;
  head.add(spike);
  head.add(mesh(geoBox, edge, 0.012, 0.012, 0.05, 0, -0.015, 0.235));
  g.add(head);
  bladeMeta(g, [0, 0.47, -0.13], [0, 0.35, -0.04], null, true);
  g.userData.head = head;
  return g;
}
// turn the boarding axe about: the spike leads (alt) or the axe edge does
export function setAlt(model, alt) {
  const h = model && model.userData.head;
  if (!h) return;
  h.rotation.y = alt ? Math.PI : 0;
  model.userData.tip.position.z = alt ? 0.24 * -1 : -0.13;
}
// the pocket knife: a horn handle with brass bolsters, a short clip-point blade
export function makeKnife() {
  const g = new THREE.Group();
  const horn = lam(0x5a3a22), brass = std(BRASS, 0.8, 0.32), steel = std(0xd0d5dc, 0.92, 0.2);
  g.add(mesh(geoBox, horn, 0.022, 0.12, 0.03, 0, 0, 0));
  g.add(mesh(geoBox, brass, 0.024, 0.016, 0.032, 0, 0.062, 0));
  g.add(mesh(geoBox, brass, 0.024, 0.014, 0.032, 0, -0.062, 0));
  g.add(mesh(geoBox, steel, 0.005, 0.11, 0.024, 0, 0.125, -0.002));
  const tip = mesh(geoBox, steel, 0.005, 0.03, 0.014, 0, 0.19, -0.006);
  tip.rotation.x = 0.4;
  g.add(tip);
  return bladeMeta(g, [0, 0.2, -0.008], [0, 0.1, 0], null);
}
// ---- bayonets
// a yataghan blade (the sword bayonet's): along +Y from y0, its edge toward -Z, curving forward then back
function yataghan(g, steel, y0, L) {
  let y = y0, z = 0, ang = -0.09;
  const N = 7, l = L / N;
  for (let i = 0; i < N; i++) {
    const seg = mesh(geoBox, steel, 0.005, l + 0.004, i === N - 1 ? 0.022 : 0.032 - i * 0.0008);
    seg.position.set(0, y + (Math.cos(ang) * l) / 2, z + (Math.sin(ang) * l) / 2);
    seg.rotation.x = ang;
    g.add(seg);
    y += Math.cos(ang) * l;
    z += Math.sin(ang) * l;
    ang += 0.04;
  }
  const tip = mesh(geoBox, steel, 0.005, 0.04, 0.014, 0, y + 0.014, z + 0.004);
  tip.rotation.x = ang + 0.5;
  g.add(tip);
  return [y + 0.03, z];
}
// the sword bayonet on its own (slot 2): a brass grip with a muzzle ring on its guard, and a yataghan blade
export function makeSwordBayonet() {
  const g = new THREE.Group();
  const brass = std(BRASS, 0.8, 0.32), steel = std(0xd0d5dc, 0.92, 0.2), iron = std(IRON, 0.75, 0.38);
  g.add(mesh(geoBox, brass, 0.026, 0.13, 0.034, 0, 0, 0));
  g.add(mesh(geoSph, brass, 0.036, 0.03, 0.04, 0, -0.07, 0));
  g.add(mesh(geoBox, brass, 0.024, 0.014, 0.1, 0, 0.07, -0.005));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12), iron);
  ring.position.set(0, 0.07, 0.06);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const [ty, tz] = yataghan(g, steel, 0.077, 0.5);
  return bladeMeta(g, [0, ty, tz], [0, 0.3, 0], null);
}
// a long gun with its bayonet fixed, posed like the pikes: the grip (the stock's wrist) at the origin, the muzzle
// along +Y, the off hand on the forestock. `gun`: the model in its own space (barrel along -Z).
function fixedOnGun(gun, zs) {
  const g = new THREE.Group();
  gun.rotation.x = Math.PI / 2;
  gun.scale.z = zs || 1;
  g.add(gun);
  g.userData.gun = gun;
  return g;
}
// the musket with its socket bayonet: a three-sided spike on a cranked socket, to the right of the muzzle
export function makeBayonetMusket() {
  const m = makeMusket();
  const steel = std(0xc8cdd4, 0.9, 0.25), iron = std(IRON, 0.75, 0.38);
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10, 1, true), iron);
  sock.rotation.x = Math.PI / 2;
  sock.position.set(0, 0.07, -1.13);
  m.add(sock);
  m.add(mesh(geoBox, iron, 0.04, 0.012, 0.014, 0.022, 0.07, -1.175)); // the crank
  const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.014, 0.46, 3), steel);
  spike.rotation.x = -Math.PI / 2;
  spike.position.set(0.04, 0.07, -1.41);
  spike.castShadow = true;
  m.add(spike);
  const g = fixedOnGun(m, 1);
  return bladeMeta(g, [0.04, 1.64, 0.07], [0.04, 1.3, 0.07], [0, 0.55, 0.02]);
}
// the sharpshooter rifle with the sword bayonet fixed along the right of the muzzle
export function makeRifleBayonet() {
  const m = makeRifle();
  const zs = m.userData.zs || 1;
  const brass = std(BRASS, 0.8, 0.32), steel = std(0xd0d5dc, 0.92, 0.2);
  m.add(mesh(geoBox, brass, 0.026, 0.034, 0.13, 0.045, 0.07, -1.1)); // the hilt, along the barrel
  m.add(mesh(geoBox, brass, 0.1, 0.014, 0.024, 0.028, 0.07, -1.175)); // the guard and its muzzle ring
  const blade = new THREE.Group();
  yataghan(blade, steel, 0, 0.56);
  blade.rotation.x = -Math.PI / 2;
  blade.position.set(0.045, 0.07, -1.18);
  m.add(blade);
  const g = fixedOnGun(m, zs);
  return bladeMeta(g, [0.045, 1.78 * zs, 0.07], [0.045, 1.5 * zs, 0.07], [0, 0.55 * zs, 0.02]);
}
// the doppel with its plug bayonet in the bottom barrel
export function makeDoppelBayonet() {
  const m = makeDoppel();
  const zs = m.userData.zs || 1;
  setPlug(m, true);
  const g = fixedOnGun(m, zs);
  return bladeMeta(g, [0, 1.58 * zs, 0.022], [0, 1.3 * zs, 0.022], [0, 0.45 * zs, 0.02]);
}
// ---- the Fallen update: the Juggernaut's blades
// the knight's sword: a long, broad, double-edged blade with a fuller, a wide cross, a hand-and-a-half grip and a wheel
// pommel. Held in both hands.
export function makeKnightSword() {
  const g = new THREE.Group();
  const steel = std(0xd0d5dc, 0.92, 0.2), iron = std(0x6a6e76, 0.85, 0.32), leather = lam(0x2a1a10), brass = std(BRASS, 0.8, 0.32);
  g.add(mesh(geoCyl, leather, 0.036, 0.26, 0.04, 0, -0.0, 0));
  for (let k = 0; k < 4; k++) g.add(mesh(geoCyl, brass, 0.04, 0.008, 0.044, 0, -0.1 + k * 0.065, 0));
  g.add(mesh(geoCyl, iron, 0.075, 0.025, 0.075, 0, -0.16, 0)); // the wheel pommel
  g.children[g.children.length - 1].rotation.z = Math.PI / 2;
  g.add(mesh(geoBox, iron, 0.34, 0.028, 0.035, 0, 0.145, 0)); // the cross
  for (const x of [-0.17, 0.17]) g.add(mesh(geoSph, iron, 0.04, 0.04, 0.04, x, 0.145, 0));
  g.add(mesh(geoBox, steel, 0.06, 0.92, 0.009, 0, 0.62, 0));
  g.add(mesh(geoBox, iron, 0.014, 0.7, 0.011, 0, 0.55, 0)); // the fuller
  const tip = mesh(geoBox, steel, 0.043, 0.043, 0.009, 0, 1.08, 0);
  tip.rotation.z = Math.PI / 4;
  g.add(tip);
  return bladeMeta(g, [0, 1.12, 0], [0, 0.62, 0], [0, -0.09, 0]);
}
// the poleaxe: a long ash haft bound with iron langets, an axe blade on one side and a hammer on the other, a spike on
// top and another at the butt. Held in both hands, far apart.
export function makePoleaxe() {
  const g = new THREE.Group();
  const ash = lam(0x8a6a44), iron = std(0x4a4c52, 0.78, 0.38), edge = std(0xd6dbe2, 0.92, 0.22), leather = lam(0x2a1a10);
  g.add(mesh(geoCyl, ash, 0.038, 2.25, 0.04, 0, 0.78, 0));
  g.add(mesh(geoCyl, leather, 0.045, 0.22, 0.048, 0, 0.0, 0));
  g.add(mesh(geoCyl, leather, 0.045, 0.2, 0.048, 0, 0.62, 0));
  g.add(mesh(geoCyl, iron, 0.05, 0.12, 0.05, 0, -0.32, 0)); // the butt's shoe
  const butt = mesh(geoBox, iron, 0.02, 0.1, 0.02, 0, -0.42, 0);
  butt.rotation.y = Math.PI / 4;
  g.add(butt);
  g.add(mesh(geoBox, iron, 0.016, 0.5, 0.055, 0, 1.68, 0)); // langets
  g.add(mesh(geoCyl, iron, 0.055, 0.1, 0.055, 0, 1.9, 0)); // the socket
  // the axe blade (leading, -Z), a broad crescent
  g.add(mesh(geoBox, iron, 0.03, 0.12, 0.14, 0, 1.9, -0.09));
  const blade = mesh(geoBox, edge, 0.018, 0.36, 0.14, 0, 1.9, -0.2);
  g.add(blade);
  for (const [y, rx] of [[2.06, -0.55], [1.74, 0.55]]) {
    const horn = mesh(geoBox, edge, 0.017, 0.12, 0.08, 0, y, -0.25);
    horn.rotation.x = rx;
    g.add(horn);
  }
  // the hammer behind, its face toothed
  g.add(mesh(geoBox, iron, 0.06, 0.07, 0.16, 0, 1.9, 0.1));
  g.add(mesh(geoBox, iron, 0.075, 0.085, 0.03, 0, 1.9, 0.18));
  // the top spike
  g.add(mesh(geoBox, edge, 0.02, 0.3, 0.04, 0, 2.1, 0));
  const pt = mesh(geoBox, edge, 0.02, 0.06, 0.03, 0, 2.27, 0);
  pt.rotation.x = Math.PI / 4;
  g.add(pt);
  return bladeMeta(g, [0, 1.95, -0.27], [0, 1.6, -0.15], [0, 0.62, 0], true);
}
// the mace: a flanged iron head (seven flanges about a core, a knob on top) on a short iron-bound haft, a leather grip
// and a round pommel. Held in one hand.
export function makeMace() {
  const g = new THREE.Group();
  const iron = std(0x5a5d64, 0.85, 0.3), dark = std(0x2c2d31, 0.8, 0.4), leather = lam(0x2a1a10), ash = lam(0x6a4a2a);
  g.add(mesh(geoCyl, leather, 0.036, 0.22, 0.036, 0, 0, 0));
  g.add(mesh(geoSph, iron, 0.06, 0.05, 0.06, 0, -0.13, 0)); // the pommel
  g.add(mesh(geoCyl, iron, 0.05, 0.02, 0.05, 0, 0.115, 0));
  g.add(mesh(geoCyl, ash, 0.03, 0.42, 0.03, 0, 0.33, 0));
  for (const y of [0.2, 0.36]) g.add(mesh(geoCyl, dark, 0.036, 0.025, 0.036, 0, y, 0));
  g.add(mesh(geoCyl, dark, 0.042, 0.06, 0.042, 0, 0.53, 0)); // the socket
  g.add(mesh(geoCyl, iron, 0.06, 0.2, 0.06, 0, 0.63, 0)); // the core
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const fl = mesh(geoBox, iron, 0.012, 0.19, 0.075, Math.sin(a) * 0.05, 0.63, Math.cos(a) * 0.05);
    fl.rotation.y = a;
    g.add(fl);
  }
  g.add(mesh(geoSph, iron, 0.05, 0.05, 0.05, 0, 0.75, 0)); // the knob
  return bladeMeta(g, [0, 0.76, 0], [0, 0.6, 0], null);
}
const MELEE_MAKERS = { mace: makeMace, knightsword: makeKnightSword, poleaxe: makePoleaxe, axegunaxe: makeAxeGunMelee, scalpel: makeScalpel, bayonet: makeBayonetMusket, riflebayo: makeRifleBayonet, plugbayo: makeDoppelBayonet, swordbayo: makeSwordBayonet, pike: makePike, boardpike: makeBoardingPike, pickaxe: makePickaxe, spade: makeSpade, heavysabre: makeHeavySabre, boardaxe: makeBoardingAxe, knife: makeKnife, spontoon: makeSpontoon, ornknife: makeOrnamentalKnife, forgehammer: makeForgehammer };
// the model of a newer blade, by weapon id (null for the sabre and the axes, which have their own)
export function makeMelee(id) {
  const f = WEAPONS[id] && MELEE_MAKERS[WEAPONS[id].key];
  return f ? f() : null;
}

// ---- thrusts (the pikes): drawn back, then driven straight out along the rig's line, and back to guard.
export const THRUST = { windup: 0.2, strike: 0.13, recover: 0.3 };
// idlePos: the grip at guard; dir: the line the point travels along; up: which way the head's flat faces;
// back / lunge: how far the grip draws back and drives out (m)
export function makeThrustRig(idlePos, dir, up, back, lunge) {
  const d = new THREE.Vector3(...dir).normalize();
  return { idlePos: new THREE.Vector3(...idlePos), dir: d, quat: sabreQuat(d, new THREE.Vector3(...up), new THREE.Quaternion()), back, lunge };
}
// dir: the slash direction asked for. An overhead aims the thrust a little high, a rising one a little low.
export function thrustPose(dir, t, rig, out) {
  const W = THRUST.windup, S = THRUST.strike, R = THRUST.recover;
  let k, stage;
  if (t < W) { k = -rig.back * ease(t / W); stage = 'windup'; }
  else if (t < W + S) { const u = (t - W) / S; k = -rig.back + (rig.lunge + rig.back) * (u * (2 - u)); stage = 'strike'; }
  else if (t < W + S + R) { k = rig.lunge * (1 - ease((t - W - S) / R)); stage = 'recover'; }
  else { k = 0; stage = 'done'; }
  out.pos.copy(rig.idlePos).addScaledVector(rig.dir, k);
  const lift = dir === 2 ? 0.05 : dir === 3 ? -0.05 : 0;
  out.pos.y += lift * Math.max(0, k) / (rig.lunge || 1);
  out.quat.copy(rig.quat);
  return stage;
}
// a quick jab of the pocket knife's hilt (k 0..1 over the bash): how far forward the hand goes
export const BASH_TIME = 0.32;
export const jabK = (t) => (t <= 0 ? 0 : Math.sin(Math.min(1, 1 - t / BASH_TIME) * Math.PI));

// The engineer's hammer: a short haft along +Y, an iron head across it (face toward -Z, claw toward +Z).
// (the engineer's trowel rides in the same model in the hammer's place: userData.setTrowel(on) swaps them)
export function makeBuildHammer() {
  const g = new THREE.Group();
  const ham = new THREE.Group();
  const ash = lam(0xb08a58), iron = std(0x45474d, 0.75, 0.4);
  ham.add(mesh(geoCyl, ash, 0.026, 0.4, 0.03, 0, 0.16, 0));
  ham.add(mesh(geoBox, iron, 0.04, 0.045, 0.1, 0, 0.37, -0.02));
  ham.add(mesh(geoCyl, iron, 0.05, 0.03, 0.05, 0, 0.37, -0.08)); // the striking face
  ham.children[ham.children.length - 1].rotation.x = Math.PI / 2;
  const claw = mesh(geoBox, iron, 0.03, 0.025, 0.08, 0, 0.385, 0.06);
  claw.rotation.x = -0.45;
  ham.add(claw);
  g.add(ham);
  const tro = makeTrowelHead();
  tro.visible = false;
  g.add(tro);
  g.userData.face = anchor(g, 0, 0.37, -0.1);
  g.userData.setTrowel = (on) => { ham.visible = !on; tro.visible = !!on; };
  return g;
}
// A cannon swab: a long ash staff along -Z, a fleece sponge on the front end (it cleans the bore) and a wooden
// rammer head on the back (it rams the shot home). An artilleryman's own (`fancy`) is brass-bound, with a
// lacquered staff, a gilt rammer and a red, white and blue tassel. Length 2 (z = +1 .. -1).
export function makeSwab(fancy = false) {
  const g = new THREE.Group();
  const staff = lam(fancy ? 0x6a3a1c : 0xb08e5e), fleece = lam(fancy ? 0xf4ecd8 : 0xd8ccb0), rammer = fancy ? std(0xd4a83a, 0.75, 0.3) : lam(0x7a5634);
  const pole = mesh(geoCyl, staff, 0.045, 2.0, 0.045, 0, 0, 0);
  pole.rotation.x = Math.PI / 2;
  g.add(pole);
  // the sponge: a fat woolly bobbin
  const sp = mesh(geoCyl, fleece, 0.16, 0.26, 0.16, 0, 0, -1.08);
  sp.rotation.x = Math.PI / 2;
  g.add(sp);
  for (const z of [-0.96, -1.2]) g.add(mesh(geoSph, fleece, 0.17, 0.17, 0.1, 0, 0, z));
  // the rammer: a turned block
  const rm = mesh(geoCyl, rammer, 0.15, 0.16, 0.15, 0, 0, 1.02);
  rm.rotation.x = Math.PI / 2;
  g.add(rm);
  if (fancy) {
    const brass = std(BRASS, 0.85, 0.28);
    for (const z of [-0.88, -0.45, 0, 0.45, 0.9]) {
      const band = mesh(geoCyl, brass, 0.058, 0.035, 0.058, 0, 0, z);
      band.rotation.x = Math.PI / 2;
      g.add(band);
    }
    // the tassel hanging from the grip
    const cols = [0xc02a24, 0xf2eee4, 0x2a4aa8];
    cols.forEach((c, i) => g.add(mesh(geoBox, lam(c), 0.025, 0.16, 0.025, (i - 1) * 0.026, -0.1, 0.22)));
    g.add(mesh(geoSph, std(BRASS, 0.85, 0.28), 0.06, 0.06, 0.06, 0, -0.03, 0.22));
  }
  g.userData.sponge = anchor(g, 0, 0, -1.08);
  return g;
}
// A round shot: an iron ball (a 12-pounder's, drawn a touch large so it reads at a glance) with a dull sheen
// What a soldier carries from a gun's stores: a round shot, or canister (a tin can of balls on a wooden sabot).
// setCanister(on) shows one or the other.
export function makeRoundShot(scale = 1) {
  const g = new THREE.Group();
  const ball = mesh(geoSph, std(0x2c2d31, 0.7, 0.45), 0.19 * scale, 0.19 * scale, 0.19 * scale);
  const can = new THREE.Group();
  can.add(mesh(geoCyl, std(0xb8bcc2, 0.75, 0.4), 0.26 * scale, 0.3 * scale, 0.26 * scale, 0, 0.02 * scale, 0));
  can.add(mesh(geoCyl, lam(0x7a5530), 0.27 * scale, 0.06 * scale, 0.27 * scale, 0, -0.15 * scale, 0));
  can.add(mesh(geoCyl, std(0x8e9298, 0.7, 0.45), 0.27 * scale, 0.02 * scale, 0.27 * scale, 0, 0.17 * scale, 0));
  can.visible = false;
  g.add(ball, can);
  g.userData.setCanister = (on) => { ball.visible = !on; can.visible = !!on; };
  return g;
}

// The musician's fife: a slim wooden tube along +X from the mouth hole, brass ferrules, six finger holes on top.
export function makeFife() {
  const g = new THREE.Group();
  const wood = lam(0x3a2414), brass = std(BRASS, 0.8, 0.35), black = new THREE.MeshBasicMaterial({ color: 0x0a0604 });
  const tube = mesh(geoCyl, wood, 0.022, 0.42, 0.022, 0.19, 0, 0);
  tube.rotation.z = Math.PI / 2;
  g.add(tube);
  for (const x of [-0.015, 0.395]) {
    const f = mesh(geoCyl, brass, 0.027, 0.03, 0.027, x, 0, 0);
    f.rotation.z = Math.PI / 2;
    g.add(f);
  }
  const hole = (x, r) => {
    const h = mesh(geoCyl, black, r, 0.004, r, x, 0.0105, 0);
    h.castShadow = false;
    g.add(h);
  };
  hole(0.03, 0.007);
  for (let i = 0; i < 6; i++) hole(0.15 + i * 0.034 + (i > 2 ? 0.02 : 0), 0.005);
  g.userData.end = anchor(g, 0.41, 0, 0);
  return g;
}

// A little canvas of a musical note, for the notes that drift up from a fife
let _noteTex = null;
export function noteTexture() {
  if (_noteTex) return _noteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.font = 'bold 54px Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.shadowColor = 'rgba(255,220,120,0.9)';
  x.shadowBlur = 8;
  x.fillText('♪', 32, 34);
  _noteTex = new THREE.CanvasTexture(c);
  _noteTex.colorSpace = THREE.SRGBColorSpace;
  return _noteTex;
}

const _m = new THREE.Matrix4();
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3();
// Orientation that points the sabre's blade along `blade` with its edge leading along `edge`.
export function sabreQuat(blade, edge, out) {
  _by.copy(blade).normalize();
  _bz.copy(edge).addScaledVector(_by, -edge.dot(_by)).normalize().negate();
  _bx.crossVectors(_by, _bz);
  _m.makeBasis(_bx, _by, _bz);
  return out.setFromRotationMatrix(_m);
}

const _a = [0, 0, 0], _b = [0, 0, 0];
const ease = (t) => t * t * (3 - 2 * t);
// Pose of a sabre for a slash `dir` at time `t` since the slash began.
// Writes hand position & blade orientation into `out` ({pos, quat}) given rig constants. Returns the stage.
export function sabrePose(dir, t, rig, out) {
  const W = SWING.windup[dir], S = SWING.strike, R = SWING.recover;
  const arc = SLASH_ARC[dir];
  const pivot = dir <= 1 ? rig.pivotH : rig.pivotV;
  const at = (a, pos, quat) => {
    bladeDir(dir, a, _a);
    bladeDir(dir, a + (arc.a1 > arc.a0 ? 0.05 : -0.05), _b);
    const bl = _v1.set(_a[0], _a[1], _a[2]);
    const ed = _v2.set(_b[0] - _a[0], _b[1] - _a[1], _b[2] - _a[2]);
    pos.copy(pivot).addScaledVector(bl, rig.arm);
    sabreQuat(bl, ed, quat);
  };
  if (t < W) {
    at(arc.a0, _p1, _q1);
    const k = ease(t / W);
    out.pos.copy(rig.idlePos).lerp(_p1, k);
    out.quat.copy(rig.idleQuat).slerp(_q1, k);
    return 'windup';
  }
  if (t < W + S) {
    const k = (t - W) / S;
    at(arc.a0 + (arc.a1 - arc.a0) * (k * (2 - k) * 0.6 + k * 0.4), out.pos, out.quat);
    return 'strike';
  }
  if (t < W + S + R) {
    at(arc.a1, _p1, _q1);
    const k = ease((t - W - S) / R);
    out.pos.copy(_p1).lerp(rig.idlePos, k);
    out.quat.copy(_q1).slerp(rig.idleQuat, k);
    return 'recover';
  }
  out.pos.copy(rig.idlePos);
  out.quat.copy(rig.idleQuat);
  return 'done';
}
export const slashLength = (dir) => SWING.windup[dir] + SWING.strike + SWING.recover;
// Swing angle at time t during the strike (for hit sweeps)
export function strikeAngle(dir, t) {
  const W = SWING.windup[dir], S = SWING.strike;
  const arc = SLASH_ARC[dir];
  const k = Math.min(1, Math.max(0, (t - W) / S));
  return arc.a0 + (arc.a1 - arc.a0) * (k * (2 - k) * 0.6 + k * 0.4);
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _p1 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);

export function makeSabreRig(idlePos, idleBlade, idleEdge, pivotH, pivotV, arm) {
  const idleQuat = sabreQuat(new THREE.Vector3(...idleBlade), new THREE.Vector3(...idleEdge), new THREE.Quaternion());
  return { idlePos: new THREE.Vector3(...idlePos), idleQuat, pivotH: new THREE.Vector3(...pivotH), pivotV: new THREE.Vector3(...pivotV), arm };
}

// ============================================================== reload choreography
// The nine-count drill of a percussion rifle-musket, squeezed into 8 seconds:
//  1 lower the piece, muzzle up  2 open the cartridge box  3 tear the paper with the teeth
//  4 pour the powder  5 seat the Minié ball  6 draw rammer  7 ram home (twice)
//  8 return rammer  9 half-cock, prime with a percussion cap, shoulder and full-cock.
// ============================================================== spellbook
// An open book, spine along Z, pages facing +Y, the top of the page toward -Z.
// The crystal set into the left page glows neon blue at full mana and dulls to grey as it is spent.
const CRYSTAL_FULL = new THREE.Color(0x2ee9ff), CRYSTAL_EMPTY = new THREE.Color(0x7d8288);
// the Warlock's master grimoire: a ruby crystal
const RUBY_FULL = new THREE.Color(0xff2a52);
function parchment(x, w, h) {
  const g = x.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.85);
  g.addColorStop(0, '#f3e8c8');
  g.addColorStop(1, '#cdb88a');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
}
const _leftPageTex = [null, null];
function leftPageTexture(master = false) {
  const k = master ? 1 : 0;
  if (_leftPageTex[k]) return _leftPageTex[k];
  const c = document.createElement('canvas');
  c.width = 256; c.height = 370;
  const x = c.getContext('2d');
  parchment(x, 256, 370);
  const ink = master ? 'rgba(110,20,25,0.6)' : 'rgba(70,40,15,0.55)';
  x.strokeStyle = ink;
  x.lineWidth = 3;
  x.beginPath();
  x.arc(128, 150, 58, 0, Math.PI * 2);
  x.stroke();
  x.lineWidth = 1.5;
  x.beginPath();
  x.arc(128, 150, 70, 0, Math.PI * 2);
  x.stroke();
  // the four glyphs at the compass points around the crystal, faintly, as a reminder
  const faint = master ? 'rgba(110,20,25,0.65)' : 'rgba(70,40,15,0.6)';
  [[0, 128, 52], [1, 128, 248], [2, 226, 150], [3, 30, 150]].forEach(([id, gx, gy]) => drawGlyph(x, id, gx, gy, 34, faint, 2.4));
  if (master) {
    // the fifth glyph, Mend, on the diagonal; a gilt border and a ruled rubric
    drawGlyph(x, 4, 206, 72, 36, 'rgba(170,25,45,0.85)', 2.6);
    x.strokeStyle = 'rgba(190,150,60,0.8)';
    x.lineWidth = 3;
    x.strokeRect(10, 10, 236, 350);
    x.lineWidth = 1;
    x.strokeRect(16, 16, 224, 338);
    x.fillStyle = 'rgba(150,20,30,0.85)';
    x.font = 'italic bold 22px Georgia, serif';
    x.textAlign = 'center';
    x.fillText('Grimoire Magistri', 128, 296);
  }
  x.fillStyle = master ? 'rgba(110,20,25,0.35)' : 'rgba(70,40,15,0.35)';
  for (let i = master ? 2 : 0; i < 6; i++) x.fillRect(36 + (i % 2) * 14, 290 + i * 11, 170 - (i % 3) * 30, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  _leftPageTex[k] = t;
  return t;
}
let _glowTex = null;
export function glowTexture() {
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
export function flameTexture() {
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
export function makeFlameSprite(size = 0.1) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.scale.set(size, size * 2, 1);
  sp.center.set(0.5, 0.2);
  return sp;
}
// A paper packet of powder, tied with twine, with a flame sprite on top (hidden until lit)
export function makePowderPacket(scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(geoBox, lam(0xd9c79a), 0.04, 0.05, 0.034));
  g.add(mesh(geoBox, lam(0x5a3a1c), 0.042, 0.006, 0.036, 0, 0.008, 0));
  g.add(mesh(geoBox, lam(0x5a3a1c), 0.006, 0.052, 0.036, 0, 0, 0));
  g.add(mesh(geoCyl, lam(0x2a2018), 0.006, 0.02, 0.006, 0, 0.034, 0)); // fuse twist
  const flame = makeFlameSprite(0.09);
  flame.position.y = 0.02;
  flame.visible = false;
  g.add(flame);
  g.userData.flame = flame;
  g.scale.setScalar(scale);
  return g;
}
// The fire grenade (Ignis + Stick + Float): an iron shell bound with a glowing arcane band, a brass fuse cap,
// and a flame on the fuse (a faint glimmer until it is cooked, then a fierce sputter)
export function makeFireGrenade(scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(geoSph, std(0x2b2826, 0.75, 0.4), 0.072, 0.072, 0.072));
  g.add(mesh(geoCyl, std(BRASS, 0.8, 0.35), 0.024, 0.016, 0.024, 0, 0.037, 0));
  g.add(mesh(geoCyl, lam(0x2a2018), 0.006, 0.026, 0.006, 0, 0.055, 0));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0045, 6, 20), new THREE.MeshBasicMaterial({ color: 0xff8a30 }));
  band.rotation.x = Math.PI / 2;
  g.add(band);
  const band2 = band.clone();
  band2.rotation.set(0, 0, 0);
  g.add(band2);
  const flame = makeFlameSprite(0.05);
  flame.position.y = 0.075;
  g.add(flame);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
  glow.scale.setScalar(0.2);
  g.add(glow);
  g.userData.flame = flame;
  g.userData.glow = glow;
  g.userData.band = band.material;
  g.scale.setScalar(scale);
  return g;
}
// lit: 0 unlit (a faint glimmer), 1 cooking; k: 0..1 how far along the fuse is
export function animateGrenade(g, lit, k, time) {
  const fl = g.userData.flame, gl = g.userData.glow;
  const f = 0.85 + Math.random() * 0.3;
  if (lit) {
    const s = (0.05 + k * 0.05) * f;
    fl.scale.set(s, s * 2, 1);
    gl.material.opacity = 0.45 + k * 0.4 + Math.random() * 0.15;
    gl.scale.setScalar(0.2 + k * 0.15);
    // the band throbs faster as the fuse burns down
    g.userData.band.color.setHex(Math.sin(time * (8 + k * 30)) > 0 ? 0xffd070 : 0xff5a10);
  } else {
    fl.scale.set(0.02 * f, 0.035 * f, 1);
    gl.material.opacity = 0.22 + Math.sin(time * 3) * 0.06;
    gl.scale.setScalar(0.16);
    g.userData.band.color.setHex(0xff8a30);
  }
}

// Floating Reload (Tempo + Float): the soldier's gun hangs over the left shoulder, tipped muzzle-up in a blue glow,
// while a ghostly rammer works the barrel (or the cylinder turns) and it loads itself.
const floatRodMat = new THREE.MeshBasicMaterial({ color: 0x8fe4ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
export class FloatingGun {
  constructor(scale = 1) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.pivot = new THREE.Group();
    this.group.add(this.pivot);
    this.base = scale;
    this.models = {};
    this.gunId = -1;
    this.gun = null;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x6fd8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    this.glow.scale.setScalar(0.9);
    this.pivot.add(this.glow);
    this.rod = mesh(geoCyl, floatRodMat, 0.014, 0.9, 0.014);
    this.rod.rotation.x = Math.PI / 2;
    this.rod.castShadow = false;
    this.k = 0;
    this.t = Math.random() * 10;
  }
  setGun(id) {
    if (id === this.gunId) return;
    if (this.gun) this.gun.visible = false;
    this.gunId = id;
    if (!this.models[id]) {
      const m = makeGun(id);
      const W = WEAPONS[id];
      // hung by its middle: long guns are shifted so they turn about their centre
      if (W.pistol) m.scale.setScalar(1.6);
      else { m.scale.z = m.userData.zs || 1; m.position.z = 0.55 * m.scale.z; }
      m.traverse((o) => { o.castShadow = false; });
      this.models[id] = m;
      this.pivot.add(m);
    }
    this.gun = this.models[id];
    this.gun.visible = true;
    this.gun.userData.rig.anchors.muzzle.add(this.rod);
    this.rod.visible = !WEAPONS[id].pistol;
  }
  // the muzzle in world space (for sparkles)
  muzzleWorld(out) {
    return this.gun ? this.gun.userData.rig.anchors.muzzle.getWorldPosition(out) : this.group.getWorldPosition(out);
  }
  update(dt, on) {
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 7);
    this.group.visible = this.k > 0.02 && !!this.gun;
    if (!this.group.visible) return;
    this.t += dt;
    const t = this.t, pistol = WEAPONS[this.gunId].pistol;
    this.group.scale.setScalar(this.base * (0.4 + 0.6 * this.k));
    this.pivot.position.y = Math.sin(t * 2.1) * 0.05;
    if (pistol) this.pivot.rotation.set(0.9 + Math.sin(t * 1.4) * 0.1, Math.sin(t * 0.8) * 0.4, 0.5 + Math.sin(t * 1.1) * 0.1);
    else this.pivot.rotation.set(1.2 + Math.sin(t * 1.3) * 0.06, Math.sin(t * 0.7) * 0.35, Math.sin(t * 1.1) * 0.1);
    // the rammer plunges in and out; a revolver's cylinder turns
    if (this.rod.visible) this.rod.position.z = -0.42 + (0.5 + 0.5 * Math.sin(t * 6.5)) * 0.55;
    const cyl = this.gun.userData.rig.cyl;
    if (cyl) cyl.rotation.z += dt * 5;
    this.glow.material.opacity = (0.4 + Math.sin(t * 5) * 0.12) * this.k;
  }
}

// Floating Reload cast by a musician: his fife, drum or horn hangs over the left shoulder in the same blue glow and plays
// itself (a drum's two sticks beat on its head by themselves).
export class FloatingInstrument {
  constructor(scale = 1) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.pivot = new THREE.Group();
    this.group.add(this.pivot);
    this.base = scale;
    this.models = {};
    this.instId = -1;
    this.inst = null;
    this.drum = false;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x6fd8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    this.glow.scale.setScalar(0.9);
    this.pivot.add(this.glow);
    this.sticks = [makeDrumstick(1.4), makeDrumstick(1.4)];
    for (const sk of this.sticks) { sk.visible = false; sk.traverse((o) => { o.castShadow = false; }); this.pivot.add(sk); }
    this.k = 0;
    this.t = Math.random() * 10;
  }
  setInst(id) {
    if (id === this.instId) return;
    if (this.inst) this.inst.visible = false;
    this.instId = id;
    const key = WEAPONS[id] ? WEAPONS[id].key : 'fife';
    if (!this.models[id]) {
      const m = makeInstrument(id);
      m.scale.setScalar(key === 'drum' ? 1.1 : 1.5);
      // the fife is hung by its middle, so it turns about its centre
      if (key === 'fife') m.position.x = -0.3;
      m.traverse((o) => { o.castShadow = false; });
      this.models[id] = m;
      this.pivot.add(m);
    }
    this.inst = this.models[id];
    this.inst.visible = true;
    this.drum = key === 'drum';
    this.key = key;
    for (const sk of this.sticks) sk.visible = this.drum;
  }
  // where the notes come out, in world space
  endWorld(out) {
    return this.inst && this.inst.userData.end ? this.inst.userData.end.getWorldPosition(out) : this.group.getWorldPosition(out);
  }
  update(dt, on) {
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 7);
    this.group.visible = this.k > 0.02 && !!this.inst;
    if (!this.group.visible) return;
    this.t += dt;
    const t = this.t;
    this.group.scale.setScalar(this.base * (0.4 + 0.6 * this.k));
    this.pivot.position.y = Math.sin(t * 2.1) * 0.05;
    if (this.drum) {
      this.pivot.rotation.set(0.35 + Math.sin(t * 1.3) * 0.06, Math.sin(t * 0.7) * 0.3, Math.sin(t * 1.1) * 0.08);
      // the sticks rise and fall on the head in turn
      const ph = t * 9;
      this.sticks.forEach((sk, i) => {
        const up = Math.max(0, Math.sin(ph + i * Math.PI)) * 0.14;
        sk.position.set(i ? -0.09 : 0.09, 0.62 + up, -0.14);
        sk.rotation.set(Math.PI / 2 - 0.3 - up * 1.5, 0, 0);
      });
    } else if (this.key === 'horn') {
      this.pivot.rotation.set(0.1 + Math.sin(t * 1.3) * 0.08, 0.4 + Math.sin(t * 0.7) * 0.3, Math.sin(t * 1.1) * 0.1);
    } else {
      // the fife held level, swaying as though someone were playing it
      this.pivot.rotation.set(Math.sin(t * 1.3) * 0.08, 0.3 + Math.sin(t * 0.7) * 0.25, 0.25 + Math.sin(t * 7) * 0.04);
    }
    this.glow.material.opacity = (0.4 + Math.sin(t * 5) * 0.12) * this.k;
  }
}

// master: the Warlock's grimoire, bound in red with gilt corners, gilded page edges, a ribbon and a ruby crystal
export function makeSpellbook(team = 0, master = false) {
  const g = new THREE.Group();
  const leather = lam(master ? 0x8a1420 : team === 1 ? 0x4a1c1a : 0x22345a), brass = std(BRASS, 0.8, 0.35), pages = lam(0xe6dcc0);
  const gilt = std(0xe8c15a, 0.9, 0.25), FULL = master ? RUBY_FULL : CRYSTAL_FULL;
  const halves = [];
  for (const sx of [-1, 1]) {
    const half = new THREE.Group();
    half.rotation.z = sx * 0.14; // the open spread forms a shallow V
    half.add(mesh(geoBox, leather, master ? 0.172 : 0.165, 0.012, master ? 0.245 : 0.235, sx * (master ? 0.086 : 0.083), 0, 0));
    half.add(mesh(geoBox, pages, 0.152, 0.018, 0.22, sx * 0.08, 0.014, 0));
    if (master) {
      // gilt page edges, broad gold corner pieces and a gold rule round the board
      half.add(mesh(geoBox, gilt, 0.004, 0.017, 0.222, sx * 0.157, 0.014, 0));
      for (const sz of [-1, 1]) {
        half.add(mesh(geoBox, gilt, 0.152, 0.004, 0.004, sx * 0.08, 0.0235, sz * 0.111));
        half.add(mesh(geoBox, gilt, 0.04, 0.016, 0.04, sx * 0.158, 0.001, sz * 0.113));
      }
      half.add(mesh(geoBox, gilt, 0.17, 0.013, 0.006, sx * 0.086, -0.0005, 0.12));
      half.add(mesh(geoBox, gilt, 0.17, 0.013, 0.006, sx * 0.086, -0.0005, -0.12));
    } else for (const sz of [-1, 1]) half.add(mesh(geoBox, brass, 0.02, 0.014, 0.02, sx * 0.158, 0.001, sz * 0.11));
    g.add(half);
    halves.push(half);
  }
  if (master) {
    // a crimson ribbon bookmark trailing from the spine
    const ribbon = mesh(geoBox, lam(0xc81e32), 0.012, 0.002, 0.16, 0.0, 0.026, 0.18);
    ribbon.rotation.x = 0.5;
    g.add(ribbon);
  }
  const spine = mesh(geoCyl, leather, 0.026, 0.235, 0.026, 0, -0.004, 0);
  spine.rotation.x = Math.PI / 2;
  g.add(spine);
  const pageGeo = new THREE.PlaneGeometry(0.145, 0.21);
  pageGeo.rotateX(-Math.PI / 2);
  const left = new THREE.Mesh(pageGeo, new THREE.MeshBasicMaterial({ map: leftPageTexture(master), color: 0xd8d0c0 }));
  left.position.set(-0.08, 0.0235, 0);
  halves[0].add(left);
  // right page: the incantation being inscribed (up to three glyphs)
  const pc = document.createElement('canvas');
  pc.width = 256; pc.height = 370;
  const ptex = new THREE.CanvasTexture(pc);
  ptex.colorSpace = THREE.SRGBColorSpace;
  const right = new THREE.Mesh(pageGeo, new THREE.MeshBasicMaterial({ map: ptex, color: 0xd8d0c0 }));
  right.position.set(0.08, 0.0235, 0);
  halves[1].add(right);
  // the crystal, in a brass setting on the left page
  const setting = mesh(geoCyl, master ? gilt : brass, master ? 0.042 : 0.034, 0.008, master ? 0.042 : 0.034, -0.08, 0.026, -0.018);
  halves[0].add(setting);
  const crystalMat = new THREE.MeshStandardMaterial({ color: FULL.clone(), emissive: FULL.clone(), emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.93 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), crystalMat);
  crystal.scale.set(0.028, 0.05, 0.028);
  crystal.position.set(-0.08, 0.05, -0.018);
  halves[0].add(crystal);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: FULL.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
  glow.scale.setScalar(0.13);
  glow.position.copy(crystal.position);
  halves[0].add(glow);
  const book = {
    crystal, glow, mana: -1, seq: '', master,
    setMana(f) {
      f = Math.max(0, Math.min(1, f));
      if (Math.abs(f - book.mana) < 0.004) return;
      book.mana = f;
      crystalMat.color.copy(CRYSTAL_EMPTY).lerp(FULL, f);
      crystalMat.emissive.copy(crystalMat.color);
      crystalMat.emissiveIntensity = 0.08 + 1.35 * f;
      glow.material.color.copy(crystalMat.color);
      glow.material.opacity = 0.04 + 0.66 * f * f;
    },
    // seq: spell ids inscribed so far
    setGlyphs(seq) {
      const key = seq.join(',');
      if (key === book.seq) return;
      book.seq = key;
      const x = pc.getContext('2d');
      parchment(x, 256, 370);
      x.fillStyle = master ? 'rgba(130,20,30,0.8)' : 'rgba(70,40,15,0.7)';
      x.font = 'italic 26px Georgia, serif';
      x.textAlign = 'center';
      x.fillText('Incantatio', 128, 40);
      for (let i = 0; i < MAX_GLYPHS; i++) {
        const cy = 105 + i * 98;
        x.strokeStyle = master ? 'rgba(160,110,40,0.6)' : 'rgba(70,40,15,0.45)';
        x.lineWidth = 2;
        x.beginPath();
        x.arc(128, cy, 40, 0, Math.PI * 2);
        x.stroke();
        const id = seq[i];
        if (id == null) continue;
        x.save();
        x.shadowColor = SPELLS[id].color;
        x.shadowBlur = 16;
        drawGlyph(x, id, 128, cy, 62, SPELLS[id].color, 5);
        drawGlyph(x, id, 128, cy, 62, 'rgba(60,25,5,0.55)', 2);
        x.restore();
      }
      ptex.needsUpdate = true;
    },
  };
  g.userData.book = book;
  book.setGlyphs([]);
  book.setMana(1);
  return g;
}

// Right-hand choreography of an Ignis cast, shared by the first- and third-person rigs.
// P: {idle, pouch, ignite, hold, back, fwd} hand positions [x,y,z]; spell: {stage: 'light'|'held'|'throw', t}.
// Writes the hand position to `out` and returns what is shown: the packet, its flame (0..1) and the sparks (0..1, or -1).
export const IGNIS_T = { pouch: 0.28, rise: 0.58, light: CASTS.ignis.light, throw: 0.4 };
const _ih = { packet: false, flame: 0, sparks: -1 };
const lerp3 = (a, b, k, out) => out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
export function ignisHand(spell, P, out, time) {
  const t = spell.t, T = IGNIS_T;
  _ih.packet = true; _ih.flame = 0; _ih.sparks = -1;
  if (spell.stage === 'light') {
    if (t < T.pouch) {
      lerp3(P.idle, P.pouch, ease(t / T.pouch), out);
      _ih.packet = t > T.pouch * 0.8;
    } else if (t < T.rise) lerp3(P.pouch, P.ignite, ease((t - T.pouch) / (T.rise - T.pouch)), out);
    else {
      lerp3(P.ignite, P.ignite, 0, out);
      const k = (t - T.rise) / (T.light - T.rise);
      _ih.sparks = Math.min(1, k);
      _ih.flame = Math.max(0, Math.min(1, (k - 0.45) / 0.55));
    }
  } else if (spell.stage === 'held') {
    lerp3(P.hold, P.hold, 0, out);
    out.y += Math.sin(time * 2.2) * 0.006;
    _ih.flame = 1;
  } else {
    // the throw: draw back, fling (the packet leaves at once; the arm follows through)
    _ih.packet = false;
    if (t < 0.08) lerp3(P.hold, P.back, ease(t / 0.08), out);
    else if (t < 0.15) lerp3(P.back, P.fwd, ease((t - 0.08) / 0.07), out);
    else lerp3(P.fwd, P.idle, ease(Math.min(1, (t - 0.15) / (T.throw - 0.15))), out);
  }
  return _ih;
}
// advance a spell's clock; returns the spell (or null when it has finished)
export function tickSpell(spell, dt) {
  if (!spell) return null;
  spell.t += dt;
  if (spell.stage === 'light' && spell.t >= IGNIS_T.light) { spell.stage = 'held'; spell.t = 0; }
  if (spell.stage === 'throw' && spell.t >= IGNIS_T.throw) return null;
  return spell;
}

// ============================================================== hand effects (shared by both rigs)
// A glowing ribbon left behind a moving point (a hand whirring through a Tempo reload, a flourish over the
// book). Lives in `parent`'s space; feed it the point every frame with update().
export class HandTrail {
  constructor(parent, color = 0xffd25a, n = 14, width = 0.03) {
    this.n = n;
    this.width = width;
    this.color = new THREE.Color(color);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 2 * 4), 4));
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    this.pts = [];
    parent.add(this.mesh);
  }
  setColor(c) {
    this.color.set(c);
  }
  // p: the point now (or null when the trail should just fade out)
  update(dt, p, rate = 4) {
    const pts = this.pts;
    if (p) {
      pts.unshift({ x: p.x, y: p.y, z: p.z, life: 1 });
      if (pts.length > this.n) pts.length = this.n;
    }
    for (const q of pts) q.life -= dt * rate;
    while (pts.length && pts[pts.length - 1].life <= 0) pts.pop();
    this.mesh.visible = pts.length > 1;
    if (!this.mesh.visible) return;
    const pos = this.mesh.geometry.attributes.position, col = this.mesh.geometry.attributes.color;
    const c = this.color, w = this.width;
    for (let i = 0; i < this.n; i++) {
      const q = pts[Math.min(i, pts.length - 1)];
      const taper = w * (1 - i / this.n);
      pos.setXYZ(i * 2, q.x, q.y - taper, q.z);
      pos.setXYZ(i * 2 + 1, q.x, q.y + taper, q.z);
      const a = i < pts.length ? Math.max(0, q.life) * (1 - i / this.n) : 0;
      col.setXYZW(i * 2, c.r, c.g, c.b, a * 0.7);
      col.setXYZW(i * 2 + 1, c.r, c.g, c.b, a * 0.7);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
  clear() {
    this.pts.length = 0;
    this.mesh.visible = false;
  }
}

// Sticky (green) hands: a per-hand material and a few blobs of goo.
const STICKY = new THREE.Color(0x6fe04a), SKIN_C = new THREE.Color(SKIN);
const gooMat = new THREE.MeshLambertMaterial({ color: 0x5fd83a, emissive: 0x1f6a10, transparent: true, opacity: 0.9 });
export function addGoo(hand) {
  const g = new THREE.Group();
  for (const [x, y, z, r] of [[0.32, 0.25, -0.2, 0.32], [-0.3, -0.2, -0.3, 0.26], [0.05, -0.42, 0.1, 0.22], [-0.1, 0.38, 0.2, 0.2]]) {
    const b = new THREE.Mesh(geoSph, gooMat);
    b.scale.setScalar(r);
    b.position.set(x, y, z);
    g.add(b);
  }
  g.visible = false;
  hand.add(g);
  return g;
}
// base: the hand's own colour (a corrupted soldier's is ashen), skin by default
export function setSticky(handMat, goos, k, base = null) {
  handMat.color.copy(base || SKIN_C).lerp(STICKY, k);
  handMat.emissive.setRGB(0.05 * k, 0.22 * k, 0.02 * k);
  for (const g of goos) g.visible = k > 0.5;
}

export const RELOAD_TIME = WEAPONS[MUSKET].reload;
export const RELOAD_EVENTS = [
  [0.1, 'lower'], [1.05, 'boxOpen'], [1.32, 'cartridge'], [1.9, 'tear'], [2.4, 'pour'], [3.12, 'ball'],
  [3.42, 'rodDraw'], [3.95, 'rodFlip'], [4.15, 'rodIn'], [4.55, 'ram'], [5.12, 'ram'], [5.28, 'tap'],
  [5.5, 'rodDraw'], [5.95, 'rodFlip'], [6.2, 'rodStow'], [6.62, 'halfCock'], [7.15, 'capPick'],
  [7.47, 'cap'], [7.82, 'fullCock'],
];

function track(keys, t) {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][1], 0];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) return [v0, v1, ease((t - t0) / (t1 - t0 || 1))];
  }
  const v = keys[keys.length - 1][1];
  return [v, v, 0];
}
const lerpArr = (a, b, k, out) => {
  for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
};

const PI = Math.PI;
const ROD = {
  stow: [0, 0.03, -0.66, 0], out: [0, 0.035, -1.68, 0], flip: [0, 0.16, -1.72, PI / 2], enter: [0, 0.07, -1.7, PI],
  ram1: [0, 0.07, -0.97, PI], lift: [0, 0.07, -1.22, PI], home: [0, 0.07, -0.74, PI], tap: [0, 0.07, -0.8, PI],
  exit: [0, 0.07, -1.72, PI], flip2: [0, 0.16, -1.72, PI / 2], restow: [0, 0.035, -1.66, 0],
};
const ROD_KEYS = [
  [3.32, ROD.stow], [3.78, ROD.out], [3.95, ROD.flip], [4.12, ROD.enter], [4.55, ROD.ram1], [4.78, ROD.lift],
  [5.12, ROD.home], [5.22, ROD.tap], [5.3, ROD.home], [5.72, ROD.exit], [5.92, ROD.flip2], [6.08, ROD.restow], [6.32, ROD.stow],
];
const HAMMER_KEYS = [[0, HAMMER.rest], [6.52, HAMMER.rest], [6.66, HAMMER.half], [7.72, HAMMER.half], [7.84, HAMMER.full]];
const HAND_R_KEYS = [
  [0, 'grip'], [0.55, 'grip'], [1.0, 'cbox'], [1.35, 'cbox'], [1.75, 'mouth'], [2.05, 'mouth'], [2.35, 'pour'], [2.85, 'pour'],
  [3.02, 'muzzle'], [3.2, 'muzzle'], [3.34, 'rodTip'], [3.78, 'rodTip'], [3.88, 'rodMid'], [4.02, 'rodMid'], [4.12, 'rodEnd'],
  [5.72, 'rodEnd'], [5.82, 'rodMid'], [5.95, 'rodMid'], [6.05, 'rodTip'], [6.32, 'rodTip'], [6.5, 'hammer'], [6.7, 'hammer'],
  [6.98, 'cpouch'], [7.16, 'cpouch'], [7.4, 'nipple'], [7.52, 'nipple'], [7.7, 'hammer'], [7.85, 'hammer'], [8.0, 'grip'],
];
const HAND_L_KEYS = [[0, 'fore'], [0.7, 'barrelHold'], [6.3, 'barrelHold'], [6.72, 'fore'], [8, 'fore']];

// Pistol reload, as fractions of its reload time: half-cock, then charge each chamber or barrel
// (powder, ball, ram), cap the nipples, and cock.
function pistolEvents(n) {
  const ev = [[0.04, 'halfCock'], [0.1, 'lower']];
  const step = 0.6 / n;
  for (let i = 0; i < n; i++) ev.push([0.17 + i * step, 'ball'], [0.17 + i * step + step * 0.4, 'ram']);
  ev.push([0.8, 'capPick'], [0.84, 'cap'], [0.92, 'fullCock']);
  return ev;
}
// How long a reload of `n` rounds takes (a perRound gun loads only what is missing).
export function reloadDuration(gun, n) {
  const W = WEAPONS[gun];
  return W.perRound ? roundTime(W) * Math.max(1, Math.min(W.cap, n ?? W.cap)) : W.reload;
}
const _evCache = new Map();
// Reload sound cues for a gun loading `n` rounds, in seconds. Long guns play the musket drill at their own pace.
export function reloadEvents(gun, n) {
  const W = WEAPONS[gun];
  const rounds = W.perRound ? Math.max(1, Math.min(W.cap, n ?? W.cap)) : W.cap;
  const key = gun * 100 + rounds;
  if (!_evCache.has(key)) {
    const T = reloadDuration(gun, rounds);
    if (W.drillEach) {
      // the whole drill for every barrel in turn
      const rt = T / rounds, ev = [];
      for (let i = 0; i < rounds; i++) for (const [t, nm] of RELOAD_EVENTS) ev.push([i * rt + (t * rt) / RELOAD_TIME, nm]);
      _evCache.set(key, ev);
    } else if (W.bolt) _evCache.set(key, XB_EVENTS.map(([t, nm]) => [(t * T) / RELOAD_TIME, nm]));
    else _evCache.set(key, W.pistol ? pistolEvents(rounds).map(([k, nm]) => [k * T, nm]) : RELOAD_EVENTS.map(([t, nm]) => [(t * T) / RELOAD_TIME, nm]));
  }
  return _evCache.get(key);
}
// The point (0..RELOAD_TIME) the musket drill has reached `t` seconds into a reload of `rounds` taking `T` seconds:
// the drill is played once over the whole reload, or (a volley gun) once for every barrel.
export function drillTime(gun, t, T, rounds) {
  const W = WEAPONS[gun];
  if (W && W.drillEach && rounds > 0) {
    const rt = T / rounds;
    return ((t % rt) / rt) * RELOAD_TIME;
  }
  return (t * RELOAD_TIME) / T;
}
// Revolver reload: how far the gun is tipped up to load (0..1) and the cylinder's turn, for progress k (0..1).
export function revolverReload(k) {
  const c = (x) => Math.max(0, Math.min(1, x));
  const blend = ease(c(k / 0.12)) * (1 - ease(c((k - 0.86) / 0.14)));
  const ch = c((k - 0.15) / 0.62) * 6;
  return { blend, spin: (Math.floor(ch) + ease(ch % 1)) * (PI / 3) };
}

// ---- the crossbow's reload, on the same 0..RELOAD_TIME clock as the musket drill (played at the crossbow's own pace):
// tip it muzzle down with a foot in the stirrup, take the cord in both hands and haul it back until the nut catches it,
// raise and cant it, then take three bolts one by one from the quiver at the hip and drop them into the box.
const XB = { lower: 0.6, grab: 1.0, drawEnd: 2.8, raise: 3.5, feed: 1.25, feedN: 3, done: 7.25 };
const XB_EVENTS = [
  [0.1, 'lower'], [0.55, 'stirrup'], [1.0, 'cordTake'], [1.15, 'span'], [1.75, 'span'], [2.35, 'span'], [2.8, 'nut'],
  ...Array.from({ length: XB.feedN }, (_, i) => [[XB.raise + i * XB.feed + 0.45, 'quiver'], [XB.raise + i * XB.feed + 1.0, 'boltIn']]).flat(),
  [7.45, 'boltIn'], [7.85, 'lower'],
];
const XB_HAND_R = [[0, 'grip'], [XB.lower, 'grip'], [XB.grab, 'cordR'], [XB.drawEnd, 'cordR'], [XB.drawEnd + 0.15, 'cordR'], [XB.raise, 'grip'],
  ...Array.from({ length: XB.feedN }, (_, i) => { const t0 = XB.raise + i * XB.feed; return [[t0 + 0.4, 'cbox'], [t0 + 0.55, 'cbox'], [t0 + 0.95, 'box'], [t0 + 1.05, 'box']]; }).flat(),
  [XB.done + 0.4, 'grip'], [RELOAD_TIME, 'grip']];
const XB_HAND_L = [[0, 'fore'], [XB.lower, 'fore'], [XB.grab, 'cordL'], [XB.drawEnd, 'cordL'], [XB.drawEnd + 0.15, 'cordL'], [XB.raise, 'fore'], [RELOAD_TIME, 'fore']];
class CrossbowAnimator {
  constructor(bow, space, poses, fixed) {
    this.musket = bow;
    this.rig = bow.userData.rig;
    this.space = space;
    this.fixed = {};
    for (const k in fixed) this.fixed[k] = new THREE.Vector3(...fixed[k]);
    const R = poses.READY;
    // muzzle down, the stirrup to the ground; then raised and canted to see into the box
    const SPAN = { p: [R.p[0] - 0.14, R.p[1] + 0.06, R.p[2] - 0.2], r: [-0.95, 0.05, 0] };
    const FEED = { p: [R.p[0] - 0.09, R.p[1] - 0.05, R.p[2] + 0.03], r: [0.28, 0.32, 0.6] };
    this.keys = [[0, R], [XB.lower, SPAN], [XB.drawEnd, SPAN], [XB.raise, FEED], [XB.done, FEED], [RELOAD_TIME, R]];
    // the bolt in the right hand, on its way from the quiver to the box
    this.handBolt = makeBolt(1.25 * bow.scale.x);
    this.handBolt.visible = false;
    this.handBolt.traverse((o) => { o.castShadow = false; });
    space.add(this.handBolt);
    this._p = [0, 0, 0];
    this._r = [0, 0, 0];
    this._pa = new THREE.Vector3();
    this._pb = new THREE.Vector3();
  }
  point(name, out) { return ReloadAnimator.prototype.point.call(this, name, out); }
  hand(keys, t, out) { return ReloadAnimator.prototype.hand.call(this, keys, t, out); }
  apply(t, outR, outL) {
    const m = this.musket, ud = m.userData;
    let [a, b, k] = track(this.keys, t);
    lerpArr(a.p, b.p, k, this._p);
    lerpArr(a.r, b.r, k, this._r);
    // hauling on the cord: the bow jerks down against the foot in the stirrup with every heave
    const drawK = clamp01((t - XB.grab - 0.1) / (XB.drawEnd - XB.grab - 0.1));
    if (drawK > 0 && drawK < 1) this._p[1] -= Math.abs(Math.sin(drawK * PI * 3)) * 0.02;
    m.position.set(...this._p);
    m.rotation.set(...this._r);
    // the cord: slack until it is taken, drawn back in three heaves (it sticks between them), caught on the nut
    ud.setSpan(t < XB.grab ? 0 : t >= XB.drawEnd ? 1 : ease(drawK) * 0.85 + drawK * 0.15);
    // the bolts go into the box one by one; the last drops into the groove
    const fed = t < XB.raise ? 0 : Math.min(XB.feedN, Math.floor((t - XB.raise - 1.0) / XB.feed) + 1);
    // (the box holds all but the one in the groove)
    ud.setMag(Math.max(0, fed - (t >= XB.done ? 1 : 0)));
    ud.setLoaded(t >= XB.done + 0.2);
    this.rig.hammer.rotation.x = HAMMER.rest;
    this.rig.cap.visible = false;
    this.hand(XB_HAND_R, t, outR);
    this.hand(XB_HAND_L, t, outL);
    // a bolt in the hand from the quiver to the box
    const ft = t - XB.raise, i = Math.floor(ft / XB.feed), ph = ft - i * XB.feed;
    const holding = ft >= 0 && i < XB.feedN && ph >= 0.5 && ph < 1.0;
    this.handBolt.visible = holding;
    if (holding) {
      this.handBolt.position.copy(outR).add(this._pa.set(0, 0.03, -0.02).multiplyScalar(m.scale.x / 0.62));
      this.handBolt.rotation.set(-0.9 + (ph - 0.5) * 1.2, PI + this._r[1], 0);
    }
  }
  rest(loaded) {
    const ud = this.musket.userData;
    ud.setSpan(loaded ? 1 : 0);
    ud.setLoaded(loaded);
    if (!loaded) ud.setMag(0);
    this.handBolt.visible = false;
    this.rig.hammer.rotation.x = HAMMER.rest;
    this.rig.cap.visible = false;
  }
}
// the reload animator for a long gun's model (the crossbow has its own)
export function makeReloadAnimator(model, space, poses, fixed) {
  return model.userData.crossbow ? new CrossbowAnimator(model, space, poses, fixed) : new ReloadAnimator(model, space, poses, fixed);
}

// poses: {READY, LOAD, LOAD2, PRIME} each {p:[x,y,z], r:[x,y,z]} in the space that holds the musket
// fixed: named points (cbox, mouth, cpouch) in the same space
export class ReloadAnimator {
  constructor(musket, space, poses, fixed) {
    this.musket = musket;
    this.rig = musket.userData.rig;
    this.space = space;
    this.poses = poses;
    this.fixed = {};
    for (const k in fixed) this.fixed[k] = new THREE.Vector3(...fixed[k]);
    this.musketKeys = [
      [0, poses.READY], [0.75, poses.LOAD], [4.15, poses.LOAD], [4.45, poses.LOAD2], [5.3, poses.LOAD2], [5.65, poses.LOAD],
      [6.28, poses.LOAD], [6.68, poses.PRIME], [7.6, poses.PRIME], [8.0, poses.READY],
    ];
    this._p = [0, 0, 0];
    this._r = [0, 0, 0];
    this._rod = [0, 0, 0, 0];
    this._pa = new THREE.Vector3();
    this._pb = new THREE.Vector3();
  }
  point(name, out) {
    if (this.fixed[name]) return out.copy(this.fixed[name]);
    const a = this.rig.anchors[name];
    out.copy(a.position);
    let o = a.parent;
    while (o && o !== this.space) {
      o.updateMatrix();
      out.applyMatrix4(o.matrix);
      o = o.parent;
    }
    return out;
  }
  hand(keys, t, out) {
    const [a, b, k] = track(keys, t);
    this.point(a, this._pa);
    if (a === b) return out.copy(this._pa);
    this.point(b, this._pb);
    return out.copy(this._pa).lerp(this._pb, k);
  }
  // Pose everything for time t (0..8). Writes the hand targets into outR/outL.
  apply(t, outR, outL) {
    const m = this.musket, rig = this.rig;
    let [a, b, k] = track(this.musketKeys, t);
    lerpArr(a.p, b.p, k, this._p);
    lerpArr(a.r, b.r, k, this._r);
    // ramming jostles the piece
    if (t > 4.4 && t < 5.35) this._p[1] += Math.sin((t - 4.4) * 20) * 0.006;
    m.position.set(...this._p);
    m.rotation.set(...this._r);
    [a, b, k] = track(ROD_KEYS, t);
    lerpArr(a, b, k, this._rod);
    rig.ramrod.position.set(this._rod[0], this._rod[1], this._rod[2]);
    rig.ramrod.rotation.set(this._rod[3], 0, 0);
    [a, b, k] = track(HAMMER_KEYS, t);
    rig.hammer.rotation.x = a + (b - a) * k;
    rig.cap.visible = t >= 7.47;
    this.hand(HAND_R_KEYS, t, outR);
    this.hand(HAND_L_KEYS, t, outL);
  }
  // Steady-state (not reloading)
  rest(loaded) {
    const rig = this.rig;
    rig.ramrod.position.set(RAMROD_STOW.x, RAMROD_STOW.y, RAMROD_STOW.z);
    rig.ramrod.rotation.set(0, 0, 0);
    rig.hammer.rotation.x = loaded ? HAMMER.full : HAMMER.rest;
    rig.cap.visible = loaded;
  }
}

// ============================================================== first-person rig
const FP_POSES = {
  READY: { p: [0.19, -0.25, -0.46], r: [0.04, 0.05, 0] },
  LOAD: { p: [0.0, -0.74, -0.42], r: [1.5, 0.02, -0.06] },
  LOAD2: { p: [0.0, -0.79, -0.4], r: [1.55, 0.02, -0.06] },
  PRIME: { p: [0.1, -0.38, -0.4], r: [0.42, 0.4, 0.95] },
};
const FP_ADS = { p: [0, -0.0605, -0.34], r: [0, 0, 0] };
const FP_FIXED = { cbox: [0.34, -0.78, -0.08], mouth: [0.03, -0.17, -0.2], cpouch: [0.24, -0.64, -0.26] };
const REV_FP = {
  READY: { p: [0.17, -0.2, -0.42], r: [0.02, 0.05, 0] },
  ADS: { p: [0, -0.061, -0.36], r: [0, 0, 0] },
  LOAD: { p: [0.05, -0.22, -0.34], r: [0.6, 0.55, 0.95] },
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const FP_BOOK = { p: [-0.13, -0.3, -0.5], r: [1.0, 0.28, 0.1] };
const FP_IGNIS = {
  idle: [0.2, -0.3, -0.48], pouch: [0.3, -0.62, -0.3], ignite: [0.0, -0.16, -0.5],
  hold: [0.2, -0.17, -0.5], back: [0.25, -0.1, -0.33], fwd: [0.14, -0.1, -0.78],
};
// a fingertip tracing each flick across the page: right-to-left etc. (dir = spell id); then the diagonal glyphs:
// Mend (diagonally up), Hide (diagonally down), Charge (diagonally up)
const TRACE = [[0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7], [0.7, -0.7], [0.7, 0.7]];

export class FirstPersonRig {
  constructor(team = 0) {
    this.group = new THREE.Group();
    const handMat = (this.handMat = new THREE.MeshLambertMaterial({ color: SKIN }));
    this.handR = mesh(geoSph, handMat, 0.095, 0.095, 0.095, 0.24, -0.27, -0.5);
    this.handL = mesh(geoSph, handMat, 0.095, 0.095, 0.095, 0.08, -0.22, -0.85);
    this.goos = [addGoo(this.handR), addGoo(this.handL)];
    this.sabre = makeSabre();
    this.sabre.scale.setScalar(0.74);
    this.sabre.visible = false;
    this.group.add(this.handR, this.handL, this.sabre);
    // the newer classes' kit: an engineer's axe (in slot 1) and hammer (slot 2), a musician's fife (slot 1)
    this.axe = this.fellAxe = makeAxe();
    this.axe.scale.setScalar(0.74);
    // the hand axe some classes carry in slot 2 instead of the sabre: it takes the felling axe's place (see setKit)
    this.handAxe = makeHandAxe();
    this.handAxe.scale.setScalar(0.85);
    this.hammerTool = makeBuildHammer();
    this.hammerTool.scale.setScalar(0.85);
    this.fife = makeFife();
    this.fife.scale.setScalar(0.9);
    for (const m of [this.axe, this.handAxe, this.hammerTool, this.fife]) { m.visible = false; this.group.add(m); }
    // a musician's other instruments (made as they are first carried; `fife` is whichever is carried) and drumsticks
    this.instruments = { [FIFE_W]: this.fife };
    this.instId = FIFE_W;
    this.instKey = 'fife';
    this.sticks = [makeDrumstick(0.9), makeDrumstick(0.9)];
    for (const st of this.sticks) { st.visible = false; st.traverse((o) => { o.castShadow = false; }); this.group.add(st); }
    this.tripodK = 0;
    // the field guns: a common swab picked up by a gun (slot 4), an artilleryman's own (his slot 1), a round shot (slot 5)
    this.swab = makeSwab(false);
    this.swabFancy = makeSwab(true);
    this.ballTool = makeRoundShot(0.6);
    for (const m of [this.swab, this.swabFancy]) m.scale.setScalar(0.42);
    for (const m of [this.swab, this.swabFancy, this.ballTool]) { m.visible = false; m.traverse((o) => { o.castShadow = false; }); this.group.add(m); }
    this.workT = 0;
    // what each slot holds for this soldier's class (see kitOf); hammer blows; the fife raised to the lips (0..1)
    this.kit = { slot1: 'gun', slot2: 'sabre', grimoire: false };
    this.strikeT = 0;
    this.fifeK = 0;
    // a fife nearby quickens the reload
    this.reloadRate = 1;
    this.team = team;
    // one model (and, for long guns, one reload animator) per class firearm
    this.guns = {};
    for (const id of FIREARMS) this.guns[id] = makeGun(id);
    this.anims = {};
    for (const k in this.guns) {
      const id = +k, m = this.guns[id];
      if (WEAPONS[id].pistol) m.scale.setScalar(0.8);
      else {
        m.scale.set(0.62, 0.62, 0.62 * (m.userData.zs || 1));
        this.anims[id] = makeReloadAnimator(m, this.group, FP_POSES, FP_FIXED);
      }
      m.visible = false;
      this.group.add(m);
    }
    // `musket` is whichever firearm is in use
    this.gunId = MUSKET;
    this.musket = this.guns[MUSKET];
    this.reload = this.anims[MUSKET];
    this.cap = 1;
    this.ammo = 1;
    this.reloadTime = RELOAD_TIME;
    this.reloadRounds = 1;
    this.slashRate = 1;
    this.sabreRig = makeSabreRig([0.25, -0.25, -0.42], [-0.25, 0.8, -0.55], [0.6, -0.3, -0.75], [0.1, -0.15, -0.05], [0.14, -0.12, -0.1], 0.36);
    this.sabrePose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    // the forgehammer: how far it is wound up (0..1, set by main), held up to parry; and the poses eased toward them
    this.wind = 0; this.parry = false; this.windK = 0; this.parryK = 0; this.slashK = 0;
    this._fq = new THREE.Quaternion(); this._fx = new THREE.Vector3();
    // the newer blades (made as they are first carried), the pikes' thrust, the boarding axe's grip, the knife's bash
    this.melees = {};
    this.meleeFlames = {};
    this.thrustRig = makeThrustRig([0.2, -0.3, -0.2], [-0.07, 0.07, -1], [0, 1, 0], 0.12, 0.42);
    // a gun with its bayonet fixed: held at the hip like the pikes (lock and sights upward), or levelled along the
    // line of sight (right click) so the point drives at the crosshair
    this.fixRig = makeThrustRig([0.19, -0.27, -0.28], [-0.06, 0.06, -1], [0, -1, 0], 0.12, 0.4);
    this.levelRig = makeThrustRig([0.05, -0.15, -0.2], [-0.04, 0.13, -1], [0, -1, 0], 0.1, 0.42);
    this.levelK = 0;
    this._lp = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    // a doppel's bottom barrel plugged
    this.plug = false;
    this.alt = false;
    this.jabT = 0;

    // reload props
    const paper = lam(PAPER);
    this.cart = new THREE.Group();
    this.cart.add(mesh(geoCyl, paper, 0.022, 0.07, 0.022, 0, 0, 0));
    this.cart.add(mesh(geoSph, lam(LEAD), 0.021, 0.026, 0.021, 0, -0.03, 0)); // ball end
    this.cartTop = mesh(geoCyl, paper, 0.02, 0.018, 0.02, 0, 0.042, 0); // the bit that gets bitten off
    this.cart.add(this.cartTop);
    this.capHand = mesh(geoCyl, std(COPPER, 0.8, 0.35), 0.011, 0.009, 0.011);
    this.bit = mesh(geoBox, paper, 0.016, 0.004, 0.014);
    this.grains = [];
    const grainMat = lam(0x161412);
    for (let i = 0; i < 12; i++) {
      const gr = mesh(geoBox, grainMat, 0.004, 0.004, 0.004);
      this.grains.push(gr);
      this.group.add(gr);
    }
    this.group.add(this.cart, this.capHand, this.bit);

    // muzzle flash
    const flashMat = new THREE.SpriteMaterial({ map: flashTexture(), color: 0xffd090, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flash = new THREE.Sprite(flashMat);
    this.flash.scale.setScalar(0.5);
    this.flash.visible = false;
    this.musket.userData.rig.anchors.muzzle.add(this.flash);

    // slash trail: a ribbon between the mid-blade and the tip over the last few frames
    this.trailN = 14;
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.trailN * 2 * 3), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.trailN * 2 * 4), 4));
    const idx = [];
    for (let i = 0; i < this.trailN - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    tg.setIndex(idx);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.trail.frustumCulled = false;
    this.trail.visible = false;
    this.trailPts = [];
    this.group.add(this.trail);

    // the spellbook (left hand) and the Ignis packet (right hand)
    this.book = makeSpellbook(team);
    this.book.scale.setScalar(0.82);
    this.book.visible = false;
    this.bookApi = this.book.userData.book;
    this.stdBook = this.book;
    this.masterBook = null;
    this.packet = makePowderPacket(0.9);
    this.packet.visible = false;
    this.sparks = [];
    for (let i = 0; i < 7; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x6ff4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.setScalar(0.025);
      sp.visible = false;
      this.sparks.push(sp);
      this.group.add(sp);
    }
    this.grenadeMesh = makeFireGrenade(0.95);
    this.grenadeMesh.visible = false;
    this.group.add(this.book, this.packet, this.grenadeMesh);
    this.spell = null;
    // the fire grenade in hand: null, or {lit, k} (k: how far the fuse has burned)
    this.grenade = null;
    // the newer spells: what is in the casting hand (a crackling hand, bandages, red powder, a tonic), the comrade
    // being tended (with bandages or red powder), and Anger's flames along the blade
    this.charms = {};
    for (const k of CHARM_KINDS) {
      const m = makeCharm(k, 0.9);
      m.visible = false;
      this.charms[k] = m;
      this.group.add(m);
    }
    this.charm = null;
    this.tendKind = null;
    // Duplicate: a mirror copy of the piece in the right hand, held in the left
    this.dual = new DualCopy(this.group);
    this.dualOn = false;
    this.rage = false;
    this.sabreFlames = addBladeFlames(this.sabre, false, 0.06);
    this.axeFlames = this.fellFlames = addBladeFlames(this.axe, true, 0.07);
    this.handFlames2 = addBladeFlames(this.handAxe, true, 0.05);
    this.trace = null;
    this.bookRaise = 0;

    // Tempo: golden trails and after-images of the hands whirring through the reload
    this.trailR = new HandTrail(this.group, 0xffd25a, 12, 0.022);
    this.trailL = new HandTrail(this.group, 0xffd25a, 12, 0.022);
    this.ghosts = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.32 - i * 0.09, depthWrite: false, blending: THREE.AdditiveBlending });
      const gr = mesh(geoSph, m, 0.095, 0.095, 0.095), gl = mesh(geoSph, m, 0.095, 0.095, 0.095);
      gr.visible = gl.visible = false;
      this.group.add(gr, gl);
      this.ghosts.push([gr, gl]);
    }
    this.hist = [];
    this.tempo = false;
    this.reloadTo = 1;
    // a cast's flourish over the book, and whole-body actions that take the hands (wiping off fire, laying a trap...)
    this.flourish = null;
    this.action = null;
    this.cling = 0;
    this.sticky = 0;
    this.hot = false;
    // hotshot: an ember glow at the muzzle while hot rounds are loaded
    this.hotGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff7a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    this.hotGlow.scale.setScalar(0.12);
    this.hotGlow.visible = false;
    this.musket.userData.rig.anchors.muzzle.add(this.hotGlow);
    // little flames on the hands while wiping fire off
    this.handFlames = [makeFlameSprite(0.06), makeFlameSprite(0.05), makeFlameSprite(0.05)];
    for (const f of this.handFlames) { f.visible = false; this.group.add(f); }
    // a glow under the palms while laying a flame trap
    this.trapGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.trapGlow.scale.setScalar(0.4);
    this.trapGlow.visible = false;
    this.group.add(this.trapGlow);
    // the Other slot: the item models (made as they are first carried), the one carried (`itemKey`), whether any are
    // left this life, a throw or splash (seconds left), the spyglass raised to the eye (0..1), the standard's flag
    // (how much is left), and the advanced spell technique's gold light on the grimoire
    this.items = {};
    this.itemKey = '';
    this.itemLeft = true;
    this.itemThrowT = 0;
    this.glassK = 0;
    this.flagK = 1;
    this.tome = false;
    this.gild = null;
    this.drinkItem = '';

    this.group.traverse((o) => { o.castShadow = false; });
    this.t = 0;
    this.armed = true;
    this.weapon = MUSKET;
    this.reloadT = -1;
    this.onEvent = null;
    this.kick = 0;
    this.flashT = 0;
    this.slash = null;
    this.ads = 0;
    this.switchT = 0;
    this.bitV = new THREE.Vector3();
    this._r = new THREE.Vector3();
    this._l = new THREE.Vector3();
    this._p = [0, 0, 0];
    this._rot = [0, 0, 0];
  }
  setArmed(v) {
    this.armed = v;
  }
  // the class's kit: {slot1, slot2, grimoire}. A Warlock reads from the red master grimoire.
  // the Juggernaut's gauntlets over the hands
  setGauntlets(on) {
    if (on && !this.gauntlets) {
      const steel = std(0xb0b6be, 0.88, 0.3), dark = std(0x50555e, 0.8, 0.42);
      this.gauntlets = [this.handR, this.handL].map((h) => {
        const g = new THREE.Group();
        g.add(mesh(geoSph, steel, 1.18, 1.06, 1.22), mesh(geoBox, dark, 0.95, 0.32, 1.02, 0, -0.32, 0.1));
        h.add(g);
        return g;
      });
    }
    if (this.gauntlets) for (const g of this.gauntlets) g.visible = !!on;
  }
  setKit(kit) {
    this.kit = { ...kit };
    this.hammerTool.userData.setTrowel(!!kit.trowel);
    // a musician's instrument: the fife, or a drum, bugle or horn in its place
    const inst = kit.inst >= 0 ? kit.inst : FIFE_W;
    if (inst !== this.instId) {
      this.fife.visible = false;
      if (!this.instruments[inst]) {
        const m = makeInstrument(inst);
        m.scale.setScalar(0.9);
        m.visible = false;
        m.traverse((o) => { o.castShadow = false; });
        this.group.add(m);
        this.instruments[inst] = m;
      }
      this.fife = this.instruments[inst];
      this.instId = inst;
      this.instKey = WEAPONS[inst].key;
    }
    // a hand axe in slot 2 is drawn in the felling axe's place
    const axe = kit.hatchet ? this.handAxe : this.fellAxe;
    if (axe !== this.axe) {
      this.axe.visible = false;
      setBladeFlames(this.axeFlames, false, 0.07);
      this.axe = axe;
      this.axeFlames = kit.hatchet ? this.handFlames2 : this.fellFlames;
    }
    if (kit.grimoire && !this.masterBook) {
      this.masterBook = makeSpellbook(this.team, true);
      this.masterBook.scale.setScalar(0.82);
      this.masterBook.visible = false;
      this.masterBook.traverse((o) => { o.castShadow = false; });
      this.group.add(this.masterBook);
    }
    const want = kit.grimoire ? this.masterBook : this.stdBook;
    if (want !== this.book) {
      this.book.visible = false;
      this.book = want;
      this.bookApi = want.userData.book;
    }
  }
  // a blow of the hammer
  strike() {
    this.strikeT = 0.3;
  }
  hideCharms() {
    for (const k in this.charms) this.charms[k].visible = false;
  }
  // a held thing (charm kind) at the right hand, at (x, y, z), turning gently
  showCharm(kind, x, y, z) {
    const m = this.charms[kind];
    if (!m) return null;
    m.visible = true;
    m.position.set(x, y, z);
    animateCharm(m, this.t2 || 0);
    return m;
  }
  hideTools() {
    this.axe.visible = this.hammerTool.visible = this.fife.visible = false;
    for (const st of this.sticks) st.visible = false;
    for (const k in this.melees) this.melees[k].visible = false;
    this.swab.visible = this.swabFancy.visible = this.ballTool.visible = false;
    for (const k in this.items) this.items[k].visible = false;
  }
  // the Other slot's item model for key (made the first time it is wanted)
  itemModel(key) {
    if (!key) return null;
    if (!this.items[key]) {
      const m = makeItemModel(key, this.team);
      m.scale.setScalar(key === 'standard' ? 0.75 : 0.95);
      m.visible = false;
      this.group.add(m);
      this.items[key] = m;
    }
    return this.items[key];
  }
  // the item carried in the Other slot (its key, or ''), and the advanced spell technique read (gold on the grimoire)
  setItem(key, tome = false) {
    if (key !== this.itemKey) {
      for (const k in this.items) this.items[k].visible = false;
      this.itemKey = key;
    }
    this.tome = !!tome;
    if (this.tome && !this.gild && this.masterBook) {
      this.gild = makeGild();
      this.masterBook.add(this.gild);
    }
  }
  // a tar bottle thrown, or a canteen's water flung over a comrade
  throwItem() {
    this.itemThrowT = 0.45;
  }
  get loaded() {
    return this.ammo > 0;
  }
  set loaded(v) {
    this.ammo = v ? this.cap : 0;
  }
  setWeapon(w) {
    if (w === this.weapon) return;
    this.cancelReload();
    this.weapon = w;
    this.slash = null;
    this.spell = null;
    this.flourish = null;
    this.switchT = 0.35;
  }
  // ---- spellbook
  startIgnite() {
    this.spell = { stage: 'light', t: 0 };
  }
  throwFlame() {
    this.spell = { stage: 'throw', t: 0 };
  }
  douse() {
    if (this.spell && this.spell.stage !== 'throw') this.spell = null;
  }
  // a lit packet is in hand, ready to throw
  get flameReady() {
    return !!this.spell && this.spell.stage === 'held';
  }
  get flameLit() {
    return !!this.spell && this.packet.visible && this.packet.userData.flame.visible;
  }
  flameWorld(out) {
    return this.packet.userData.flame.getWorldPosition(out);
  }
  traceGlyph(id) {
    this.trace = { id, t: 0 };
  }
  // stopping a reload part-way: a perRound gun keeps the rounds already loaded
  cancelReload() {
    if (this.reloadT < 0) return 0;
    const W = WEAPONS[this.gunId];
    let n = 0;
    if (W.perRound) {
      n = Math.min(this.reloadRounds, Math.floor(this.reloadT / (this.reloadTime / Math.max(1, this.reloadRounds))));
      this.ammo = Math.min(this.cap, this.ammo + n);
    }
    this.reloadT = -1;
    this.tempo = false;
    return n;
  }
  // a doppel's plug bayonet pushed into (or pulled from) the bottom barrel: only the top barrel loads and fires
  // the revolver stock clipped on (Q)
  setStock(v) {
    this.stockOn = !!v;
    attachStock(this.musket, this.stockOn, this.gunId);
  }
  setPlug(v) {
    v = !!v && !!WEAPONS[this.gunId].plug;
    if (v === this.plug) return;
    this.cancelReload();
    this.plug = v;
    setPlug(this.musket, v);
    this.cap = v ? 1 : WEAPONS[this.gunId].cap;
    this.ammo = Math.min(this.ammo, this.cap);
    this.switchT = 0.3;
  }
  // swap the class firearm (comes issued fully loaded)
  setGun(id) {
    if (id === this.gunId) return;
    if (this.plug) { this.plug = false; setPlug(this.musket, false); }
    attachStock(this.musket, false, this.gunId);
    this.musket.visible = false;
    this.gunId = id;
    this.musket = this.guns[id];
    if (this.stockOn) attachStock(this.musket, true, id);
    this.reload = this.anims[id] || null;
    const W = WEAPONS[id];
    this.cap = W.cap;
    this.ammo = W.cap;
    this.reloadTime = W.reload;
    this.reloadT = -1;
    this.musket.userData.rig.anchors.muzzle.add(this.flash);
    this.musket.userData.rig.anchors.muzzle.add(this.hotGlow);
    this.flash.scale.setScalar(W.pistol ? (W.pellets ? 0.45 : 0.3) : W.pellets ? 0.85 : 0.5);
    if (this.weapon === MUSKET) this.switchT = 0.35;
  }
  // o: {n: rounds the powder pays for, dur: seconds (Tempo makes it 2), tempo}
  startReload(o = {}) {
    if (this.reloadT >= 0) return;
    const W = WEAPONS[this.gunId];
    this.reloadRounds = o.n ?? (W.perRound ? this.cap - this.ammo : this.cap);
    this.reloadTo = Math.min(this.cap, this.ammo + this.reloadRounds);
    this.reloadTime = o.dur ?? reloadDuration(this.gunId, this.reloadRounds);
    // sound cues are timed for the gun's normal pace
    this.evScale = this.reloadTime / reloadDuration(this.gunId, this.reloadRounds);
    this.tempo = !!o.tempo;
    this.reloadT = 0;
  }
  // a cast flourish over the book (colour of the spell)
  startFlourish(color) {
    this.flourish = { t: 0, color };
    this.trailR.setColor(color);
  }
  // kind: 'wipe' | 'trap' | 'stamp'
  startAction(kind, dur) {
    this.action = { kind, t: 0, dur };
  }
  get reloading() {
    return this.reloadT >= 0;
  }
  // all: every loaded barrel goes at once (a volley gun)
  // k: how hard it kicks (a Magicpiercer's round, a little)
  fire(all = false, k = 1) {
    this.ammo = all ? 0 : Math.max(0, this.ammo - 1);
    this.kick = Math.max(k, this.kick * 0.5);
    this.flashT = 0.07;
    this.flash.material.rotation = Math.random() * 6.28;
  }
  startSlash(dir) {
    this.slash = { dir, t: 0 };
  }
  // the pocket knife's hilt driven forward
  jab() {
    this.jabT = BASH_TIME;
    this.slash = null;
  }
  // the boarding axe turned about (true: the spike leads)
  setAlt(v) {
    this.alt = !!v;
    for (const k in this.melees) setAlt(this.melees[k], this.alt);
  }
  meleeModel(id) {
    if (!this.melees[id]) {
      const m = makeMelee(id);
      if (!m) return this.sabre;
      const W = WEAPONS[id];
      m.scale.setScalar(W.key === 'knife' || W.key === 'scalpel' ? 0.95 : W.key === 'poleaxe' ? 0.5 : W.key === 'forgehammer' ? 0.6 : W.fixed != null && !W.thrust ? 0.74 : W.thrust ? 0.62 : W.key === 'swordbayo' ? 0.8 : 0.74);
      m.visible = false;
      m.traverse((o) => { o.castShadow = false; });
      setAlt(m, this.alt);
      this.group.add(m);
      this.melees[id] = m;
      this.meleeFlames[id] = addBladeFlames(m, m.userData.axe, 0.06);
    }
    return this.melees[id];
  }
  muzzleWorld(out) {
    return this.musket.userData.rig.anchors.muzzle.getWorldPosition(out);
  }
  // the gun or blade showing in the right hand (for Duplicate), or null
  heldPiece() {
    if (this.weapon === MUSKET && this.musket.visible) return this.musket;
    for (const m of [this.sabre, this.axe, ...Object.values(this.melees)]) if (m.visible) return m;
    return null;
  }
  // the doubled gun's muzzle (Duplicate), or null
  dualMuzzleWorld(out) {
    return this.dualOn ? this.dual.muzzleWorld(this.musket.userData.rig.anchors.muzzle, out) : null;
  }

  // s: {moving, sprint, holding, ads, drawing, climb}; returns strike sweep info for hit tests
  update(dt, s) {
    let sweep = null;
    if (this.action && this.armed) {
      this.action.t += dt;
      if (this.action.t >= this.action.dur) this.action = null;
    }
    if (this.action || (s.climb && this.armed)) this.updateAction(dt, s);
    else sweep = this._update(dt, s);
    this.post(dt, s);
    return sweep;
  }

  // Whole-body actions: the weapon goes down and the hands do the work.
  updateAction(dt, s) {
    this.t += dt * 3;
    this.musket.visible = this.sabre.visible = this.trail.visible = this.book.visible = this.packet.visible = this.grenadeMesh.visible = false;
    this.hideTools();
    this.cart.visible = this.capHand.visible = this.bit.visible = this.flash.visible = false;
    for (const gr of this.grains) gr.visible = false;
    for (const sp of this.sparks) sp.visible = false;
    this.hideCharms();
    this.spell = null;
    this.ads = 0;
    const a = this.action, R = this.handR.position, L = this.handL.position;
    const kk = Math.min(1, dt * 16);
    let rx, ry, rz, lx, ly, lz;
    if (!a) {
      // climbing a wall in front: hand over hand
      const ph = s.climbPhase || 0;
      rx = 0.2; ry = -0.2 + Math.max(0, Math.sin(ph)) * 0.22; rz = -0.42 + Math.max(0, Math.sin(ph)) * -0.04;
      lx = -0.2; ly = -0.2 + Math.max(0, Math.sin(ph + Math.PI)) * 0.22; lz = -0.42;
    } else if (a.kind === 'wipe') {
      // slapping the flames off: hands brush across each other
      const ph = a.t * 11;
      rx = 0.12 - (Math.sin(ph) * 0.5 + 0.5) * 0.24; ry = -0.32 + Math.cos(ph) * 0.04; rz = -0.42;
      lx = -0.12 + (Math.sin(ph + Math.PI) * 0.5 + 0.5) * 0.24; ly = -0.36 + Math.cos(ph + Math.PI) * 0.04; lz = -0.44;
    } else if (a.kind === 'trap') {
      // palms pressed to the ground
      const k = ease(Math.min(1, a.t / 0.3)) * (1 - ease(Math.max(0, (a.t - a.dur + 0.25) / 0.25)));
      rx = 0.2 - k * 0.08; ry = -0.3 - k * 0.38; rz = -0.5 - k * 0.1;
      lx = -0.2 + k * 0.08; ly = -0.3 - k * 0.38; lz = -0.5 - k * 0.1;
      this.trapGlow.visible = k > 0.05;
      this.trapGlow.position.set(0, -0.72, -0.62);
      this.trapGlow.material.opacity = k * (0.6 + Math.random() * 0.25);
      this.trapGlow.scale.setScalar(0.25 + k * 0.35);
    } else if (a.kind === 'tend') {
      // tending a comrade: the bandages (or the red powder) worked round and round in front, the off hand steadying
      const ph = a.t * 6;
      rx = 0.08 + Math.cos(ph) * 0.07; ry = -0.26 + Math.sin(ph) * 0.05; rz = -0.55;
      lx = -0.1 + Math.sin(ph * 0.5) * 0.03; ly = -0.3 + Math.cos(ph) * 0.02; lz = -0.58;
    } else if (a.kind === 'quick') {
      // Quick Mend: the hands a frenzied blur in front, leaving after-images
      const ph = a.t * 34;
      rx = 0.06 + Math.cos(ph) * 0.1; ry = -0.22 + Math.sin(ph * 1.3) * 0.08; rz = -0.5 + Math.sin(ph * 0.7) * 0.05;
      lx = -0.06 + Math.cos(ph + 2) * 0.1; ly = -0.24 + Math.sin(ph * 1.1 + 1) * 0.08; lz = -0.52;
    } else if (a.kind === 'drink') {
      // the tonic up to the lips and tipped back
      const k = ease(Math.min(1, a.t / 0.35)) * (1 - ease(Math.max(0, (a.t - a.dur + 0.3) / 0.3)));
      rx = 0.2 - k * 0.17; ry = -0.3 + k * 0.2; rz = -0.48 + k * 0.26;
      lx = -0.3; ly = -0.36; lz = -0.5;
    } else if (a.kind === 'bandage') {
      // bandaging myself: the off forearm held across in front, the roll wound round it
      const ph = a.t * 9;
      lx = -0.06; ly = -0.33; lz = -0.5;
      rx = -0.04 + Math.cos(ph) * 0.08; ry = -0.32 + Math.sin(ph) * 0.07; rz = -0.5 + Math.sin(ph) * 0.03;
    } else {
      // stamping: arms out for balance
      const ph = a.t * 7.5;
      rx = 0.34; ry = -0.36 + Math.abs(Math.sin(ph)) * 0.05; rz = -0.4;
      lx = -0.34; ly = -0.36 + Math.abs(Math.cos(ph)) * 0.05; lz = -0.4;
    }
    const kq = a && a.kind === 'quick' ? 1 : kk;
    R.x += (rx - R.x) * kq; R.y += (ry - R.y) * kq; R.z += (rz - R.z) * kq;
    L.x += (lx - L.x) * kq; L.y += (ly - L.y) * kq; L.z += (lz - L.z) * kq;
    // what the hands are working with
    this.t2 = (this.t2 || 0) + dt;
    if (a && a.kind === 'tend' && this.tendKind) this.showCharm(this.tendKind, R.x, R.y + 0.03, R.z);
    if (a && a.kind === 'drink') {
      // a tonic or whiskey from a comrade, or the Other slot's canteen or malt
      let m;
      if (this.drinkItem) {
        m = this.itemModel(this.drinkItem);
        m.visible = true;
        m.position.set(R.x, R.y + 0.03, R.z);
      } else m = this.showCharm(this.drinkKind || 'tonic', R.x, R.y + 0.03, R.z);
      if (m) m.rotation.set(Math.min(1, a.t / 0.4) * 1.6 * (1 - Math.max(0, (a.t - a.dur + 0.3) / 0.3)), 0, 0);
    }
    if (a && a.kind === 'bandage') {
      // the roll wound round and round the off arm
      const m = this.itemModel('bandages');
      m.visible = true;
      m.position.set(R.x, R.y, R.z);
      m.rotation.set(a.t * 9, 0, 0);
    }
    // flames on the hands die down as they are slapped out
    const burning = a && a.kind === 'wipe' ? 1 - a.t / a.dur : 0;
    this.handFlames.forEach((f, i) => {
      f.visible = burning > 0.05;
      if (!f.visible) return;
      const h = i === 0 ? R : L;
      f.position.set(h.x + (i === 2 ? 0.04 : 0), h.y + 0.03, h.z);
      const sc = (0.05 + Math.random() * 0.02) * burning;
      f.scale.set(sc, sc * 2, 1);
    });
  }

  // after the pose: a hand on the wall, the sticky goo, Tempo trails and the hotshot glow
  post(dt, s) {
    if (!this.action) {
      for (const f of this.handFlames) f.visible = false;
      this.trapGlow.visible = false;
    }
    // hanging on: one hand planted on the wall at the side
    if (this.cling && !this.action && !s.climb && this.reloadT < 0 && this.armed) {
      const side = this.cling < 0 ? -1 : 1;
      this._l.set(side * 0.46, -0.08, -0.3);
      this.handL.position.lerp(this._l, Math.min(1, dt * 14));
    }
    setSticky(this.handMat, this.goos, this.sticky);
    // Anger: the blade in hand burns
    setBladeFlames(this.sabreFlames, this.rage && this.sabre.visible, 0.06);
    setBladeFlames(this.axeFlames, this.rage && this.axe.visible, 0.07);
    for (const k in this.melees) setBladeFlames(this.meleeFlames[k], this.rage && this.melees[k].visible, 0.06);
    const tempo = (this.tempo && this.reloadT >= 0 && this.armed) || (!!this.action && this.action.kind === 'quick');
    const quick = !!this.action && this.action.kind === 'quick';
    this.trailL.setColor(quick ? 0x6aff8a : 0xffd25a);
    if (!this.flourish) this.trailR.setColor(quick ? 0x6aff8a : 0xffd25a);
    this.trailR.update(dt, tempo || this.flourish ? this.handR.position : null, this.flourish ? 3 : 5);
    this.trailL.update(dt, tempo ? this.handL.position : null, 5);
    // Duplicate: the gun or blade in the right hand, mirrored into the left
    this.dual.update(this.dualOn && !this.action && this.armed ? this.heldPiece() : null);
    this.hist.unshift([this.handR.position.clone(), this.handL.position.clone()]);
    if (this.hist.length > 8) this.hist.length = 8;
    this.ghosts.forEach(([gr, gl], i) => {
      const h = this.hist[(i + 1) * 2];
      gr.visible = gl.visible = tempo && !!h;
      if (h) { gr.position.copy(h[0]); gl.position.copy(h[1]); }
    });
    if (this.gild) {
      this.gild.visible = this.tome && this.book === this.masterBook && this.book.visible;
      if (this.gild.visible) animateGild(this.gild, this.t2 || 0);
    }
    this.hotGlow.visible = this.hot && this.weapon === MUSKET && this.armed && !this.action && this.musket.visible;
    if (this.hotGlow.visible) this.hotGlow.material.opacity = 0.55 + Math.random() * 0.3;
  }

  _update(dt, s) {
    for (const k in this.melees) this.melees[k].visible = false;
    this.jabT = Math.max(0, this.jabT - dt);
    this.t += dt * (s.moving ? (s.sprint ? 13 : 9) : 1.5);
    const amp = (s.moving ? (s.sprint ? 0.025 : 0.014) : 0.004) * (1 - this.ads * 0.8);
    const bx = Math.sin(this.t) * amp, by = Math.abs(Math.cos(this.t)) * amp;
    this.cart.visible = this.capHand.visible = this.bit.visible = false;
    for (const gr of this.grains) gr.visible = false;
    this.flash.visible = this.flashT > 0;
    if (this.flashT > 0) this.flashT -= dt;
    let sweep = null;
    this.book.visible = this.packet.visible = this.grenadeMesh.visible = false;
    this.hideCharms();
    this.t2 = (this.t2 || 0) + dt;
    for (const sp of this.sparks) sp.visible = false;
    if (!this.armed) {
      this.spell = null;
      this.musket.visible = this.sabre.visible = this.trail.visible = false;
      this.hideTools();
      this.handR.position.set(0.27 + bx, -0.3 + by + (s.holding ? 0.08 : 0), s.holding ? -0.6 : -0.55);
      this.handL.position.set(-0.27 - bx, -0.32 + by, -0.55);
      this.reloadT = -1;
      this.slash = null;
      return null;
    }
    // weapon swap dip
    let dip = 0;
    if (this.switchT > 0) {
      this.switchT -= dt;
      dip = Math.sin((Math.max(0, this.switchT) / 0.35) * Math.PI) * 0.25;
    }
    if (this.weapon !== ITEM_W) for (const k in this.items) this.items[k].visible = false;
    if (this.weapon === ITEM_W) { this.hideTools(); return this.updateItem(dt, s, bx, by, dip); }
    if (this.weapon === SPELLBOOK) { this.swab.visible = this.swabFancy.visible = this.ballTool.visible = false; return this.updateBook(dt, s, bx, by, dip); }
    // what is in this slot for this class: a gun, a blade (sabre or axe), the hammer, the fife, a swab, or nothing;
    // slots 4 and 5: a common swab and a round shot picked up at a field gun
    const mode = this.weapon === MUSKET ? this.kit.slot1 : this.weapon === SWAB_W ? 'swabC' : this.weapon === SHOT_W ? 'shot' : this.kit.slot2;
    if (mode !== 'swab' && mode !== 'swabC') this.swab.visible = this.swabFancy.visible = false;
    if (mode !== 'shot') this.ballTool.visible = false;
    if (mode === 'swab' || mode === 'swabC' || mode === 'shot') return this.updateCarry(dt, s, bx, by, dip, mode);
    if (mode !== 'axe') this.axe.visible = false;
    if (mode !== 'hammer') this.hammerTool.visible = false;
    if (mode !== 'fife') { this.fife.visible = false; for (const st of this.sticks) st.visible = false; }
    if (mode === 'none') {
      this.musket.visible = this.sabre.visible = this.trail.visible = false;
      this.ads = 0;
      this.handR.position.set(0.3 + bx, -0.36 + by - dip, -0.5);
      this.handL.position.set(-0.3 - bx, -0.36 + by, -0.5);
      return null;
    }
    if (mode === 'fife') return this.updateFife(dt, s, bx, by, dip);
    if (mode === 'hammer') return this.updateHammer(dt, s, bx, by, dip);
    if (mode === 'gun') {
      this.musket.visible = true;
      this.sabre.visible = false;
      this.trail.visible = false;
      this.trailPts.length = 0;
      const wantAds = s.ads && this.reloadT < 0 ? 1 : 0;
      this.ads += (wantAds - this.ads) * Math.min(1, dt * 12);
      if (WEAPONS[this.gunId].pistol) return this.updateRevolver(dt, s, bx, by, dip);
      if (this.reloadT >= 0) {
        const prev = this.reloadT;
        this.reloadT += dt * this.reloadRate;
        if (this.onEvent) for (const [et0, name] of reloadEvents(this.gunId, this.reloadRounds)) { const et = et0 * (this.evScale || 1); if (prev < et && this.reloadT >= et) this.onEvent(name); }
        if (this.reloadT >= this.reloadTime) {
          this.reloadT = -1;
          this.ammo = this.reloadTo;
          this.tempo = false;
          this.onEvent?.('done');
        } else {
          // the drill is choreographed over 8 s; slower guns play it slower (a volley gun plays it for each barrel)
          const W = WEAPONS[this.gunId];
          const pace = RELOAD_TIME / (W.drillEach ? this.reloadTime / Math.max(1, this.reloadRounds) : this.reloadTime);
          const at = drillTime(this.gunId, this.reloadT, this.reloadTime, this.reloadRounds);
          this.reload.apply(at, this._r, this._l);
          this.musket.position.x += bx * 0.5;
          this.musket.position.y += by * 0.5 - dip;
          if (this.musket.userData.setTripod) this.musket.userData.setTripod(s.tripodK || 0, 2.3);
          if (!W.bolt) this.reloadProps(at, dt * pace);
          this.handR.position.copy(this._r);
          this.handL.position.copy(this._l);
          return null;
        }
      }
      this.reload.rest(this.loaded);
      // a volley gun's tripod; the shell in a hand mortar's mouth
      if (this.musket.userData.setTripod) this.musket.userData.setTripod(s.tripodK || 0, 2.3);
      if (this.musket.userData.setSpin) this.musket.userData.setSpin(s.gatSpin || 0, dt);
      if (this.musket.userData.setShell) this.musket.userData.setShell(this.ammo > 0);
      const R = FP_POSES.READY;
      lerpArr(R.p, FP_ADS.p, this.ads, this._p);
      lerpArr(R.r, FP_ADS.r, this.ads, this._rot);
      this.musket.position.set(this._p[0] + bx, this._p[1] + by - dip, this._p[2] + this.kick * 0.09);
      this.musket.rotation.set(this._rot[0] + this.kick * 0.16 + (s.sprint && s.moving ? -0.55 : 0), this._rot[1], this._rot[2]);
      if (s.sprint && s.moving) this.musket.position.y -= 0.06;
      this.kick = Math.max(0, this.kick - dt * 5);
      this.reload.point('grip', this.handR.position);
      this.reload.point('fore', this.handL.position);
      return null;
    }
    // a blade: the sabre, an engineer's axe (the same cuts, but a heavier, slower swing), or one of the newer blades:
    // the pikes thrust instead of slashing
    const mw = mode === 'melee' ? (this.weapon === MUSKET ? this.kit.w1 : this.kit.w2) : -1;
    const axe = mode === 'axe', blade = axe ? this.axe : mw >= 0 ? this.meleeModel(mw) : this.sabre;
    if (blade !== this.sabre) this.sabre.visible = false;
    if (blade !== this.axe) this.axe.visible = false;
    this.musket.visible = false;
    blade.visible = true;
    this.ads = 0;
    const rate = axe ? WEAPONS[this.kit.hatchet ? HAND_AXE : AXE].rate : mw >= 0 ? bladeStats(mw, this.alt).rate || 1 : 1;
    const W0 = mw >= 0 ? WEAPONS[mw] : null;
    // a fixed bayonet thrusts (a fixed sword bayonet cuts to the sides too), from the hip or levelled at the crosshair
    const fixed = !!W0 && W0.fixed != null;
    this.levelK += ((fixed && s.level ? 1 : 0) - this.levelK) * Math.min(1, dt * 10);
    const rig = fixed ? this.fixRig : this.thrustRig;
    const thrust = this.slash ? thrustsOn(W0, this.slash.dir) : !!W0 && !!W0.thrust;
    const P = this.sabrePose;
    if (this.slash) {
      const prevT = this.slash.t;
      this.slash.t += dt * this.slashRate * rate;
      if (thrust) {
        const stage = thrustPose(this.slash.dir, this.slash.t, rig, P);
        if (fixed && this.levelK > 0.01) { thrustPose(this.slash.dir, this.slash.t, this.levelRig, this._lp); P.pos.lerp(this._lp.pos, this.levelK); P.quat.slerp(this._lp.quat, this.levelK); }
        const W = THRUST.windup, S = THRUST.strike;
        if (this.slash.t > W && prevT < W + S) sweep = { dir: this.slash.dir, thrust: true, t0: Math.max(prevT, W), t1: Math.min(this.slash.t, W + S) };
        if (stage === 'done') this.slash = null;
      } else {
        const stage = sabrePose(this.slash.dir, this.slash.t, this.sabreRig, P);
        const W = SWING.windup[this.slash.dir], S = SWING.strike;
        if (this.slash.t > W && prevT < W + S) sweep = { dir: this.slash.dir, t0: Math.max(prevT, W), t1: Math.min(this.slash.t, W + S) };
        if (stage === 'done') this.slash = null;
      }
    } else {
      if (thrust) {
        thrustPose(0, 99, rig, P);
        if (fixed && this.levelK > 0.01) { thrustPose(0, 99, this.levelRig, this._lp); P.pos.lerp(this._lp.pos, this.levelK); P.quat.slerp(this._lp.quat, this.levelK); }
      } else sabrePose(0, 99, this.sabreRig, P);
      P.pos.x += bx;
      P.pos.y += by + (s.sprint && s.moving ? -0.08 : 0);
    }
    // the forgehammer: wound up (drawn back over the shoulder, trembling, its runes white-hot), or held up across the
    // body to parry
    const forge = !!W0 && !!W0.forge;
    this.windK += ((forge && !this.slash ? this.wind : 0) - this.windK) * Math.min(1, dt * 9);
    this.parryK += ((forge && !this.slash && this.parry ? 1 : 0) - this.parryK) * Math.min(1, dt * 14);
    if (forge) {
      setForgeGlow(blade, Math.max(this.windK, this.slash ? 1 - Math.min(1, this.slash.t * 2) : 0) * (this.slash ? this.slashK : 1));
      if (this.windK > 0.005) {
        const k = this.windK, tr = k > 0.97 ? (Math.random() - 0.5) * 0.006 : 0;
        P.pos.x += 0.06 * k + tr; P.pos.y += 0.16 * k + tr; P.pos.z += 0.16 * k;
        this._fq.setFromAxisAngle(this._fx.set(1, 0, 0), 0.95 * k);
        P.quat.premultiply(this._fq);
      }
      if (this.parryK > 0.005) {
        const k = this.parryK;
        P.pos.x -= 0.2 * k; P.pos.y += 0.12 * k; P.pos.z -= 0.08 * k;
        this._fq.setFromAxisAngle(this._fx.set(0, 0, 1), 1.3 * k);
        P.quat.premultiply(this._fq);
      }
    }
    // the knife's bash: the fist and hilt punched forward
    const jk = jabK(this.jabT);
    if (jk > 0) { P.pos.z -= jk * 0.28; P.pos.y += jk * 0.06; P.pos.x -= jk * 0.08; }
    P.pos.y -= dip;
    blade.position.copy(P.pos);
    blade.quaternion.copy(P.quat);
    const active = thrust ? !!sweep || (this.slash && this.slash.t < THRUST.windup + THRUST.strike + 0.06)
      : !!sweep || (this.slash && this.slash.t < SWING.windup[this.slash.dir] + SWING.strike + 0.06);
    this.updateTrail(dt, active, blade);
    this.handR.position.copy(P.pos);
    const h2 = blade.userData.hold2;
    if (h2) {
      // a two-handed piece: the off hand on the pole
      blade.updateMatrix();
      this.handL.position.copy(h2).applyMatrix4(blade.matrix);
    } else this.handL.position.set(-0.3 - bx, -0.36 + by, -0.5);
    return sweep;
  }

  // the Other slot's item in hand: a tar bottle held ready to throw, a canteen, bandages or malt, the spyglass (raised
  // to the eye while s.glass), or the standard held up on its staff
  updateItem(dt, s, bx, by, dip) {
    this.musket.visible = this.sabre.visible = this.trail.visible = false;
    this.trailPts.length = 0;
    this.ads = 0;
    const key = this.itemKey, m = this.itemModel(key);
    this.itemThrowT = Math.max(0, this.itemThrowT - dt);
    this.glassK += ((key === 'spyglass' && s.glass ? 1 : 0) - this.glassK) * Math.min(1, dt * 10);
    const sprint = s.sprint && s.moving ? 1 : 0;
    const restL = () => this.handL.position.set(-0.3 - bx, -0.36 + by, -0.5);
    if (!m) {
      this.handR.position.set(0.3 + bx, -0.36 + by - dip, -0.5);
      restL();
      return null;
    }
    // a tar bottle just thrown: the arm follows through and the hand comes back empty for a moment
    const thr = this.itemThrowT > 0 ? Math.sin((1 - this.itemThrowT / 0.45) * Math.PI) : 0;
    m.visible = this.itemLeft && !(key === 'tar' && this.itemThrowT > 0.15) && !(key === 'spyglass' && this.glassK > 0.92);
    m.rotation.set(0, 0, 0);
    if (key === 'standard') {
      // the staff upright at the right, the flag streaming above (harder at a run)
      m.position.set(0.3 + bx * 0.5, -0.62 + by - dip - sprint * 0.04, -0.75);
      m.rotation.set(0.12, 0.5, -0.08);
      animateItem(m, this.t2 || 0, this.flagK, s.moving ? (sprint ? 1.8 : 1.3) : 0.8);
      m.updateMatrix();
      this.handR.position.set(0, 0, 0).applyMatrix4(m.matrix);
      this.handL.position.set(0, 0.28, 0).applyMatrix4(m.matrix);
      return null;
    }
    if (key === 'shield') {
      // the Juggernaut's shield held up on the left arm, low enough to see over; a bash (throwItem) drives it forward
      m.position.set(-0.2 + bx, -0.3 + by - dip - sprint * 0.05, -0.5 - thr * 0.24);
      m.rotation.set(0.08 - thr * 0.15, 0.36 - thr * 0.2, 0.04);
      this.handL.position.set(m.position.x + 0.03, m.position.y - 0.01, m.position.z + 0.06);
      this.handR.position.set(0.3 + bx, -0.36 + by - dip, -0.5);
      return null;
    }
    if (key === 'spyglass') {
      // down at the hip, pointing ahead; raised, the eyepiece comes up to the eye
      const k = ease(this.glassK);
      m.position.set(0.22 * (1 - k) + bx, -0.28 * (1 - k) - 0.02 * k + by - dip, -0.42 * (1 - k) - 0.36 * k);
      m.rotation.set(0.05 * (1 - k), 0.12 * (1 - k), 0);
      this.handR.position.set(m.position.x + 0.02, m.position.y - 0.04, m.position.z + 0.02);
      if (k > 0.3) this.handL.position.set(m.position.x - 0.02, m.position.y - 0.05, m.position.z - 0.18);
      else restL();
      return null;
    }
    // a bottle, the canteen or the bandages held up in the right hand; a throw swings it back and over
    m.position.set(0.24 + bx, -0.26 + by - dip - sprint * 0.06 + thr * 0.12, -0.44 - thr * 0.18);
    if (key === 'tar') m.rotation.set(-0.3 - thr * 1.2, 0, 0.2);
    if (m.userData.flame) animateItem(m, this.t2 || 0);
    this.handR.position.set(m.position.x, m.position.y - 0.03, m.position.z + 0.01);
    restL();
    return null;
  }

  // the engineer's hammer, held ready; a blow drives it forward and down
  updateHammer(dt, s, bx, by, dip) {
    this.musket.visible = this.sabre.visible = this.trail.visible = false;
    this.trailPts.length = 0;
    this.ads = 0;
    const h = this.hammerTool;
    h.visible = true;
    this.strikeT = Math.max(0, this.strikeT - dt);
    const k = this.strikeT > 0 ? Math.sin((1 - this.strikeT / 0.3) * Math.PI) : 0;
    const sprint = s.sprint && s.moving ? 1 : 0;
    h.position.set(0.25 + bx, -0.3 + by - dip - sprint * 0.08 - k * 0.04, -0.48 - k * 0.1);
    h.rotation.set(-0.2 - k * 1.25 + sprint * 0.5, 0.3, -0.12);
    this.handR.position.set(h.position.x, h.position.y - 0.02, h.position.z + 0.01);
    // the off hand steadies the work while building
    if (s.building) this.handL.position.set(-0.08 - bx, -0.42 + by, -0.58);
    else this.handL.position.set(-0.3 - bx, -0.36 + by, -0.5);
    return null;
  }

  // the field guns' kit: a swab held in both hands, staff low and forward (s.swabbing pumps it into the bore);
  // a round shot hugged in both hands at the chest
  updateCarry(dt, s, bx, by, dip, mode) {
    this.musket.visible = this.sabre.visible = this.trail.visible = false;
    this.axe.visible = this.hammerTool.visible = this.fife.visible = false;
    this.trailPts.length = 0;
    this.ads = 0;
    const sprint = s.sprint && s.moving ? 0.07 : 0;
    if (mode === 'shot') {
      const b = this.ballTool;
      b.visible = true;
      b.userData.setCanister(this.canister);
      setShotKind(b, this.shotKind || '', this.canister);
      b.position.set(0.02 + bx * 0.5, -0.3 + by - dip - sprint, -0.44);
      this.handR.position.set(b.position.x + 0.1, b.position.y - 0.03, b.position.z + 0.02);
      this.handL.position.set(b.position.x - 0.1, b.position.y - 0.03, b.position.z + 0.02);
      return null;
    }
    const sw = mode === 'swab' ? this.swabFancy : this.swab;
    (mode === 'swab' ? this.swab : this.swabFancy).visible = false;
    sw.visible = true;
    this.workT = s.swabbing ? this.workT + dt : 0;
    // working the bore: thrust in and draw back, twisting the sponge
    const pump = s.swabbing ? (1 - Math.cos(this.workT * 5.5)) * 0.5 : 0;
    sw.position.set(0.16 + bx * 0.6, -0.33 + by - dip - sprint + (s.swabbing ? 0.08 : 0), -0.62 - pump * 0.28);
    sw.rotation.set(-0.12 + (s.swabbing ? 0.14 : 0) + sprint * 2, 0.18 - (s.swabbing ? 0.14 : 0), s.swabbing ? this.workT * 2.2 : 0);
    sw.updateMatrix();
    const rh = _v1.set(0, 0, 0.55).applyMatrix4(sw.matrix), lh = _v2.set(0, 0, -0.15).applyMatrix4(sw.matrix);
    this.handR.position.copy(rh);
    this.handL.position.copy(lh);
    return null;
  }

  // the musician's fife: lowered in the right hand, or raised across the lips and played (s.fife)
  updateFife(dt, s, bx, by, dip) {
    this.musket.visible = this.sabre.visible = this.trail.visible = false;
    this.trailPts.length = 0;
    this.ads = 0;
    const f = this.fife;
    f.visible = true;
    this.fifeK += ((s.fife ? 1 : 0) - this.fifeK) * Math.min(1, dt * 9);
    if (this.instKey === 'drum') return this.updateDrum(dt, s, bx, by, dip);
    for (const st of this.sticks) st.visible = false;
    if (this.instKey === 'bugle' || this.instKey === 'horn') return this.updateBrass(dt, s, bx, by, dip);
    const k = ease(this.fifeK);
    const sprint = s.sprint && s.moving ? 0.08 : 0;
    // lowered: pointing forward and down; raised: across the mouth, out to the right
    f.position.set(0.24 + (0.0 - 0.24) * k + bx * (1 - k), -0.34 + (-0.105 + 0.34) * k + by * (1 - k * 0.7) - dip - sprint, -0.42 + (-0.2 + 0.42) * k);
    f.rotation.set(0, 1.25 + (0.42 - 1.25) * k, -0.5 + (-0.2 + 0.5) * k);
    f.updateMatrix();
    // fingers on the holes, bobbing through the tune
    this.fifeT = (this.fifeT || 0) + dt;
    const bob = s.fife ? Math.sin(this.fifeT * 14) * 0.004 : 0;
    const rIn = _v1.set(0.12 + 0.17 * k, -0.025, 0).applyMatrix4(f.matrix);
    this.handR.position.set(rIn.x, rIn.y + bob, rIn.z);
    if (k > 0.3) {
      const lIn = _v2.set(0.06, -0.025, 0).applyMatrix4(f.matrix);
      this.handL.position.set(lIn.x, lIn.y - bob, lIn.z);
    } else this.handL.position.set(-0.3 - bx, -0.36 + by, -0.5);
    return null;
  }

  // the drum slung at the waist; played, the sticks beat on its head turn about
  updateDrum(dt, s, bx, by, dip) {
    const d = this.fife;
    const sprint = s.sprint && s.moving ? 0.06 : 0;
    d.position.set(0.02 + bx * 0.5, -0.66 + by * 0.5 - dip - sprint, -0.5);
    d.rotation.set(0.38, 0, 0);
    d.updateMatrix();
    this.fifeT = (this.fifeT || 0) + dt;
    const ph = this.fifeT * 9;
    const up = (o) => (s.fife ? Math.max(0, Math.sin(ph + o)) * 0.08 : 0.03);
    const hy = -0.44 + by - dip - sprint;
    this.handR.position.set(0.17 + bx, hy + up(0), -0.38);
    this.handL.position.set(-0.13 + bx, hy + up(Math.PI), -0.38);
    const head = _v1.copy(d.userData.head).applyMatrix4(d.matrix);
    [this.handR, this.handL].forEach((h, i) => {
      const st = this.sticks[i];
      st.visible = true;
      st.position.copy(h.position);
      _v2.set(head.x + (i ? -0.05 : 0.05), head.y, head.z).sub(h.position).normalize();
      st.quaternion.setFromUnitVectors(_zAxis, _v2);
    });
    return null;
  }
  // a bugle or horn: held down in the right hand, or raised to the lips (and played, or sounded)
  updateBrass(dt, s, bx, by, dip) {
    const f = this.fife, k = ease(this.fifeK), horn = this.instKey === 'horn';
    const sprint = s.sprint && s.moving ? 0.08 : 0;
    this.fifeT = (this.fifeT || 0) + dt;
    const bob = s.fife ? Math.sin(this.fifeT * 6) * 0.004 : 0;
    const lo = horn ? [0.2, -0.46, -0.42] : [0.26, -0.4, -0.4], hi = horn ? [-0.03, -0.1, -0.19] : [0.0, -0.085, -0.17];
    f.position.set(lo[0] + (hi[0] - lo[0]) * k + bx * (1 - k), lo[1] + (hi[1] - lo[1]) * k + by * (1 - k * 0.7) - dip - sprint + bob, lo[2] + (hi[2] - lo[2]) * k);
    f.rotation.set(-1.1 * (1 - k) + 0.06 * k, 0.25 * (1 - k), 0);
    f.updateMatrix();
    const r = _v1.copy(f.userData.gripR).applyMatrix4(f.matrix);
    this.handR.position.copy(r);
    if (k > 0.3) this.handL.position.copy(_v2.copy(f.userData.gripL).applyMatrix4(f.matrix));
    else this.handL.position.set(-0.3 - bx, -0.36 + by, -0.5);
    return null;
  }

  // s.drawing: right mouse held, inscribing glyphs
  updateBook(dt, s, bx, by, dip) {
    this.musket.visible = this.sabre.visible = this.trail.visible = false;
    this.hideTools();
    this.trailPts.length = 0;
    this.ads = 0;
    this.book.visible = true;
    // the book comes up a little while you inscribe
    this.bookRaise += ((s.drawing ? 1 : 0) - this.bookRaise) * Math.min(1, dt * 10);
    const B = FP_BOOK, sprint = s.sprint && s.moving ? 1 : 0;
    this.book.position.set(B.p[0] + bx, B.p[1] + by - dip + this.bookRaise * 0.05 - sprint * 0.1, B.p[2] + this.bookRaise * 0.04);
    this.book.rotation.set(B.r[0] - this.bookRaise * 0.15 + sprint * 0.5, B.r[1], B.r[2]);
    this.handL.position.set(this.book.position.x - 0.07, this.book.position.y - 0.035, this.book.position.z + 0.03);
    this.spell = tickSpell(this.spell, dt);
    const hr = this.handR.position;
    if (this.spell) {
      const st = ignisHand(this.spell, FP_IGNIS, hr, this.t);
      this.packet.visible = st.packet;
      this.packet.position.set(hr.x, hr.y + 0.055, hr.z);
      this.packet.rotation.set(0.2, 0.3, Math.sin(this.t * 3) * 0.05);
      const fl = this.packet.userData.flame;
      fl.visible = st.flame > 0;
      if (fl.visible) {
        const f = st.flame * (0.9 + Math.random() * 0.2);
        fl.scale.set(0.09 * f, 0.18 * f * (0.9 + Math.random() * 0.25), 1);
      }
      if (st.sparks >= 0) {
        // blue sparks leap from the crystal to the powder
        this.book.updateMatrixWorld(true);
        const from = this.bookApi.crystal.getWorldPosition(_v1);
        this.group.worldToLocal(from);
        const to = _v2.set(hr.x, hr.y + 0.075, hr.z);
        for (let i = 0; i < this.sparks.length; i++) {
          const sp = this.sparks[i];
          const ph = (st.sparks * 3 + i / this.sparks.length) % 1;
          sp.visible = true;
          sp.position.copy(from).lerp(to, ph);
          sp.position.y += Math.sin(ph * Math.PI) * 0.06 + (Math.random() - 0.5) * 0.01;
          sp.position.x += (Math.random() - 0.5) * 0.012;
          sp.material.opacity = 0.9 * Math.sin(ph * Math.PI);
        }
      }
    } else if (this.grenade) {
      // the grenade held up and ready, its fuse sputtering once cooked
      const P = FP_IGNIS.hold, kk = Math.min(1, dt * 12), sprint = s.sprint && s.moving ? 0.08 : 0;
      hr.x += (P[0] + bx - hr.x) * kk;
      hr.y += (P[1] + by - dip - sprint + Math.sin(this.t * 2.2) * 0.006 - hr.y) * kk;
      hr.z += (P[2] - hr.z) * kk;
      this.grenadeMesh.visible = true;
      this.grenadeMesh.position.set(hr.x, hr.y + 0.06, hr.z);
      this.grenadeMesh.rotation.y += dt * (this.grenade.lit ? 2 : 0.5);
      animateGrenade(this.grenadeMesh, this.grenade.lit, this.grenade.k, this.t);
      // a shaking hand as the fuse runs short
      if (this.grenade.lit && this.grenade.k > 0.6) this.grenadeMesh.position.x += (Math.random() - 0.5) * 0.006 * this.grenade.k;
    } else if (this.charm && !this.flourish) {
      // held up and ready: a crackling hand, the bandages, the red powder or the tonic
      const P = FP_IGNIS.hold, kk = Math.min(1, dt * 12), sprint = s.sprint && s.moving ? 0.08 : 0;
      const jit = this.charm === 'lightning' ? (Math.random() - 0.5) * 0.003 : 0;
      hr.x += (P[0] + bx - hr.x) * kk + jit;
      hr.y += (P[1] + by - dip - sprint + Math.sin(this.t * 2.2) * 0.006 - hr.y) * kk;
      hr.z += (P[2] - hr.z) * kk;
      this.showCharm(this.charm, hr.x, hr.y + (this.charm === 'lightning' ? 0.01 : 0.045), hr.z);
    } else if (this.flourish) {
      // a quick loop over the page, trailing the spell's colour
      const f = this.flourish;
      f.t += dt;
      const a = (f.t / 0.55) * Math.PI * 2.4;
      hr.set(0.02 + Math.cos(a) * 0.09, -0.16 + Math.sin(a) * 0.06 + f.t * 0.05, -0.5);
      if (f.t >= 0.55) this.flourish = null;
    } else {
      let tx = FP_IGNIS.idle[0] + bx, ty = FP_IGNIS.idle[1] + by - dip - sprint * 0.08, tz = FP_IGNIS.idle[2];
      if (s.drawing) { tx = 0.07; ty = -0.22 + this.bookRaise * 0.04; tz = -0.47; }
      if (this.trace) {
        // a quick stroke across the right page in the flick's direction
        this.trace.t += dt;
        const k = Math.min(1, this.trace.t / 0.16), [ux, uy] = TRACE[this.trace.id] || TRACE[0];
        const sweep = Math.sin(k * Math.PI) * 0.06;
        tx += ux * (k - 0.5) * 0.08 + ux * sweep * 0.2;
        ty += uy * (k - 0.5) * 0.08 + uy * sweep * 0.2;
        if (k >= 1) this.trace = null;
      }
      const kk = Math.min(1, dt * (this.trace ? 30 : 14));
      hr.x += (tx - hr.x) * kk; hr.y += (ty - hr.y) * kk; hr.z += (tz - hr.z) * kk;
    }
    return null;
  }

  updateRevolver(dt, s, bx, by, dip) {
    const g = this.musket, rig = g.userData.rig;
    let k = -1;
    if (this.reloadT >= 0) {
      const prev = this.reloadT;
      this.reloadT += dt * this.reloadRate;
      if (this.onEvent) for (const [et0, name] of reloadEvents(this.gunId, this.reloadRounds)) { const et = et0 * (this.evScale || 1); if (prev < et && this.reloadT >= et) this.onEvent(name); }
      if (this.reloadT >= this.reloadTime) {
        this.reloadT = -1;
        this.ammo = this.reloadTo;
        this.tempo = false;
        this.onEvent?.('done');
      } else k = this.reloadT / this.reloadTime;
    }
    lerpArr(REV_FP.READY.p, REV_FP.ADS.p, this.ads, this._p);
    lerpArr(REV_FP.READY.r, REV_FP.ADS.r, this.ads, this._rot);
    let blend = 0;
    if (k >= 0) {
      const rr = revolverReload(k);
      blend = rr.blend;
      lerpArr(this._p, REV_FP.LOAD.p, blend, this._p);
      lerpArr(this._rot, REV_FP.LOAD.r, blend, this._rot);
      rig.cyl.rotation.z = rr.spin;
    }
    const sprintDrop = s.sprint && s.moving ? 0.08 : 0;
    g.position.set(this._p[0] + bx, this._p[1] + by - dip - sprintDrop + this.kick * 0.02, this._p[2] + this.kick * 0.05);
    g.rotation.set(this._rot[0] + this.kick * 0.38 + (sprintDrop ? -0.5 : 0), this._rot[1], this._rot[2]);
    // single action: the hammer falls, then the thumb draws it back again
    rig.hammer.rotation.x = k >= 0 ? (k < 0.9 ? 0.25 : 0.55) : this.ammo > 0 && this.kick < 0.55 ? 0.55 : 0;
    this.kick = Math.max(0, this.kick - dt * 6);
    this.handR.position.set(g.position.x, g.position.y - 0.025, g.position.z + 0.015);
    // left hand: at the side, cupping the right when aiming, at the cylinder when loading
    const rest = _v1.set(-0.3 - bx, -0.36 + by, -0.5);
    const cup = _v2.set(g.position.x - 0.035, g.position.y - 0.045, g.position.z + 0.03);
    rest.lerp(cup, this.ads);
    if (blend > 0) {
      g.updateMatrix();
      const at = _v3.copy(rig.anchors.cyl.position).applyMatrix4(g.matrix);
      at.x -= 0.03;
      rest.lerp(at, blend);
    }
    this.handL.position.copy(rest);
    return null;
  }

  updateTrail(dt, active, blade = this.sabre) {
    const pts = this.trailPts;
    if (active) {
      blade.updateMatrix();
      const tip = blade.userData.tip.position.clone().applyMatrix4(blade.matrix);
      const mid = (blade.userData.mid ? blade.userData.mid.clone() : blade === this.axe ? new THREE.Vector3(0, 0.45, -0.05) : new THREE.Vector3(0, 0.45, 0.02)).applyMatrix4(blade.matrix);
      pts.unshift({ tip, mid, life: 1 });
      if (pts.length > this.trailN) pts.length = this.trailN;
    }
    for (const p of pts) p.life -= dt * 7;
    while (pts.length && pts[pts.length - 1].life <= 0) pts.pop();
    this.trail.visible = pts.length > 1;
    if (!this.trail.visible) return;
    const pos = this.trail.geometry.attributes.position, col = this.trail.geometry.attributes.color;
    for (let i = 0; i < this.trailN; i++) {
      const p = pts[Math.min(i, pts.length - 1)];
      pos.setXYZ(i * 2, p.mid.x, p.mid.y, p.mid.z);
      pos.setXYZ(i * 2 + 1, p.tip.x, p.tip.y, p.tip.z);
      const a = i < pts.length ? Math.max(0, p.life) * (1 - i / this.trailN) * 0.55 : 0;
      col.setXYZW(i * 2, 0.95, 0.95, 1, a * 0.2);
      col.setXYZW(i * 2 + 1, 1, 1, 1, a);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }

  reloadProps(t, dt) {
    const hr = this._r;
    if (t >= 1.32 && t < 3.15) {
      this.cart.visible = true;
      this.cart.position.copy(hr).add(_v1.set(0, 0.035, -0.012));
      const flip = Math.min(1, Math.max(0, (t - 2.05) / 0.3));
      this.cart.rotation.set(0.3 - flip * 0.3, 0, flip * PI * 0.92);
      this.cartTop.visible = t < 1.9;
      let sc = 1;
      if (t > 2.9) sc = 1 - (t - 2.9) / 0.25;
      this.cart.scale.setScalar(Math.max(0.05, sc));
    }
    if (t >= 1.9 && t < 2.6) {
      // the bitten-off paper tumbles away
      if (!this.bit.visible || t - dt < 1.9) {
        this.bit.position.fromArray(FP_FIXED.mouth).add(_v1.set(0.03, 0, -0.02));
        this.bitV.set(0.25, 0.2, -0.05);
      }
      this.bit.visible = true;
      this.bitV.y -= 3 * dt;
      this.bit.position.addScaledVector(this.bitV, dt);
      this.bit.rotation.x += dt * 12;
      this.bit.rotation.z += dt * 7;
    }
    if (t >= 2.38 && t < 2.88) {
      const from = _v1.copy(hr).add(_v2.set(0, -0.01, -0.012));
      const to = this.reload.point('muzzle', _v3);
      for (let i = 0; i < this.grains.length; i++) {
        const g = this.grains[i];
        const ph = ((t - 2.38) * 4 + i / this.grains.length) % 1;
        g.visible = true;
        g.position.copy(from).lerp(to, ph);
        g.position.x += Math.sin(i * 7.3 + t * 30) * 0.004;
      }
    }
    if (t >= 7.12 && t < 7.47) {
      this.capHand.visible = true;
      this.capHand.position.copy(hr).add(_v1.set(0, 0.03, -0.01));
    }
  }
}
const _v3 = new THREE.Vector3();

let _flashTex = null;
export function flashTexture() {
  if (_flashTex) return _flashTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,230,1)');
  g.addColorStop(0.25, 'rgba(255,200,90,0.9)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  x.fillStyle = g;
  x.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = i % 2 ? 26 : 62;
    x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  x.fill();
  _flashTex = new THREE.CanvasTexture(c);
  _flashTex.colorSpace = THREE.SRGBColorSpace;
  return _flashTex;
}
