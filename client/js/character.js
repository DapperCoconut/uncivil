import * as THREE from 'three';
import { setForgeGlow } from './engkit.js';
import {
  makeGun, makeSabre, ReloadAnimator, sabrePose, makeSabreRig, RELOAD_TIME, reloadEvents, reloadDuration, revolverReload,
  makeSpellbook, makePowderPacket, ignisHand, tickSpell, HandTrail, addGoo, setSticky,
  makeFireGrenade, animateGrenade, FloatingGun, FloatingInstrument, makeAxe, makeBuildHammer, makeFife, makeSwab, makeRoundShot, glowTexture, makeHandAxe,
  makeMelee, setAlt, makeThrustRig, thrustPose, jabK, BASH_TIME, setPlug, makeInstrument, makeDrumstick, drillTime, attachStock, setShotKind, makeBolt, makeReloadAnimator,
} from './weapons.js';
import { DualCopy, CHARM_KINDS, makeCharm, animateCharm, makeWings, animateWings, addBladeFlames, setBladeFlames } from './charms.js';
import { WEAPONS, MUSKET, SABRE, SPELLBOOK, GUNS, FIREARMS, gunOf, kitOf, AXE, SWAB_W, SHOT_W, HAND_AXE, bladeStats, bayonetFor, thrustsOn, DOPPEL, FIFE_W, ITEM_W, CLASSES, FORGE } from '../shared/combat.js';
import { makeItemModel, animateItem, makeSiegeArmor, makeGild, animateGild, makeXray, makeKnightArmor } from './items.js';
const _zAxis = new THREE.Vector3(0, 0, 1), _sd = new THREE.Vector3();

// where crossbow bolts stick out of a soldier (body space): x, y, z, the way the head points (yaw), and a tilt
const BOLT_SPOTS = [
  [0.14, 0.86, -0.42, 0, 0.18], [-0.2, 0.52, -0.42, 0, -0.12], [-0.08, 0.98, 0.42, Math.PI, 0.2],
  [0.53, 0.7, 0.02, -Math.PI / 2, 0.15], [-0.53, 0.42, -0.06, Math.PI / 2, -0.1], [0.12, 0.3, 0.42, Math.PI, -0.15],
];
// third-person spellbook: the book in the left hand, the right hand's Ignis choreography (arms space)
const TP_BOOK = { p: [-0.14, 0.0, -0.5], r: [0.8, 0.25, 0.08] };
const TP_IGNIS = {
  idle: [0.34, -0.06, -0.42], pouch: [0.42, -0.52, -0.08], ignite: [0.02, 0.12, -0.52],
  hold: [0.36, 0.2, -0.42], back: [0.38, 0.32, -0.06], fwd: [0.18, 0.16, -0.9],
};

// third-person musket poses (in the arms group's space; arms pivot is 1.0 m above the feet)
const TP_POSES = {
  READY: { p: [0.22, -0.02, -0.25], r: [0, 0.06, 0] },
  LOAD: { p: [0.06, -0.78, -0.42], r: [1.38, 0, 0] },
  LOAD2: { p: [0.06, -0.84, -0.4], r: [1.42, 0, 0] },
  PRIME: { p: [0.15, -0.25, -0.35], r: [0.35, 0.3, 0.8] },
};
const TP_FIXED = { cbox: [0.38, -0.5, 0.12], mouth: [0, 0.47, -0.33], cpouch: [0.3, -0.45, -0.22] };

// team 2 is a civilian (the saloon gunsmith)
const TEAM_COLORS = [0x2f55b8, 0xb02e24, 0x6b4a2c];
const TEAM_DARK = [0x1c2f66, 0x5e1712, 0x2e2016];
const SKIN = 0xf1dcc2;

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSph = new THREE.SphereGeometry(0.5, 20, 14);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const geoOct = new THREE.OctahedronGeometry(0.5);
const matCache = new Map();
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(k);
}
const mesh = (g, m, sx, sy, sz, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};

function nameSprite(name, team) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const x = c.getContext('2d');
  x.font = 'bold 26px "Trebuchet MS", sans-serif';
  const w = Math.min(250, x.measureText(name).width + 22);
  x.fillStyle = 'rgba(15,10,6,0.55)';
  x.beginPath();
  x.roundRect((256 - w) / 2, 6, w, 36, 10);
  x.fill();
  x.fillStyle = team === 0 ? '#9db8ff' : team === 1 ? '#ff9a8f' : '#f0d9a0';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(name, 128, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(1.6, 0.3, 1);
  s.position.y = 2.25;
  s.renderOrder = 5;
  return s;
}

export class Character {
  constructor(team, name, showName = true) {
    this.team = team;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const coat = mat(TEAM_COLORS[team]);
    const dark = mat(TEAM_DARK[team]);
    // blocky body
    const torso = (this.torso = mesh(geoBox, coat, 0.78, 1.12, 0.5, 0, 0.62, 0));
    this.body.add(torso);
    this.body.add(mesh(geoBox, mat(0x1a1410), 0.8, 0.09, 0.52, 0, 0.42, 0)); // belt
    this.body.add(mesh(geoBox, mat(0xc8a046), 0.12, 0.08, 0.04, 0, 0.42, -0.27)); // buckle
    this.collar = mesh(geoBox, dark, 0.8, 0.12, 0.52, 0, 1.13, 0); // collar band
    this.body.add(this.collar);
    this.buttons = [];
    for (const y of [0.62, 0.8, 0.98]) { const bt = mesh(geoSph, mat(0xd9b350), 0.05, 0.05, 0.03, 0, y, -0.255); this.buttons.push(bt); this.body.add(bt); }
    // round head with two blinking eyes
    this.head = new THREE.Group();
    this.head.position.y = 1.55;
    this.body.add(this.head);
    this.headMesh = mesh(geoSph, mat(SKIN), 0.66, 0.66, 0.66);
    this.head.add(this.headMesh);
    this.eyes = [];
    // his own eye material, so Anger can turn just his eyes red; and a red glow in front of each for it
    this.eyeMat = new THREE.MeshLambertMaterial({ color: 0x0c0c0c });
    this.eyeGlows = [];
    for (const ex of [-0.11, 0.11]) {
      const e = mesh(geoSph, this.eyeMat, 0.075, 0.1, 0.04, ex, 0.05, -0.31);
      e.castShadow = false;
      this.head.add(e);
      this.eyes.push(e);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2010, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
      g.scale.setScalar(0.16);
      g.position.set(ex, 0.05, -0.34);
      g.visible = false;
      this.head.add(g);
      this.eyeGlows.push(g);
    }
    // floating hands
    this.arms = new THREE.Group(); // pivot at shoulder height, pitches with aim
    this.arms.position.y = 1.0;
    this.body.add(this.arms);
    // each soldier's own hand material, so Stick can turn just his hands green
    const handMat = (this.handMat = new THREE.MeshLambertMaterial({ color: SKIN }));
    this.handR = mesh(geoSph, handMat, 0.22, 0.22, 0.22, 0.3, -0.05, -0.32);
    this.handL = mesh(geoSph, handMat, 0.22, 0.22, 0.22, -0.08, 0.05, -0.72);
    this.arms.add(this.handR, this.handL);
    this.goos = [addGoo(this.handR), addGoo(this.handL)];
    this.trailR = new HandTrail(this.arms, 0xffd25a, 12, 0.05);
    this.trailL = new HandTrail(this.arms, 0xffd25a, 12, 0.05);
    this.tempo = false;
    this.evScale = 1;
    this.crouchK = 0;
    this.action = null;
    // one model per class firearm; `musket` is whichever is in use
    this.guns = {};
    for (const id of FIREARMS) this.guns[id] = makeGun(id);
    this.anims = {};
    for (const k in this.guns) {
      const id = +k, m = this.guns[id];
      m.visible = false;
      m.position.set(0.22, -0.02, -0.25);
      m.rotation.y = 0.06;
      if (WEAPONS[id].pistol) m.scale.setScalar(1.5);
      else {
        m.scale.z = m.userData.zs || 1;
        this.anims[id] = makeReloadAnimator(m, this.arms, TP_POSES, TP_FIXED);
      }
      this.arms.add(m);
    }
    this.gunId = MUSKET;
    this.musket = this.guns[MUSKET];
    this.reloadAnim = this.anims[MUSKET];
    this.reloadTime = RELOAD_TIME;
    this.reloadRounds = 1;
    this.slashRate = 1;
    this.sabre = makeSabre();
    this.sabre.scale.setScalar(1.15);
    this.sabre.visible = false;
    this.arms.add(this.sabre);
    // the newer classes' kit: an engineer's axe and hammer, a musician's fife
    this.axe = this.fellAxe = makeAxe();
    this.axe.scale.setScalar(1.25);
    // a hand axe carried in slot 2 in place of the sabre takes the felling axe's place (see setClass)
    this.handAxe = makeHandAxe();
    this.handAxe.scale.setScalar(1.35);
    this.hammerTool = makeBuildHammer();
    this.hammerTool.scale.setScalar(1.7);
    // the forgehammer: wound up (0..1), held up to parry; and the poses eased toward them
    this.wind = 0; this.windAt = 0; this.parry = false; this.windK = 0; this.parryK = 0;
    this._fq = new THREE.Quaternion(); this._fx = new THREE.Vector3();
    this.fife = makeFife();
    this.fife.scale.setScalar(1.8);
    for (const m of [this.axe, this.handAxe, this.hammerTool, this.fife]) { m.visible = false; this.arms.add(m); }
    // a musician's other instruments (made as they are first carried; `fife` is whichever he carries), drumsticks,
    // and a volley gun's tripod unfolding (0..1)
    this.instruments = { [FIFE_W]: this.fife };
    this.instId = FIFE_W;
    this.instKey = 'fife';
    this.sticks = [makeDrumstick(1.6), makeDrumstick(1.6)];
    for (const st of this.sticks) { st.visible = false; this.arms.add(st); }
    this.tripodK = 0;
    this.tripod = false;
    this.sabreFlames = addBladeFlames(this.sabre, false, 0.1);
    this.axeFlames = this.fellFlames = addBladeFlames(this.axe, true, 0.11);
    this.handFlames2 = addBladeFlames(this.handAxe, true, 0.08);
    // the field guns: a common swab, an artilleryman's own, a round shot
    this.swab = makeSwab(false);
    this.swabFancy = makeSwab(true);
    this.ballTool = makeRoundShot(1.2);
    for (const m of [this.swab, this.swabFancy]) m.scale.setScalar(0.95);
    for (const m of [this.swab, this.swabFancy, this.ballTool]) { m.visible = false; this.arms.add(m); }
    this.workT = 0;
    this.kit = kitOf(0);
    this.strikeT = 0;
    this.fifeK = 0;
    this.fifeT = 0;
    // a fife nearby quickens the reload
    this.reloadRate = 1;
    this.book = makeSpellbook(team);
    this.book.scale.setScalar(1.7);
    this.book.visible = false;
    this.bookApi = this.book.userData.book;
    this.stdBook = this.book;
    this.masterBook = null;
    this.packet = makePowderPacket(3);
    this.packet.visible = false;
    this.grenadeMesh = makeFireGrenade(2.6);
    this.grenadeMesh.visible = false;
    this.arms.add(this.book, this.packet, this.grenadeMesh);
    // the newer spells: what is in the casting hand, the comrade being tended, wings, Anger
    this.charms = {};
    for (const k of CHARM_KINDS) {
      const m = makeCharm(k, 2.4);
      m.visible = false;
      this.charms[k] = m;
      this.arms.add(m);
    }
    this.charm = null;
    this.tendKind = null;
    // Duplicate: a mirror copy of the piece in the right hand, held in the left
    this.dual = new DualCopy(this.arms);
    this.dualOn = false;
    this.rage = false;
    this.wingsOn = false;
    this.wings = makeWings(1);
    this.wings.position.set(0, 1.02, 0.27);
    this.wings.visible = false;
    this.body.add(this.wings);
    this.spell = null;
    // the fire grenade in hand: 0 none, 1 held, 2 cooking (k: how far the fuse has burned, if known)
    this.grenade = 0;
    this.grenadeK = 0.5;
    // Floating Reload: the gun hanging over the left shoulder, loading itself
    this.floatGun = new FloatingGun(1);
    this.floatGun.group.position.set(-0.62, 1.95, 0.1);
    this.root.add(this.floatGun.group);
    this.floatOn = false;
    // a musician's Floating Reload: his instrument hanging over the shoulder, playing itself
    this.floatInst = new FloatingInstrument(1);
    this.floatInst.group.position.set(-0.62, 1.95, 0.1);
    this.root.add(this.floatInst.group);
    this.floatInstOn = false;
    // class headgear: a sailor's flat cap for seamen; kepi and epaulettes for officers
    this.hats = [null, new THREE.Group(), new THREE.Group()];
    this.hats[1].add(mesh(geoCyl, mat(TEAM_DARK[team]), 0.62, 0.07, 0.62, 0, 0.3, 0.02), mesh(geoCyl, mat(0x15110e), 0.56, 0.08, 0.56, 0, 0.25, 0.02));
    this.hats[1].rotation.z = 0.12;
    const kepi = mesh(geoCyl, mat(TEAM_DARK[team]), 0.5, 0.26, 0.5, 0, 0.33, 0.03);
    kepi.rotation.x = -0.18;
    this.hats[2].add(kepi, mesh(geoCyl, mat(0xd4a83a), 0.52, 0.05, 0.52, 0, 0.23, 0.02), mesh(geoBox, mat(0x15110e), 0.4, 0.03, 0.2, 0, 0.22, -0.3));
    // engineer: a broad slouch hat; Warlock: a crimson hood; musician: a tall shako with a pompom
    const slouch = new THREE.Group();
    const felt = mat(0x4a3622);
    slouch.add(mesh(geoCyl, felt, 1.0, 0.03, 1.0, 0, 0.27, 0), mesh(geoCyl, felt, 0.6, 0.2, 0.6, 0, 0.37, 0.02), mesh(geoCyl, mat(0x1a120c), 0.62, 0.05, 0.62, 0, 0.3, 0.02));
    slouch.rotation.x = -0.08;
    const hood = new THREE.Group();
    const hoodMat = new THREE.MeshLambertMaterial({ color: 0x5c0f18, side: THREE.DoubleSide });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12, Math.PI * 1.8, Math.PI * 1.4, 0, Math.PI * 0.64), hoodMat);
    shell.scale.setScalar(0.76);
    shell.position.set(0, 0.03, 0.02);
    shell.castShadow = true;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 10), hoodMat);
    peak.position.set(0, 0.33, 0.14);
    peak.rotation.x = 0.6;
    peak.castShadow = true;
    hood.add(shell, peak);
    const shako = new THREE.Group();
    const sk = mesh(geoCyl, mat(TEAM_DARK[team]), 0.44, 0.4, 0.44, 0, 0.44, 0.02);
    sk.rotation.x = -0.12;
    shako.add(sk, mesh(geoBox, mat(0xd4a83a), 0.14, 0.14, 0.02, 0, 0.44, -0.21), mesh(geoBox, mat(0x15110e), 0.36, 0.03, 0.18, 0, 0.26, -0.28),
      mesh(geoSph, mat(team === 0 ? 0xe8e8f0 : 0xd8302a), 0.16, 0.16, 0.16, 0, 0.7, 0.0));
    // cuirassier: a steel helmet with a brass crest and a horsehair plume (the artilleryman, 6, wears no hat)
    const steelM = new THREE.MeshStandardMaterial({ color: 0xb4bac2, metalness: 0.85, roughness: 0.3 });
    const brassM = new THREE.MeshStandardMaterial({ color: 0xc8a046, metalness: 0.8, roughness: 0.35 });
    const helm = new THREE.Group();
    helm.add(mesh(geoSph, steelM, 0.64, 0.46, 0.66, 0, 0.22, 0.02), mesh(geoCyl, steelM, 0.7, 0.03, 0.74, 0, 0.12, 0.04),
      mesh(geoBox, brassM, 0.07, 0.2, 0.56, 0, 0.44, 0.04), mesh(geoBox, mat(team === 0 ? 0x1a1a1a : 0x8a1010), 0.06, 0.08, 0.5, 0, 0.42, 0.34));
    const plume = mesh(geoBox, mat(team === 0 ? 0x141414 : 0x8a1010), 0.05, 0.5, 0.1, 0, 0.3, 0.42);
    plume.rotation.x = 0.35;
    helm.add(plume);
    this.hats.push(slouch, hood, shako, null, helm);
    for (const h of this.hats) if (h) { h.visible = false; this.head.add(h); }
    this.epaulettes = new THREE.Group();
    for (const ex of [-1, 1]) this.epaulettes.add(mesh(geoBox, mat(0xd4a83a), 0.2, 0.06, 0.34, ex * 0.38, 1.17, 0));
    this.epaulettes.visible = false;
    this.body.add(this.epaulettes);
    // class trappings: an engineer's leather apron, a Warlock's sash and short cape, a musician's white cross-belt
    const apron = new THREE.Group();
    apron.add(mesh(geoBox, mat(0x6a4a2a), 0.62, 0.62, 0.04, 0, 0.32, -0.27), mesh(geoBox, mat(0x3a2a1a), 0.14, 0.12, 0.05, 0.2, 0.42, -0.29));
    const sash = new THREE.Group();
    const band = mesh(geoBox, mat(0xa0182a), 0.13, 1.25, 0.04, 0, 0.72, -0.265);
    band.rotation.z = 0.68;
    sash.add(band, mesh(geoBox, mat(0x3e0a10), 0.84, 0.95, 0.05, 0, 0.66, 0.28));
    const belt = new THREE.Group();
    const xb = mesh(geoBox, mat(0xeeeadf), 0.09, 1.22, 0.04, 0, 0.74, -0.262);
    xb.rotation.z = -0.68;
    belt.add(xb);
    // the cuirassier's cuirass: a polished steel breast- and backplate with brass rivets
    const cuirass = new THREE.Group();
    cuirass.add(mesh(geoBox, steelM, 0.8, 0.64, 0.6, 0, 0.84, 0), mesh(geoBox, steelM, 0.05, 0.58, 0.04, 0, 0.86, -0.31),
      mesh(geoBox, brassM, 0.82, 0.05, 0.62, 0, 0.53, 0), mesh(geoBox, brassM, 0.06, 0.05, 0.62, -0.25, 1.15, 0), mesh(geoBox, brassM, 0.06, 0.05, 0.62, 0.25, 1.15, 0));
    for (const x of [-0.28, 0.28]) cuirass.add(mesh(geoSph, brassM, 0.04, 0.04, 0.02, x, 0.98, -0.305));
    cuirass.traverse((o) => { o.castShadow = true; });
    this.trappings = [null, null, null, apron, sash, belt, null, cuirass];
    for (const t of this.trappings) if (t) { t.visible = false; this.body.add(t); }
    this.cls = 0;
    this.sabreRig = makeSabreRig([0.32, -0.1, -0.34], [0.12, 0.9, -0.42], [0, -0.4, -1], [0.16, 0.12, 0], [0.2, 0.25, 0], 0.48);
    // the newer blades (made as they are first carried), the pikes' thrust, the boarding axe's grip, the knife's bash
    this.melees = {};
    this.meleeFlames = {};
    this.thrustRig = makeThrustRig([0.26, -0.12, -0.1], [0, 0.04, -1], [0, 1, 0], 0.16, 0.5);
    // a gun with its bayonet fixed, held like a pike with the lock and sights upward
    this.fixRig = makeThrustRig([0.24, -0.1, -0.12], [0, 0.04, -1], [0, -1, 0], 0.16, 0.48);
    // the bayonet fixed (a weapon id, or -1) and the doppel plugged; the blades carried (see setClass)
    this.fix = -1;
    this.plug = false;
    this.bladeW = undefined;
    this.pickW = -1;
    this.alt = false;
    this.jabT = 0;
    this._sp = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    this._hr = new THREE.Vector3();
    this._hl = new THREE.Vector3();
    this.weapon = MUSKET;
    this.loaded = true;
    this.reloadT = -1;
    this.slash = null;
    this.kick = 0;
    this.dead = false;
    this.deadT = 0;
    this.onReloadEvent = null;
    this.nameTag = showName ? nameSprite(name, team) : null;
    if (this.nameTag) this.root.add(this.nameTag);

    this.blinkT = 1 + Math.random() * 3;
    this.walkPhase = Math.random() * 10;
    this.bonkT = 0;
    this.armed = true;
    this.holding = false;
    this.speed = 0;
    // the Other slot: the item models (made as first carried) and the key of the one carried; siege armour worn; the
    // advanced spell technique's gold light; the spyglass up at the eye; what is left of a standard's flag; marked
    // through an enemy's spyglass (a red silhouette seen through walls)
    this.items = {};
    this.itemKey = '';
    this.armor = null;
    this.gild = null;
    this.tome = false;
    this.glass = false;
    this.glassK = 0;
    this.flagK = 1;
    this.marked = false;
    this.xray = null;
    this.markTag = null;
    this.drinkItem = '';
    // the Fallen update: one of the corrupted (see setCorrupt): rising out of the earth (s left), a claw swinging (s
    // left); the shield's bash (s left); the Juggernaut's harness (made when first worn)
    this.corrupt = false;
    this.riseT = 0;
    this.clawT = 0;
    this.sbashT = 0;
    this.knight = null;
    this.skinC = null;
  }
  // One of the corrupted: ashen skin, a uniform gone to rags, violet light in the eyes and in the chest. He carries no
  // weapon: he shambles with his arms out, and claws.
  setCorrupt(on) {
    if (on === this.corrupt) return;
    this.corrupt = on;
    if (!on) return;
    this.armed = false;
    const rag = [0x46505a, 0x55504a, 0x4a3f3a, 0x3c4656][Math.floor(Math.random() * 4)];
    this.torso.material = mat(rag);
    this.collar.material = mat(0x24201c);
    for (const bt of this.buttons) bt.visible = Math.random() < 0.3;
    const flesh = [0x8a9478, 0x7d8670, 0x9a9a86][Math.floor(Math.random() * 3)];
    this.headMesh.material = mat(flesh);
    this.skinC = new THREE.Color(flesh);
    for (const h of this.hats) if (h) h.visible = false;
    for (const t of this.trappings) if (t) t.visible = false;
    this.epaulettes.visible = false;
    const g = (this.rags = new THREE.Group());
    const darkRag = mat(0x1e1a18), ichor = new THREE.MeshLambertMaterial({ color: 0x1a0a22, emissive: 0x3a0a5a, emissiveIntensity: 0.6 });
    // tatters hanging off the coat's hem and a torn sleeve
    for (let k = 0; k < 6; k++) {
      const t = mesh(geoBox, k % 2 ? darkRag : mat(rag), 0.1 + Math.random() * 0.08, 0.16 + Math.random() * 0.14, 0.03, -0.32 + k * 0.13, 0.0, -0.24 + (k % 3) * 0.24);
      t.rotation.z = (Math.random() - 0.5) * 0.5;
      g.add(t);
    }
    const sleeve = mesh(geoBox, mat(rag), 0.18, 0.3, 0.2, 0.44, 0.92, 0);
    sleeve.rotation.z = -0.4;
    g.add(sleeve);
    // black-violet ichor down the chest, and a rent in the coat showing pale ribs
    g.add(mesh(geoBox, ichor, 0.16, 0.42, 0.02, -0.14, 0.78, -0.255), mesh(geoBox, ichor, 0.08, 0.2, 0.02, 0.18, 0.5, -0.255));
    g.add(mesh(geoBox, mat(0x161210), 0.26, 0.34, 0.02, 0.2, 0.86, -0.252));
    for (let k = 0; k < 3; k++) g.add(mesh(geoBox, mat(0xd8d0b8), 0.22, 0.03, 0.025, 0.2, 0.76 + k * 0.09, -0.262));
    // what is left of his cap, knocked askew
    const cap = new THREE.Group();
    cap.add(mesh(geoCyl, mat(0x3a3a36), 0.5, 0.22, 0.5, 0, 0.3, 0.03), mesh(geoBox, mat(0x15110e), 0.38, 0.03, 0.18, 0, 0.21, -0.28));
    cap.rotation.set(-0.3, 0.2, 0.42);
    if (Math.random() < 0.65) this.head.add(cap);
    // the corruption burning inside him
    this.heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xb04aff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    this.heart.scale.setScalar(0.5);
    this.heart.position.set(0.0, 0.8, -0.2);
    g.add(this.heart);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.body.add(g);
    for (const eg of this.eyeGlows) eg.material.color.setHex(0xc060ff);
  }
  // clawing out of the earth: he rises over `secs`
  rise(secs) {
    this.riseT = secs;
    this.riseDur = secs;
  }
  claw() {
    this.clawT = 0.55;
  }
  shieldBash() {
    this.sbashT = 0.35;
  }
  itemModel(key) {
    if (!key) return null;
    if (!this.items[key]) {
      const m = makeItemModel(key, this.team);
      m.scale.setScalar(key === 'standard' ? 1.6 : 2.4);
      m.visible = false;
      this.arms.add(m);
      this.items[key] = m;
    }
    return this.items[key];
  }
  // the item in his Other slot (its key, or ''): siege armour shows on him, the advanced spell technique on his grimoire
  setItem(key) {
    if (key === this.itemKey) return;
    for (const k in this.items) this.items[k].visible = false;
    this.itemKey = key || '';
    const armored = this.itemKey === 'siegearmor';
    if (armored && !this.armor) {
      this.armor = makeSiegeArmor();
      this.body.add(this.armor.body);
      this.head.add(this.armor.helmet);
    }
    if (this.armor) { this.armor.body.visible = this.armor.helmet.visible = armored; }
    // the pot helmet takes the hat's place
    this.hats.forEach((h, i) => { if (h) h.visible = i === this.cls && !armored; });
    this.tome = this.itemKey === 'tome';
  }
  // marked through an enemy's spyglass: a red silhouette drawn over the walls, and a red mark over his head
  setMarked(on) {
    on = !!on;
    if (on === this.marked) return;
    this.marked = on;
    if (on && !this.xray) {
      const meshes = [...this.body.children, ...this.head.children, this.handR, this.handL].filter((o) => o.isMesh);
      this.xray = makeXray(meshes);
      this.markTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3a2a, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, opacity: 0.9 }));
      this.markTag.scale.setScalar(0.45);
      this.markTag.position.set(0, 2.45, 0);
      this.markTag.renderOrder = 1000;
      this.root.add(this.markTag);
    }
    if (this.xray) for (const c of this.xray) c.visible = on;
    if (this.markTag) this.markTag.visible = on;
  }

  setArmed(v) {
    this.armed = v && !this.corrupt;
  }
  setWeapon(w) {
    if (w === this.weapon) return;
    this.weapon = w;
    this.reloadT = -1;
    this.slash = null;
    this.spell = null;
  }
  // ---- spellbook
  startIgnite() {
    this.weapon = SPELLBOOK;
    this.spell = { stage: 'light', t: 0 };
  }
  throwFlame() {
    this.spell = { stage: 'throw', t: 0 };
  }
  douse() {
    if (this.spell && this.spell.stage !== 'throw') this.spell = null;
  }
  // remote players: keep the lit packet in step with the snapshot flag
  syncFlame(lit) {
    if (lit && !this.spell) this.spell = { stage: 'held', t: 0 };
    else if (!lit && this.spell && (this.spell.stage === 'held' || (this.spell.stage === 'light' && this.spell.t > 0.4))) this.spell = null;
  }
  get flameLit() {
    return this.packet.visible && this.packet.userData.flame.visible;
  }
  flameWorld(out) {
    return this.packet.userData.flame.getWorldPosition(out);
  }
  // the revolver stock clipped on (from the snapshot)
  setStock(v) {
    if (!!v === !!this.stockOn) return;
    this.stockOn = !!v;
    attachStock(this.musket, this.stockOn, this.gunId);
  }
  setGun(id) {
    if (id === this.gunId) return;
    attachStock(this.musket, false, this.gunId);
    this.stockOn = false;
    this.musket.visible = false;
    this.gunId = id;
    this.musket = this.guns[id];
    this.reloadAnim = this.anims[id] || null;
    this.reloadTime = WEAPONS[id].reload;
    this.reloadT = -1;
    this.loaded = true;
    this.floatGun.setGun(id);
  }
  // blade: the slot-2 blade carried (SABRE, HAND_AXE or one of the newer blades); pick: a slot-1 blade, or -1
  // fix: the bayonet fixed to the gun (see bayonetFor), or -1; plug: a doppel's bottom barrel plugged
  setClass(cls, gun, blade, pick = -1, fix = -1, plug = false) {
    this.cls = cls;
    this.bladeW = blade;
    this.pickW = pick;
    this.fix = fix;
    // a Warlock's magician pistol (his Other slot) rides in his empty slot 1
    this.kitItems = gun != null && WEAPONS[gun] && WEAPONS[gun].gun ? WEAPONS.slice(0, 8).map((w, i) => (i === cls ? gun : -1)) : null;
    this.kit = kitOf(cls, blade, pick, fix, this.kitItems);
    this.hammerTool.userData.setTrowel(!!this.kit.trowel);
    this.setGun(gun ?? gunOf(cls));
    this.setPlug(plug);
    // a musician's instrument: the fife, or a drum, bugle or horn in its place
    const inst = this.kit.inst >= 0 ? this.kit.inst : FIFE_W;
    if (inst !== this.instId) {
      this.fife.visible = false;
      if (!this.instruments[inst]) {
        const m = makeInstrument(inst);
        m.scale.setScalar(WEAPONS[inst].key === 'drum' ? 1.3 : 1.8);
        m.visible = false;
        this.arms.add(m);
        this.instruments[inst] = m;
      }
      this.fife = this.instruments[inst];
      this.instId = inst;
      this.instKey = WEAPONS[inst].key;
    }
    const axe = this.kit.hatchet ? this.handAxe : this.fellAxe;
    if (axe !== this.axe) {
      this.axe.visible = false;
      setBladeFlames(this.axeFlames, false, 0.11);
      this.axe = axe;
      this.axeFlames = this.kit.hatchet ? this.handFlames2 : this.fellFlames;
    }
    // the Juggernaut's harness: a great helm, plate under a tabard, gauntlets
    if (CLASSES[cls] && CLASSES[cls].plate && !this.knight) {
      const k = (this.knight = makeKnightArmor(this.team));
      this.hats[cls] = k.helm;
      this.head.add(k.helm);
      this.trappings[cls] = k.body;
      this.body.add(k.body);
      this.handR.add(k.gauntlets[0]);
      this.handL.add(k.gauntlets[1]);
    }
    if (this.knight) for (const gt of this.knight.gauntlets) gt.visible = !!(CLASSES[cls] && CLASSES[cls].plate);
    this.hats.forEach((h, i) => { if (h) h.visible = i === cls && this.itemKey !== 'siegearmor'; });
    this.trappings.forEach((t, i) => { if (t) t.visible = i === cls; });
    this.epaulettes.visible = cls === 2;
    // a Warlock carries the red master grimoire
    if (this.kit.grimoire && !this.masterBook) {
      this.masterBook = makeSpellbook(this.team, true);
      this.masterBook.scale.setScalar(1.7);
      this.masterBook.visible = false;
      this.arms.add(this.masterBook);
    }
    const want = this.kit.grimoire ? this.masterBook : this.stdBook;
    if (want !== this.book) {
      this.book.visible = false;
      this.book = want;
      this.bookApi = want.userData.book;
    }
  }
  // a doppel's plug bayonet in (or out of) the bottom barrel
  setPlug(v) {
    this.plug = !!v;
    if (this.guns[DOPPEL]) setPlug(this.guns[DOPPEL], this.plug);
  }
  // another soldier's bayonet fixed or not, and his doppel plugged or not (from the snapshot)
  setFixed(on, plug) {
    if (!!plug !== this.plug) this.setPlug(plug);
    const fix = on ? bayonetFor(this.gunId, this.bladeW, this.plug) : -1;
    if (fix === this.fix) return;
    this.fix = fix;
    this.kit = kitOf(this.cls, this.bladeW, this.pickW, fix, this.kitItems);
    this.slash = null;
  }
  // a blow of the hammer
  strike() {
    this.strikeT = 0.3;
  }
  // n: rounds being loaded (perRound guns load only what is missing)
  // dur: seconds (a Tempo reload takes 2); tempo: leave golden trails behind the hands
  startReload(n, dur, tempo) {
    this.weapon = MUSKET;
    this.reloadRounds = n || WEAPONS[this.gunId].cap;
    const T = reloadDuration(this.gunId, this.reloadRounds);
    this.reloadTime = dur || T;
    this.evScale = this.reloadTime / T;
    this.tempo = !!tempo;
    this.trailR.setColor(0xffd25a);
    this.reloadT = 0;
  }
  // kind: 'trap' (palms to the ground) | 'flourish' (a cast over the book, in `color`)
  startAction(kind, dur, color) {
    this.action = { kind, t: 0, dur };
    if (color != null) this.trailR.setColor(color);
  }
  fire() {
    this.loaded = false;
    this.kick = 1;
    this.reloadT = -1;
  }
  // slot: the slot holding the blade (an engineer's axe is in slot 1)
  startSlash(dir, slot = SABRE) {
    this.weapon = slot;
    this.slash = { dir, t: 0 };
  }
  // the pocket knife's hilt punched forward
  jab() {
    this.weapon = SABRE;
    this.jabT = BASH_TIME;
    this.slash = null;
  }
  // the boarding axe turned about (true: the spike leads)
  setAlt(v) {
    if (this.alt === !!v) return;
    this.alt = !!v;
    for (const k in this.melees) setAlt(this.melees[k], this.alt);
  }
  meleeModel(id) {
    if (!this.melees[id]) {
      const m = makeMelee(id);
      if (!m) return this.sabre;
      const W = WEAPONS[id];
      m.scale.setScalar(W.key === 'knife' || W.key === 'scalpel' ? 1.6 : W.key === 'poleaxe' ? 0.95 : W.key === 'forgehammer' ? 1.15 : W.key === 'knightsword' ? 1.1 : W.key === 'mace' ? 1.2 : W.fixed != null ? 1 : W.thrust ? 0.95 : W.key === 'swordbayo' ? 1.35 : 1.25);
      m.visible = false;
      setAlt(m, this.alt);
      this.arms.add(m);
      this.melees[id] = m;
      this.meleeFlames[id] = addBladeFlames(m, m.userData.axe, 0.1);
    }
    return this.melees[id];
  }
  // crossbow bolts stuck in him (0..BOLT_SPOTS.length), drawn where they went in
  setBolts(n) {
    n = Math.max(0, Math.min(BOLT_SPOTS.length, n | 0));
    if (n === (this.boltN || 0)) return;
    if (!this.boltMeshes) this.boltMeshes = [];
    while (this.boltMeshes.length < n) {
      const [x, y, z, ry, rx] = BOLT_SPOTS[this.boltMeshes.length];
      const b = makeBolt(1.6);
      b.position.set(x, y, z);
      b.rotation.set(rx, ry, 0, 'YXZ');
      b.traverse((o) => { o.castShadow = false; });
      this.body.add(b);
      this.boltMeshes.push(b);
    }
    this.boltMeshes.forEach((b, i) => { b.visible = i < n; });
    this.boltN = n;
  }
  setDead(v) {
    if (v === this.dead) return;
    this.dead = v;
    this.deadT = 0;
    if (!v) { this.loaded = true; this.reloadT = -1; this.slash = null; }
    this.spell = null;
  }
  muzzleWorld(out) {
    return this.musket.userData.rig.anchors.muzzle.getWorldPosition(out);
  }

  bonk() {
    this.bonkT = 0.6;
  }

  // st: {moving, sprint, sit, dance, ground, pitch,
  //      crouch, cling (0 | 'wall' | 'train'), clingL (left hand on it), burn (0 | 1 wiping | 2 down), stamp, leap, sticky (0..1), ads}
  animate(dt, st, time) {
    if (this.action) {
      this.action.t += dt;
      if (this.action.t >= this.action.dur) this.action = null;
    }
    const down = st.burn === 2 && !this.dead;
    const climbing = !!st.cling && st.moving && !down;
    const trapping = this.action && this.action.kind === 'trap';
    // tending a comrade, a Quick Mend's whirl, drinking a tonic
    const tending = !!this.tendKind && !down && !this.dead;
    const quick = this.action && this.action.kind === 'quick';
    const drinking = this.action && this.action.kind === 'drink';
    // bandaging himself (the Other slot's bandages)
    const bandaging = this.action && this.action.kind === 'bandage';
    // the hands are busy with something other than the weapon
    const busy = !down && (st.burn === 1 || st.stamp || climbing || trapping || tending || quick || drinking || bandaging);
    // blink
    this.blinkT -= dt;
    let eyeY = 1;
    if (this.blinkT < 0) {
      eyeY = 0.12;
      if (this.blinkT < -0.12) this.blinkT = 1.5 + Math.random() * 4;
    }
    if (this.bonkT > 0) eyeY = 0.25;
    for (const e of this.eyes) e.scale.y = 0.1 * eyeY;

    const moving = st.moving && !st.sit;
    this.speed += ((moving ? (st.sprint ? 1.6 : 1) : 0) - this.speed) * Math.min(1, dt * 8);
    this.walkPhase += dt * (this.corrupt ? 3.4 : 6 + 5 * this.speed) * (this.speed > 0.05 ? 1 : 0);
    const s = Math.sin(this.walkPhase);
    let bodyY = Math.abs(s) * 0.09 * this.speed;
    let tiltX = 0.08 * this.speed;
    let roll = s * 0.06 * this.speed;
    let rx = 0.3, ry = -0.05, rz = -0.32, lx = -0.08, ly = 0.05, lz = -0.72;
    this.arms.rotation.x = st.pitch * 0.85;
    this.head.rotation.x = st.pitch * 0.3;
    if (!st.ground && !st.sit) bodyY += 0.05;

    if (st.sit) {
      bodyY = -0.18;
      tiltX = -0.05;
      this.arms.rotation.x = 0.4;
    }
    if (!this.armed) {
      // relaxed: hands at the sides (or holding a mug out front)
      const sw = s * 0.25 * this.speed;
      rx = 0.5; ry = -0.25 + Math.abs(sw) * 0.2; rz = sw;
      lx = -0.5; ly = -0.25 + Math.abs(sw) * 0.2; lz = -sw;
      if (st.sit) { rx = 0.38; ry = -0.1; rz = -0.35; lx = -0.38; ly = -0.1; lz = -0.35; }
      if (this.holding) { rx = 0.32; ry = 0.12; rz = -0.5; }
      if (st.piano) {
        const k = time * 9;
        rx = 0.25; ry = -0.05 + Math.max(0, Math.sin(k)) * 0.06; rz = -0.55;
        lx = -0.25; ly = -0.05 + Math.max(0, Math.sin(k + 2)) * 0.06; lz = -0.55;
        this.arms.rotation.x = 0;
      }
    } else {
      const sw = s * 0.03 * this.speed;
      ry += sw;
      ly += sw;
    }
    if (st.dance) {
      const k = time * 7;
      bodyY = Math.abs(Math.sin(k)) * 0.22;
      roll = Math.sin(k) * 0.25;
      this.arms.rotation.x = 0;
      rx = 0.55; ry = 0.75 + Math.sin(k * 2) * 0.25; rz = -0.05;
      lx = -0.55; ly = 0.75 + Math.cos(k * 2) * 0.25; lz = -0.05;
    }
    // weapons
    let handsSet = false;
    const fighting = this.armed && !st.dance && !this.dead && !down && !busy;
    // what is in the slot in hand for this class
    const kit = this.kit;
    const mode = this.weapon === MUSKET ? kit.slot1 : this.weapon === SABRE ? kit.slot2 : this.weapon === SWAB_W ? 'swabC' : this.weapon === SHOT_W ? 'shot' : this.weapon === ITEM_W ? 'item' : 'book';
    for (const k in this.items) this.items[k].visible = false;
    const blade = mode === 'sabre' || mode === 'axe' || mode === 'melee';
    const mw = mode === 'melee' ? (this.weapon === MUSKET ? kit.w1 : kit.w2) : -1;
    const melee = mw >= 0 && fighting ? this.meleeModel(mw) : null;
    for (const k in this.melees) this.melees[k].visible = this.melees[k] === melee;
    this.jabT = Math.max(0, this.jabT - dt);
    const swabbing = fighting && (mode === 'swab' || mode === 'swabC');
    this.swabFancy.visible = swabbing && mode === 'swab';
    this.swab.visible = swabbing && mode === 'swabC';
    this.ballTool.visible = fighting && mode === 'shot';
    this.ballTool.userData.setCanister(this.canister);
    setShotKind(this.ballTool, this.hotShot ? 'hot' : this.caseShot ? 'case' : '', this.canister);
    this.musket.visible = kit.slot1 === 'gun' && (fighting ? mode === 'gun' : this.armed && !st.dance);
    this.sabre.visible = fighting && mode === 'sabre';
    this.axe.visible = fighting && mode === 'axe';
    this.hammerTool.visible = fighting && mode === 'hammer';
    this.fife.visible = fighting && mode === 'fife';
    for (const sk of this.sticks) sk.visible = false;
    this.book.visible = fighting && this.weapon === SPELLBOOK;
    // a volley gun's tripod unfolds (or folds away); a hand mortar shows its shell while loaded
    // (the Magicpiercer goes up slowly, in stages; its barrels turn as fast as `gatSpin` says)
    this.tripodK += ((this.tripod ? 1 : 0) - this.tripodK) * Math.min(1, dt * (this.musket.userData.tripodRate || 3));
    if (this.musket.userData.setTripod) this.musket.userData.setTripod(this.tripodK, 1.0);
    if (this.musket.userData.setSpin) this.musket.userData.setSpin(this.gatSpin || 0, dt);
    if (this.musket.userData.setShell) this.musket.userData.setShell(this.loaded);
    this.strikeT = Math.max(0, this.strikeT - dt);
    this.fifeK += ((fighting && mode === 'fife' && st.fife ? 1 : 0) - this.fifeK) * Math.min(1, dt * 9);
    this.packet.visible = false;
    this.grenadeMesh.visible = false;
    for (const k in this.charms) this.charms[k].visible = false;
    if (this.weapon !== SPELLBOOK || !fighting) this.spell = null;
    if (fighting && this.weapon === SPELLBOOK) {
      const B = TP_BOOK;
      this.book.position.set(B.p[0], B.p[1], B.p[2]);
      this.book.rotation.set(B.r[0], B.r[1], B.r[2]);
      lx = B.p[0] - 0.14; ly = B.p[1] - 0.08; lz = B.p[2] + 0.06;
      this.spell = tickSpell(this.spell, dt);
      if (this.spell) {
        const hr = this._hr;
        const ist = ignisHand(this.spell, TP_IGNIS, hr, time);
        rx = hr.x; ry = hr.y; rz = hr.z;
        this.packet.visible = ist.packet;
        this.packet.position.set(this.handR.position.x, this.handR.position.y + 0.16, this.handR.position.z);
        const fl = this.packet.userData.flame;
        fl.visible = ist.flame > 0;
        if (fl.visible) {
          const f = ist.flame * (0.9 + Math.random() * 0.2);
          fl.scale.set(0.09 * f, 0.18 * f * (0.9 + Math.random() * 0.25), 1);
        }
      } else if (this.grenade) {
        // the fire grenade held up, ready to throw
        rx = TP_IGNIS.hold[0]; ry = TP_IGNIS.hold[1] + Math.sin(time * 2.2) * 0.01; rz = TP_IGNIS.hold[2];
        this.grenadeMesh.visible = true;
        this.grenadeMesh.position.set(this.handR.position.x, this.handR.position.y + 0.17, this.handR.position.z);
        this.grenadeMesh.rotation.y += dt * (this.grenade === 2 ? 2 : 0.5);
        animateGrenade(this.grenadeMesh, this.grenade === 2, this.grenadeK, time);
      } else if (this.charm && this.charms[this.charm]) {
        // held up: a crackling hand, the bandages, the red powder or the tonic
        rx = TP_IGNIS.hold[0]; ry = TP_IGNIS.hold[1] + Math.sin(time * 2.2) * 0.01; rz = TP_IGNIS.hold[2];
        const m = this.charms[this.charm];
        m.visible = true;
        m.position.set(this.handR.position.x, this.handR.position.y + (this.charm === 'lightning' ? 0.02 : 0.12), this.handR.position.z);
        animateCharm(m, time);
      } else {
        rx = TP_IGNIS.idle[0]; ry = TP_IGNIS.idle[1]; rz = TP_IGNIS.idle[2];
      }
    } else if (swabbing) {
      // the swab in both hands, staff across the body and forward; working the bore, it pumps and twists
      const sw = mode === 'swab' ? this.swabFancy : this.swab;
      this.workT = st.swabbing ? this.workT + dt : 0;
      const pump = st.swabbing ? (1 - Math.cos(this.workT * 5.5)) * 0.5 : 0;
      if (st.swabbing) this.arms.rotation.x = 0.1;
      sw.position.set(0.18, -0.22 + (st.swabbing ? 0.18 : 0), -0.55 - pump * 0.45);
      sw.rotation.set(-0.35 + (st.swabbing ? 0.3 : 0), 0.22, st.swabbing ? this.workT * 2.2 : 0);
      sw.updateMatrix();
      const rh = this._hr.set(0, 0, 0.5).applyMatrix4(sw.matrix), lh = this._hl.set(0, 0, -0.15).applyMatrix4(sw.matrix);
      rx = rh.x; ry = rh.y; rz = rh.z;
      lx = lh.x; ly = lh.y; lz = lh.z;
    } else if (fighting && mode === 'shot') {
      // a round shot hugged at the chest
      const b = this.ballTool;
      this.arms.rotation.x = 0;
      b.position.set(0, -0.12, -0.36);
      rx = 0.13; ry = -0.15; rz = -0.34;
      lx = -0.13; ly = -0.15; lz = -0.34;
    } else if (fighting && mode === 'item') {
      // the Other slot's item: the standard held up on its staff, the spyglass (up at the eye while he looks through
      // it), or a bottle, the canteen or the bandages in the right hand
      const m = this.itemModel(this.itemKey);
      const sw = s * 0.25 * this.speed;
      lx = -0.45; ly = -0.3 + Math.abs(sw) * 0.2; lz = -0.05 - sw;
      this.glassK += ((this.glass && this.itemKey === 'spyglass' ? 1 : 0) - this.glassK) * Math.min(1, dt * 8);
      if (m) {
        m.visible = true;
        m.rotation.set(0, 0, 0);
        if (this.itemKey === 'standard') {
          this.arms.rotation.x = 0;
          m.position.set(0.42, -0.42, -0.28);
          m.rotation.set(0.08, 0.4, -0.06);
          animateItem(m, time, this.flagK, st.moving ? (st.sprint ? 1.8 : 1.3) : 0.8);
          m.updateMatrix();
          const r = this._hr.set(0, 0, 0).applyMatrix4(m.matrix), l = this._hl.set(0, 0.25, 0).applyMatrix4(m.matrix);
          rx = r.x; ry = r.y; rz = r.z; lx = l.x; ly = l.y; lz = l.z;
        } else if (this.itemKey === 'spyglass') {
          const k = this.glassK;
          if (k > 0.05) this.arms.rotation.x = st.pitch * (0.85 - 0.3 * k);
          m.position.set(0.32 - 0.26 * k, -0.06 + 0.58 * k, -0.4 + 0.05 * k);
          m.rotation.set(0, 0, 0);
          rx = m.position.x; ry = m.position.y - 0.06; rz = m.position.z + 0.05;
          if (k > 0.3) { lx = m.position.x - 0.02; ly = m.position.y - 0.06; lz = m.position.z - 0.4; }
        } else if (this.itemKey === 'shield') {
          // held up before the chest on the left arm; a bash drives it forward
          const k = this.sbashT > 0 ? Math.sin((1 - this.sbashT / 0.35) * Math.PI) : 0;
          m.position.set(-0.06, -0.1, -0.5 - k * 0.32);
          m.rotation.set(0.04 - k * 0.15, 0.12, 0);
          lx = m.position.x + 0.02; ly = m.position.y - 0.02; lz = m.position.z + 0.12;
          const sw2 = s * 0.2 * this.speed;
          rx = 0.44; ry = -0.32 + Math.abs(sw2) * 0.2; rz = -0.06 + sw2;
        } else {
          m.position.set(0.34, -0.04, -0.38);
          if (this.itemKey === 'tar') m.rotation.set(-0.3, 0, 0.2);
          animateItem(m, time);
          rx = m.position.x; ry = m.position.y - 0.06; rz = m.position.z + 0.02;
        }
      }
    } else if (fighting && mode === 'hammer') {
      // the hammer held ready; a blow brings it down in front
      const k = this.strikeT > 0 ? Math.sin((1 - this.strikeT / 0.3) * Math.PI) : 0;
      const h = this.hammerTool;
      h.position.set(0.34, -0.04 - k * 0.2, -0.38 - k * 0.18);
      h.rotation.set(-0.3 - k * 1.3, 0.2, -0.1);
      rx = h.position.x; ry = h.position.y - 0.03; rz = h.position.z;
      const sw = s * 0.25 * this.speed;
      lx = k > 0 ? -0.1 : -0.45; ly = k > 0 ? -0.35 : -0.3 + Math.abs(sw) * 0.2; lz = k > 0 ? -0.55 : -0.05 - sw;
    } else if (fighting && mode === 'fife' && this.instKey === 'drum') {
      // the drum slung at the waist, the sticks beating on its head
      const d = this.fife;
      this.fifeT += dt;
      this.arms.rotation.x = 0;
      d.position.set(0.02, -0.16, -0.36);
      d.rotation.set(0.3, 0, 0);
      d.updateMatrix();
      const ph = this.fifeT * 9, play = st.fife;
      const up = (o) => (play ? Math.max(0, Math.sin(ph + o)) * 0.12 : 0.05);
      rx = 0.2; ry = 0.06 + up(0); rz = -0.34;
      lx = -0.16; ly = 0.06 + up(Math.PI); lz = -0.34;
      const head = this._hr.set(0, 0.12, 0).applyMatrix4(d.matrix);
      [[rx, ry, rz], [lx, ly, lz]].forEach(([x, y, z], i) => {
        const sk = this.sticks[i];
        sk.visible = true;
        sk.position.set(x, y, z);
        _sd.set(head.x + (i ? -0.08 : 0.08) - x, head.y - y, head.z - z).normalize();
        sk.quaternion.setFromUnitVectors(_zAxis, _sd);
      });
    } else if (fighting && mode === 'fife' && (this.instKey === 'bugle' || this.instKey === 'horn')) {
      // a bugle or horn held down in the right hand, or raised to the lips
      const k = this.fifeK, f = this.fife, horn = this.instKey === 'horn';
      this.fifeT += dt;
      if (k > 0.05) this.arms.rotation.x = st.pitch * (0.85 - 0.55 * k);
      const lo = horn ? [0.3, -0.2, -0.42] : [0.34, -0.12, -0.4], hi = horn ? [-0.04, 0.47, -0.36] : [0, 0.5, -0.34];
      f.position.set(lo[0] + (hi[0] - lo[0]) * k, lo[1] + (hi[1] - lo[1]) * k, lo[2] + (hi[2] - lo[2]) * k);
      f.rotation.set(-1.1 * (1 - k) + 0.05 * k, 0.2 * (1 - k), 0);
      f.updateMatrix();
      const r = this._hr.copy(f.userData.gripR).applyMatrix4(f.matrix);
      rx = r.x; ry = r.y; rz = r.z;
      if (k > 0.3) {
        const l = this._hl.copy(f.userData.gripL).applyMatrix4(f.matrix);
        lx = l.x; ly = l.y; lz = l.z;
      } else {
        const sw = s * 0.25 * this.speed;
        lx = -0.45; ly = -0.3 + Math.abs(sw) * 0.2; lz = -0.05 - sw;
      }
    } else if (fighting && mode === 'fife') {
      // the fife lowered in the right hand, or raised across the lips and played
      const k = this.fifeK, f = this.fife;
      this.fifeT += dt;
      if (k > 0.05) this.arms.rotation.x = st.pitch * (0.85 - 0.55 * k);
      f.position.set(0.34 - 0.36 * k, -0.12 + 0.6 * k, -0.4 + 0.06 * k);
      f.rotation.set(0, 1.25 - 0.85 * k, -0.6 + 0.42 * k);
      f.updateMatrix();
      const bob = k > 0.5 ? Math.sin(this.fifeT * 14) * 0.012 : 0;
      const rIn = this._hr.set(0.12 + 0.16 * k, -0.04, 0).applyMatrix4(f.matrix);
      rx = rIn.x; ry = rIn.y + bob; rz = rIn.z;
      if (k > 0.3) {
        const lIn = this._hl.set(0.05, -0.04, 0).applyMatrix4(f.matrix);
        lx = lIn.x; ly = lIn.y - bob; lz = lIn.z;
      } else {
        const sw = s * 0.25 * this.speed;
        lx = -0.45; ly = -0.3 + Math.abs(sw) * 0.2; lz = -0.05 - sw;
      }
    } else if (fighting && blade) {
      // the sabre, an engineer's axe (the same cuts, a heavier swing), or one of the newer blades (the pikes thrust)
      const P = this._sp, axe = mode === 'axe', bl = axe ? this.axe : melee || this.sabre;
      const rate = axe ? WEAPONS[this.kit.hatchet ? HAND_AXE : AXE].rate : mw >= 0 ? bladeStats(mw, this.alt).rate || 1 : 1;
      const W0 = mw >= 0 ? WEAPONS[mw] : null;
      const rig = W0 && W0.fixed != null ? this.fixRig : this.thrustRig;
      const thrust = this.slash ? thrustsOn(W0, this.slash.dir) : !!W0 && !!W0.thrust;
      if (this.slash) {
        this.slash.t += dt * this.slashRate * rate;
        const stage = thrust ? thrustPose(this.slash.dir, this.slash.t, rig, P) : sabrePose(this.slash.dir, this.slash.t, this.sabreRig, P);
        if (stage === 'done') this.slash = null;
      } else if (thrust) thrustPose(0, 99, rig, P);
      else sabrePose(0, 99, this.sabreRig, P);
      // the forgehammer wound up over the shoulder, or held up across the body to parry
      if (W0 && W0.forge) {
        // (another soldier's wind-up is timed from when it began: windAt, performance.now ms)
        const wnd = this.windAt ? Math.min(1, (performance.now() - this.windAt) / (FORGE.full * 1000)) : this.wind;
        this.windK += ((this.slash ? 0 : wnd) - this.windK) * Math.min(1, dt * 9);
        this.parryK += ((!this.slash && this.parry ? 1 : 0) - this.parryK) * Math.min(1, dt * 14);
        setForgeGlow(bl, this.windK);
        if (this.windK > 0.005) {
          P.pos.y += 0.25 * this.windK; P.pos.z += 0.25 * this.windK;
          this._fq.setFromAxisAngle(this._fx.set(1, 0, 0), 1.0 * this.windK);
          P.quat.premultiply(this._fq);
        }
        if (this.parryK > 0.005) {
          P.pos.x -= 0.25 * this.parryK; P.pos.y += 0.2 * this.parryK; P.pos.z -= 0.1 * this.parryK;
          this._fq.setFromAxisAngle(this._fx.set(0, 0, 1), 1.3 * this.parryK);
          P.quat.premultiply(this._fq);
        }
      }
      const jk = jabK(this.jabT);
      if (jk > 0) P.pos.z -= jk * 0.35;
      bl.position.copy(P.pos);
      bl.quaternion.copy(P.quat);
      this.handR.position.copy(P.pos);
      rx = P.pos.x; ry = P.pos.y; rz = P.pos.z;
      const sw = s * 0.25 * this.speed;
      const h2 = bl.userData.hold2;
      if (h2) {
        // a two-handed piece: the off hand on the pole
        bl.updateMatrix();
        const l2 = this._hl.copy(h2).applyMatrix4(bl.matrix);
        lx = l2.x; ly = l2.y; lz = l2.z;
      } else { lx = -0.45; ly = -0.3 + Math.abs(sw) * 0.2; lz = -0.05 - sw; }
      this.handL.position.set(this.handL.position.x + (lx - this.handL.position.x) * Math.min(1, dt * 14), this.handL.position.y + (ly - this.handL.position.y) * Math.min(1, dt * 14), this.handL.position.z + (lz - this.handL.position.z) * Math.min(1, dt * 14));
      handsSet = true;
    } else if (fighting && mode === 'gun' && WEAPONS[this.gunId].pistol) {
      // held out one-handed; tipped up to the off hand to load
      let k = -1;
      if (this.reloadT >= 0) {
        const prev = this.reloadT;
        this.reloadT += dt * this.reloadRate;
        if (this.onReloadEvent) for (const [et0, name] of reloadEvents(this.gunId, this.reloadRounds)) { const et = et0 * this.evScale; if (prev < et && this.reloadT >= et) this.onReloadEvent(name); }
        if (this.reloadT >= this.reloadTime) {
          this.reloadT = -1;
          this.loaded = true;
        } else k = this.reloadT / this.reloadTime;
      }
      const rr = k >= 0 ? revolverReload(k) : { blend: 0, spin: 0 };
      const b = rr.blend;
      if (k >= 0) this.arms.rotation.x = st.pitch * (0.85 - b * 0.6);
      const px = 0.3 - b * 0.2, py = 0.04 - b * 0.1, pz = -0.5 + b * 0.18;
      const g = this.musket;
      g.position.set(px, py + this.kick * 0.03, pz + this.kick * 0.06);
      g.rotation.set(this.kick * 0.6 + b * 0.7, b * 0.5, b * 0.9);
      g.userData.rig.cyl.rotation.z = rr.spin;
      this.kick = Math.max(0, this.kick - dt * 6);
      rx = px; ry = py - 0.03; rz = pz + 0.03;
      const sw = s * 0.25 * this.speed;
      lx = -0.45 + (px - 0.12 + 0.45) * b; ly = -0.3 + Math.abs(sw) * 0.2 + (py + 0.05 + 0.3) * b; lz = -0.05 - sw + (pz - 0.1 + 0.05) * b;
    } else if (fighting && mode === 'gun') {
      if (this.reloadT >= 0) {
        const prev = this.reloadT;
        this.reloadT += dt * this.reloadRate;
        if (this.onReloadEvent) for (const [et0, name] of reloadEvents(this.gunId, this.reloadRounds)) { const et = et0 * this.evScale; if (prev < et && this.reloadT >= et) this.onReloadEvent(name); }
        if (this.reloadT >= this.reloadTime) {
          this.reloadT = -1;
          this.loaded = true;
        } else {
          this.arms.rotation.x = st.pitch * 0.15;
          this.reloadAnim.apply(drillTime(this.gunId, this.reloadT, this.reloadTime, this.reloadRounds), this._hr, this._hl);
          rx = this._hr.x; ry = this._hr.y; rz = this._hr.z;
          lx = this._hl.x; ly = this._hl.y; lz = this._hl.z;
        }
      }
      if (this.reloadT < 0) {
        this.reloadAnim.rest(this.loaded);
        this.musket.position.set(0.22, -0.02, -0.25 + this.kick * 0.12);
        this.musket.rotation.set(this.kick * 0.3, 0.06, 0);
        this.kick = Math.max(0, this.kick - dt * 4);
      }
    }
    if (this.musket.visible && (busy || down)) this.musket.visible = false;
    if (!fighting) this.axe.visible = this.hammerTool.visible = this.fife.visible = this.swab.visible = this.swabFancy.visible = this.ballTool.visible = false;
    // a floating reload: the gun is up over the shoulder, not in the hands
    if (this.floatGun.gunId !== this.gunId) this.floatGun.setGun(this.gunId);
    this.floatGun.update(dt, this.floatOn && !this.dead && this.armed);
    if (this.floatOn && this.weapon === MUSKET) this.musket.visible = false;
    // a floating instrument: up over the shoulder, playing itself (not in the hands as well)
    if (this.floatInst.instId !== this.instId) this.floatInst.setInst(this.instId);
    this.floatInst.update(dt, this.floatInstOn && !this.dead && this.armed);
    if (this.floatInst.group.visible && this.fife.visible) { this.fife.visible = false; for (const sk of this.sticks) sk.visible = false; }

    // ---- crouching: squash the torso, keep the head and hands round
    this.crouchK += (((st.crouch || trapping) && !st.sit && !down ? 1 : 0) - this.crouchK) * Math.min(1, dt * 10);
    const sq = 1 - 0.3 * this.crouchK;
    this.body.scale.y = sq;
    this.head.scale.y = this.arms.scale.y = 1 / sq;
    tiltX += 0.1 * this.crouchK;

    // ---- the new body actions
    const hold = (P) => { rx = P[0]; ry = P[1]; rz = P[2]; lx = P[3]; ly = P[4]; lz = P[5]; };
    if (down) {
      // burning on his back, writhing
      tiltX = -(Math.PI / 2 - 0.1);
      roll = Math.sin(time * 6) * 0.1;
      bodyY = 0.05;
      this.arms.rotation.x = 0;
      hold([0.45 + Math.sin(time * 9) * 0.12, 0.3 + Math.sin(time * 7) * 0.18, 0.05, -0.5 + Math.sin(time * 8 + 1) * 0.12, 0.3 + Math.cos(time * 6) * 0.18, 0.05]);
      for (const e of this.eyes) e.scale.y = 0.02;
    } else if (st.burn === 1) {
      // slapping out the flames on his arms
      const ph = time * 11;
      this.arms.rotation.x = 0;
      hold([0.15 - (Math.sin(ph) * 0.5 + 0.5) * 0.32, -0.12 + Math.cos(ph) * 0.06, -0.32, -0.15 + (Math.sin(ph + Math.PI) * 0.5 + 0.5) * 0.32, -0.16 + Math.cos(ph + Math.PI) * 0.06, -0.34]);
    } else if (st.stamp) {
      // stamping out a comrade's flames
      const ph = time * 7.5;
      bodyY += Math.abs(Math.sin(ph)) * 0.14;
      tiltX += 0.35;
      roll = Math.sin(ph) * 0.12;
      this.arms.rotation.x = 0;
      hold([0.52, -0.12, -0.1, -0.52, -0.12, -0.1]);
    } else if (trapping) {
      // kneeling with both palms pressed to the earth
      tiltX += 0.45;
      this.arms.rotation.x = 0;
      hold([0.2, -0.9, -0.5, -0.2, -0.9, -0.5]);
    } else if (tending) {
      // bent a little over his comrade, working the bandages (or the red powder) round in front
      const ph = time * 6;
      tiltX += 0.18;
      this.arms.rotation.x = 0.1;
      hold([0.12 + Math.cos(ph) * 0.14, 0.02 + Math.sin(ph) * 0.1, -0.62, -0.16 + Math.sin(ph * 0.5) * 0.05, -0.02 + Math.cos(ph) * 0.04, -0.6]);
      const m = this.charms[this.tendKind];
      if (m) {
        m.visible = true;
        m.position.set(this.handR.position.x, this.handR.position.y + 0.1, this.handR.position.z);
        animateCharm(m, time);
      }
    } else if (quick) {
      // Quick Mend: a frenzied blur of hands
      const ph = this.action.t * 34;
      this.arms.rotation.x = 0;
      hold([0.1 + Math.cos(ph) * 0.22, 0.05 + Math.sin(ph * 1.3) * 0.18, -0.55, -0.1 + Math.cos(ph + 2) * 0.22, 0.04 + Math.sin(ph * 1.1 + 1) * 0.18, -0.55]);
    } else if (drinking) {
      // the tonic tipped back at the lips
      const a = this.action, k = Math.min(1, a.t / 0.35) * (1 - Math.max(0, (a.t - a.dur + 0.3) / 0.3));
      this.arms.rotation.x = 0;
      hold([0.3 - k * 0.24, -0.05 + k * 0.5, -0.45 + k * 0.1, -0.45, -0.3, -0.05]);
      const m = this.drinkItem ? this.itemModel(this.drinkItem) : this.charms[this.drinkKind || 'tonic'];
      m.visible = true;
      m.position.set(this.handR.position.x, this.handR.position.y + 0.1, this.handR.position.z);
      m.rotation.set(-k * 1.8, 0, 0);
      if (!this.drinkItem) animateCharm(m, time);
    } else if (bandaging) {
      // wrapping bandages round his own arm
      const ph = this.action.t * 9;
      this.arms.rotation.x = 0;
      hold([-0.04 + Math.cos(ph) * 0.16, -0.08 + Math.sin(ph) * 0.12, -0.5, -0.08, -0.1, -0.5]);
      const m = this.itemModel('bandages');
      m.visible = true;
      m.position.set(this.handR.position.x, this.handR.position.y + 0.04, this.handR.position.z);
      m.rotation.set(ph, 0, 0);
    } else if (st.fly) {
      // flying: leaning into it
      tiltX += st.moving ? 0.45 : 0.1;
      bodyY += Math.sin(time * 3) * 0.05;
    } else if (climbing) {
      // hand over hand up the wall
      const ph = time * 9;
      this.arms.rotation.x = 0;
      hold([0.26, 0.45 + Math.max(0, Math.sin(ph)) * 0.3, -0.38, -0.26, 0.45 + Math.max(0, Math.sin(ph + Math.PI)) * 0.3, -0.38]);
    } else if (st.cling) {
      // hanging on: one hand on the wall (or the train), the other free
      const side = st.clingL ? -1 : 1;
      const grip = [side * 0.66, 0.32, -0.02];
      if (side < 0) { lx = grip[0]; ly = grip[1]; lz = grip[2]; } else { rx = grip[0]; ry = grip[1]; rz = grip[2]; }
      const aiming = this.kick > 0.05 || this.reloadT >= 0 || st.ads || this.slash || this.spell;
      if (st.cling === 'train' && !aiming) {
        // riding the outside of the train: facing forward, the free hand at his side with the weapon
        this.arms.rotation.x = 0;
        const fx = -side * 0.46, fy = -0.4, fz = 0.04;
        if (side < 0) { rx = fx; ry = fy; rz = fz; } else { lx = fx; ly = fy; lz = fz; }
        const w = [this.sabre, this.axe, ...Object.values(this.melees), this.hammerTool, this.fife, this.swab, this.swabFancy, this.ballTool, this.book].find((m) => m.visible) || this.musket;
        if (w.visible) {
          w.position.set(fx, fy + 0.06, fz - 0.02);
          w.rotation.set(-1.3, 0, 0);
        }
        roll = Math.sin(time * 14) * 0.02;
      }
    } else if (st.leap) {
      tiltX += 0.2;
    }

    this.sbashT = Math.max(0, this.sbashT - dt);
    // the corrupted: arms out before him, head lolling, a heavy lurch from side to side; a claw raked down; and the
    // first moments spent clawing up out of the earth
    let lean = 0;
    if (this.corrupt && !this.dead && !down) {
      const ph = this.walkPhase, mv = this.speed;
      tiltX = 0.22 + 0.06 * Math.sin(ph * 2) * mv;
      roll = Math.sin(ph) * 0.16 * mv + Math.sin(time * 0.7 + this.blinkT) * 0.03;
      bodyY = Math.max(0, Math.sin(ph)) * 0.07 * mv - 0.04;
      this.arms.rotation.x = 0.05;
      const bob = Math.sin(time * 2.1 + ph) * 0.04;
      rx = 0.24; ry = 0.12 + bob; rz = -0.72;
      lx = -0.24; ly = 0.08 - bob; lz = -0.68;
      if (this.clawT > 0) {
        const u = 1 - this.clawT / 0.55;
        const up = u < 0.4 ? u / 0.4 : 0, dn = u >= 0.4 ? Math.sin(((u - 0.4) / 0.6) * Math.PI) : 0;
        ry += up * 0.45 - dn * 0.35; rz += dn * -0.25 + up * 0.15;
        ly += up * 0.3 - dn * 0.25; lz += dn * -0.2;
        rx -= dn * 0.12; lx += dn * 0.12;
        tiltX += dn * 0.18;
        this.clawT -= dt;
      }
      lean = 0.28 + Math.sin(time * 0.9 + this.walkPhase * 0.2) * 0.08;
      if (this.heart) this.heart.material.opacity = 0.35 + Math.sin(time * 5 + ph) * 0.15 + Math.random() * 0.1;
    }
    if (this.riseT > 0) {
      const k = this.riseT / (this.riseDur || 1);
      bodyY = -1.9 * k * k;
      tiltX = 0.5 * k;
      ry = 0.5 + Math.sin(time * 12) * 0.12; ly = 0.5 + Math.cos(time * 12) * 0.12;
      this.riseT = Math.max(0, this.riseT - dt);
    }
    if (this.bonkT > 0) {
      this.bonkT -= dt;
      this.head.rotation.z = Math.sin(this.bonkT * 40) * 0.25 * this.bonkT;
    } else this.head.rotation.z = lean;

    if (this.dead) {
      // crumple backwards
      this.deadT += dt;
      const f = Math.min(1, this.deadT * 2.4);
      tiltX = -f * f * (Math.PI / 2 - 0.08);
      roll = f * 0.15;
      bodyY = 0.05 * f;
      rx = 0.45; ry = 0.3; rz = 0.1; lx = -0.5; ly = 0.25; lz = 0.15;
      this.arms.rotation.x = 0;
      for (const e of this.eyes) e.scale.y = 0.012;
    }
    if (this.nameTag) this.nameTag.visible = !this.dead && !down;
    const k = quick ? 1 : Math.min(1, dt * (this.reloadT >= 0 ? (this.tempo ? 60 : 30) : 14));
    if (handsSet && (busy || down || st.cling)) {
      // the sabre pose placed the right hand; let the action take it instead
      handsSet = false;
    }
    if (!handsSet) {
      this.handR.position.x += (rx - this.handR.position.x) * k;
      this.handR.position.y += (ry - this.handR.position.y) * k;
      this.handR.position.z += (rz - this.handR.position.z) * k;
      this.handL.position.x += (lx - this.handL.position.x) * k;
      this.handL.position.y += (ly - this.handL.position.y) * k;
      this.handL.position.z += (lz - this.handL.position.z) * k;
    }
    this.body.position.y += (bodyY - this.body.position.y) * Math.min(1, dt * 15);
    this.body.rotation.x = -tiltX;
    this.body.rotation.z = roll;
    // sticky residue, and Tempo's golden blur
    this.stickyK = (this.stickyK || 0) + ((st.sticky ? 1 : 0) - (this.stickyK || 0)) * Math.min(1, dt * 6);
    setSticky(this.handMat, this.goos, this.stickyK, this.skinC);
    const tempo = (this.tempo && this.reloadT >= 0) || quick;
    if (!(this.tempo && this.reloadT >= 0) && this.reloadT < 0) this.tempo = false;
    const flourish = this.action && this.action.kind === 'flourish';
    if (flourish) {
      const a = (this.action.t / this.action.dur) * Math.PI * 2.4;
      this.handR.position.set(0.05 + Math.cos(a) * 0.16, 0.15 + Math.sin(a) * 0.12, -0.5);
    }
    if (quick) { this.trailR.setColor(0x6aff8a); this.trailL.setColor(0x6aff8a); }
    else if (!flourish) this.trailL.setColor(0xffd25a);
    this.trailR.update(dt, tempo || flourish ? this.handR.position : null, 5);
    this.trailL.update(dt, tempo ? this.handL.position : null, 5);
    // Anger: red eyes and a burning blade
    const angry = this.rage && !this.dead;
    // (the corrupted's eyes burn violet)
    const glare = this.corrupt && !this.dead;
    this.eyeMat.color.setHex(angry ? 0xff2a14 : glare ? 0xd080ff : 0x0c0c0c);
    this.eyeMat.emissive.setHex(angry ? 0xaa1000 : glare ? 0x6a10c0 : 0x000000);
    for (const g of this.eyeGlows) {
      g.visible = angry || glare;
      if (angry || glare) g.material.opacity = 0.6 + Math.random() * 0.3;
    }
    setBladeFlames(this.sabreFlames, angry && this.sabre.visible, 0.1);
    setBladeFlames(this.axeFlames, angry && this.axe.visible, 0.11);
    for (const k in this.melees) setBladeFlames(this.meleeFlames[k], angry && this.melees[k].visible, 0.1);
    // wings: spread while flying, beating harder going up
    animateWings(this.wings, dt, time, this.wingsOn && !this.dead && !down ? 1 : 0, st.fly ? (st.climb ? 1 : st.moving ? 0.5 : 0.25) : 0);
    // Duplicate: the gun or blade in the right hand, mirrored into the left
    this.dual.update(this.dualOn && !this.dead && !this.action && this.armed ? this.heldPiece() : null);
    // the advanced spell technique: gold light about the master grimoire
    if (this.tome && !this.gild && this.masterBook) {
      this.gild = makeGild();
      this.gild.scale.setScalar(1);
      this.masterBook.add(this.gild);
    }
    if (this.gild) {
      this.gild.visible = this.tome && this.book === this.masterBook && this.book.visible;
      if (this.gild.visible) animateGild(this.gild, time);
    }
    if (this.markTag && this.marked) this.markTag.material.opacity = 0.6 + Math.sin(time * 6) * 0.3;
  }
  heldPiece() {
    if (this.weapon === MUSKET && this.musket.visible) return this.musket;
    for (const m of [this.sabre, this.axe, ...Object.values(this.melees)]) if (m.visible) return m;
    return null;
  }
  dualMuzzleWorld(out) {
    return this.dualOn ? this.dual.muzzleWorld(this.musket.userData.rig.anchors.muzzle, out) : null;
  }

  // world position of the right hand (for held props)
  handWorld(out) {
    return this.handR.getWorldPosition(out);
  }

  dispose() {
    if (this.nameTag) {
      this.nameTag.material.map.dispose();
      this.nameTag.material.dispose();
    }
  }
}

