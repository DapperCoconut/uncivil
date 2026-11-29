import * as THREE from 'three';
import { buildWorld } from '../shared/world.js';
import { StaticWorld, PhysEnv, stepCharacter, advanceTrains, stepClimb, swimmingAt } from '../shared/physics.js';
import { PLAYER, regionOf, viewRegion, TEAMS, DUEL, CORRUPT, MAPS, WATER, BOAT, waterAt, FORT_X, MARCH_X, CONVOY_X } from '../shared/constants.js';
import { CONVOY, convoyLayout, absentGroups, isConvoyGroup, carGroup, CAR_KINDS, RAILS_W } from '../shared/convoyplan.js';
import { ConvoyView } from './convoy.js';
import { rideOf, steamFor } from '../shared/train.js';
import { buildNavalWater, BoatViews, boatSeat, rowLocal, NavalHud } from './naval.js';
import { groundHeight } from '../shared/terrain.js';
import {
  TRAINS, trainSpeed, secondsToDeparture, cycleTime, ARRIVE_END, DOORS_OPEN, DOORS_CLOSE, DEPART, TRAIN_EXTENT,
} from '../shared/train.js';
import { buildParts, buildTerrain, TrainView, makeSky, ATMOS, buildCourtGround, buildTownGround, buildFortGround, buildMarchGround, buildMarchRiver } from './worldview.js';
import { Character } from './character.js';
import { FirstPersonRig, RELOAD_TIME, strikeAngle, makeGun, makePowderPacket, glowTexture, makeFireGrenade, animateGrenade, FloatingGun, FloatingInstrument, noteTexture, makeMortarShell, makeBolt } from './weapons.js';
import { StructureViews } from './structures.js';
import { STRUCTS, BUILD, REINFORCE, placeProblem, caltropsAt, CALTROP, structColliders, wallKind, moltenCover } from '../shared/structures.js';
import { makeInfernal } from './engkit.js';
import { CombatHud } from './combathud.js';
import {
  WEAPONS, MUSKET, SABRE, BLUNDERBUSS, REVOLVER, CARBINE, NAVY_PISTOL, DOUBLE_PISTOL, RIFLE, CLASSES, CHARGE, gunOf, defaultLoadout, NICKELS,
  MAX_BLOOD, F as CF, rayCharacter, raycastWorld, bladeDir, SHOT_REACH, rangeSpread,
  SPELLBOOK, IGNIS, SPELLS, MAX_GLYPHS, MANA, manaAt, castOf, FIREBALL, stepFireball, IGNIS_S, FLOAT_S, TEMPO_S, STICK_S,
  POWDER, powderPlan, TEMPO_RELOAD, STICK_SECONDS, FLOAT, TRAP, FIRE, poseOf, roundTime, FLAMES,
  RICO, STALL, GRENADE, GRENADE_W, stepGrenade, ricochetDir,
  AXE, STAKES_W, FIFE as FIFE_C, MEND_S, kitOf, hasGun, meleeIn, manaRegen, castCost, rayStructure,
  SWAB_W, SHOT_W, CANNON_W, LIGHTNING_W, CANISTER_W, ZAP, RAGE, TEND, QUICKMEND, WINGS, TONIC, F2, HELD_CASTS,
  HORSE_PISTOL, MOUSQUETON, FUSIL, BRASS_PISTOL, HAND_AXE, FUSIL_BURST, PACK, fusilMult, backfireChance, bladeOf, defaultBlades,
  bladeFits, GUNS, BLADES,
  PICKS, PIKE, PICKAXE, HEAVY_SABRE, SPADE, BOARD_AXE, BOARD_PIKE, KNIFE, slot1Fits, pickOf, bladeStats, slotOfBlade, AFFLICT,
  HIDE_S, glyphLoad, knowsGlyph, OFFER_CASTS, WHISKEY, PREMIUM, FLIGHT, GARDEN, DAGGER, REVIVE, CORPSE, HIDE, BLOODMANA, GHOSTFIRE,
  CLOUD, DUAL, HOLLOW, DAGGER_W, NUMB_W,
  BAYONET, SWORD_BAYONET, RIFLE_BAYONET, DOPPEL, PLUG_BAYONET, bayonetFor, barrelOf, gunStats, thrustsOn,
  REPEATER, DBL_BUSS, AXE_GUN, AXE_GUN_AXE, VOLLEY, MORTAR_W, SCALPEL, FIFE_W, DRUM_W, BUGLE_W, HORN_W,
  DRUM, HORN, BUGLE, FLOAT_INST, TRIPOD, MORTAR, manaFor,
  ITEM_W, TAR_I, CANTEEN_I, BANDAGES_I, MALT_I, SPYGLASS_I, STANDARD_I, SIEGE_I, TOME_I, ITEMS, itemFits, itemOf, defaultItems, hpMaxOf,
  TAR, CANTEEN, BANDAGES, MALT, SPYGLASS, STANDARD, SIEGE, TOME, itemSpeedK,
  STEEL_REV, PISTOL_BAYONET, STOCK_I, SPONTOON, ORN_KNIFE, MAGIC_I, AMMOBOX_I, PMORTAR_I, HOTSHOT_W, CASESHOT_W, PMSHELL_W, HOTCAN_W,
  STOCK, AMMOBOX, PMORTAR, chargeCost, bracesW, F3, CHARGE_S, bookKeys,
  SADDLE_I, GOLEM, GOLEM_W, powderMax, gunFits, winsFor, CUIRASS,
  KNIGHT_SWORD, POLEAXE, SHIELD_I, CLAW_W, SHIELD_BASH_W, SHIELD, PLATE, plated, hasBook, noMagic, wavesFor,
  FORGEHAMMER, TROWEL, INFERNAL_I, INFERNAL, FORGE, BUILD_HAMMER,
  PREPACK_I, powderPer, GRAPE_W, CHAIN_W, BAR_W, BLANK_W, DROWN_W, BUCKET, BRIDGE,
  CROSSBOW, BREECH_REV, BRIDLE, PROTOTYPE, BOLT, BREECH, breechHeat, PREPACK,
  MACE, MAGICPIERCER, GATLING, SHATTER, setupOf, packOf,
} from '../shared/combat.js';
import { GolemView } from './golems.js';
import { paintItem } from './inventory.js';
import { makeItemModel, animateItem } from './items.js';
import {
  CANNON, CSTATE, CSTATE_NAMES, clampAim, clampElev, workSpot, breechPos, muzzlePos, barrelDir, stepRoundShot, SHOT_STEP,
  CANISTER, SHOT_ROUND, SHOT_CANISTER, SHOT_CASE, SHOT_HOT, SHOT_HOTCAN, isCanLoad, SHOT_NAMES, CANNON_TOP, onCannonTop,
  SHOT_CHARGE, SHOT_CHAIN, SHOT_BAR, SHOT_GRAPE, NAVAL_SHOT, isNavalLoad, needsCharge, navalStateName, EXTRACT,
} from '../shared/cannon.js';
import { makePortableMortar, makeMortarBomb, makeCaseShot, makeHotShot } from './newkit.js';
import { CannonViews } from './cannons.js';
import { Net } from './net.js';
import { STATUS_URL } from './config.js';
import * as SFX from './audio.js';

const $ = (id) => document.getElementById(id);
const F_MOVE = 1, F_GROUND = 2, F_SIT = 4, F_DANCE = 8, F_SPRINT = 16, F_PIANO = 64;
const PIANO_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const PIANO_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];

// ============================================================== settings
const settings = {
  name: localStorage.getItem('uncivil.name') || '',
  view: localStorage.getItem('uncivil.view') || 'first',
  sens: Number(localStorage.getItem('uncivil.sens') || 1),
  vol: Number(localStorage.getItem('uncivil.vol') ?? 0.6),
  // third-person camera distance (scroll wheel), and shift-lock (Ctrl)
  zoom: Math.max(1.5, Math.min(14, Number(localStorage.getItem('uncivil.zoom') || 6))),
  shiftlock: localStorage.getItem('uncivil.lock') === '1',
};
function saveSettings() {
  try {
    localStorage.setItem('uncivil.name', settings.name);
    localStorage.setItem('uncivil.view', settings.view);
    localStorage.setItem('uncivil.sens', String(settings.sens));
    localStorage.setItem('uncivil.vol', String(settings.vol));
    localStorage.setItem('uncivil.zoom', String(settings.zoom));
    localStorage.setItem('uncivil.lock', settings.shiftlock ? '1' : '0');
  } catch {}
}

// nickels and guns bought from the gunsmith (no accounts: the purse lives in this browser)
const purse = (() => {
  try {
    const p = JSON.parse(localStorage.getItem('uncivil.purse') || 'null');
    if (p && typeof p === 'object') {
      return {
        n: Math.max(0, p.n | 0), w: Math.max(0, p.w | 0), fz: p.fz ? 1 : 0, owned: Array.isArray(p.owned) ? p.owned : [], loadout: Array.isArray(p.loadout) ? p.loadout : defaultLoadout(),
        blades: Array.isArray(p.blades) ? p.blades : defaultBlades(), items: Array.isArray(p.items) ? p.items : defaultItems(),
      };
    }
  } catch {}
  return { n: 0, w: 0, fz: 0, owned: [], loadout: defaultLoadout(), blades: defaultBlades(), items: defaultItems() };
})();
function savePurse() {
  try {
    localStorage.setItem('uncivil.purse', JSON.stringify(purse));
  } catch {}
}

// ============================================================== renderer & scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfc6a6, 40, 340);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 1400);
camera.rotation.order = 'YXZ';
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x5a4a30, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 55;
sun.shadow.camera.bottom = -55;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 300;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const sky = makeSky();
scene.add(sky);

// ============================================================== world
// signs use the "Rye" western font; give it a moment to load before painting them
await Promise.race([document.fonts?.load('40px Rye') ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
const W = buildWorld();
const statics = buildParts(W.parts);
scene.add(statics.root);
const terrain = buildTerrain(W.road, W.wheat);
terrain.userData.region = 'field';
scene.add(terrain);
const env = new PhysEnv(new StaticWorld(W.parts), W.trains.map((t) => t.parts), W.steamers.map((t) => t.parts), W.golems.map((t) => t.parts));
// the trains, the steamships that stand in for them on the Naval map, and the golems' flying coaches that carry the
// Union into Fort Sumter (one of them is drawn for each: see setMap)
const trainViews = [null], railViews = [null], steamViews = [null], coachViews = [null];
for (let i = 1; i < 5; i++) {
  const tv = new TrainView(TRAINS[i], W.trains[TRAINS[i].team]);
  tv.group.userData.region = TRAINS[i].kind === 'station' ? 'station' : 'field';
  scene.add(tv.group);
  trainViews.push(tv);
  railViews.push(tv);
  const sv = new TrainView(TRAINS[i], W.steamers[TRAINS[i].team], 'steam');
  sv.group.userData.region = 'none';
  scene.add(sv.group);
  steamViews.push(sv);
  const gv = new TrainView(TRAINS[i], W.golems[TRAINS[i].team], 'golem');
  gv.group.userData.region = 'none';
  dressGolemTrain(gv, TRAINS[i].team, W.golems[TRAINS[i].team].team, i);
  scene.add(gv.group);
  coachViews.push(gv);
}
// The golem team that draws a flying coach: great stone golems with wings of crystal, harnessed in pairs, each with a
// cuirassier in the saddle at the reins
function dressGolemTrain(tv, team, spots, i) {
  tv.golemTeam = spots.map((q, k) => {
    const gv = new GolemView(7000 + i * 10 + k, (team === 0 ? 205 : 355) + k * 12);
    gv.rise = 1;
    gv.root.scale.setScalar(q.scale);
    gv.root.position.set(q.x, q.y, q.z);
    gv.root.rotation.y = -Math.PI / 2;
    // wings: shards of crystal fanned out from the shoulders, in two sets that beat
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(s * 0.32, 0.95, -0.35);
      for (let f = 0; f < 4; f++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), gv.crystalMat);
        shard.scale.set(0.9 - f * 0.12, 0.05, 0.28);
        shard.position.set(s * (0.45 + f * 0.32), 0.05 - f * 0.03, 0.08 + f * 0.16);
        shard.rotation.y = s * (0.25 + f * 0.12);
        w.add(shard);
      }
      gv.body.add(w);
      wings.push({ g: w, s });
    }
    // the driver: a cuirassier of the side, sat up on its back
    const ch = new Character(team, '', false);
    ch.setClass(CLASSES.findIndex((c) => c.key === 'cuirassier'));
    ch.setArmed(false);
    ch.root.position.set(q.x, q.y + 0.97 * q.scale + 0.12, q.z);
    ch.root.rotation.y = -Math.PI / 2;
    tv.group.add(gv.root, ch.root);
    return { gv, wings, ch, phase: k * 0.7 };
  });
}
// beat the golems' wings (fast in flight, slowly at rest), and let the drivers sit their saddles. On the March they
// don't fly: their wings are folded away, and they walk (or gallop) their coaches along the road.
function animateGolemTrain(tv, dt, time, speed) {
  const k = Math.min(1, speed / 20), walk = G.map === 'march';
  for (const m of tv.golemTeam) {
    for (const w of m.wings) w.g.visible = !walk;
    if (walk) {
      m.gv.update(dt, Math.min(16, speed * 0.6), true, time);
      m.ch.animate(dt, { moving: false, sprint: false, ground: true, sit: true, dance: false, piano: false, pitch: 0 }, time);
      continue;
    }
    m.gv.update(dt, 0, false, time);
    const a = Math.sin(time * (3 + k * 6) + m.phase) * (0.25 + k * 0.45);
    for (const w of m.wings) w.g.rotation.z = w.s * (0.2 + a);
    m.gv.body.position.y = Math.sin(time * 2 + m.phase) * 0.06;
    m.ch.animate(dt, { moving: false, sprint: false, ground: true, sit: true, dance: false, piano: false, pitch: 0 }, time);
  }
}
// the Naval map: the water of the roads, and its dinghies
const navalWater = buildNavalWater();
navalWater.userData.region = 'naval';
scene.add(navalWater);
// the Fort map (Fort Sumter): Charleston harbour round it, and its island
const fortWater = buildNavalWater(FORT_X, { y: -0.22, amp: 0.55, color: 0x40625e, bed: 0x3a4232 });
fortWater.userData.region = 'fort';
scene.add(fortWater);
const fortGround = buildFortGround(FORT_X);
fortGround.userData.region = 'fort';
scene.add(fortGround);
// the March map: its fields and banks, and the river between
const marchGround = buildMarchGround(MARCH_X);
marchGround.userData.region = 'march';
scene.add(marchGround);
const marchRiver = buildMarchRiver(MARCH_X);
marchRiver.userData.region = 'march';
scene.add(marchRiver);
// the town map (Fredericksburg): its streets' ground
const townGround = buildTownGround(W.town);
townGround.userData.region = 'town';
scene.add(townGround);
// The battlefield this room fights on ('gettysburg' | 'town'): the field trains run to its depots (and are drawn there).
function setMap(map) {
  map = MAPS[map] ? map : 'gettysburg';
  if (G.map === map && env.map === map) return;
  G.map = map;
  env.setMap(map);
  // on the Naval map the trains are steamships, and the station's lie at the port; at Fort Sumter the Union's are the
  // golems' flying coaches, and the Confederacy's a steamship
  for (let i = 1; i < 5; i++) {
    const kind = rideOf(map, TRAINS[i].team), steam = kind === 'steam';
    const on = steam ? steamViews[i] : kind === 'golem' ? coachViews[i] : railViews[i];
    for (const v of [railViews[i], steamViews[i], coachViews[i]]) if (v !== on) v.group.userData.region = 'none';
    trainViews[i] = on;
    on.group.userData.region = TRAINS[i].kind === 'station' ? (steam ? 'port' : 'station') : map === 'town' ? 'town' : map === 'naval' ? 'naval' : map === 'fort' ? 'fort' : map === 'march' ? 'march' : map === 'convoy' ? 'convoy' : 'field';
  }
  // redraw what is shown where
  currentRegion = currentView = '';
}
// bar lights
const barLights = W.barLights.map((l) => {
  const pl = new THREE.PointLight(l.fire ? 0xff8a3a : 0xffd08a, 0, 28, 1.4);
  pl.position.set(l.x, l.y, l.z);
  pl.userData = { base: l.fire ? 18 : 45, fire: !!l.fire };
  scene.add(pl);
  return pl;
});

// the Appomattox courthouse (Corrupted mode): its painted grounds, and the candles, hearth and lanterns inside (and the
// fissure's violet glow)
const courtGround = buildCourtGround(W.court);
courtGround.userData.region = 'court';
scene.add(courtGround);
const courtLights = W.court.lights.map((l) => {
  const pl = new THREE.PointLight(l.color, 0, l.d, 1.5);
  pl.position.set(l.x, l.y, l.z);
  pl.userData = { base: l.i, fire: !!l.fire, pulse: !!l.pulse };
  scene.add(pl);
  return pl;
});

// region visibility
const regionObjects = [];
statics.root.traverse((o) => { if (o.userData.region) regionObjects.push(o); });
regionObjects.push(terrain, courtGround, townGround, navalWater, fortWater, fortGround, marchGround, marchRiver, ...railViews.slice(1).map((t) => t.group), ...steamViews.slice(1).map((t) => t.group), ...coachViews.slice(1).map((t) => t.group));
const boatViews = new BoatViews(scene, W.naval.boats, regionObjects);
// the Convoy map: the country streaming past the two trains, the track, the engineers' magic, the wheels, the golems
const convoyView = new ConvoyView(scene, W);
regionObjects.push(convoyView.root);
// The cars drawn for this battle (from its seed): every kind not drawn is taken away, as burned-down cover is
let convoySeed = 1, convoyCars = convoyLayout(1);
function applyConvoy(seed = convoySeed) {
  if (seed) { convoySeed = seed >>> 0; convoyCars = convoyLayout(convoySeed); }
  const gone = new Set(absentGroups(G.map === 'convoy' ? convoyCars : null));
  for (let team = 0; team < 2; team++) for (let slot = 0; slot < CONVOY.slots; slot++) for (const k of CAR_KINDS) {
    const id = carGroup(team, slot, k);
    if (gone.has(id)) env.burned.add(id); else env.burned.delete(id);
    statics.setBurned(id, gone.has(id));
  }
  convoyView.setBattle(convoySeed, G.map === 'convoy' ? convoyCars : null);
}
const navalHud = new NavalHud();
// currentRegion: the region as the rules see it ('field' at the courthouse too); currentView: the place drawn
// ('court' there)
let currentRegion = '', currentView = '';
function setRegion(region, view = region) {
  if (region === currentRegion && view === currentView) return;
  currentRegion = region;
  currentView = view;
  for (const o of regionObjects) o.visible = o.userData.region === view;
  const a = ATMOS[view];
  sky.material.uniforms.top.value.set(a.top);
  sky.material.uniforms.mid.value.set(a.mid);
  sky.material.uniforms.bottom.value.set(a.bottom);
  sky.material.uniforms.sunDir.value.set(...a.sunDir).normalize();
  sky.material.uniforms.sunColor.value.set(a.sun);
  scene.fog.color.set(a.fog);
  scene.fog.near = a.near;
  scene.fog.far = a.far;
  sun.color.set(a.sun);
  sun.intensity = a.sunI;
  hemi.color.set(a.hemiSky);
  hemi.groundColor.set(a.hemiGround);
  hemi.intensity = a.hemiI;
  for (const l of barLights) l.intensity = region === 'bar' ? l.userData.base : 0;
  for (const l of courtLights) l.intensity = view === 'court' ? l.userData.base : 0;
  SFX.setAmbience(view);
}

// ============================================================== particles (smoke, shards, stars)
const smokeTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const particles = [];
function spawnParticle(opts) {
  let obj;
  if (opts.sprite) {
    obj = new THREE.Sprite(new THREE.SpriteMaterial({ map: opts.map || smokeTex, color: opts.color, transparent: true, opacity: opts.opacity ?? 0.6, depthWrite: false, fog: true, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    obj.scale.setScalar(opts.size || 1);
  } else {
    obj = new THREE.Mesh(opts.geo || shardGeo, opts.mat);
    obj.scale.setScalar(opts.size || 1);
  }
  obj.position.copy(opts.pos);
  scene.add(obj);
  particles.push({ obj, vel: opts.vel.clone(), life: opts.life, max: opts.life, grow: opts.grow || 0, gravity: opts.gravity || 0, sprite: !!opts.sprite, opacity: opts.opacity ?? 0.6, spin: opts.spin || 0 });
}
const shardGeo = new THREE.TetrahedronGeometry(0.06);
const shardMat = new THREE.MeshStandardMaterial({ color: 0x3f8a4a, transparent: true, opacity: 0.8, roughness: 0.1 });
const starMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
const starGeo = new THREE.OctahedronGeometry(0.07);
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.obj);
      if (p.sprite) p.obj.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.vel.y -= p.gravity * dt;
    p.obj.position.addScaledVector(p.vel, dt);
    if (p.grow) p.obj.scale.multiplyScalar(1 + p.grow * dt);
    if (p.sprite) p.obj.material.opacity = p.opacity * (p.life / p.max);
    if (p.spin) p.obj.rotation.y += p.spin * dt;
  }
}

// ============================================================== props (mugs & bottles)
function makePropMesh(type) {
  const g = new THREE.Group();
  if (type === 'bucket') {
    // a wooden fire bucket: staves bound with iron hoops, a rope bail, and (when full) the water in it
    const wood = new THREE.MeshLambertMaterial({ color: 0x7a5230 }), iron = new THREE.MeshLambertMaterial({ color: 0x3a3a3e });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.36, 12, 1, true), wood);
    body.material.side = THREE.DoubleSide;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), wood);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.17;
    for (const y of [-0.11, 0.11]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(y > 0 ? 0.182 : 0.163, 0.012, 5, 16), iron);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = y;
      g.add(hoop);
    }
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.01, 4, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x9a8a68 }));
    bail.position.y = 0.17;
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.175, 12), new THREE.MeshStandardMaterial({ color: 0x5a6a68, roughness: 0.15, metalness: 0.2 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.13;
    g.userData.water = water;
    g.add(body, floor, bail, water);
  } else if (type === 'mug') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 12), new THREE.MeshLambertMaterial({ color: 0x9a6a3a }));
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12), new THREE.MeshLambertMaterial({ color: 0xfff4dc }));
    foam.position.y = 0.1;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), body.material);
    handle.position.x = 0.1;
    g.add(body, foam, handle);
  } else {
    const glass = new THREE.MeshStandardMaterial({ color: 0x2e6b3a, roughness: 0.1, transparent: true, opacity: 0.85 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10), glass);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.04, 0.12, 8), glass);
    neck.position.y = 0.16;
    g.add(body, neck);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
const props = new Map();
for (const s of W.propSpawns) {
  const id = props.size;
  const mesh = makePropMesh(s.type);
  mesh.position.set(s.x, s.y, s.z);
  // (the March map's fire buckets lie in its camps)
  mesh.userData.region = s.type === 'bucket' ? 'march' : 'bar';
  scene.add(mesh);
  regionObjects.push(mesh);
  props.set(id, { id, type: s.type, mesh, x: s.x, y: s.y, z: s.z, px: s.x, py: s.y, pz: s.z, holder: 0, broken: false, full: s.type === 'bucket' });
}

// ============================================================== game state
const net = new Net();
const me = {
  id: 0, team: 0, x: 0, y: 0, z: 0, vy: 0, ground: true, rider: 0, yaw: 0, pitch: 0,
  sit: null, dance: false, piano: false, moving: false, sprint: false,
  // riding a golem (its id, or 0)
  mount: 0,
  // combat
  weapon: MUSKET, hp: MAX_BLOOD, bleed: 0, dead: false, respawnAt: 0, killer: '', ads: false,
  slashCd: 0, lastSlashDir: 1, slashLock: false, aimDX: 0, aimDY: 0, swing: null, autoReloadT: -1, holdFireToastT: 0,
  // class
  cls: 0, charge: 0, buffUntil: 0, shotCd: 0, chargeToastT: 0,
  // magic: mana regenerates from `mana` as of `manaT` (performance.now ms); glyphs inscribed so far
  mana: MANA.max, manaT: 0, glyphs: [], drawing: false, flickX: 0, flickY: 0, flickLock: 0, ballN: 0, bookToastT: 0,
  // black powder in the flask; spells readied for the next reload (synced from the server)
  powder: POWDER.max, tempoNext: false, hotNext: false, hotRounds: 0, syncHoldT: 0, dry: false,
  // prepackaged cartridges left; crossbow bolts stuck in me; the breech revolver's heat (as of bheatAt, my ms), the
  // lock it is cooling under (until, my ms), its reloads this life and the chambers being charged (right click held:
  // {t, n}); my golem in the air (0 on the ground, 1 flying, 2 coming down to land)
  carts: PREPACK.carts, bolts: 0, bheat: 0, bheatAt: 0, bhLock: 0, breechN: 0, fan: null, gfly: 0,
  // the newer reload spells: readied for the next reload, and rounds loaded; the gun floating over the shoulder
  // while it loads itself ({t, dur, to}); the fire grenade in hand ({cookAt} in performance.now ms, 0 = not cooked)
  floatNext: false, ricoNext: false, stallNext: false, ricoRounds: 0, stallRounds: 0, floatReload: null, grenade: null, stallN: 0,
  // movement: crouching, sprinting (double-tap W), hanging on a wall or train (cling: 0, -1 wall, or train id), leaping
  crouch: false, h: PLAYER.H, eyeH: PLAYER.EYE, sprintLatch: false, lastW: 0, jumpEdge: false,
  stickUntil: 0, cling: 0, clingN: null, clingCd: 0, clingLeft: false, climbing: false, climbUp: false, climbPhase: 0, mantle: null,
  leap: null, floatAim: null, floatTarget: null, trapDipT: 0,
  // fire: 0, 1 wiping off a little fire, 2 down and burning; stampBy: the comrade stamping it out
  burn: 0, stampBy: 0, stamping: null, downK: 0,
  // the way the body faces (the camera is yaw/pitch); faceT keeps it on the camera after an attack
  bodyYaw: 0, faceT: 0, mvx: 0, mvz: 0,
  // the newer classes: a structure being laid out ({kind, x, z, ry, why}), the left button held, the hammer's
  // next blow, the fife being played, and a fife nearby (quicker reloads and building)
  plan: null, lmb: false, strikeCd: 0, fifeOn: false, inspired: false, planToastT: 0,
  // the field guns: a swab and a round shot carried (slots 4 and 5), the gun I am laying ({id}), when I last sent
  // my aim, and a moment of trusting my own prediction of what I carry over the server's word
  carrySwab: false, carryShot: 0, manning: null, aimSendT: 0, kitHoldT: 0, workPredT: 0, gunToastT: 0,
  // the newer spells: what is in the casting hand ('' | 'lightning' | 'bandage' | 'redpowder' | 'tonic'), Anger and
  // wings (until, performance.now ms), a tonic of my own to drink and its resistance (until), an offer from a comrade
  // ({from, kind, until}), and tending: `tend` = the comrade I tend, `tendBy` = the one tending me, `tendKind`
  charm: '', rageUntil: 0, wingsUntil: 0, tonic: false, tonicUntil: 0, offer: null, tend: 0, tendBy: 0, tendKind: '', flying: false, flapT: 0,
  // a fusil's packed charge (0..1), and whether R is pouring more in
  pack: 0, packing: false, packSndT: 0,
  // the newer blades: the boarding axe turned to its spike, the knife's next bash,
  // the spade's next dig, and hamstrung / stunned until (performance.now ms)
  boardAlt: false, bashReady: 0, digReady: 0, digToastT: 0, slowUntil: 0, stunUntil: 0,
  // the newest spells (performance.now ms, from the server): whiskey to drink and Numb, premium powder in the flask
  // and premium rounds loaded, unseen (Hide, or inside a dark cloud), blood magic, weapons doubled, hollow points
  whiskey: false, numbUntil: 0, premium: 0, premRounds: 0, hideUntil: 0, inCloud: false, bloodManaUntil: 0, dualUntil: 0,
  hollowNext: false, hollowRounds: 0,
  // bayonets: one fixed to the gun (Q), a doppel's bottom barrel plugged (E), the bayonet levelled at the crosshair
  // (right click, first person)
  fix: false, plug: false, level: false, fixT: 0,
  // the newest pieces: within earshot of a drum or a French horn, a bugle's call ringing (until, performance.now ms);
  // a volley gun's tripod ({up, t}: being set up / standing, or being packed away; null: packed); a hand mortar's
  // lit fuse (performance.now ms; 0: not lit); the bugle raised to sound (seconds left)
  // a musician's instrument floating over his shoulder and playing itself (Floating Reload) until (performance.now ms)
  floatInstUntil: 0,
  drummed: false, horned: false, bugleUntil: 0, tripod: null, mortarCook: 0, bugleUpT: 0, bugleToastT: 0,
  // the Other slot (from the server, times in performance.now ms): this life's share of the item left, a swig of water
  // working (and until), bandaging myself until, malt's high and crash until, the spyglass ready again at, marked by
  // an enemy's spyglass until, what is left of my standard's flag, a comrade's standard near me (0..1), the most blood
  // I can hold; and looking through the spyglass (right click held)
  itemUses: 0, water: false, waterUntil: 0, bandUntil: 0, maltUntil: 0, crashUntil: 0, glassAt: 0, markUntil: 0, flagHp: STANDARD.hp,
  rally: 0, hpMax: MAX_BLOOD, glassing: false, itemToastT: 0, itemHoldT: 0,
  // the officer's update (performance.now ms): the revolver stock clipped on, the variants of Charge running (flying,
  // standing firm, fire discipline), braced with the point out, the steel revolver's next stab; frozen by an enemy's
  // Time Stop (until), and my side's Time Stop running (until)
  stock: false, cflyUntil: 0, standUntil: 0, cfireUntil: 0, braced: false, stabReady: 0, frozenUntil: 0, tstopUntil: 0,
  // the artilleryman: what is left in the ammo box, the round picked in it, a round in its fire pot (done at, ms); the
  // portable mortar's shells, the one I set down (id), the one I man (id), its next shot (ms), my aim sent at
  box: [AMMOBOX.round, AMMOBOX.can, AMMOBOX.caseShot], boxSel: 0, heatUntil: 0, pmShells: PMORTAR.shells, pmId: 0, pmMan: 0, pmReady: 0, pmAimT: 0,
};
// my mana supply as I am kitted out now: { max, regen }
const maltState = () => (performance.now() < me.maltUntil ? 1 : performance.now() < me.crashUntil ? -1 : 0);
const myMana = () => manaFor(me.cls, purse.loadout, purse.blades, me.horned, { items: purse.items, water: me.water, bolts: me.bolts, rally: me.rally, stock: myStock(), malt: maltState() });
// the revolver stock clipped on to the gun in slot 1
const myStock = () => me.stock && myItem() === STOCK_I && myKit().slot1 === 'gun';
// the item in my Other slot (slot 4), or -1; its numbers; is it one that is taken up and used (not worn)?
const myItem = () => itemOf(me.cls, purse.items);
// prepackaged powder: cartridges in place of the flask
const prepacked = () => myItem() === PREPACK_I;
// the breech revolver in hand, and how hot it is now
const breechIn = () => me.weapon === MUSKET && myHasGun() && !!WEAPONS[myGun()].breech;
const heatNow = () => breechHeat(me.bheat, me.bheatAt, me.bhLock, performance.now());
const overheated = () => performance.now() < me.bhLock;
const myItemW = () => WEAPONS[myItem()] || null;
const itemActive = () => !!myItemW() && !myItemW().passive;
// high on malt, or crashing off it
const high = () => performance.now() < me.maltUntil && !me.dead;
const crashing = () => !high() && performance.now() < me.crashUntil && !me.dead;
// looking through the spyglass: right click held with it in hand
const glassNow = () => me.glassing && me.weapon === ITEM_W && myItem() === SPYGLASS_I && !me.dead && !viewModel?.action;
const manaNow = () => { const M = myMana(); return manaAt(me.mana, me.manaT, performance.now(), M.regen, M.max); };
const myGun = () => gunOf(me.cls, purse.loadout, purse.items);
// the slot-2 blade I carry for my class (the sabre, or a hand axe)
const myBlade = () => bladeOf(me.cls, purse.blades);
// the slot-1 blade I carry in place of my gun (or felling axe): a pike, a pickaxe, a spade; or -1
const myPick = () => pickOf(me.cls, purse.loadout);
// the musician's instrument carried (FIFE_W, DRUM_W, BUGLE_W or HORN_W), or -1
const myInst = () => myKit().inst;
// a doppel plugged with its plug bayonet; the bayonet fixed to my gun now (or -1)
const myPlug = () => me.plug && !!WEAPONS[myGun()].plug;
const myFix = () => (me.fix ? bayonetFor(myGun(), myBlade(), myPlug()) : -1);
// my gun's numbers as carried (a plugged doppel loads only its top barrel)
const myGunW = () => gunStats(myGun(), myPlug());
// what each slot holds for my class, and what is in my hands now: 'gun' | 'axe' | 'fife' | 'none' | 'sabre' | 'hammer' | 'melee' | 'book'
const myKit = () => kitOf(me.cls, myBlade(), myPick(), myFix(), purse.items);
// a firearm in my slot 1 (not a pike in its place)?
const myHasGun = () => myKit().slot1 === 'gun';
// up in a golem's saddle (aboard a train it rides folded away, and I stand like anyone else)
const riding = () => !!me.mount && !me.rider && !me.dead;
// soaked in the Naval map's water: no powder will take (prepackaged powder keeps dry in its oilskin)
const soggyNow = () => performance.now() < (me.soggyUntil || 0) && myItem() !== PREPACK_I;
// close enough to my side's stable (by our depot on the field) to call up a golem
const nearStable = () => (W.stables || []).some((st) => st.team === me.team && Math.hypot(st.x - me.x, st.z - me.z) < GOLEM.stable);
// the blade in my hand now (or -1)
const myMelee = () => meleeIn(me.cls, me.weapon, myBlade(), myPick(), myFix());
// hamstrung (heavy sabre) and stunned (a knife's hilt)
const slowed = () => performance.now() < me.slowUntil && !me.dead;
const stunned = () => performance.now() < me.stunUntil && !me.dead;
// slots 4 and 5 hold what was picked up at a field gun: a common swab ('swabC') and a round shot ('shot')
const slotMode = () => (me.weapon === MUSKET ? myKit().slot1 : me.weapon === SABRE ? myKit().slot2 : me.weapon === SWAB_W ? 'swabC' : me.weapon === SHOT_W ? 'shot' : me.weapon === ITEM_W ? 'item' : 'book');
const swabInHand = () => slotMode() === 'swab' || slotMode() === 'swabC';
const hammerOut = () => slotMode() === 'hammer' && !me.dead && regionOf(me.x) === 'field';
const buffed = () => performance.now() < me.buffUntil;
// the variants of Charge on me, and Time Stop: frozen by the enemy's, or my side's running
const cfly = () => performance.now() < me.cflyUntil && !me.dead;
const standing = () => performance.now() < me.standUntil && !me.dead;
const cfire = () => performance.now() < me.cfireUntil && !me.dead;
const timeFrozen = () => performance.now() < me.frozenUntil && !me.dead && regionOf(me.x) === 'field';
const ourStop = () => performance.now() < me.tstopUntil;
const sticky = () => performance.now() < me.stickUntil && !me.dead;
const raging = () => performance.now() < me.rageUntil && !me.dead;
const numb = () => performance.now() < me.numbUntil && !me.dead;
const hiddenMe = () => !me.dead && (performance.now() < me.hideUntil || me.inCloud);
const dualOn = () => performance.now() < me.dualUntil && !me.dead;
const bloodMagic = () => performance.now() < me.bloodManaUntil && !me.dead;
const winged = () => performance.now() < me.wingsUntil && !me.dead;
// standing still while bandaged (or bandaging): either of us jumping ends it
const tendLocked = () => !!(me.tend || me.tendBy) && !me.dead;
// the camera: `want` is where the scroll wheel puts it (0 = first person), `dist` eases towards it
const cam = { want: settings.view === 'third' ? settings.zoom : 0, dist: settings.view === 'third' ? settings.zoom : 0, shoulder: 0, saveT: 0 };
const firstPerson = () => cam.dist < 0.6;
function setZoom(want) {
  cam.want = want;
  if (want > 0) settings.zoom = want;
  const view = want > 0 ? 'third' : 'first';
  if (view !== settings.view) {
    settings.view = view;
    syncOptionInputs();
  }
  cam.saveT = 0.6;
}
const G = {
  state: 'menu',
  // the battlefield of the coming battle, and the saloon's vote on the next one ({map id: votes}, and mine)
  map: 'gettysburg', votes: null, myVote: '',
  phase: 'intermission', phaseEnd: 0, matchStart: 0, scores: [0, 0], results: null,
  roster: new Map(),
  others: new Map(),
  snaps: [],
  lastSend: 0,
  locked: false,
  resultsUntil: 0,
  // a private duel room; the duel party I am in ({id, host, members}) and a challenge waiting for my answer
  duel: false, party: null, invite: null,
  // the golems in the last snapshot
  golems: [],
  // Corrupted mode: the stand's state from the server ({st, w, n, next, left, res}), or null in the public war; the
  // corrupted just risen (id -> when), whose characters should climb out of the earth when they first appear
  siege: null, rising: new Map(),
};
let myChar = null;
let viewModel = null;
const hud = new CombatHud(renderer.domElement);

function matchTime() {
  if (G.state !== 'playing' || G.phase !== 'match') return -1;
  return (net.serverNow() - G.matchStart) / 1000;
}

// ============================================================== input
const keys = new Set();
addEventListener('keydown', (e) => {
  if (G.state !== 'playing') return;
  // the gunsmith's counter and the loadout page take the keys while they are open (the mouse is free)
  if (shopOpen) { if (!e.repeat) shopKey(e); return; }
  if (loadoutOpen && e.code === 'Escape') { closeLoadout(); return; }
  if (e.code === 'Tab') {
    e.preventDefault();
    showScoreboard(true);
    return;
  }
  if (!G.locked) return;
  if (e.repeat) return;
  keys.add(e.code);
  if (classMenuOpen) {
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].indexOf(e.code);
    if (i >= 0 && i < CLASSES.length) chooseClass(i);
    else if (e.code === 'KeyE') closeClassMenu();
    return;
  }
  if (me.piano) {
    const i = PIANO_KEYS.indexOf(e.key);
    if (i >= 0) {
      const n = PIANO_SCALE[i];
      SFX.pianoNote(n, 1);
      net.send({ t: 'note', n });
      pianoFlash = 0.25;
      return;
    }
  }
  if (e.code === 'KeyV') setZoom(cam.want > 0 ? 0 : settings.zoom);
  // Roblox-style shift-lock: the camera sits over the shoulder and the body follows it
  if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
    e.preventDefault();
    settings.shiftlock = !settings.shiftlock;
    saveSettings();
    SFX.uiClick();
    if (cam.want === 0) toast(`Shift-lock ${settings.shiftlock ? 'on' : 'off'} (scroll out to third person to see it)`);
  }
  // double-tap W to sprint
  if (e.code === 'KeyW') {
    const now = performance.now();
    if (now - me.lastW < 300) me.sprintLatch = true;
    me.lastW = now;
  }
  if (e.code === 'Space') { me.jumpEdge = true; if (me.manning) stopManning(); if (me.pmMan) leaveMortar(); if (me.braced) setBrace(false); }
  // frozen in the enemy's Time Stop: nothing but looking about
  if (timeFrozen() && e.code !== 'Tab' && e.code !== 'Escape') return;
  if (e.code === 'KeyE' && me.pmMan) { leaveMortar(); return; }
  // a challenge to a duel: Y takes it up, N turns it down
  if ((e.code === 'KeyY' || e.code === 'KeyN') && G.invite) { answerDuel(e.code === 'KeyY'); return; }
  // the map vote in the saloon: [ for Gettysburg, ] for Fredericksburg
  if ((e.code === 'BracketLeft' || e.code === 'BracketRight' || e.code === 'Backslash' || e.code === 'Quote' || e.code === 'Semicolon' || e.code === 'Comma') && voteOpen()) { castVote(e.code === 'BracketLeft' ? 'gettysburg' : e.code === 'Backslash' ? 'naval' : e.code === 'Quote' ? 'fort' : e.code === 'Semicolon' ? 'march' : e.code === 'Comma' ? 'convoy' : 'town'); return; }
  // up in a golem's saddle: E gets down (not aboard a train, where it rides folded away)
  if (e.code === 'KeyE' && me.mount) {
    if (me.rider) toast('Your golem is folded away aboard the train. Get down when you reach the far end.');
    else if (me.gfly) toast('You can\'t get down in the air! Press F to land first.');
    else { net.send({ t: 'mount', on: 0 }); SFX.uiClick(); }
    return;
  }
  // Stand Firm (Charge + Stick): E braces a pike or bayonet (unless there's something to do here)
  if (e.code === 'KeyE' && !me.pmMan && (me.braced || (standing() && braceW() >= 0)) && !interactTarget()) { setBrace(!me.braced); return; }
  // the book out: E inscribes the second glyph beyond the four flicks (Hide, for a Warlock or officer carrying a knife),
  // unless there's a comrade to accept a gift from or stamp out
  if (e.code === 'KeyE' && me.weapon === SPELLBOOK && bookKeys(myKit())[1] >= 0 && !me.dead && armedNow() && !me.burn) {
    const it = interactTarget();
    if (!it || (it.kind !== 'accept' && it.kind !== 'stamp')) { inscribe(bookKeys(myKit())[1]); return; }
  }
  if (e.code === 'KeyE') {
    // stall rounds in the air: E sends them flying (stamping out a burning comrade still comes first)
    // the hammer out on the field: E lays out stakes (unless there's something to do here)
    const doppel = me.weapon === MUSKET && !!WEAPONS[myGun()].plug && (myHasGun() || myFix() >= 0);
    const it = myStalls().length || hammerOut() || myMelee() >= 0 || doppel ? interactTarget() : null;
    const mw = myMelee();
    if (hammerOut() && !it) togglePlan('stakes');
    // a doppel: push the plug bayonet into the bottom barrel, or pull it out (unless there's something to do here)
    else if (doppel && !it && !myStalls().length) togglePlug();
    // a spade: bank earth against one of your works; a boarding axe: turn it about (unless there's something to do here)
    else if (mw >= 0 && WEAPONS[mw].reinforce && !it && spadeDig()) { /* digging */ }
    else if (mw >= 0 && WEAPONS[mw].alt && !it && !myStalls().length) toggleBoardAxe();
    else if (!(it && (it.kind === 'stamp' || it.kind === 'accept')) && releaseStalls()) { /* released */ }
    else interact();
  }
  if (e.code === 'Digit1' && !me.piano) setWeapon(MUSKET);
  if (e.code === 'Digit2' && !me.piano) setWeapon(SABRE);
  if (e.code === 'Digit3' && !me.piano) setWeapon(SPELLBOOK);
  if (e.code === 'Digit4' && !me.piano) takeItem();
  if (e.code === 'Digit5' && !me.piano && me.carrySwab) setWeapon(SWAB_W);
  if (e.code === 'Digit6' && !me.piano && me.carryShot) setWeapon(SHOT_W);
  if (e.code === 'KeyR') {
    if (me.weapon === SPELLBOOK) eraseGlyphs();
    // the ammo box: R picks the next round (round shot, canister, case shot)
    else if (slotMode() === 'item' && myItem() === AMMOBOX_I) boxCycle();
    else if (hammerOut()) togglePlan('caltrops');
    // a loaded fusil: hold R to pack more powder into the charge
    else if (slotMode() === 'gun' && WEAPONS[myGun()].packs && viewModel && viewModel.loaded && !viewModel.reloading) startPack();
    // a gun loading a barrel at a time (the volley gun): R again stops, keeping what is loaded
    else if (slotMode() === 'gun' && viewModel && viewModel.reloading && myGunW().perRound && !me.floatReload) stopReloadEarly();
    else startReload();
  }
  if (e.code === 'KeyQ') {
    // the hammer: a barricade; the book: Q inscribes the first glyph beyond the four flicks (Mend for the master grimoire,
    // Charge for an officer, else the pocket knife's Hide)
    if (hammerOut()) togglePlan(wallKind(myKit().trowel));
    else if (me.weapon === SPELLBOOK && bookKeys(myKit())[0] >= 0) { if (!me.dead && armedNow() && !me.burn) inscribe(bookKeys(myKit())[0]); }
    // beside my own portable mortar: pack it up
    else if (myPmNear()) packMortar();
    // the ammo box: Q puts the round in the fire pot first (red-hot shot, burning canister)
    else if (slotMode() === 'item' && myItem() === AMMOBOX_I) boxTake(true);
    // an ironclad's charge or grapeshot in the arms: tear it open and pour the powder into the flask
    else if (me.weapon === SHOT_W && isNavalLoad(me.carryShot)) {
      if (!EXTRACT[me.carryShot]) toast('There is no powder in chain or bar shot: it is all iron.');
      else if (soggyNow()) toast('You are soaked through: the powder would be ruined.');
      else net.send({ t: 'cext' });
    }
    // the officer's gun in hand, the revolver stock carried: clip it on, or take it off
    else if (me.weapon === MUSKET && !me.piano && myHasGun() && myItem() === STOCK_I) toggleStock();
    // a volley gun in hand: set it on its tripod, or pack it up
    else if (me.weapon === MUSKET && !me.piano && myHasGun() && WEAPONS[myGun()].tripod) toggleTripod();
    // the gun in hand: fix the bayonet, or take it off
    else if (me.weapon === MUSKET && !me.piano && ((myHasGun() && takesBayonet(myGun())) || myFix() >= 0)) toggleBayonet();
    else if (myKit().officer && performance.now() > me.chargeToastT) {
      me.chargeToastT = performance.now() + 3000;
      toast('Charge is a spell now: open the book (3), press Q to inscribe it, and click. It takes all your mana.');
    }
  }
  // carrying the pocket knife, H inscribes Hide too (as Q or E does)
  if (e.code === 'KeyH' && me.weapon === SPELLBOOK && myKit().knife && !me.dead && armedNow() && !me.burn) inscribe(HIDE_S);
  if (e.code === 'KeyT') {
    slashIntent();
    me.slashLock = !me.slashLock;
    me.aimDX = me.aimDY = 0;
    SFX.uiClick();
    toast(`Sabre direction ${me.slashLock ? 'locked' : 'unlocked'}`);
  }
  if (e.code === 'KeyG' && !me.piano) {
    me.dance = !me.dance;
    if (me.dance) me.sit = null;
  }
  // a tonic (or whiskey) a comrade gave me: F drinks it
  // up in a golem's saddle with the bridle: F flies (and lands); otherwise a tonic (or whiskey) a comrade gave me
  if (e.code === 'KeyF' && !me.piano) { if (riding() && myKit().bridle) toggleGolemFly(); else if (me.tonic) drinkTonic(); else if (me.whiskey) drinkWhiskey(); }
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'KeyR' && me.packing) stopPack(true);
  if (e.code === 'KeyW') me.sprintLatch = false;
  if (e.code === 'Tab') showScoreboard(false);
});
addEventListener('blur', () => { keys.clear(); if (me.packing) stopPack(true); });
addEventListener('mousemove', (e) => {
  if (!G.locked) return;
  // inscribing with the spellbook: the mouse draws glyphs instead of turning the head
  if (me.drawing) {
    flick(e.movementX, e.movementY);
    return;
  }
  const k = 0.0022 * settings.sens * (camera.fov / 72);
  me.aimDX += e.movementX;
  me.aimDY += e.movementY;
  me.yaw -= e.movementX * k;
  me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - e.movementY * k));
});
addEventListener('mousedown', (e) => {
  if (G.state !== 'playing') return;
  if (!G.locked) {
    if (e.target === renderer.domElement) requestLock();
    return;
  }
  if (timeFrozen()) return;
  if (e.button === 0) {
    me.lmb = true;
    if (heldProp()) throwHeld();
    // manning a portable mortar: the click fires it at the crosshair
    else if (me.pmMan) fireMortarPm();
    // a floating field gun under the crosshair: click and hold to drag it about
    else if (grabCannon()) { /* dragging */ }
    else attack();
  }
  if (e.button === 2) {
    if (me.plan) { me.plan = null; SFX.uiClick(); }
    else if (me.weapon === SPELLBOOK) startDrawing();
    // the breech revolver: right click held charges the chambers, letting go fires them all
    else if (slotMode() === 'gun' && breechIn()) startFan();
    else if (slotMode() === 'gun') me.ads = true;
    // the Other slot: look through the spyglass, or throw the canteen's water over a burning comrade
    else if (slotMode() === 'item') itemAlt();
    // a fixed bayonet: level it along the line of sight, to drive the point at the crosshair
    else if (me.weapon === MUSKET && myFix() >= 0) me.level = true;
    // the forgehammer: held up across the body to parry
    else if (myMelee() >= 0 && WEAPONS[myMelee()].forge) setParry(true);
    else if (myMelee() >= 0 && WEAPONS[myMelee()].bash) knifeBash();
    else if (myMelee() === KNIFE && performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 3000;
      toast(`The pocket knife no longer bashes. Its gift is Hide: open the book (3) and press ${bookKeys(myKit())[1] === HIDE_S ? 'E' : 'Q'} (or H).`);
    }
  }
  // middle-click: aim down the sights (toggle)
  if (e.button === 1) {
    e.preventDefault();
    if (slotMode() === 'gun') me.ads = !me.ads;
  }
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) { me.lmb = false; stopFife(); dropCannon(); if (me.windAt) forgeRelease(); }
  if (e.button === 2) { me.ads = false; me.drawing = false; me.level = false; me.glassing = false; if (me.parry) setParry(false); if (me.fan) releaseFan(); }
});
addEventListener('contextmenu', (e) => e.preventDefault());
// scroll: zoom smoothly from first person out to a far third-person view
addEventListener('wheel', (e) => {
  if (G.state !== 'playing' || !G.locked) return;
  const out = e.deltaY > 0;
  let w = cam.want;
  if (out) w = w <= 0 ? 1.5 : Math.min(14, w + Math.max(0.5, w * 0.2));
  else w = w <= 1.6 ? 0 : Math.max(1.5, w - Math.max(0.5, w * 0.17));
  setZoom(w);
}, { passive: true });
// no middle-click autoscroll
addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
// leaving mid-battle (e.g. a stray Ctrl+W while using shift-lock) asks first
addEventListener('beforeunload', (e) => {
  if (G.state === 'playing' && !G.switching) { e.preventDefault(); e.returnValue = ''; }
});
// if the browser won't hand the mouse back, the pause menu shows so a click can
const lockFailed = () => { if (G.state === 'playing' && !G.locked && !shopOpen) $('pause').classList.remove('hidden'); };
function requestLock() {
  renderer.domElement.requestPointerLock?.()?.catch?.(lockFailed);
}
document.addEventListener('pointerlockerror', lockFailed);
document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === renderer.domElement;
  if (!G.locked) closeClassMenu();
  // back in the game: the counter and the loadout page close
  if (G.locked) { if (shopOpen) closeShop(); closeLoadout(); }
  if (G.state === 'playing') $('pause').classList.toggle('hidden', G.locked || shopOpen);
  if (!G.locked) { keys.clear(); if (me.packing) stopPack(true); }
});

// ============================================================== interaction
let pianoFlash = 0;
function heldProp() {
  for (const p of props.values()) if (p.holder === me.id && !p.broken) return p;
  return null;
}
function trainSeatsNear(x, z) {
  const out = [];
  for (let i = 1; i < 5; i++) {
    const tr = env.trains[i];
    if (Math.abs(x - tr.wx) > 20 || Math.abs(z - tr.wz) > 4) continue;
    W.trains[TRAINS[i].team].seats.forEach((s) => out.push({ x: tr.wx + s.x, y: tr.wy + s.y, z: tr.wz + s.z, yaw: s.yaw, train: i, lx: s.x, ly: s.y, lz: s.z }));
  }
  return out;
}
function interactTarget() {
  if (me.boat) return { kind: 'boatOut', label: me.boatSeat === 0 ? 'Ship the oars and get out of the dinghy' : 'Get out of the dinghy' };
  if (me.piano || me.sit) return { kind: 'stand', label: 'Stand up' };
  if (me.manning) return { kind: 'unman', label: 'Leave the gun' };
  const held = heldProp();
  if (held) return { kind: 'drop', label: held.type === 'bucket' ? 'Put the bucket down' : `Drop the ${held.type}`, prop: held };
  let best = null, bd = Infinity;
  const region = regionOf(me.x);
  const consider = (d, t) => { if (d < bd) { bd = d; best = t; } };
  // a comrade offering bandages, red powder or a tonic: accept it
  if (me.offer && !me.dead && performance.now() < me.offer.until && !tendLocked()) {
    const p = soldierPos(me.offer.from);
    const d = p ? Math.hypot(p.x - me.x, p.z - me.z) : Infinity;
    const who = G.roster.get(me.offer.from)?.name || 'A comrade';
    const what = { bandage: 'bandage you', redpowder: 'fill your flask with red powder', tonic: 'give you a tonic', whiskey: 'give you whiskey', premium: 'give you premium powder', flight: 'give you wings' }[me.offer.kind] || 'give you something';
    if (d < TEND.reach + 1.5) consider(-3, { kind: 'accept', label: `Accept: ${who} offers to ${what}`, id: me.offer.from });
  }
  // a comrade burning on the ground: stamp it out
  if (!me.dead && !me.burn && !me.stamping) {
    for (const [id, o] of G.others) {
      if (o.team !== me.team || !o.engulf || o.dead || !o.char.root.visible) continue;
      const p = o.char.root.position;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d < FIRE.reach && Math.abs(p.y - me.y) < 1.5) consider(d - 2, { kind: 'stamp', label: `Stamp out the flames on ${G.roster.get(id)?.name || 'your comrade'}!`, id });
    }
  }
  // my golem, standing where I left it: up into the saddle
  if (!me.dead && !me.mount && region !== 'bar') {
    const g = G.golems.find((q) => q[1] === me.id && !q[4]);
    if (g) {
      const d = Math.hypot(g[5] - me.x, g[7] - me.z);
      if (d < GOLEM.mount && Math.abs(g[6] - me.y) < 2.5) consider(d - 0.8, { kind: 'mount', label: myItem() === SADDLE_I ? 'Climb up onto your golem' : 'Your golem: you need your saddle to ride it' });
    }
  }
  // the golems standing in a stable's stalls: anyone can see them, but only a cuirassier's saddle wakes one (of his own side)
  if (!me.dead && !me.mount && region === 'field') {
    for (const st of W.stables || []) for (const q of st.stalls || []) {
      const d = Math.hypot(q.x - me.x, q.z - me.z);
      if (d > GOLEM.mount + 0.5) continue;
      const label = st.team !== me.team ? 'The enemy\'s golems: they answer only to their own cavalry'
        : myItem() !== SADDLE_I ? 'A stone golem: only a cavalry saddle (the cuirassier\'s) wakes it'
        : G.phase !== 'match' ? 'A stone golem: it only answers the call during a battle'
        : 'Saddle up and ride into battle';
      consider(d + 0.2, { kind: 'stall', label, ok: st.team === me.team && myItem() === SADDLE_I && G.phase === 'match' });
    }
  }
  // another soldier in the saloon: challenge him to a duel (or take up his challenge)
  if (region === 'bar' && !G.duel && G.phase === 'intermission' && !me.dead) {
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    for (const [id, o] of G.others) {
      const r = G.roster.get(id);
      if (!r || r.bot || !o.char.root.visible) continue;
      if (G.party && G.party.members.some((q) => q.id === id)) continue;
      const p = o.char.root.position, dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
      if (d > DUEL.reach || Math.abs(p.y - me.y) > 1.5) continue;
      const facing = (dx * fx + dz * fz) / (d || 1);
      if (facing < 0.5) continue;
      const theirs = G.invite && G.invite.from === id;
      const full = G.party && G.party.members.length >= DUEL.max;
      if (!full || theirs) consider(d - facing + 0.6, { kind: 'duel', label: theirs ? `Take up ${r.name}'s challenge to a duel` : `Challenge ${r.name} to a duel${G.party ? ` (${G.party.members.length}/${DUEL.max})` : ''}`, id });
    }
  }
  if (region === 'bar') {
    const vd = Math.hypot(W.vendor.x - me.x, W.vendor.z - me.z);
    if (vd < 3.4 && !me.dead) consider(vd - 1.2, { kind: 'vendor', label: 'Talk to the gunsmith (buy guns)' });
    const pd = Math.hypot(W.piano.x - me.x, W.piano.z - me.z);
    if (pd < 1.8) consider(pd - 0.3, { kind: 'piano', label: 'Play the piano' });
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    for (const p of props.values()) {
      if (p.holder || p.broken) continue;
      const dx = p.x - me.x, dz = p.z - me.z, dy = p.y - (me.y + 1);
      const d = Math.hypot(dx, dz, dy);
      if (d > 2.6) continue;
      const facing = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1);
      consider(d - facing * 0.8 - 0.4, { kind: 'pick', label: `Pick up the ${p.type}`, prop: p });
    }
  }
  // the March: a fire bucket lying in a camp (or wherever it was put down)
  if (currentView === 'march' && region === 'field' && !me.dead && !me.burn && canFight() && !me.carryShot && !me.carrySwab && !me.mount) {
    for (const p of props.values()) {
      if (p.type !== 'bucket' || p.holder || p.broken) continue;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d > 2.4 || Math.abs(p.y - me.y) > 2) continue;
      consider(d - 0.3, { kind: 'pick', label: p.full ? 'Pick up the bucket (full of water)' : 'Pick up the bucket (empty: fill it at the river)', prop: p });
    }
  }
  // the Naval map (and Fort Sumter's harbour): a comrade struggling in the water (haul him out), a dinghy to sit down in
  if ((currentView === 'naval' || currentView === 'fort') && !me.dead && canFight()) {
    if (!me.swim && me.y > WATER.surface - 0.4) for (const [id, o] of G.others) {
      if (o.team !== me.team || o.dead || !((o.g3 | 0) & F3.SWIM)) continue;
      const p = o.char.root.position, d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d < WATER.haul && me.y - p.y < WATER.haulY + 0.4) consider(d - 3, { kind: 'haul', label: `Haul ${G.roster.get(id)?.name || 'your comrade'} out of the water!`, id });
    }
    if (!me.swim && me.y > WATER.surface - 0.3 && me.y < WATER.surface + 2.6) for (const q of boatViews.list) {
      const d = Math.hypot(q.x - me.x, q.z - me.z);
      if (d > BOAT.reach) continue;
      const free = q.seats.filter((v) => !v).length;
      if (free) consider(d - 0.3, { kind: 'boatIn', label: q.seats[0] ? `Get in the dinghy (${free} seat${free === 1 ? '' : 's'} free)` : 'Get in the dinghy and take the oars', q });
    }
  }
  // the field guns: man one at its trail, take its swab, a round shot from the pile of balls, or canister from its crate
  if (region === 'field' && !me.dead && canFight()) {
    for (const c of cannonViews.list) {
      if (Math.abs(c.x - me.x) > 6 || Math.abs(c.z - me.z) > 6 || Math.abs(c.y - me.y) > 2.5) continue;
      const bp = breechPos(c), bd = Math.hypot(bp.x - me.x, bp.z - me.z);
      if (bd < CANNON.manReach) consider(bd - 0.6, { kind: 'man', label: `Man the gun · ${c.racks ? navalStateName(c) : CSTATE_NAMES[c.state]}`, c });
      const cd = Math.hypot(c.x - me.x, c.z - me.z);
      if (!c.swabBy && !me.carrySwab && myKit().slot1 !== 'swab' && cd < CANNON.takeReach) consider(cd - 0.2, { kind: 'cswab', label: 'Take the swab', c });
      if (!me.carryShot && c.racks) {
        // an ironclad's rack: an empty charge, chain shot, bar shot or grapeshot
        const LBL = { charge: 'Take an empty charge (powder, no ball: load it under chain or bar shot)', chain: 'Take chain shot (a wide, wild swath; needs a charge under it)',
          bar: 'Take bar shot (heavy, smashes timber; needs a charge under it)', grape: 'Take grapeshot (nine heavy balls; carries its own charge)' };
        for (const k of ['charge', 'chain', 'bar', 'grape']) {
          const r = c.racks[k], rd = Math.hypot(r.x - me.x, r.z - me.z);
          if (rd < 1.0) consider(rd - 0.4, { kind: 'crack', label: LBL[k], c, what: k });
        }
      } else if (!me.carryShot) {
        const bd2 = Math.hypot(c.balls.x - me.x, c.balls.z - me.z), kd = Math.hypot(c.crate.x - me.x, c.crate.z - me.z);
        if (bd2 < CANNON.crateReach) consider(bd2 - 0.4, { kind: 'cshot', label: 'Take a round shot', c });
        if (kd < CANNON.crateReach) consider(kd - 0.4, { kind: 'ccan', label: 'Take canister (close-range grapeshot)', c });
      }
    }
    // a portable mortar of my side's: man it
    for (const m of pmViews.values()) {
      if (m.team !== me.team) continue;
      const d = Math.hypot(m.x - me.x, m.z - me.z);
      if (d < PMORTAR.man && Math.abs(m.y - me.y) < 2 && (!m.manBy || m.manBy === me.id)) {
        consider(d - 0.5, { kind: 'pman', label: `Man the mortar · ${m.shells} shell${m.shells === 1 ? '' : 's'} left${m.owner === me.id ? ' (Q packs it up)' : ''}`, m });
      }
    }
  }
  if (G.siege && currentView === 'court' && W.court.officer && !me.dead) {
    const o = W.court.officer, od = Math.hypot(o.x - me.x, o.z - me.z);
    if (od < 3.2 && Math.abs(o.y - me.y) < 1.5) {
      const busy = G.siege.st === 'fight';
      consider(od - 1, busy ? { kind: 'officerBusy', label: 'The recruiting officer: "Not now! See me when this wave is beaten."' } : { kind: 'officer', label: 'Talk to the officer (change class)' });
    }
  }
  if (region === 'station') {
    const off = W.officers.find((o) => o.team === me.team && !!o.port === (viewRegion(me.x) === 'port'));
    const od = off ? Math.hypot(off.x - me.x, off.z - me.z) : Infinity;
    if (od < 3.2 && !me.dead) consider(od - 1, { kind: 'officer', label: 'Talk to the officer (change class)' });
  }
  const seats = W.seats.filter((s) => s.region === region || s.region === viewRegion(me.x)).concat(trainSeatsNear(me.x, me.z));
  for (const s of seats) {
    const d = Math.hypot(s.x - me.x, s.z - me.z);
    if (d < 1.5 && Math.abs(s.y - me.y) < 1.2) consider(d, { kind: 'sit', label: 'Sit down', seat: s });
  }
  return best;
}
function interact() {
  if (me.dead) return;
  const t = interactTarget();
  if (!t) return;
  SFX.uiClick();
  if (t.kind === 'stand') {
    me.sit = null;
    me.piano = false;
  } else if (t.kind === 'drop') {
    net.send({ t: 'throw', id: t.prop.id, drop: 1, dx: -Math.sin(me.yaw), dy: 0, dz: -Math.cos(me.yaw) });
  } else if (t.kind === 'pick') {
    net.send({ t: 'pick', id: t.prop.id });
  } else if (t.kind === 'stamp') {
    startStamping(t.id);
  } else if (t.kind === 'accept') {
    net.send({ t: 'accept', id: t.id });
    me.offer = null;
  } else if (t.kind === 'man') {
    startManning(t.c);
  } else if (t.kind === 'unman') {
    stopManning();
  } else if (t.kind === 'pman') {
    manMortar(t.m);
  } else if (t.kind === 'cswab' || t.kind === 'cshot' || t.kind === 'ccan') {
    takeGunKit(t.c, t.kind === 'cswab' ? 'swab' : t.kind === 'ccan' ? 'canister' : 'shot');
  } else if (t.kind === 'crack') {
    takeGunKit(t.c, t.what);
  } else if (t.kind === 'boatIn') {
    net.send({ t: 'boat', k: 'sit', id: t.q.id });
  } else if (t.kind === 'boatOut') {
    net.send({ t: 'boat', k: 'stand' });
  } else if (t.kind === 'haul') {
    net.send({ t: 'haul', id: t.id });
  } else if (t.kind === 'officer') {
    openClassMenu();
  } else if (t.kind === 'mount') {
    if (myItem() !== SADDLE_I) itemToast('No saddle, no ride: only a cuirassier can ride a golem.');
    else net.send({ t: 'mount', on: 1 });
  } else if (t.kind === 'stall') {
    if (!t.ok) itemToast(t.label);
    else if (manaNow() < 5) itemToast('Not enough mana to wake a golem.');
    else net.send({ t: 'mount', on: 1, stall: 1 });
  } else if (t.kind === 'duel') {
    if (G.invite && G.invite.from === t.id) answerDuel(true);
    else net.send({ t: 'duelAsk', id: t.id });
  } else if (t.kind === 'vendor') {
    openShop();
  } else if (t.kind === 'sit') {
    me.sit = { ...t.seat };
    me.dance = false;
    me.yaw = t.seat.yaw;
    me.pitch = 0;
  } else if (t.kind === 'piano') {
    me.sit = { x: W.piano.x, y: W.piano.y, z: W.piano.z, yaw: W.piano.yaw, train: 0 };
    me.piano = true;
    me.dance = false;
    me.yaw = W.piano.yaw;
    me.pitch = -0.25;
  }
}
// stamping out a burning comrade (the server times it; we stand over them until it is done)
function startStamping(id) {
  me.stamping = { id, t: 0, stepT: 0 };
  me.crouch = false;
  me.ads = false;
  me.drawing = false;
  me.cling = 0;
  viewModel.startAction('stamp', FIRE.stamp + 0.4);
  net.send({ t: 'stamp', id });
}
function throwHeld() {
  const p = heldProp();
  if (!p) return;
  const cp = Math.cos(me.pitch);
  if (p.type === 'bucket') {
    // throw its water where you look (it puts out whatever burns where it lands)
    if (!p.full) return itemToast('The bucket is empty: wade into the river with it to fill it.');
    if (performance.now() < (me.pourT || 0)) return;
    me.pourT = performance.now() + 500;
    camera.getWorldDirection(_aim);
    net.send({ t: 'pour', d: [+_aim.x.toFixed(4), +_aim.y.toFixed(4), +_aim.z.toFixed(4)] });
    p.full = false;
    return;
  }
  net.send({ t: 'throw', id: p.id, dx: -Math.sin(me.yaw) * cp, dy: Math.sin(me.pitch), dz: -Math.cos(me.yaw) * cp });
}

// ============================================================== the recruiting officer (class menu)
let classMenuOpen = false;
const OFFICER_LINES = [
  'Fall in, soldier. What\'ll it be?',
  'The front needs every kind of man. Choose.',
  'Sign here, and mind the ink.',
];
// what a class carries, slot by slot, for the recruiting officer's cards
function kitText(i) {
  const k = kitOf(i, bladeOf(i, purse.blades), pickOf(i, purse.loadout));
  const s1 = k.slot1 === 'gun' ? WEAPONS[gunOf(i, purse.loadout)].name : k.slot1 === 'melee' ? WEAPONS[k.w1].name : k.slot1 === 'axe' ? 'Felling Axe' : k.slot1 === 'fife' ? WEAPONS[k.inst].name : k.slot1 === 'swab' ? 'Artilleryman\'s Swab' : null;
  const it = WEAPONS[itemOf(i, purse.items)];
  return [s1, k.slot2 === 'hammer' ? (k.trowel ? 'Trowel' : 'Hammer') : WEAPONS[k.w2] ? WEAPONS[k.w2].name : 'Sabre', k.book === false ? null : k.grimoire ? 'Master Grimoire' : 'Spellbook', it ? it.name : null].filter(Boolean).join(' · ');
}
function renderClassMenu() {
  $('classCards').innerHTML = CLASSES.map((c, i) => {
    const lockW = (purse.w | 0) < winsFor(i), lockF = !!wavesFor(i) && !purse.fz, locked = lockW || lockF;
    return `<div class="class-card ${i === me.cls ? 'current' : ''} ${locked ? 'locked' : ''}">
      <kbd>${i + 1}</kbd><div class="cc-name">${c.name}${locked ? ' 🔒' : ''}</div><div class="cc-gun">${kitText(i)}</div>
      <div class="cc-blurb">${escapeHtml(c.blurb)}</div>${i === me.cls ? '<div class="cc-cur">Current</div>' : ''}
      ${lockW ? `<div class="cc-lock">Win ${winsFor(i)} battles to sign up · ${purse.w | 0} / ${winsFor(i)}</div>` : ''}
      ${lockF ? `<div class="cc-lock">Hold the Appomattox courthouse through ${wavesFor(i)} waves of the corrupted (main menu: The Fallen)</div>` : ''}</div>`;
  }).join('');
}
function openClassMenu() {
  classMenuOpen = true;
  $('classLine').textContent = OFFICER_LINES[Math.floor(Math.random() * OFFICER_LINES.length)];
  renderClassMenu();
  $('classMenu').classList.remove('hidden');
}
function closeClassMenu() {
  if (!classMenuOpen) return;
  classMenuOpen = false;
  $('classMenu').classList.add('hidden');
}
function chooseClass(c) {
  if (wavesFor(c) && !purse.fz) {
    SFX.dryClick();
    toast(`The Juggernaut's plate is earned at Appomattox: hold the courthouse through ${wavesFor(c)} waves of the corrupted.`);
    return;
  }
  if ((purse.w | 0) < winsFor(c)) {
    SFX.dryClick();
    toast(`The ${CLASSES[c].name}s take only proven soldiers: win ${winsFor(c)} battles first (you have won ${purse.w | 0}).`);
    return;
  }
  SFX.uiClick();
  net.send({ t: 'cls', c });
  closeClassMenu();
}
function applyClass(c) {
  const changed = c !== me.cls;
  // the mana I have stays; only the rate it returns at changes
  if (changed) { me.mana = manaNow(); me.manaT = performance.now(); }
  me.cls = c;
  if (changed) { me.fix = me.plug = me.level = false; }
  if (!viewModel) return;
  if (changed) viewModel.setPlug(false);
  viewModel.setKit(myKit());
  myChar.setClass(c, myGun(), myBlade(), myPick(), myFix(), myPlug());
  armGun();
  if (changed) {
    me.charge = 0;
    me.floatReload = null;
    me.ricoRounds = me.stallRounds = me.hotRounds = 0;
    me.glyphs = [];
    me.plan = null;
    stopFife();
    // a Warlock has nothing in slot 1
    if (me.weapon === MUSKET && kitOf(c).slot1 === 'none') setWeapon(SABRE);
    const nm = CLASSES[c].name;
    const what = myHasGun() ? `armed with a ${WEAPONS[myGun()].name.toLowerCase()}` : `carrying ${kitText(c).toLowerCase().replace(/ · /g, ', ')}`;
    toast(`You are now ${/^[AEIOU]/.test(nm) ? 'an' : 'a'} ${nm}, ${what}.`);
    if (c === 3) toast('Engineer: 1 axe, 2 hammer. With the hammer out, Q lays out a barricade, E stakes, R caltrops; click to place, then hold the click to build.');
    else if (c === 4) toast('Warlock: your grimoire knows Mend. With the book out (3), press Q to inscribe it (and E for Hide, if you carry the pocket knife): Mend alone heals you; Mend + Float heals everyone near; Mend + Tempo heals the comrade you aim at; Mend + Stick repairs works.');
    else if (c === 5) toast(myInst() === BUGLE_W ? 'Musician: deal damage to charge the bugle (1); when it is full, take it up and click to sound the call: double damage for everyone near you.'
      : `Musician: hold the click with the ${WEAPONS[myInst()].name.toLowerCase()} (1) to play. ${myInst() === DRUM_W ? 'Comrades nearby swing faster' : myInst() === HORN_W ? 'Comrades nearby hit harder and regain mana faster' : 'Comrades nearby reload and build faster'} while you play.`);
    else if (c === 7) toast(`Cuirassier: your cuirass turns blades and some balls, but leaves room for only ${powderMax(7)} powder. Ride the train to the field, take your saddle (4) to the stables beside your depot and click to call up a golem. Riding drains mana; E gets down.`);
    else if (c === 6) toast('Artilleryman: your own swab (1) cleans and rams a field gun more than twice as fast. Fetch a round shot from a gun\'s crate (E), load it at the muzzle, ram it, then man the trail (E) and fire.');
    else if (c === 8) toast('Juggernaut: 1 the poleaxe (huge reach, very slow), 2 the knight\'s sword, 4 the shield: held up, it turns every ball from the front; click to bash. Your plate shrugs off balls and blades and the enemy\'s spells, but fire roasts you.');
  }
  viewModel.setGauntlets(plated(c));
  if (me.weapon === SPELLBOOK && !myKit().book) setWeapon(SABRE);
}
// take up the gun the loadout says this class carries (issued loaded)
function armGun() {
  if (!viewModel) return;
  // a different gun: no bayonet fixed, no plug in it; a bayonet that no longer fits (the sword bayonet put away) is off
  if (viewModel.gunId !== myGun() && (me.fix || me.plug)) { me.fix = me.plug = me.level = false; viewModel.setPlug(false); }
  if (me.fix && myFix() < 0) me.fix = false;
  // the blades (slot 2's, and a slot-1 blade in place of the gun) as the loadout says
  const k = myKit();
  if (viewModel.kit.w1 !== k.w1 || viewModel.kit.w2 !== k.w2 || viewModel.kit.slot1 !== k.slot1 || viewModel.kit.slot2 !== k.slot2 || viewModel.kit.inst !== k.inst) {
    viewModel.setKit(k);
    myChar.setClass(me.cls, myGun(), myBlade(), myPick(), myFix(), myPlug());
    me.swing = null;
    if (!WEAPONS[k.w2]?.alt) { me.boardAlt = false; viewModel.setAlt(false); myChar.setAlt(false); }
  }
  // the Other slot's item gone (another class, or put away on the loadout page): the hands go to the blade
  if (me.weapon === ITEM_W && !itemActive()) setWeapon(myKit().slot2 === 'none' ? SPELLBOOK : SABRE);
  const g = myGun();
  if (viewModel.gunId === g) return;
  viewModel.setGun(g);
  myChar.setGun(g);
  me.autoReloadT = -1;
  me.shotCd = 0;
  me.ads = false;
}

// ============================================================== the saloon gunsmith (shop) and the loadout
// The shop and the loadout page are worked with the mouse: opening the shop lets go of the pointer.
let shopOpen = false;
let shopTab = 0, shopSel = -1;
const VENDOR_LINES = [
  'Finest iron this side of the Mississippi. Nickels only, friend.',
  'Every piece here has a story. Most end badly for the other fella.',
  'Win a battle, bring me your nickels, and I\'ll make it worth your while.',
  'No credit. Not after what happened to the last fella.',
  'That fusil? Pack her gentle. I\'ve swept up what\'s left of men who didn\'t.',
];
// a slot-2 blade; any blade at all (slot 1's pikes and picks too)
const isBlade = (g) => g === SABRE || !!(WEAPONS[g] && WEAPONS[g].melee);
const isMeleeW = (g) => isBlade(g) || !!(WEAPONS[g] && WEAPONS[g].slot1);
// (c: the class it is for: a class's own blade, the cuirassier's heavy sabre, comes with it)
const owns = (g, c = -1) => g === SABRE || !WEAPONS[g].price || purse.owned.includes(g) || (c >= 0 && CLASSES[c].blade === g);
// an item for the Other slot (or ITEM_W itself: carrying nothing there)
const isItemW = (g) => g === ITEM_W || !!(WEAPONS[g] && WEAPONS[g].item);
// what slot 1 holds for class c: a blade in place of the gun, else the felling axe or the gun
function slot1Of(c) {
  const pk = pickOf(c, purse.loadout);
  return pk >= 0 ? pk : kitOf(c).slot1 === 'axe' ? AXE : kitOf(c).slot1 === 'fife' ? FIFE_W : gunOf(c, purse.loadout);
}
// what a class can carry: in slot 1 its firearms (standard issue first) and the blades that can take their place
// (`guns`), and its slot-2 blades
function wares(c) {
  // a cuirassier: nothing in slot 1, or a carbine or fusil
  const opt = CLASSES[c].optGuns;
  const guns = opt ? [...(CLASSES[c].pick != null ? [] : [CLASSES[c].gun]), ...opt]
    : kitOf(c).slot1 === 'gun' ? GUNS.filter((g) => WEAPONS[g].cls === c && !WEAPONS[g].retired).sort((a, b) => WEAPONS[a].price - WEAPONS[b].price) : [];
  const picks = PICKS.filter((g) => slot1Fits(g, c)).sort((a, b) => WEAPONS[a].price - WEAPONS[b].price);
  const slot2 = kitOf(c).slot2;
  const blades = slot2 === 'sabre' ? [SABRE, ...BLADES.filter((b) => bladeFits(b, c))] : slot2 === 'hammer' ? BLADES.filter((b) => bladeFits(b, c)) : [];
  // the Other slot: the items this class can carry, the cheapest first
  const items = ITEMS.filter((g) => itemFits(g, c)).sort((a, b) => WEAPONS[a].price - WEAPONS[b].price);
  return { guns: [...guns, ...picks], blades, items };
}
// the classes with something for sale
const SHOP_TABS = CLASSES.map((c, i) => i).filter((i) => { const w = wares(i); return [...w.guns, ...w.blades, ...w.items].some((g) => WEAPONS[g].price > 0); });
const equippedFor = (g, c) => (isItemW(g) ? (g === ITEM_W ? itemOf(c, purse.items) < 0 : itemOf(c, purse.items) === g) : isBlade(g) ? bladeOf(c, purse.blades) === g : slot1Of(c) === g);
const fitsText = (g) => (isItemW(g) ? (WEAPONS[g].item && WEAPONS[g].item.length >= CLASSES.length ? 'every class' : (WEAPONS[g].item || []).map((c) => CLASSES[c].name).join(', '))
  : isMeleeW(g) ? (WEAPONS[g].melee || WEAPONS[g].slot1 || CLASSES.map((c, i) => i)).map((c) => CLASSES[c].name).join(', ') : CLASSES.filter((c, i) => gunFits(g, i)).map((c) => c.name).join(', '));
// the "no gun" card of a class that may go without one (the cuirassier)
const noGun = (g, c) => g === CLASSES[c].gun && !!CLASSES[c].optGuns && CLASSES[c].pick == null;

// ---- stats, as bars: each scaled against the best of its kind
const shotDamage = (W) => (W.slug || 0) + (W.pellets ? (W.pellets - (W.slug ? 1 : 0)) * W.damage : W.damage);
const GUN_MAX = {
  dmg: Math.max(...GUNS.map((g) => shotDamage(WEAPONS[g]))),
  range: Math.max(...GUNS.map((g) => WEAPONS[g].range)),
};
const logK = (v, lo, hi) => Math.max(0.04, Math.min(1, (Math.log(hi) - Math.log(v)) / (Math.log(hi) - Math.log(lo))));
// what an instrument does, for the shop's stat rows
const INST_STATS = {
  fife: [['Effect', 1, 'Reloads ×1.5'], ['Building', 1, '×1.75'], ['Earshot', 14 / 16, `${FIFE_C.radius} m`]],
  drum: [['Effect', 1, `Swings ×${DRUM.rate}`], ['Earshot', DRUM.radius / 16, `${DRUM.radius} m`]],
  horn: [['Damage', 1, `×${HORN.damage}`], ['Mana', 1, `×${HORN.mana} regen`], ['Earshot', HORN.radius / 16, `${HORN.radius} m`]],
  bugle: [['Damage', 1, `×${BUGLE.damage} for ${BUGLE.dur}s`], ['Charge', 1, `${BUGLE.max} damage`], ['Earshot', 1, `${BUGLE.radius} m`]],
};
// what each item does, for the shop's stat rows
const ITEM_STATS = {
  tar: [['Damage', TAR.damage / 30, `up to ${TAR.damage} · ${TAR.radius} m`], ['Fire', 0.4, 'a little fire'], ['Uses', WEAPONS[TAR_I].uses / 4, `${WEAPONS[TAR_I].uses} a life`]],
  canteen: [['Mana', 1, `×${CANTEEN.mana} for ${CANTEEN.dur}s`], ['Douse', 1, `a comrade, ${CANTEEN.reach} m`], ['Uses', WEAPONS[CANTEEN_I].uses / 4, `${WEAPONS[CANTEEN_I].uses} a life`]],
  bandages: [['Heal', BANDAGES.heal / 40, `${BANDAGES.heal} over ${BANDAGES.dur}s`], ['Bleeding', 1, 'stopped at once'], ['Uses', WEAPONS[BANDAGES_I].uses / 4, `${WEAPONS[BANDAGES_I].uses} a life`]],
  malt: [['High', 1, `${MALT.dur}s: ×${MALT.speed} speed, ×${MALT.rate} attacks`], ['Reload', 1, `×${MALT.reload}`], ['Mana', 1, `×${MALT.mana} while high`], ['Crash', 0.3, `${MALT.crash}s: ×${MALT.slow} speed, slow mana`]],
  spyglass: [['Mark', 1, `${SPYGLASS.mark}s · ×${SPYGLASS.damage} damage`], ['Range', 1, `${SPYGLASS.range} m`], ['Readying', 0.4, `${SPYGLASS.reload}s`]],
  standard: [['Speed', 1, `×${STANDARD.speed} for comrades`], ['Mana', 1, `×${STANDARD.mana} regen`], ['Reach', STANDARD.radius / 16, `${STANDARD.radius} m`]],
  siegearmor: [['vs balls', 1 - SIEGE.shot, `×${SIEGE.shot}`], ['vs blades', 1 - SIEGE.melee, `×${SIEGE.melee}`], ['Fire', 0.1, 'a little becomes a blaze'], ['Mana', SIEGE.mana, 'halved']],
  tome: [['Mana', 1, `×${TOME.regen} regen`], ['Helping', 1, `×${TOME.help} quicker`], ['Healing', 1, `×${TOME.heal}`], ['Blood', TOME.hp / 100, `${TOME.hp}`]],
  stock: [['Accuracy', 1, `×${1 / STOCK.spread} truer`], ['Damage', 1, `×${STOCK.damage}`], ['Reload', 0.3, `×${STOCK.reload} longer`], ['Mana', STOCK.mana, `×${STOCK.mana} regen`]],
  magicpistol: [['Damage', WEAPONS[MAGIC_I].damage / 45, `${WEAPONS[MAGIC_I].damage} · ×${WEAPONS[MAGIC_I].headMult} head`], ['Reload', 1, `${WEAPONS[MAGIC_I].reload}s`], ['Range', WEAPONS[MAGIC_I].range / 340, `${WEAPONS[MAGIC_I].range} m`], ['Mana', 0.75, `−${WEAPONS[MAGIC_I].manaLess}`]],
  ammobox: [['Round shot', 1, `${AMMOBOX.round}`], ['Canister', 1, `${AMMOBOX.can}`], ['Case shot', 1, `${AMMOBOX.caseShot} · bursts overhead`], ['Red-hot', 1, `${WEAPONS[HOTSHOT_W].damage} · sets the field ablaze`]],
  infernal: [['Damage', INFERNAL.damage / 110, `up to ${INFERNAL.damage} · ${INFERNAL.radius} m`], ['Digging in', 0.5, `${INFERNAL.plant}s, standing still`], ['Uses', 0.25, '1 a life']],
  pmortar: [['Damage', PMORTAR.damage / 80, `up to ${PMORTAR.damage} · ${PMORTAR.radius} m`], ['Range', 1, `${PMORTAR.min}–${PMORTAR.range} m`], ['Shells', 1, `${PMORTAR.shells}`]],
  prepack: [['Cartridges', 1, `${PREPACK.carts} a life · one a reload`], ['Reload', 1, `×${PREPACK.reload} the time`], ['Water', 1, 'never soggy']],
};
function statList(g) {
  const W = WEAPONS[g];
  if (!W || g === ITEM_W) return [];
  if (W.item) return (ITEM_STATS[W.key] || []).map(([l, k, v]) => ({ l, k, v }));
  if (W.instrument) return (INST_STATS[W.instrument] || []).map(([l, k, v]) => ({ l, k, v }));
  // the engineer's slot-2 tools
  // the cuirassier's bridle
  if (W.bridle) return [
    { l: 'Flying', k: GOLEM.fly.sprint / 24, v: `${GOLEM.fly.speed}–${GOLEM.fly.sprint} m/s · up to ${GOLEM.fly.ceiling} m` },
    { l: 'Mana', k: GOLEM.drain / GOLEM.fly.drain, v: `${GOLEM.fly.drain} a second aloft (${GOLEM.drain} on the ground)` },
    { l: 'Keys', k: 1, v: 'F flies · Space climbs · C dives · F lands' },
  ];
  if (W.tool) return W.trowel ? [{ l: 'Builds', k: 1, v: 'sandbags (Q), stakes, caltrops' }, { l: 'Sandbags', k: STRUCTS.sandbags.hp / STRUCTS.barricade.hp, v: `${STRUCTS.sandbags.hp} · proof vs balls & fire` }]
    : [{ l: 'Builds', k: 1, v: 'a barricade (Q), stakes, caltrops' }, { l: 'Barricade', k: 1, v: `${STRUCTS.barricade.hp} · stops the enemy's balls` }];
  if (isMeleeW(g)) {
    // the boarding axe shows both grips
    const A = W.alt ? bladeStats(g, true) : null;
    const rows = [
      { l: 'Damage', k: W.damage / 30, extra: A ? A.damage / 30 : 0, v: `${W.damage}${A ? `/${A.damage}` : ''}${W.headMult > 1 ? ` · ×${W.headMult} head` : ''}` },
      { l: 'Swing', k: 0.3 / W.cooldown, v: `${W.cooldown}s${A ? `/${A.cooldown}s` : ''}` },
      { l: 'Reach', k: W.reach / 3.6, v: `${W.reach} m` },
      { l: 'Bleed', k: W.bleed / 17, v: `${W.bleed}${A ? `/${A.bleed}` : ''}` },
    ];
    if (W.chargeLess) rows.push({ l: 'Charge', k: 1, v: `costs ${W.chargeLess} less mana` });
    if (W.chargeSize) rows.push({ l: 'Charge', k: 1, v: `fills ${W.chargeSize} places: + one glyph` });
    // the forgehammer: wound up, and the parry
    if (W.shatter) rows.push({ l: 'vs armour', k: 1, v: `${Math.round(SHATTER.through * 100)}% gets through · ${SHATTER.blows} blows shatter it` });
    if (W.forge) rows.push({ l: 'Wound up', k: 1, v: `×${FORGE.max} in ${FORGE.full}s · kills to the head` }, { l: 'Parry', k: 1, v: `right click · stuns ${FORGE.stun}s` });
    // the surgical knife: more mana, quicker
    if (W.manaCap) rows.push({ l: 'Mana', k: Math.min(1, W.manaCap / 1.5), v: `${Math.round(MANA.max * W.manaCap)} · ×${W.manaRegen || 1} regen` });
    return rows;
  }
  const dmg = W.volley ? W.cap * W.damage : shotDamage(W);
  const dmgTxt = W.mortar ? `up to ${MORTAR.damage} · ${MORTAR.radius} m blast` : W.volley ? `${W.cap}×${W.damage}` : W.slug ? `${W.slug} + ${W.pellets - 1}×${W.damage}` : W.pellets ? `${W.pellets}×${W.damage}` : `${W.damage}`;
  // the Magicpiercer: rounds a second, wind-up and setting up in place of the reload
  if (W.gatling) return [
    { l: 'Damage', k: (W.damage / W.rof) / 120, v: `${W.damage} a round · ${Math.round(1 / W.rof)} a second` },
    { l: 'Rounds', k: 1, v: `${W.cap} a life · no reload` },
    { l: 'Wind-up', k: 0.25, v: `${GATLING.spin}s` },
    { l: 'Set up', k: 0.15, v: `${GATLING.setup}s · can't move` },
    { l: 'Range', k: W.range / GUN_MAX.range, v: `${W.range} m` },
  ];
  const reloadTxt = W.breech ? `${BREECH.fast}s ×${BREECH.quick}, then ${W.reload}s` : W.perRound ? `${(W.reload / W.cap).toFixed(1)}s ea.` : `${W.reload}s`;
  const extra = W.manaCap ? [{ l: 'Mana', k: W.manaCap / 1.5, v: `${Math.round(MANA.max * W.manaCap)} (halved)` }] : [];
  if (W.breech) extra.push({ l: 'Fan', k: 1, v: 'right click held: all six at once' }, { l: 'Heat', k: 0.4, v: `overheats: burns you, ${BREECH.lock}s to cool` });
  if (W.manaReload) extra.push({ l: 'Powder', k: 1, v: 'none: each reload costs ' + W.manaReload + ' mana' });
  if (W.bolt) extra.push({ l: 'Bolts', k: 1, v: `stick: −${Math.round(BOLT.mana * 100)}% mana, −${Math.round(BOLT.regen * 100)}% regen each` });
  return [...statRowsGun(W, dmg, dmgTxt, reloadTxt), ...extra];
}
function statRowsGun(W, dmg, dmgTxt, reloadTxt) {
  return [
    { l: 'Damage', k: dmg / GUN_MAX.dmg, extra: W.packs ? (dmg * fusilMult(0.95)) / GUN_MAX.dmg : 0, v: W.packs ? `${dmg}–${Math.round(dmg * fusilMult(0.95))}` : dmgTxt },
    { l: 'Shots', k: W.cap / 6, v: `${W.cap}` },
    { l: 'Reload', k: Math.max(0.06, 1 - (W.perRound ? W.reload / W.cap : W.reload) / 13), v: reloadTxt },
    { l: 'Range', k: W.range / GUN_MAX.range, v: `${W.range} m` },
    { l: 'Accuracy', k: logK(W.ads, 0.0008, 0.08), v: W.ads <= 0.004 ? 'fine' : W.ads <= 0.01 ? 'good' : W.ads <= 0.04 ? 'fair' : 'wild' },
  ];
}
// stat rows for g, with a blue tick showing the piece now carried (cmp) for comparison
function statsHtml(g, cmp) {
  const a = statList(g), b = cmp != null && cmp >= 0 && cmp !== g && isMeleeW(cmp) === isMeleeW(g) && isItemW(cmp) === isItemW(g) && WEAPONS[cmp] && cmp !== ITEM_W ? statList(cmp) : null;
  return `<div class="d-stats">${a.map((r, i) => `<span class="st-l">${r.l}</span><span class="st-bar">${r.extra ? `<i style="width:${Math.min(100, r.extra * 100).toFixed(0)}%"></i>` : ''}<b style="width:${Math.min(100, r.k * 100).toFixed(0)}%"></b>${b && b[i] && b[i].l === r.l ? `<u style="left:${Math.min(99, b[i].k * 100).toFixed(0)}%"></u>` : ''}</span><span class="st-v">${r.v}</span>`).join('')}</div>${b ? `<div class="d-cmp"><u></u>what your ${CLASSES[shopTabCls()].name} carries now: ${WEAPONS[cmp].name}</div>` : ''}`;
}
let shopTabCls = () => shopTab;
function wareCard(g, i, c, sel) {
  const W = WEAPONS[g], have = owns(g, c), eq = equippedFor(g, c), poor = purse.n < (W.price || 0);
  const tag = eq ? '<span class="w-tag eq">Equipped</span>' : have ? '<span class="w-tag">Owned</span>' : `<span class="w-tag price ${poor ? 'poor' : ''}">${W.price}¢</span>`;
  return `<button class="ware ${sel ? 'sel' : ''} ${!have ? 'locked' : ''}" data-g="${g}">${i != null ? `<kbd>${i + 1}</kbd>` : ''}${eq ? '<span class="w-check">✓</span>' : ''}
    <canvas width="128" height="128" data-icon="${noGun(g, c) ? '' : W.key}"></canvas><span class="w-name">${g === ITEM_W || noGun(g, c) ? 'Nothing' : W.name}</span>${tag}</button>`;
}
function paintIcons(root) {
  for (const cv of root.querySelectorAll('canvas[data-icon]')) paintItem(cv, cv.dataset.icon);
}
// the detail pane for piece g, as carried by class c; `where` is 'shop' or 'loadout'
function detailHtml(g, c, where) {
  const W = WEAPONS[g], have = owns(g, c), eq = equippedFor(g, c), blade = isBlade(g), item = isItemW(g);
  const cur = item ? itemOf(c, purse.items) : blade ? bladeOf(c, purse.blades) : slot1Of(c);
  const kind = g === ITEM_W ? 'Other slot · empty'
    : item ? `Item · the Other slot (4) · ${W.passive ? 'worn: always on' : W.uses ? `${W.uses} a life` : 'use it as often as you like'}`
    : blade ? `Blade · slot 2${W.price ? '' : ' · standard issue'}`
    : W.instrument ? `Instrument · slot 1${W.price ? ', in place of the fife' : ' · standard issue'}`
    : W.bridle ? 'Tack · slot 1, in place of the firearm'
    : W.slot1 ? `Blade · slot 1${W.price ? `, in place of the ${kitOf(c).slot1 === 'axe' ? 'felling axe' : 'firearm'}` : ' · standard issue'}`
    : noGun(g, c) ? 'Slot 1 · empty'
    : `${CLASSES[W.cls].name} firearm · slot 1${W.price ? '' : ' · standard issue'}`;
  let act, note = '';
  if (eq) act = `<button class="big-btn d-act owned" disabled>Equipped ✓</button>`;
  else if (have) act = `<button class="big-btn d-act owned" data-act="equip">Equip for ${CLASSES[c].name}</button>`;
  else {
    // always clickable: a short purse says so (a disabled button would just swallow the click)
    const poor = purse.n < W.price;
    act = `<button class="big-btn d-act ${poor ? 'poor' : ''}" data-act="buy">Buy · ${W.price}¢</button>`;
    note = poor ? `You have ${purse.n}¢: ${W.price - purse.n}¢ short. Kills pay ${NICKELS.kill}¢, wins ${NICKELS.win}¢.`
      : where === 'loadout' ? 'You\'re trying it on. Buy it here and it\'s yours.' : '';
  }
  // the button sits up top, where it can't scroll out of sight
  if (noGun(g, c)) return `<div class="d-top"><canvas width="208" height="208" data-icon=""></canvas><div><div class="d-name">Nothing</div><div class="d-kind">${kind}</div></div></div>
    ${act}<div class="d-blurb">Ride light: no gun in slot 1. A cuirassier who owns a carbine, a fusil, a pike or the bridle can carry it here instead.</div>`;
  return `<div class="d-top"><canvas width="208" height="208" data-icon="${W.key}"></canvas><div><div class="d-name">${W.name}</div><div class="d-kind">${kind}</div></div></div>
    ${act}${note ? `<div class="d-note">${note}</div>` : ''}
    <div class="d-blurb">${escapeHtml(W.blurb || (g === ITEM_W ? 'Carry nothing in the Other slot.' : g === SABRE ? 'The cavalry sabre every soldier is issued. Good reach, and a cut to the head bites deep.' : g === AXE ? 'The engineer\'s own felling axe. A slow, heavy swing that splits skulls and makes short work of the enemy\'s works.' : ''))}</div>
    ${statsHtml(g, cur)}${isMeleeW(g) || (item && g !== ITEM_W) ? `<div class="d-fits">Carried by: ${fitsText(g)}</div>` : ''}`;
}

function renderShop() {
  $('shopPurse').textContent = `${purse.n}¢`;
  $('shopEarn').textContent = `Earn nickels: ${NICKELS.kill}¢ a kill (+${NICKELS.head}¢ for a headshot) · ${NICKELS.win}¢ for a win · ${NICKELS.draw}¢ for a draw`;
  $('shopTabs').innerHTML = SHOP_TABS.map((c) => `<button class="sh-tab ${c === shopTab ? 'on' : ''}" data-c="${c}">${CLASSES[c].name}${c === me.cls ? '<span class="cur">★</span>' : ''}</button>`).join('');
  const w = wares(shopTab), list = [...w.guns, ...w.blades, ...w.items];
  if (!list.includes(shopSel)) shopSel = list.find((g) => WEAPONS[g].price > 0 && !owns(g)) ?? list[0];
  let html = '', i = 0;
  const fire = w.guns.filter((g) => !isMeleeW(g)), s1b = w.guns.filter((g) => isMeleeW(g));
  if (fire.length) html += `<div class="sh-group">Firearms</div><div class="sh-cards">${fire.map((g) => wareCard(g, i++, shopTab, g === shopSel)).join('')}</div>`;
  if (s1b.length) html += `<div class="sh-group">Slot 1 blades</div><div class="sh-cards">${s1b.map((g) => wareCard(g, i++, shopTab, g === shopSel)).join('')}</div>`;
  if (w.blades.length > 1) html += `<div class="sh-group">Blades</div><div class="sh-cards">${w.blades.map((g) => wareCard(g, i++, shopTab, g === shopSel)).join('')}</div>`;
  if (w.items.length) html += `<div class="sh-group">Other slot (4)</div><div class="sh-cards">${w.items.map((g) => wareCard(g, i++, shopTab, g === shopSel)).join('')}</div>`;
  $('shopRows').innerHTML = html;
  $('shopDetail').innerHTML = detailHtml(shopSel, shopTab, 'shop');
  paintIcons($('shopMenu'));
}
const shopList = () => { const w = wares(shopTab); return [...w.guns, ...(w.blades.length > 1 ? w.blades : []), ...w.items]; };
function openShop() {
  closeClassMenu();
  shopOpen = true;
  shopTab = SHOP_TABS.includes(me.cls) ? me.cls : SHOP_TABS[0];
  shopSel = -1;
  $('shopLine').textContent = VENDOR_LINES[Math.floor(Math.random() * VENDOR_LINES.length)];
  renderShop();
  $('shopMenu').classList.remove('hidden');
  // let go of the mouse so the counter can be clicked
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
}
// relock: take the mouse back (a click or a key press lets us); otherwise the pause menu shows
function closeShop(relock = false) {
  if (!shopOpen) return;
  shopOpen = false;
  $('shopMenu').classList.add('hidden');
  if (relock) requestLock();
  else if (G.state === 'playing' && !G.locked) $('pause').classList.remove('hidden');
}
// buy (or equip) piece g for class c, from the shop or the loadout page
function buyOrEquip(g, c) {
  const W = WEAPONS[g];
  if (!W || equippedFor(g, c)) return;
  if (!owns(g, c) && purse.n < W.price) {
    SFX.dryClick();
    toast(`The ${W.name} costs ${W.price}¢. You have ${purse.n}¢. Earn more by killing the enemy and winning battles.`);
    return;
  }
  SFX.uiClick();
  net.send({ t: owns(g, c) ? 'equip' : 'buy', g, c });
}
function shopAct(g = shopSel) {
  const W = WEAPONS[g];
  if (!W) return;
  if (equippedFor(g, shopTab)) return;
  if (!owns(g, shopTab) && purse.n < W.price) {
    SFX.dryClick();
    toast(`The ${W.name} costs ${W.price}¢. You have ${purse.n}¢. Earn more by killing the enemy and winning battles.`);
    return;
  }
  SFX.uiClick();
  net.send({ t: owns(g, shopTab) ? 'equip' : 'buy', g, c: shopTab });
}
function shopKey(e) {
  if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); closeShop(e.code === 'KeyE'); return; }
  const list = shopList();
  const d = e.code.startsWith('Digit') ? Number(e.code.slice(5)) - 1 : -1;
  if (d >= 0 && d < list.length) { shopSel = list[d]; SFX.uiClick(); renderShop(); return; }
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); shopAct(); return; }
  const ti = SHOP_TABS.indexOf(shopTab);
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyD') {
    const step = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1;
    shopTab = SHOP_TABS[(ti + step + SHOP_TABS.length) % SHOP_TABS.length];
    shopSel = -1;
    SFX.uiClick();
    renderShop();
    return;
  }
  if (e.code === 'ArrowDown' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyS') {
    const step = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : -1;
    const k = list.indexOf(shopSel);
    shopSel = list[(k + step + list.length) % list.length];
    renderShop();
  }
}
$('shopMenu').addEventListener('click', (e) => {
  const tab = e.target.closest('.sh-tab');
  if (tab) { shopTab = +tab.dataset.c; shopSel = -1; SFX.uiClick(); renderShop(); return; }
  const card = e.target.closest('.ware');
  if (card) {
    const g = +card.dataset.g;
    // a second click on the chosen piece buys or equips it
    if (g === shopSel) shopAct(g);
    else { shopSel = g; SFX.uiClick(); renderShop(); }
    return;
  }
  if (e.target.closest('[data-act]')) { shopAct(); return; }
  if (e.target.closest('#shopClose')) closeShop(true);
});

// ---- the loadout page (pause menu): every class's kit, with your soldier wearing it on a turntable
let loadoutOpen = false;
const lo = { cls: 0, gun: -1, blade: -1, item: -1, item0: null, sel: -1, show: MUSKET, renderer: null, scene: null, camera: null, char: null, team: -1, cls0: -1, gun0: -1, blade0: -1, yaw: Math.PI - 0.45, spin: true, drag: null, last: 0, raf: 0 };
// what the preview wears: a piece being tried on, else what the class carries
const loGun = () => (lo.gun >= 0 ? lo.gun : slot1Of(lo.cls));
const loBlade = () => (lo.blade >= 0 ? lo.blade : bladeOf(lo.cls, purse.blades));
// the Other slot's item on the turntable: one tried on, else what the class carries (-1: none)
const loItem = () => (lo.item >= 0 ? (lo.item === ITEM_W ? -1 : lo.item) : itemOf(lo.cls, purse.items));
function openLoadout() {
  loadoutOpen = true;
  lo.cls = me.cls;
  lo.gun = lo.blade = lo.item = -1;
  lo.sel = -1;
  lo.show = hasGun(lo.cls) || kitOf(lo.cls).slot1 !== 'none' ? MUSKET : SABRE;
  $('pauseMain').classList.add('hidden');
  $('loadout').classList.remove('hidden');
  renderLoadout();
  ensurePreview();
  lo.last = performance.now();
  cancelAnimationFrame(lo.raf);
  lo.raf = requestAnimationFrame(previewFrame);
}
function closeLoadout() {
  if (!loadoutOpen) return;
  loadoutOpen = false;
  cancelAnimationFrame(lo.raf);
  $('loadout').classList.add('hidden');
  $('pauseMain').classList.remove('hidden');
}
function fixedItem(kind, name, why) {
  return `<div class="lo-fixed"><canvas width="88" height="88" data-icon="${kind}"></canvas><span>${name} <i>${why}</i></span></div>`;
}
function renderLoadout() {
  $('loPurse').textContent = `${purse.n}¢`;
  // a piece tried on and since bought and carried needs no more pretending
  if (lo.gun >= 0 && equippedFor(lo.gun, lo.cls)) lo.gun = -1;
  if (lo.blade >= 0 && equippedFor(lo.blade, lo.cls)) lo.blade = -1;
  if (lo.item >= 0 && equippedFor(lo.item, lo.cls)) lo.item = -1;
  $('loTabs').innerHTML = CLASSES.map((c, i) => `<button class="sh-tab ${i === lo.cls ? 'on' : ''}" data-c="${i}">${c.name}${i === me.cls ? '<span class="cur">★</span>' : ''}</button>`).join('');
  // (a class whose slot 1 is a blade of its own, the Juggernaut's poleaxe, shows it)
  const k = kitOf(lo.cls, loBlade(), CLASSES[lo.cls].pick ?? -1), w = wares(lo.cls);
  const s1cards = w.guns.length > 1;
  let html = '';
  // slot 1
  html += `<div class="lo-slot"><div class="sh-group"><kbd>1</kbd> ${k.slot1 === 'gun' ? 'Firearm' : 'Slot one'}</div>`;
  if (s1cards) html += `<div class="sh-cards">${w.guns.map((g) => wareCard(g, null, lo.cls, g === loGun() && (lo.sel < 0 || lo.sel === g))).join('')}</div>`;
  else if (k.slot1 === 'axe') html += fixedItem('axe', 'Felling Axe', 'the engineer\'s own');
  else if (k.slot1 === 'fife') html += fixedItem(WEAPONS[k.inst].key, WEAPONS[k.inst].name, 'the musician\'s own');
  else if (k.slot1 === 'swab') html += fixedItem('swabF', 'Artilleryman\'s Swab', 'his own');
  else if (k.slot1 === 'melee' && WEAPONS[k.w1]) html += fixedItem(WEAPONS[k.w1].key, WEAPONS[k.w1].name, `the ${CLASSES[lo.cls].name}'s own`);
  else html += fixedItem('', 'Nothing', `a ${CLASSES[lo.cls].name} carries no gun`);
  html += '</div>';
  // slot 2
  html += `<div class="lo-slot"><div class="sh-group"><kbd>2</kbd> Blade</div>`;
  if (k.slot2 === 'hammer' && w.blades.length < 2) html += fixedItem('hammer', 'Hammer', 'the engineer\'s own');
  else if (w.blades.length > 1) html += `<div class="sh-cards">${w.blades.map((g) => wareCard(g, null, lo.cls, g === loBlade() && (lo.sel < 0 || lo.sel === g))).join('')}</div>`;
  else html += fixedItem('sabre', 'Sabre', 'no other blade suits this class');
  html += '</div>';
  html += `<div class="lo-slot"><div class="sh-group"><kbd>3</kbd> Book</div>${k.book === false ? fixedItem('', 'No book', 'he works no magic, and none works on him')
    : fixedItem(k.grimoire ? 'grimoire' : 'book', k.grimoire ? 'Master Grimoire' : 'Spellbook', 'every soldier carries one')}</div>`;
  // slot 4: the Other slot (or nothing in it)
  const li = loItem() < 0 ? ITEM_W : loItem();
  html += `<div class="lo-slot"><div class="sh-group"><kbd>4</kbd> Other</div><div class="sh-cards">${[ITEM_W, ...w.items].map((g) => wareCard(g, null, lo.cls, g === li && (lo.sel < 0 || lo.sel === g))).join('')}</div></div>`;
  $('loSlots').innerHTML = html;
  const sel = lo.sel >= 0 ? lo.sel : s1cards ? loGun() : w.blades.length > 1 ? loBlade() : -1;
  $('loDetail').classList.toggle('hidden', sel < 0);
  if (sel >= 0) { shopTabCls = () => lo.cls; $('loDetail').innerHTML = detailHtml(sel, lo.cls, 'loadout'); shopTabCls = () => shopTab; }
  // which slot the soldier holds up on the turntable
  const LI = WEAPONS[loItem()];
  const shows = [[MUSKET, k.slot1 === 'gun' ? 'Firearm' : k.slot1 === 'none' ? '' : 'Slot 1'], [SABRE, k.slot2 === 'hammer' ? 'Hammer' : 'Blade'], [SPELLBOOK, k.book === false ? '' : 'Book'],
    [ITEM_W, LI && !LI.passive ? 'Item' : '']].filter((s) => s[1]);
  if (!shows.some((s) => s[0] === lo.show)) lo.show = shows[0][0];
  $('loShow').innerHTML = shows.map(([w2, nm]) => `<button class="${w2 === lo.show ? 'on' : ''}" data-w="${w2}">${nm}</button>`).join('');
  const busy = lo.cls === me.cls && canFight() && !(G.siege && G.siege.st !== 'fight');
  $('loNote').textContent = busy ? `You're on the battlefield: the ${CLASSES[lo.cls].name} kit in your hands can't be changed until you're back at the station. Other classes can.`
    : 'Click a piece you own to carry it. Click one you don\'t own to try it on, then buy it right here.';
  $('loNote').classList.toggle('warn', busy);
  paintIcons($('loadout'));
}
function loadoutPick(g) {
  if (isItemW(g)) return loadoutItem(g);
  const blade = isBlade(g);
  lo.sel = g;
  // the soldier holds up what you picked
  lo.show = blade ? SABRE : MUSKET;
  if (owns(g, lo.cls)) {
    if (blade) lo.blade = -1; else lo.gun = -1;
    if (!equippedFor(g, lo.cls)) { SFX.uiClick(); net.send({ t: 'equip', g, c: lo.cls }); }
    // until the server confirms, show it on him anyway
    if (blade) lo.blade = g; else lo.gun = g;
    setTimeout(() => { if (equippedFor(g, lo.cls)) { if (blade && lo.blade === g) lo.blade = -1; if (!blade && lo.gun === g) lo.gun = -1; } }, 600);
  } else {
    // trying it on
    SFX.uiClick();
    if (blade) lo.blade = g; else lo.gun = g;
  }
  renderLoadout();
}
// the Other slot on the loadout page: equip an item you own (or nothing), or try one on
function loadoutItem(g) {
  lo.sel = g;
  const W = WEAPONS[g];
  // the soldier holds up what you picked (a worn item just shows on him)
  if (g !== ITEM_W && W && !W.passive) lo.show = ITEM_W;
  if (owns(g)) {
    lo.item = -1;
    if (!equippedFor(g, lo.cls)) { SFX.uiClick(); net.send({ t: 'equip', g, c: lo.cls }); }
    lo.item = g;
    setTimeout(() => { if (equippedFor(g, lo.cls) && lo.item === g) lo.item = -1; }, 600);
  } else {
    SFX.uiClick();
    lo.item = g;
  }
  renderLoadout();
}
$('loadout').addEventListener('click', (e) => {
  const tab = e.target.closest('.sh-tab');
  if (tab) { lo.cls = +tab.dataset.c; lo.gun = lo.blade = lo.item = lo.sel = -1; lo.show = MUSKET; SFX.uiClick(); renderLoadout(); return; }
  const card = e.target.closest('.ware');
  if (card) { loadoutPick(+card.dataset.g); return; }
  const act = e.target.closest('[data-act]');
  if (act && lo.sel >= 0) {
    if (act.dataset.act === 'buy') buyOrEquip(lo.sel, lo.cls);
    else loadoutPick(lo.sel);
    return;
  }
  const show = e.target.closest('.lo-show button');
  if (show) { lo.show = +show.dataset.w; renderLoadout(); return; }
  if (e.target.closest('#loBack')) closeLoadout();
});
$('loadoutBtn').addEventListener('click', () => { SFX.uiClick(); openLoadout(); });
// the turntable: a little scene of its own, drawn only while the page is open
function ensurePreview() {
  if (!lo.renderer) {
    const cv = $('loCanvas');
    lo.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    lo.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    lo.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    lo.scene = new THREE.Scene();
    lo.scene.add(new THREE.HemisphereLight(0xfff0d8, 0x3a2614, 1.4));
    const sun = new THREE.DirectionalLight(0xffe2b0, 2.2);
    sun.position.set(2.5, 4, 3.5);
    lo.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fc0ff, 0.9);
    rim.position.set(-3, 2.5, -3);
    lo.scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshLambertMaterial({ color: 0x4a3220 }));
    floor.rotation.x = -Math.PI / 2;
    lo.scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.22, 48), new THREE.MeshBasicMaterial({ color: 0xc8a046 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    lo.scene.add(ring);
    lo.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    lo.camera.position.set(0, 1.45, 5.6);
    lo.camera.lookAt(0, 1.0, 0);
    const stage = cv.parentElement;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      lo.drag = { x: e.clientX, yaw: lo.yaw };
      lo.spin = false;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => { if (lo.drag) lo.yaw = lo.drag.yaw + (e.clientX - lo.drag.x) * 0.012; });
    stage.addEventListener('pointerup', () => { lo.drag = null; });
  }
  if (lo.team !== me.team) {
    if (lo.char) { lo.scene.remove(lo.char.root); lo.char.dispose(); }
    lo.char = new Character(me.team, '', false);
    lo.scene.add(lo.char.root);
    lo.team = me.team;
    lo.cls0 = lo.gun0 = lo.blade0 = -1;
  }
}
function previewFrame(now) {
  if (!loadoutOpen) return;
  lo.raf = requestAnimationFrame(previewFrame);
  const dt = Math.min(0.05, (now - lo.last) / 1000);
  lo.last = now;
  const cv = $('loCanvas'), w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * lo.renderer.getPixelRatio()) || cv.height !== Math.round(h * lo.renderer.getPixelRatio())) {
    lo.renderer.setSize(w, h, false);
    lo.camera.aspect = w / h;
    lo.camera.updateProjectionMatrix();
  }
  const ch = lo.char, g = loGun(), b = loBlade();
  if (lo.cls0 !== lo.cls || lo.gun0 !== g || lo.blade0 !== b) {
    // slot 1 may hold a blade in place of the gun
    const isGun = GUNS.includes(g);
    ch.setClass(lo.cls, isGun ? g : gunOf(lo.cls, purse.loadout), b, isGun || g === AXE ? -1 : g);
    lo.cls0 = lo.cls; lo.gun0 = g; lo.blade0 = b;
  }
  // the Other slot's item: worn (siege armour), or in his hands when shown
  const it = WEAPONS[loItem()];
  ch.setItem(it ? it.key : '');
  ch.setWeapon(lo.show === ITEM_W && !(it && !it.passive) ? SABRE : lo.show);
  if (lo.spin) lo.yaw += dt * 0.35;
  ch.root.rotation.y = lo.yaw;
  ch.animate(dt, { moving: false, sprint: false, ground: true, sit: false, dance: false, piano: false, pitch: -0.08 }, now / 1000);
  lo.renderer.render(lo.scene, lo.camera);
}

// officer: Q with the sabre drawn and a full charge rallies everyone nearby
function tryCharge() {
  if (me.dead || !CLASSES[me.cls].charge) return;
  if (me.charge < CHARGE.max) {
    if (performance.now() > me.chargeToastT) {
      me.chargeToastT = performance.now() + 2000;
      toast(`Charge is not ready (${Math.floor(me.charge)}/${CHARGE.max}). Wound the enemy to build it.`);
    }
    return;
  }
  if (me.weapon !== SABRE) {
    toast('Draw your sabre (2) to lead the charge!');
    return;
  }
  if (!canFight()) {
    toast('Save the charge for the battlefield!');
    return;
  }
  net.send({ t: 'charge' });
}

// ============================================================== the Other slot (slot 4)
function itemToast(text, ms = 2200) {
  if (performance.now() < me.itemToastT) return;
  me.itemToastT = performance.now() + ms;
  toast(text);
}
// 4: take up the item (a worn one, siege armour or the advanced technique, is always on)
function takeItem() {
  const W = myItemW();
  if (!W) return itemToast('Nothing in your Other slot (4). Buy an item from the gunsmith, or equip one from the loadout (Esc).');
  // the magician pistol rides in the Warlock's slot 1
  if (W.gun) return setWeapon(MUSKET);
  if (W.stock) return itemToast('The revolver stock clips onto your gun: take the gun (1) and press Q.');
  if (W.passive) return itemToast(`Your ${W.name.toLowerCase()} is worn, not used: it works all the time.`);
  setWeapon(ITEM_W);
}
// the enemy under the crosshair (within range, in plain sight), or 0
function enemyUnderCrosshair(range) {
  camera.getWorldDirection(_aim);
  const c = camera.position;
  const wt = raycastWorld(env, c.x, c.y, c.z, _aim.x, _aim.y, _aim.z, range + cam.dist, me.team);
  let best = 0, bd = Infinity;
  enemiesOf((id, o) => {
    if (o.hidden) return;
    const p = o.char.root.position;
    const h = rayCharacter(c.x, c.y, c.z, _aim.x, _aim.y, _aim.z, p.x, p.y, p.z, wt, o.pose || 0);
    if (h) { if (h.t - 1000 < bd) { bd = h.t - 1000; best = id; } return; }
    // a little leeway: the nearest to the crosshair within a degree or two
    const tx = p.x - c.x, ty = p.y + 1.1 - c.y, tz = p.z - c.z, d = Math.hypot(tx, ty, tz);
    if (d > range + cam.dist) return;
    const ang = Math.acos(Math.min(1, (tx * _aim.x + ty * _aim.y + tz * _aim.z) / d));
    if (ang > 0.035 || raycastWorld(env, c.x, c.y, c.z, tx / d, ty / d, tz / d, d, me.team) < d - 0.6) return;
    if (ang < bd) { bd = ang; best = id; }
  });
  return best;
}
// a comrade on fire close by: the one under the crosshair, else the nearest in front
function burningAlly(range) {
  const id = allyUnderCrosshair(range);
  const o = id ? G.others.get(id) : null;
  if (o && o.f & (CF.BURN | CF.ENGULF)) return id;
  let best = 0, bd = range;
  for (const [oid, q] of G.others) {
    if (q.team !== me.team || q.dead || !q.char.root.visible || !(q.f & (CF.BURN | CF.ENGULF))) continue;
    const p = q.char.root.position, d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
    if (d < bd) { bd = d; best = oid; }
  }
  return best;
}
// a use spent (my guess, until the server says)
function spendItem() {
  if (myItemW() && myItemW().uses) me.itemUses = Math.max(0, me.itemUses - 1);
  me.itemHoldT = performance.now() + 700;
}
// a click with the item in hand
function itemClick() {
  const it = myItem(), W = myItemW();
  if (!W || W.passive || stunned()) return;
  const now = performance.now();
  // the ammo box: take the picked round out into the arms
  if (it === AMMOBOX_I) return boxTake(false);
  // the Juggernaut's shield: bash whoever is before you
  if (it === SHIELD_I) {
    if (now < (me.shieldReady || 0) || !canFight() || me.burn) return;
    me.shieldReady = now + SHIELD.cd * 1000;
    net.send({ t: 'item', a: 'use' });
    viewModel.throwItem();
    myChar.shieldBash();
    SFX.swish(0.6, true);
    me.faceT = 0.5;
    return;
  }
  // the saddle: call up a golem at the stables
  if (it === SADDLE_I) {
    if (me.mount) return itemToast('You\'re already in the saddle. E gets down.');
    if (G.phase !== 'match') return itemToast('The golems only answer the call during a battle.');
    if (regionOf(me.x) !== 'field' || !nearStable()) return itemToast('Take your saddle to your stables, beside your depot on the field (past the east end of the platform).');
    if (manaNow() < 5) return itemToast('Not enough mana to wake a golem.');
    me.itemHoldT = now + 900;
    net.send({ t: 'item', a: 'use' });
    return;
  }
  // the infernal: dug in over a few seconds, standing still
  if (it === INFERNAL_I) {
    if (me.planting) return;
    if (me.itemUses <= 0) return itemToast('Your infernal is already in the ground. You\'ll have another when you respawn.');
    if (!canFight()) return itemToast('Plant your infernal on the battlefield.');
    if (!me.ground || me.burn) return itemToast('Stand on the ground to dig it in.');
    me.planting = { at: now };
    net.send({ t: 'item', a: 'use' });
    viewModel.startAction('trap', INFERNAL.plant);
    myChar.startAction('trap', INFERNAL.plant);
    SFX.trapSet(0.6);
    return;
  }
  // the portable mortar: set it down in front of me
  if (it === PMORTAR_I) {
    if (me.pmId) return itemToast('Your mortar is already set down. Q beside it packs it up.');
    if (me.itemUses <= 0) return itemToast('You have no mortar to set down.');
    if (!canFight()) return itemToast('Set the mortar down on the battlefield.');
    if (!me.ground) return itemToast('Stand on the ground to set it down.');
    me.itemUses = 0;
    me.itemHoldT = now + 900;
    net.send({ t: 'item', a: 'use' });
    return;
  }
  if (W.uses && me.itemUses <= 0) {
    SFX.dryClick();
    return itemToast(`No ${it === TAR_I ? 'tar bottles' : it === CANTEEN_I ? 'water' : it === BANDAGES_I ? 'bandages' : it === INFERNAL_I ? 'infernal' : 'malt'} left. You'll have more when you respawn.`);
  }
  if (!armedNow()) return itemToast('Save it for the battle.');
  if (it === TAR_I) {
    if (!canFight()) return itemToast('Save your tar for the battlefield!');
    if (viewModel.itemThrowT > 0) return;
    throwTar();
  } else if (it === CANTEEN_I) {
    if (viewModel.action) return;
    spendItem();
    net.send({ t: 'item', a: 'use' });
    viewModel.drinkItem = myChar.drinkItem = 'canteen';
    viewModel.startAction('drink', 0.9);
    myChar.startAction('drink', 0.9);
    SFX.gulp(0.8);
  } else if (it === BANDAGES_I) {
    if (viewModel.action || now < me.bandUntil) return;
    if (me.bleed <= 0.05 && me.hp >= me.hpMax - 0.5) return itemToast('You aren\'t hurt.');
    spendItem();
    net.send({ t: 'item', a: 'use' });
    me.bandUntil = now + BANDAGES.dur * 1000;
    viewModel.startAction('bandage', BANDAGES.dur);
    myChar.startAction('bandage', BANDAGES.dur);
    SFX.wipe(0.5);
  } else if (it === MALT_I) {
    if (viewModel.action) return;
    if (high()) return itemToast('You\'re already flying on it.');
    if (crashing()) return itemToast('You\'re still coming down off the last bottle.');
    spendItem();
    net.send({ t: 'item', a: 'use' });
    viewModel.drinkItem = myChar.drinkItem = 'malt';
    viewModel.startAction('drink', MALT.drink);
    myChar.startAction('drink', MALT.drink);
    SFX.gulp(1);
  } else if (it === SPYGLASS_I) {
    if (now < me.glassAt) return itemToast(`The spyglass isn't ready to mark again (${Math.ceil((me.glassAt - now) / 1000)}s).`, 1200);
    if (!canFight()) return itemToast('Mark the enemy on the battlefield.');
    const id = enemyUnderCrosshair(SPYGLASS.range);
    if (!id) { SFX.dryClick(); return itemToast('Look at an enemy (right click looks through the glass) and click to mark him.', 1500); }
    net.send({ t: 'item', a: 'mark', id });
    SFX.uiClick();
  } else if (it === STANDARD_I) {
    itemToast('Hold the standard up: every comrade near you moves faster and regains mana quicker.');
  }
}
// a right click with the item in hand: the spyglass to the eye, or the canteen's water over a burning comrade
function itemAlt() {
  const it = myItem();
  if (it === SPYGLASS_I) { me.glassing = true; SFX.clink(0.2); return; }
  if (it !== CANTEEN_I || me.dead || stunned()) return;
  if (me.itemUses <= 0) { SFX.dryClick(); return itemToast('The canteen is empty.'); }
  const id = burningAlly(CANTEEN.reach);
  if (!id) return itemToast('Right click throws the water over a burning comrade. Nobody near you is on fire.');
  spendItem();
  net.send({ t: 'item', a: 'alt', id });
  viewModel.throwItem();
  SFX.wipe(0.6);
}
// the tar bottle: lobbed where the crosshair points, a rag burning in its neck
function throwTar() {
  me.faceT = 1.2;
  camera.getWorldDirection(_aim);
  _org.set(me.x, me.y + eyeHeight() - 0.15, me.z).addScaledVector(_aim, 0.4);
  _aim.y += TAR.lift;
  _aim.normalize();
  const n = ++me.ballN;
  net.send({ t: 'item', a: 'use', n, o: [+_org.x.toFixed(2), +_org.y.toFixed(2), +_org.z.toFixed(2)], d: [+_aim.x.toFixed(4), +_aim.y.toFixed(4), +_aim.z.toFixed(4)] });
  const S = TAR.speed;
  spawnGrenade(`m${n}`, _org.x, _org.y, _org.z, _aim.x * S, _aim.y * S, _aim.z * S, TAR.life, true, false, true);
  spendItem();
  viewModel.throwItem();
  myChar.throwFlame();
  SFX.fireThrow(1);
}
// a tar bottle bursting: a splash of flame and black smoke, low to the ground
function tarBurst(at) {
  const d = at.distanceTo(camera.position);
  SFX.smash(Math.max(0.05, 1 - d / 40));
  SFX.catchFire(Math.max(0, 1 - d / 40) * 0.6, false);
  boomLight.position.copy(at);
  boomLight.intensity = 60;
  shake = Math.max(shake, Math.max(0, 0.3 - d / 30));
  for (let i = 0; i < 14; i++)
    spawnParticle({ pos: at, vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), life: 0.9, gravity: 12, mat: shardMat, spin: 10 });
  for (let i = 0; i < 16; i++)
    spawnParticle({ sprite: true, additive: true, pos: at, color: i < 5 ? 0xffd070 : Math.random() < 0.5 ? 0xff7a20 : 0xff4a10, opacity: 0.85, size: 0.7, life: 0.5 + Math.random() * 0.5, grow: 1.8, vel: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 2.5, (Math.random() - 0.5) * 5) });
  for (let i = 0; i < 18; i++)
    spawnParticle({ pos: at, mat: Math.random() < 0.5 ? emberMat : emberMat2, geo: starGeo, size: 0.4 + Math.random() * 0.5, life: 0.8 + Math.random() * 0.8, gravity: 6, vel: new THREE.Vector3((Math.random() - 0.5) * 7, 1 + Math.random() * 3, (Math.random() - 0.5) * 7) });
  for (let i = 0; i < 6; i++)
    spawnParticle({ sprite: true, pos: at, color: 0x14100c, opacity: 0.6, size: 1, life: 2.2, grow: 0.9, vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2) });
}
// water flung over a burning comrade: a spray of droplets and a hiss of steam
const waterMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.8 });
function splashFx(at) {
  const d = at.distanceTo(camera.position);
  SFX.wipe(Math.max(0, 1 - d / 30));
  for (let i = 0; i < 26; i++)
    spawnParticle({ pos: at, mat: waterMat, geo: dropGeo, size: 0.9, life: 0.6, gravity: 12, vel: new THREE.Vector3((Math.random() - 0.5) * 4, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 4) });
  for (let i = 0; i < 8; i++)
    spawnParticle({ sprite: true, pos: at, color: 0xe8eef2, opacity: 0.45, size: 0.8, life: 1.4, grow: 1.4, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2 + Math.random(), (Math.random() - 0.5) * 0.8) });
}

// ============================================================== combat (local player)
const armedNow = () => regionOf(me.x) !== 'bar';
const canFight = () => G.phase === 'match' && !me.dead && regionOf(me.x) === 'field';
const eyeHeight = () => (me.sit ? 1.32 : PLAYER.EYE);

function setWeapon(w) {
  if (me.dead || w === me.weapon || !viewModel) return;
  if (w === SPELLBOOK && !myKit().book) {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast('The Juggernaut carries no spellbook: he works no magic, and none can be worked on him.');
    }
    return;
  }
  if (w === SABRE && myKit().slot2 === 'none') {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast('Your sword bayonet is fixed to the rifle. Take the rifle (1) and press Q to take it off.');
    }
    return;
  }
  if (w === MUSKET && myKit().slot1 === 'none' && myKit().bridle) {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast(riding() ? 'The bridle is on your golem: press F to fly (and F again to land).' : 'The bridle goes on a golem: ride one, then press F to take to the air.');
    }
    return;
  }
  if (w === MUSKET && myKit().slot1 === 'none') {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast('A Warlock carries no gun (unless he buys the magician pistol for his Other slot). 2 draws the sabre, 3 opens the grimoire.');
    }
    return;
  }
  // a volley gun on its tripod stays where it stands until it is packed up
  if (me.tripod) {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast(WEAPONS[myGun()].gatling ? (me.tripod.up ? 'The Magicpiercer is set up. Press Q to pack it up first.' : 'Still packing up the Magicpiercer…')
        : me.tripod.up ? 'The volley gun is set on its tripod. Press Q to pack it up first.' : 'Still packing up the tripod…');
    }
    return;
  }
  stopFife();
  if (me.packing) stopPack(true);
  me.plan = null;
  // a hand mortar's lit shell drops at your feet
  if (me.mortarCook) { toast('You dropped the lit shell! Get clear!'); me.mortarCook = 0; me.syncHoldT = performance.now() + 600; }
  if (w === MUSKET && me.floatReload) {
    toast(`Your ${WEAPONS[myGun()].name.toLowerCase()} is still loading itself over your shoulder (${Math.max(1, Math.ceil(me.floatReload.dur - me.floatReload.t))}s).`);
    return;
  }
  // putting the book away: a cooking grenade drops at your feet, an unlit one goes out
  if (me.grenade) {
    if (me.grenade.cookAt) toast('You dropped the cooking grenade! Get clear!');
    dropMyGrenade();
  }
  me.weapon = w;
  me.swing = null;
  me.ads = false;
  me.level = false;
  me.drawing = false;
  me.glassing = false;
  const kept = viewModel.cancelReload();
  if (kept > 0 && viewModel.ammo < viewModel.cap) toast(`Reload stopped early: ${viewModel.ammo} of ${viewModel.cap} barrels loaded.`);
  viewModel.setWeapon(w);
  myChar.setWeapon(w);
  net.send({ t: 'wep', w });
  const mode = slotMode();
  if (mode === 'sabre') SFX.swish(0.4);
  else if (mode === 'axe') SFX.axeSwish(0.4);
  else if (mode === 'melee') bladeSwish(myMelee(), 0.4, 0, me.boardAlt);
  else if (mode === 'hammer') SFX.hammerKnock(0.25);
  else if (mode === 'fife') instrumentNote(myInst(), 0.25, 0);
  else if (mode === 'swab' || mode === 'swabC') SFX.woodHit(0.3);
  else if (mode === 'shot') SFX.clink(0.4);
  else if (mode === 'item') SFX.clink(0.25);
  else if (w === SPELLBOOK) SFX.pageFlip(1);
  else SFX.reloadSfx('lower', 0.8);
}

function startReload() {
  // only a class with a gun has anything to load
  if (!myHasGun()) return;
  // (the Magicpiercer's hopper is filled once a life)
  if (WEAPONS[myGun()].noReload) {
    if (me.weapon === MUSKET && performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 2500; toast(`The Magicpiercer can't be reloaded: ${viewModel ? viewModel.ammo : 0} rounds left this life.`); }
    return;
  }
  // a floating reload needs no hands, so it can start from the sabre or the book
  if (me.floatNext && !me.floatReload && !me.dead && viewModel && viewModel.ammo < viewModel.cap && !viewModel.reloading && armedNow()) return startFloatReload();
  if (me.dead || me.burn === 2 || me.stamping || me.weapon !== MUSKET || !viewModel || viewModel.ammo >= viewModel.cap || viewModel.reloading || me.floatReload || !armedNow()) return;
  me.autoReloadT = -1;
  // soaked in the Naval map's water: the powder won't take (the Prototype has none: it loads with mana)
  if (!myGunW().manaReload && soggyNow()) {
    SFX.dryFlask();
    if (performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 2500; toast('Your powder is soaked! It won\'t take till you dry off.'); }
    return;
  }
  // each round pours powder from the flask: a short flask loads what it can, an empty one nothing
  // (prepackaged powder: a cartridge loads the gun, whatever it is)
  const W = myGunW();
  const pre = prepacked();
  const plan = powderPlan(W, viewModel.ammo, me.powder + me.premium, pre ? me.carts : null);
  if (plan.n <= 0) {
    me.dry = true;
    SFX.dryFlask();
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 3000;
      toast(pre ? 'Out of cartridges! Your pouch refills at your station (and when you respawn). Draw the sabre.'
        : `Out of powder! The ${W.name.toLowerCase()} needs ${W.powder} a round and your flask has ${Math.floor(me.powder)}. Refill at your station, or draw the sabre.`);
    }
    return;
  }
  if (!payManaReload(W)) return;
  me.ads = false;
  const tempo = me.tempoNext;
  if (tempo && W.tempoMax && plan.n > W.tempoMax) {
    toast(`Tempo hurries only ${W.tempoMax} of the volley gun's barrels.`);
    plan.n = W.tempoMax;
    if (!pre) plan.cost = plan.n * powderPer(W);
  }
  // premium powder (blue) is poured first; a reload paid at least half in premium is quicker
  const fromP = Math.min(me.premium, plan.cost);
  const prem = plan.cost > 0 && fromP >= plan.cost * 0.5;
  // the revolver stock slows it; fire discipline (Charge + Ignis) hurries it (as the server reckons it)
  let base = tempo ? TEMPO_RELOAD : W.perRound ? roundTime(W) * plan.n : W.reload;
  // the breech revolver: its first reloads a life swap the whole cylinder; after that, chamber by chamber
  if (W.breech) {
    const quick = me.breechN < BREECH.quick;
    base = quick ? BREECH.fast : W.reload;
    if (tempo) base = Math.min(TEMPO_RELOAD, base);
    me.breechN++;
    toast(quick ? `A fresh cylinder snaps in (${BREECH.quick - me.breechN} quick swap${BREECH.quick - me.breechN === 1 ? '' : 's'} left this life).`
      : `No spare cylinders: loading the chambers one by one (${(base * (pre ? PREPACK.reload : 1)).toFixed(1)}s).`);
  }
  // a prepackaged cartridge goes in quicker
  const dur = base * (prem ? PREMIUM.reload : 1) * (pre ? PREPACK.reload : 1)
    * (myStock() ? STOCK.reload : 1) * (cfire() ? CHARGE.fire.reload : 1);
  me.premium -= fromP;
  me.powder -= plan.cost - fromP;
  if (plan.cart) { me.carts = Math.max(0, me.carts - 1); me.reloadCart = true; }
  me.hollowNext = false;
  me.tempoNext = false;
  me.hotNext = false;
  me.ricoNext = me.stallNext = false;
  me.syncHoldT = performance.now() + 600;
  viewModel.startReload({ n: plan.n, dur, tempo });
  myChar.startReload(plan.n, dur, tempo);
  if (tempo) SFX.whirr(1, dur);
  if (plan.n < W.cap - viewModel.ammo) toast(`Your powder only stretches to ${plan.n} of ${W.cap - viewModel.ammo} rounds.`);
  if (plan.cart && me.carts <= 1) toast(me.carts ? 'Your last cartridge but one.' : 'That was your last cartridge!');
  net.send({ t: 'reload' });
}

// R again while a volley gun (or any gun loading a barrel at a time) is loading: stop, keeping the barrels done
function stopReloadEarly() {
  const kept = viewModel.cancelReload();
  myChar.reloadT = -1;
  myChar.loaded = viewModel.ammo > 0;
  net.send({ t: 'reloadStop' });
  me.autoReloadT = -1;
  SFX.reloadSfx('lower', 0.6);
  toast(`Reload stopped: ${viewModel.ammo} of ${viewModel.cap} barrels loaded${kept ? '' : ' (that one wasn\'t done)'}.`);
}
// ---- the volley gun's tripod: Q sets it up (TRIPOD.setup s) and Q packs it away (TRIPOD.pack s). Set up it is
// truer and hits harder; until it is packed away again you can't move.
function toggleTripod() {
  if (me.dead || !viewModel) return;
  if (!me.tripod) {
    if (!canFight()) { toast('Set up the tripod on the battlefield.'); return; }
    if (!me.ground || me.cling || winged()) { toast('Stand on firm ground to set up the tripod.'); return; }
    me.tripod = { up: true, t: 0 };
    me.ads = false;
    net.send({ t: 'tripod', on: 1 });
    SFX.woodHit(0.5);
    if (gatlingIn()) { me.tripod.stage = 0; toast(`Setting up the Magicpiercer (${GATLING.setup}s): unfolding the tripod… Q again stops. You can't move until it is packed up.`); }
    else toast(`Setting up the tripod (${TRIPOD.setup}s)… Truer and harder-hitting, but you can't move until you pack it up (Q).`);
  } else if (me.tripod.up) {
    // (the Magicpiercer half set up folds away from where it got to)
    const k = tripodK(), gat = gatlingIn();
    me.tripod = { up: false, t: gat ? packOf(WEAPONS[myGun()]) * (1 - k) : 0 };
    me.ads = false;
    net.send({ t: 'tripod', on: 0 });
    SFX.woodHit(0.4);
    toast(gat ? `Packing up the Magicpiercer (${(packOf(WEAPONS[myGun()]) * k).toFixed(1)}s)…` : `Packing up the tripod (${TRIPOD.pack}s)…`);
  }
}
// the Magicpiercer in hand?
const gatlingIn = () => me.weapon === MUSKET && myHasGun() && !!WEAPONS[myGun()].gatling;
function updateTripod(dt) {
  const T = me.tripod;
  if (!T) return;
  // knocked down, burning on the ground, or the gun gone: the tripod is abandoned where it stood
  if (me.dead || me.burn === 2 || !myHasGun() || !WEAPONS[myGun()].tripod || me.weapon !== MUSKET) {
    if (T.up) net.send({ t: 'tripod', on: 0 });
    me.tripod = null;
    return;
  }
  const was = T.t, W = WEAPONS[myGun()], up = setupOf(W);
  T.t += dt;
  // the Magicpiercer goes up in three stages: the tripod, the barrel cluster seated on it, the hopper hooked on
  if (W.gatling && T.up && T.t < up) {
    const k = T.t / up, st = k < GATLING.stages[0] ? 0 : k < GATLING.stages[1] ? 1 : 2;
    if (st !== T.stage) {
      T.stage = st;
      if (st === 1) { SFX.clang(0.35); toast('…seating the barrel cluster…'); }
      else { SFX.clink(0.7); toast('…hooking on the ammunition hopper…'); }
    }
  }
  if (T.up && was < up && T.t >= up) {
    SFX.clink(0.6);
    toast(W.gatling ? `The Magicpiercer is set up: hold the click to wind up the barrels (${GATLING.spin}s). Q packs it up.` : 'The tripod is set: fire away. Q packs it up.');
  }
  if (!T.up && T.t >= packOf(W)) { me.tripod = null; SFX.clink(0.5); toast(W.gatling ? 'The Magicpiercer is packed: you can move again.' : 'Tripod packed: you can move again.'); }
}
// how far the tripod's legs are unfolded (0..1)
const tripodK = () => {
  if (!me.tripod) return 0;
  const W = myHasGun() ? WEAPONS[myGun()] : null;
  return me.tripod.up ? Math.min(1, me.tripod.t / setupOf(W)) : Math.max(0, 1 - me.tripod.t / packOf(W));
};
// ---- the Magicpiercer: set up, the click held winds the barrels up (GATLING.spin s), then it fires a round every
// `rof` s while held, till the hopper runs dry. `me.gat`: {on (trigger held, the server told), held (s), spin (0..1:
// how fast the barrels turn), cd (s to the next round), snd (the whine)}
function updateGatling(dt) {
  const g = me.gat || (me.gat = { on: false, held: 0, spin: 0, cd: 0, snd: null });
  const W = gatlingIn() ? WEAPONS[myGun()] : null;
  const set = !!W && !!me.tripod && me.tripod.up && me.tripod.t >= setupOf(W);
  const want = set && me.lmb && G.locked && !me.dead && !stunned() && !me.burn && canFight() && armedNow() && !!viewModel && viewModel.ammo > 0;
  if (want && !g.on) {
    g.on = true; g.held = 0; g.cd = 0;
    net.send({ t: 'spin', on: 1 });
    g.snd?.stop(0.3);
    g.snd = SFX.gatlingSpin(1, g.spin);
  } else if (!want && g.on) {
    g.on = false;
    net.send({ t: 'spin', on: 0 });
    g.snd?.stop(GATLING.spinDown * Math.max(0.3, g.spin));
    g.snd = null;
    if (viewModel && viewModel.ammo <= 0 && !me.dead) toast('The hopper is empty. The Magicpiercer has no more rounds this life.');
  }
  if (g.on) {
    g.held += dt;
    g.spin = Math.max(g.spin, Math.min(1, (g.held / GATLING.spin) ** 1.6));
  } else g.spin = Math.max(0, g.spin - dt / GATLING.spinDown);
  // (between bursts the hopper holds what the server says it does)
  if (W && !g.on && g.spin <= 0 && me.srvAmmo != null && viewModel) viewModel.ammo = Math.min(W.cap, me.srvAmmo);
  if (g.on && g.held >= GATLING.spin) {
    g.cd -= dt;
    // (no more than a few rounds in one long frame)
    for (let n = 0; g.cd <= 0 && n < 3 && viewModel.ammo > 0; n++) { fireGatling(W); g.cd += W.rof; }
    if (g.cd < 0) g.cd = 0;
  }
}
const gatlingSpin = () => (me.gat ? me.gat.spin : 0);
// one round from the Magicpiercer: a single hitscan ray with a little spread, a short blue tracer
let gatN = 0;
function fireGatling(W) {
  const gun = myGun();
  const spread = W.hip + (Math.random() < 0.3 ? 0.006 : 0) + rangeSpread(W, castShot(0, SHOT_REACH).t);
  const shot = castShot(spread, SHOT_REACH);
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  const b = shot.best;
  net.send({
    t: 'fire', ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2),
    ex: +shot.end.x.toFixed(2), ey: +shot.end.y.toFixed(2), ez: +shot.end.z.toFixed(2), hits: b ? [[b.id, 1, b.head ? 1 : 0, 0]] : [],
    sh: !b && shot.sid ? [[shot.sid, 1]] : undefined,
  });
  viewModel.fire(false, 0.25);
  myChar.fire();
  SFX.gunShot(gun, 0.55, 0);
  const fx = GUN_FX[gun];
  me.pitch = Math.min(1.45, me.pitch + fx.kick * Math.random());
  me.yaw += (Math.random() - 0.5) * fx.yaw;
  shake = Math.max(shake, fx.shake);
  shotFx(_muz, shot.end, !b && (gatN % 3 === 0), true, gun);
  if (gatN++ % 2 === 0) gatTracer(_muz, shot.end);
}
// a pale blue streak: the Magicpiercer's rounds (cheap: one line, no sparks)
function gatTracer(from, to) {
  const g = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(line);
  tracers.push({ line, t: 0.09 });
}
// shattered armour: iron plates and sparks bursting off the man, and a ringing clang
const plateShardMat = new THREE.MeshStandardMaterial({ color: 0x8a8e96, metalness: 0.8, roughness: 0.35 });
function shatterFx(m) {
  const at = new THREE.Vector3(m.x, m.y, m.z);
  const d = at.distanceTo(camera.position);
  if (regionOf(m.x) === currentRegion) {
    for (let i = 0; i < 3; i++) shieldSparks(at.clone());
    for (let i = 0; i < 14; i++)
      spawnParticle({ pos: at, vel: new THREE.Vector3((Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5), life: 1.1, gravity: 12, mat: plateShardMat, spin: 12, size: 1.4 });
    SFX.clang(Math.max(0.05, 1 - d / 40));
    setTimeout(() => SFX.clang(Math.max(0.05, 1 - d / 40) * 0.7), 90);
    SFX.smash(Math.max(0, 1 - d / 40) * 0.6);
  }
  const r = (id) => (id === me.id ? 'you' : G.roster.get(id)?.name || 'someone');
  if (m.id === me.id) toast(`${r(m.by)[0].toUpperCase() + r(m.by).slice(1)}'s mace has SHATTERED your armour! It turns nothing more until you fall.`);
  else if (m.by === me.id) toast(`You shattered ${r(m.id)}'s armour! Every blow lands full now.`);
}
// ---- the hand mortar: click to light the shell's fuse, click again to fire it before it bursts in the gun
function cookMortar() {
  me.mortarCook = performance.now();
  me.syncHoldT = performance.now() + 600;
  net.send({ t: 'mcook' });
  SFX.fuse(1);
  toast(`The fuse is lit! ${MORTAR.fuse} seconds: click to fire!`);
}
function fireMortar() {
  me.faceT = 1.2;
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  // fired from inside a wall: from the eye instead
  const ex = me.x, ey = me.y + eyeHeight(), ez = me.z;
  _v.set(_muz.x - ex, _muz.y - ey, _muz.z - ez);
  const md = _v.length();
  if (md > 0.01 && raycastWorld(env, ex, ey, ez, _v.x / md, _v.y / md, _v.z / md, md) < md) _muz.set(ex, ey, ez);
  camera.getWorldDirection(_aim);
  _aim.y += MORTAR.lift;
  _aim.normalize();
  const n = ++me.ballN;
  const left = MORTAR.fuse - (performance.now() - me.mortarCook) / 1000;
  net.send({ t: 'mortar', n, ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2), dx: +_aim.x.toFixed(4), dy: +_aim.y.toFixed(4), dz: +_aim.z.toFixed(4) });
  const S = MORTAR.speed;
  spawnGrenade(`m${n}`, _muz.x, _muz.y, _muz.z, _aim.x * S, _aim.y * S, _aim.z * S, left, true, true);
  me.mortarCook = 0;
  me.syncHoldT = performance.now() + 600;
  viewModel.fire();
  myChar.fire();
  SFX.gunShot(MORTAR_W, 1, 0);
  const fx = GUN_FX[MORTAR_W];
  me.pitch = Math.min(1.45, me.pitch + fx.kick);
  shake = Math.max(shake, fx.shake);
  shotFx(_muz, _v.copy(_muz).addScaledVector(_aim, 4), false, true, MORTAR_W);
  me.autoReloadT = 0.9;
}

// ---- the fusil's packed charge: hold R with it loaded to pour more powder down the barrel. The more powder, the
// harder it hits, the likelier it backfires, and a full charge blows the gun apart (the server sets that off).
function startPack() {
  if (me.packing || me.dead || me.burn || me.stamping || me.floatReload) return;
  if (soggyNow()) { toast('Your powder is soaked: it won\'t pour.'); return; }
  if (!canFight()) {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast('Pack your charge on the battlefield.');
    }
    return;
  }
  if (me.pack >= 1) return;
  if (me.powder < 0.1) {
    SFX.dryFlask();
    toast('Your flask is empty: no powder to pack.');
    return;
  }
  me.packing = true;
  me.packSndT = 0;
  net.send({ t: 'pack', on: 1 });
  SFX.reloadSfx('pour', 0.6);
}
function stopPack(tell = true) {
  if (!me.packing) return;
  me.packing = false;
  if (tell) net.send({ t: 'pack', on: 0 });
}
// ---- dragging a floating field gun with the mouse: click and hold with the crosshair on it, and it is pulled along
// to a point held in front of you (as far off as it was when you grabbed it) wherever you look. Let go and it glides.
const drag = { c: null, hold: 3, sendT: 0, line: null };
// the floating gun under the crosshair, close enough to grab
function floatCannonAimed() {
  if (!canFight() || me.manning || me.burn || me.stamping) return null;
  camera.getWorldDirection(_aim);
  const o = camera.position;
  let best = null, bt = Infinity;
  for (const c of cannonViews.list) {
    if (!c.floating) continue;
    const hd = Math.hypot(c.x - me.x, c.z - me.z);
    if (hd > CANNON.dragReach || Math.abs(c.y - me.y) > 4) continue;
    const rx = c.x - o.x, ry = c.y + 0.6 - o.y, rz = c.z - o.z;
    const t = rx * _aim.x + ry * _aim.y + rz * _aim.z;
    if (t <= 0) continue;
    const off = Math.hypot(rx - _aim.x * t, ry - _aim.y * t, rz - _aim.z * t);
    if (off < 1.15 && t < bt) { bt = t; best = c; }
  }
  return best;
}
// the field gun I am standing on top of, if any
function gunUnderMe() {
  if (regionOf(me.x) !== 'field') return null;
  for (const c of cannonViews.list) if (onCannonTop(c, me)) return c;
  return null;
}
// carry me with the gun under my feet: its glide and its turn (it was at c.px/c.pz/c.pry a moment ago)
function carryOnGun(c) {
  const dry = c.ry - c.pry;
  let rx = me.x - c.px, rz = me.z - c.pz;
  if (Math.abs(dry) > 1e-6) {
    const cs = Math.cos(dry), sn = Math.sin(dry);
    [rx, rz] = [cs * rx + sn * rz, -sn * rx + cs * rz];
    me.yaw += dry;
    me.bodyYaw += dry;
  }
  me.x = c.x + rx; me.z = c.z + rz;
  me.y = c.y + CANNON_TOP;
  me.vy = 0;
}
// standing on a floating gun and looking down at it: it is the one the click grabs (to ride it about)
function floatGunUnderfoot() {
  if (!canFight() || me.manning || me.burn || me.stamping || !me.ground || me.pitch > -0.25) return null;
  const c = gunUnderMe();
  return c && c.floating ? c : null;
}
function grabCannon() {
  const c = floatGunUnderfoot() || floatCannonAimed();
  if (!c) return false;
  drag.c = c;
  drag.hold = Math.max(CANNON.dragHold[0], Math.min(CANNON.dragHold[1], Math.hypot(c.x - me.x, c.z - me.z)));
  // riding it: it is pulled on ahead of me, wherever I look, so it carries me that way
  drag.ride = onCannonTop(c, me);
  if (drag.ride) drag.hold = CANNON.dragHold[0] + 0.8;
  drag.sendT = 0;
  me.ads = false;
  SFX.charm('floatgun', 0.6);
  if (performance.now() > (me.dragToastT || 0)) {
    me.dragToastT = performance.now() + 20000;
    toast(drag.ride ? 'Riding the floating gun: hold the click and it flies you the way you look. Let go and it glides to a stop.'
      : 'Dragging the floating gun: look where you want it and it follows. Let go of the click and it glides on.');
  }
  return true;
}
function dropCannon() {
  if (!drag.c) return;
  net.send({ t: 'cdrag', id: drag.c.id, off: 1 });
  drag.c = null;
  if (drag.line) drag.line.visible = false;
}
const _dragA = new THREE.Vector3(), _dragB = new THREE.Vector3();
function updateDrag(dt) {
  const c = drag.c;
  if (c && (!c.floating || !canFight() || me.manning || me.burn || Math.hypot(c.x - me.x, c.z - me.z) > CANNON.dragReach + 2.5)) dropCannon();
  // the crosshair shows a ring over a gun that could be grabbed
  $('crosshair').classList.toggle('grab', !drag.c && !!(floatGunUnderfoot() || floatCannonAimed()));
  if (!drag.c) return;
  // the point held: straight out ahead of me, along the ground, as far as when I grabbed it
  camera.getWorldDirection(_aim);
  const L = Math.hypot(_aim.x, _aim.z) || 1;
  const tx = me.x + (_aim.x / L) * drag.hold, tz = me.z + (_aim.z / L) * drag.hold;
  drag.sendT -= dt;
  if (drag.sendT <= 0) {
    drag.sendT = 1 / 15;
    net.send({ t: 'cdrag', id: c.id, x: +tx.toFixed(2), z: +tz.toFixed(2) });
  }
  // a red thread of the cloud's magic from my hand to the gun
  if (!drag.line) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    drag.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    drag.line.frustumCulled = false;
    scene.add(drag.line);
  }
  if (firstPerson()) _dragA.copy(camera.position).add(_dragB.set(0.25, -0.35, -0.6).applyQuaternion(camera.quaternion));
  else myChar.handWorld(_dragA);
  _dragB.set(c.x, c.y + 0.7, c.z);
  const pos = drag.line.geometry.attributes.position;
  pos.setXYZ(0, _dragA.x, _dragA.y, _dragA.z);
  pos.setXYZ(1, _dragB.x, _dragB.y, _dragB.z);
  pos.needsUpdate = true;
  drag.line.material.opacity = 0.55 + Math.random() * 0.35;
  drag.line.visible = true;
}
function updatePack(dt) {
  if (!me.packing) return;
  const W = WEAPONS[myGun()];
  if (me.dead || me.burn || slotMode() !== 'gun' || !W.packs || !viewModel.loaded || viewModel.reloading || !canFight()) return stopPack(true);
  let dl = Math.min(1 - me.pack, dt / PACK.fill);
  const cost = dl * PACK.powder;
  if (cost > me.powder) {
    dl = me.powder / PACK.powder;
    stopPack(true);
    SFX.dryFlask();
    toast('Your flask ran dry.');
  }
  const was = me.pack;
  me.pack = Math.min(1, me.pack + dl);
  // full: the pouring stops; the charge waits for the trigger
  if (me.pack >= 1) {
    stopPack(true);
    SFX.hitTick(true, true);
    toast('The fusil is packed FULL. Fire it and it bursts, taking you and everyone near with it!');
  }
  me.powder = Math.max(0, me.powder - dl * PACK.powder);
  me.syncHoldT = performance.now() + 600;
  me.packSndT -= dt;
  if (me.packSndT <= 0 && me.pack < 1) { me.packSndT = 0.09; SFX.powderTrickle(0.8, me.pack); }
  // warnings as it crosses into dangerous ground
  if (was < PACK.risky && me.pack >= PACK.risky) SFX.hitTick(false, false);
  if (was < 0.85 && me.pack >= 0.85 && me.pack < 1) { SFX.hitTick(true, false); toast('The barrel is groaning! A full charge bursts when fired.'); }
}
// I pulled the trigger on a full charge: the gun bursts (the server sends the blast to everyone, me included)
function fusilBurst() {
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  net.send({ t: 'fire', boom: 1, ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2), ex: +_muz.x.toFixed(2), ey: +_muz.y.toFixed(2), ez: +_muz.z.toFixed(2), hits: [] });
  viewModel.fire();
  myChar.fire();
  me.shotCd = 0.3;
  me.autoReloadT = 0.9;
}
// my overpacked fusil blows back: the shot is lost and the breech burns my face
function fusilBackfire() {
  const gun = myGun();
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  net.send({ t: 'fire', bf: 1, ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2), ex: +_muz.x.toFixed(2), ey: +_muz.y.toFixed(2), ez: +_muz.z.toFixed(2), hits: [] });
  viewModel.fire();
  myChar.fire();
  SFX.backfire(1, 0);
  shake = Math.max(shake, 0.45);
  me.pitch = Math.min(1.45, me.pitch + 0.25);
  me.yaw += (Math.random() - 0.5) * 0.15;
  backfireFx(_muz.clone(), true);
  toast(`BACKFIRE! The ${WEAPONS[gun].name.toLowerCase()} blew back in your face. Pack it lighter.`);
  me.shotCd = 0.3;
  me.autoReloadT = 0.9;
}
// black smoke and sparks blown back out of a breech
function backfireFx(at, mine) {
  for (let i = 0; i < 12; i++) {
    spawnParticle({
      sprite: true, pos: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)),
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, Math.random() * 1.5 + 0.3, (Math.random() - 0.5) * 2.5),
      size: 0.4 + Math.random() * 0.5, grow: 0.8, life: 1.2 + Math.random(), color: i < 4 ? 0xffa040 : 0x3a3430, opacity: mine ? 0.5 : 0.8, additive: i < 4,
    });
  }
}

// the Prototype: a reload is paid in mana (as the server reckons it, spent as the reload begins). False: not enough.
function payManaReload(W) {
  if (!W.manaReload) return true;
  const have = manaNow();
  if (have < W.manaReload) {
    SFX.noMana();
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2500;
      toast(`Not enough mana to load the ${W.name} (${Math.floor(have)}/${W.manaReload}). Wait for it to come back, or draw the sabre.`);
    }
    return false;
  }
  me.mana = have - W.manaReload;
  me.manaT = performance.now();
  return true;
}
// Floating Reload: the gun leaves the hands and hangs over the left shoulder, loading itself, while you fight on
function startFloatReload() {
  const W = myGunW();
  const pre = prepacked();
  const plan = powderPlan(W, viewModel.ammo, me.powder + me.premium, pre ? me.carts : null);
  if (plan.n <= 0) {
    me.dry = true;
    SFX.dryFlask();
    toast(pre ? 'Out of cartridges! Your pouch refills at your station.' : `Out of powder! The ${W.name.toLowerCase()} needs ${W.powder} a round. Refill at your station.`);
    return;
  }
  if (!payManaReload(W)) return;
  if (plan.cart) me.carts = Math.max(0, me.carts - 1);
  if (W.breech) me.breechN++;
  const tempo = me.tempoNext;
  const fromP = Math.min(me.premium, plan.cost);
  const prem = plan.cost > 0 && fromP >= plan.cost * 0.5;
  // the revolver stock slows it; fire discipline (Charge + Ignis) hurries it (as the server reckons it)
  let base = tempo ? TEMPO_RELOAD : W.perRound ? roundTime(W) * plan.n : W.reload;
  if (W.breech) { base = me.breechN <= BREECH.quick ? BREECH.fast : W.reload; if (tempo) base = Math.min(TEMPO_RELOAD, base); }
  const dur = base * (prem ? PREMIUM.reload : 1) * (pre ? PREPACK.reload : 1)
    * (myStock() ? STOCK.reload : 1) * (cfire() ? CHARGE.fire.reload : 1);
  me.premium -= fromP;
  me.powder -= plan.cost - fromP;
  me.hollowNext = false;
  me.tempoNext = me.hotNext = me.floatNext = me.ricoNext = me.stallNext = false;
  me.syncHoldT = performance.now() + 600;
  me.floatReload = { t: 0, dur, to: Math.min(viewModel.cap, viewModel.ammo + plan.n), evT: 0 };
  me.ads = false;
  me.autoReloadT = -1;
  net.send({ t: 'reload' });
  SFX.charm('floatgun', 0.8);
  // the hands are free: draw the sabre if the gun was in them
  if (me.weapon === MUSKET) {
    setWeapon(SABRE);
    toast(`Your ${W.name.toLowerCase()} floats up over your left shoulder and loads itself. Sabre drawn!`);
  } else toast(`Your ${W.name.toLowerCase()} floats up over your left shoulder and loads itself.`);
}
function updateFloatReload(dt) {
  const fr = me.floatReload;
  if (!fr) return;
  if (me.dead) { me.floatReload = null; return; }
  fr.t += dt;
  // the rammer's work, heard faintly over the shoulder
  fr.evT -= dt;
  if (fr.evT <= 0) {
    fr.evT = 0.85;
    SFX.reloadSfx(WEAPONS[myGun()].pistol ? 'ball' : 'ram', 0.3);
  }
  if (fr.t >= fr.dur) {
    me.floatReload = null;
    viewModel.ammo = fr.to;
    SFX.reloadSfx('fullCock', 0.8);
    SFX.charm('floatgun', 0.5);
    toast(`Your ${WEAPONS[myGun()].name.toLowerCase()} is loaded and back on your back. Press 1 to take it.`);
  }
}

// the sabre holds a stance: a mouse drag picks the slash direction and it stays until the next drag.
// Attacking never changes it; T locks it so looking around can't change it either.
function slashIntent() {
  if (me.slashLock) return me.lastSlashDir;
  const dx = me.aimDX, dy = me.aimDY;
  const T = 3;
  if (Math.abs(dx) > T || Math.abs(dy) > T) {
    if (Math.abs(dx) > Math.abs(dy)) me.lastSlashDir = dx < 0 ? 0 : 1;
    else me.lastSlashDir = dy > 0 ? 2 : 3;
  }
  return me.lastSlashDir;
}

function enemiesOf(fn) {
  for (const [id, o] of G.others) {
    // (a hidden enemy isn't drawn, but a shot can still find him)
    if (o.dead || o.team === me.team || (!o.char.root.visible && !o.hidden)) continue;
    fn(id, o);
  }
}

const _fwd = new THREE.Vector3(), _muz = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
function attack() {
  if (me.dead || !viewModel || !armedNow() || me.piano) return;
  if (stunned()) return;
  if (me.burn || me.stamping) {
    if (me.burn && performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 2000;
      toast(me.burn === 2 ? 'You\'re burning on the ground! Only a comrade can stamp it out.' : 'Wipe the flames off first!');
    }
    return;
  }
  if (me.sit || me.dance) { me.sit = null; me.dance = false; }
  // laying a field gun: the click fires it
  if (me.manning) return fireManned();
  me.faceT = 1.2;
  const mode = slotMode();
  if (mode === 'swab' || mode === 'swabC' || mode === 'shot') return gunWorkClick();
  if (mode === 'book') {
    bookClick();
    return;
  }
  if (mode === 'none') return;
  if (mode === 'item') return itemClick();
  if (mode === 'fife') return startFife();
  if (mode === 'hammer') return hammerClick();
  if (mode === 'gun') {
    // the steel revolver's pistol bayonet: an enemy within arm's reach (or an empty cylinder) gets the point
    if (WEAPONS[myGun()].stab != null && (stabTarget() || (!viewModel.loaded && !viewModel.reloading))) return pistolStab();
    // the Magicpiercer: the click held winds it up and fires (see updateGatling); it needs setting up first
    if (WEAPONS[myGun()].gatling) {
      if (viewModel.ammo <= 0) { SFX.dryClick(); toast('The hopper is empty: no more rounds this life.'); }
      else if (!me.tripod && performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 2500; toast('Set the Magicpiercer up first: press Q.'); }
      return;
    }
    if (viewModel.reloading || me.shotCd > 0) return;
    if (!viewModel.loaded) {
      SFX.dryClick();
      startReload();
      return;
    }
    if (!canFight()) {
      SFX.dryClick();
      if (performance.now() > me.holdFireToastT) {
        me.holdFireToastT = performance.now() + 3000;
        toast('Save your powder for the battlefield!');
      }
      return;
    }
    // a hand mortar: the first click lights the shell's fuse, the second fires it
    if (WEAPONS[myGun()].mortar) return me.mortarCook ? fireMortar() : cookMortar();
    // a volley gun is still settling onto (or off) its tripod
    if (me.tripod && (me.tripod.up ? me.tripod.t < TRIPOD.setup : true)) return;
    // the breech revolver: not while it cools, nor while its chambers are being charged
    if (WEAPONS[myGun()].breech) {
      if (me.fan) return;
      if (overheated()) { SFX.dryClick(); breechCoolToast(); return; }
    }
    // the crossbow looses a bolt, which flies
    if (WEAPONS[myGun()].bolt) return fireCrossbow();
    fireMusket();
  } else {
    // a blade: the sabre, an engineer's axe (slower, harder), or one of the newer blades
    if (me.slashCd > 0 || stunned() || me.parry) return;
    const mw = myMelee();
    if (mw < 0) return;
    // the forgehammer: the click held winds it up; letting go swings (see forgeRelease)
    if (WEAPONS[mw].forge) return forgeWind();
    swingBlade(mw, 0);
  }
}
// one swing of the blade in hand. wind: how far a forgehammer was wound up (0..1)
function swingBlade(mw, wind) {
  {
    const dragged = Math.abs(me.aimDX) > 3 || Math.abs(me.aimDY) > 3;
    let dir = slashIntent();
    // a fixed sword bayonet thrusts, unless the mouse was dragged left or right for a cut to the side
    if (WEAPONS[mw].cuts && !dragged && !me.slashLock) dir = 2;
    const alt = !!WEAPONS[mw].alt && me.boardAlt;
    const W = bladeStats(mw, alt);
    if (me.braced) return;
    me.slashCd = W.cooldown / (buffed() ? CHARGE.attack : 1) / (raging() ? RAGE.rate : 1) / (me.drummed ? DRUM.rate : 1) / (high() ? MALT.rate : 1);
    // swung at a sprint, a pike or the heavy sabre is a charge
    const charge = !!W.charge && me.sprint && me.moving;
    me.swing = { dir, hit: false, w: mw, alt, charge };
    viewModel.startSlash(dir);
    myChar.startSlash(dir, me.weapon);
    net.send({ t: 'slash', d: dir, a: alt ? 1 : 0, c: wind ? +wind.toFixed(2) : undefined });
    bladeSwish(mw, 1, dir, alt);
    if (charge) shake = Math.max(shake, 0.1);
    if (wind) { me.swing.wind = wind; viewModel.slashK = wind; if (wind >= 0.97) { shake = Math.max(shake, 0.2); SFX.groan(0.5); } }
  }
}
// ---- the forgehammer: hold the click to wind it up (slowly, on slow feet), let go to bring it down; the longer
// held (to FORGE.full s), the harder, and a full blow to the head kills. Right click held parries.
const windK = () => (me.windAt ? Math.min(1, (performance.now() - me.windAt) / (FORGE.full * 1000)) : 0);
function forgeWind() {
  if (me.windAt || !canFight()) {
    if (!canFight() && performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 3000; toast('Save your strength for the battlefield!'); }
    return;
  }
  me.windAt = performance.now();
  me.windFull = false;
  net.send({ t: 'wind', on: 1 });
  SFX.swish(0.35, true);
  if (performance.now() > (me.forgeToastT || 0)) {
    me.forgeToastT = performance.now() + 60000;
    toast(`Winding up the forgehammer: hold to strike harder (full in ${FORGE.full} s: a blow to the head kills outright). Let go to swing. Right click parries.`);
  }
}
function forgeRelease() {
  const k = windK();
  me.windAt = 0;
  const mw = myMelee();
  if (me.dead || mw < 0 || !WEAPONS[mw].forge || me.slashCd > 0 || stunned() || me.parry || !canFight()) { net.send({ t: 'wind', on: 0 }); return; }
  swingBlade(mw, Math.max(0.01, k));
}
// the wind-up let go without a blow (the hammer put away, stunned, a parry raised...)
function cancelWind() {
  if (!me.windAt) return;
  me.windAt = 0;
  net.send({ t: 'wind', on: 0 });
}
function setParry(on) {
  if (on) {
    const mw = myMelee();
    if (me.parry || me.dead || mw < 0 || !WEAPONS[mw].forge || stunned() || me.burn || (me.swing && me.slashCd > 0.3) || performance.now() < (me.parryReady || 0)) return;
    cancelWind();
    me.parry = true;
    SFX.clink(0.5);
  } else {
    if (!me.parry) return;
    me.parry = false;
    me.parryReady = performance.now() + FORGE.cd * 1000;
  }
  net.send({ t: 'parry', on: on ? 1 : 0 });
}
// E with the boarding axe: turn it about, between the quick axe head and the heavy back spike
function toggleBoardAxe() {
  if (me.dead || (me.swing && me.slashCd > 0.15)) return;
  me.boardAlt = !me.boardAlt;
  viewModel.setAlt(me.boardAlt);
  myChar.setAlt(me.boardAlt);
  viewModel.switchT = 0.25;
  SFX.reloadSfx('lower', 0.6);
  toast(me.boardAlt ? 'Boarding axe: the spike. Slow, but it hits for 26.' : 'Boarding axe: the axe head. Quick and light.');
}
// the guns a bayonet fits: the musket, the rifle (with the sword bayonet carried), the doppel (once plugged)
const takesBayonet = (g) => g === MUSKET || g === RIFLE || !!WEAPONS[g].plug || WEAPONS[g].fixBlade != null;
// Q with the gun in hand: fix the bayonet (the musket's, the sword bayonet on the rifle, the doppel's plug bayonet),
// or take it off again
function toggleBayonet() {
  if (me.dead || !viewModel || me.weapon !== MUSKET || performance.now() < me.fixT) return;
  if (me.floatReload || (me.swing && me.slashCd > 0.15)) return;
  const on = myFix() < 0, gun = myGun();
  if (on && bayonetFor(gun, myBlade(), myPlug()) < 0) {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 3000;
      toast(gun === RIFLE ? 'The rifle takes the sword bayonet. Carry one in slot 2 (the gunsmith sells them), then press Q.'
        : WEAPONS[gun].plug ? 'Press E first to push the plug bayonet into the doppel\'s bottom barrel, then Q to fix it.'
        : `The ${WEAPONS[gun].name.toLowerCase()} takes no bayonet: only the musket, the sharpshooter rifle (with a sword bayonet) and the doppel do.`);
    }
    return;
  }
  if (me.packing) stopPack(true);
  viewModel.cancelReload();
  myChar.reloadT = -1;
  me.fix = on;
  me.fixT = performance.now() + 300;
  me.ads = me.level = false;
  me.swing = null;
  me.slashCd = Math.max(me.slashCd, 0.35);
  net.send({ t: 'fix', on: on ? 1 : 0 });
  armGun();
  viewModel.switchT = 0.35;
  SFX.clink(0.5);
  SFX.reloadSfx(on ? 'rodStow' : 'rodDraw', 0.7);
  const B = WEAPONS[on ? myFix() : bayonetFor(gun, myBlade(), myPlug())];
  if (WEAPONS[gun].fixBlade != null) {
    toast(on ? 'The axe: click to swing (drag to aim the cut), as heavy as a felling axe. Q swaps back to the gun.' : 'Back to the gun: the axe gun can fire again.');
    if (on) SFX.axeSwish(0.6);
  } else if (on) toast(`${B.name} fixed. Click to stab${B.cuts ? ', drag left or right to cut' : ''}; right click to level it at the crosshair. Sprint into a man to run him through. Q takes it off.`);
  else toast(`${B.name} off: the ${WEAPONS[gun].name.toLowerCase()} can fire again.${gun === RIFLE ? ' The sword bayonet is back in slot 2.' : ''}`);
}
// E with the doppel in hand: push the plug bayonet into its bottom barrel, or pull it out (which takes it off, too)
function togglePlug() {
  if (me.dead || !viewModel || me.weapon !== MUSKET || performance.now() < me.fixT) return;
  if (me.floatReload || (me.swing && me.slashCd > 0.15)) return;
  const on = !myPlug();
  if (me.packing) stopPack(true);
  myChar.reloadT = -1;
  me.plug = on;
  if (!on) me.fix = false;
  me.fixT = performance.now() + 300;
  me.ads = me.level = false;
  me.swing = null;
  viewModel.setPlug(on);
  myChar.setPlug(on);
  // a plugged doppel has one barrel to fire: the rounds the spells loaded can't outnumber it
  const n = viewModel.ammo;
  me.hotRounds = Math.min(me.hotRounds, n); me.ricoRounds = Math.min(me.ricoRounds, n); me.stallRounds = Math.min(me.stallRounds, n);
  me.premRounds = Math.min(me.premRounds, n); me.hollowRounds = Math.min(me.hollowRounds, n);
  net.send({ t: 'plug', on: on ? 1 : 0 });
  armGun();
  SFX.woodHit(0.35);
  SFX.reloadSfx('tap', 0.6);
  toast(on ? 'Plug bayonet in: the bottom barrel is stopped, the top one still fires. Q fixes it to stab with.' : 'Plug bayonet out: both barrels fire again.');
}
// the whoosh of a blade
function bladeSwish(w, vol, dir, alt) {
  if (w === AXE || w === PICKAXE || (w === BOARD_AXE && alt)) SFX.axeSwish(vol);
  else if (w === HAND_AXE || w === SPADE || w === BOARD_AXE) SFX.axeSwish(vol * 0.7);
  else if (w === PIKE || w === BOARD_PIKE || w === BAYONET || w === RIFLE_BAYONET || w === PLUG_BAYONET) SFX.swish(vol * 0.85, true);
  else if (w === HEAVY_SABRE) SFX.swish(vol, true);
  else if (w === KNIFE) SFX.swish(vol * 0.55, false);
  else SFX.swish(vol, dir === 2);
}
// the pocket knife: right click cracks the hilt into the face of whoever is just in front
function knifeBash() {
  const mw = myMelee(), B = mw >= 0 && WEAPONS[mw].bash;
  if (!B || me.dead || !viewModel || !armedNow() || me.burn || me.stamping || me.piano || stunned()) return;
  const now = performance.now();
  if (now < me.bashReady) return;
  me.bashReady = now + B.cooldown * 1000;
  viewModel.jab();
  myChar.jab();
  SFX.swish(0.5, false);
  let hit = 0;
  if (canFight()) {
    const ox = me.x, oy = me.y + eyeHeight(), oz = me.z;
    _e.set(me.pitch, me.yaw, 0);
    _q.setFromEuler(_e);
    _fwd.set(0, 0, -1).applyQuaternion(_q);
    const wt = raycastWorld(env, ox, oy, oz, _fwd.x, _fwd.y, _fwd.z, B.reach);
    let best = null;
    enemiesOf((id, o) => {
      const p = o.char.root.position;
      const h = rayCharacter(ox, oy, oz, _fwd.x, _fwd.y, _fwd.z, p.x, p.y, p.z, wt, o.pose || 0);
      if (h && (!best || h.t < best.t)) best = { ...h, id };
    });
    if (best) { hit = best.id; SFX.bonk(0.9); shake = Math.max(shake, 0.14); }
  }
  net.send({ t: 'bash', hit });
}
// the sapper's spade: E at one of my side's barricades or stakes banks earth against it. True if it did.
function spadeDig() {
  const mw = myMelee();
  if (mw < 0 || !WEAPONS[mw].reinforce || me.dead || !canFight() || me.burn || stunned()) return false;
  const v = structViews.reinforceTarget(me.team, me.x, me.y, me.z, me.yaw, REINFORCE.reach);
  if (!v) {
    if (performance.now() > me.digToastT) {
      me.digToastT = performance.now() + 4000;
      toast('Stand at one of your own finished barricades or stakes and press E to bank earth against it.');
    }
    return false;
  }
  if (performance.now() < me.digReady) return true;
  me.digReady = performance.now() + REINFORCE.rate * 1000;
  viewModel.startSlash(2);
  myChar.startSlash(2, me.weapon);
  net.send({ t: 'reinforce', s: v.id });
  return true;
}

// ---- the engineer's hammer: Q / E / R lay out a barricade / stakes / caltrops; click to place it, then
// click (or hold) on it to hammer it together. The same blows repair a damaged one.
function togglePlan(kind) {
  if (me.burn || me.stamping) return;
  if (me.plan && me.plan.kind === kind) { me.plan = null; SFX.uiClick(); return; }
  me.plan = { kind, x: me.x, z: me.z, ry: me.yaw, why: '' };
  SFX.uiClick();
  if (performance.now() > me.planToastT) {
    me.planToastT = performance.now() + 20000;
    toast(`Laying out ${kind === 'stakes' ? 'stakes' : kind === 'caltrops' ? 'caltrops' : kind === 'sandbags' ? 'sandbags (balls and fire do nothing to them)' : 'a barricade'}: aim where it goes and click. Then hold the click on it to ${myKit().trowel ? 'trowel' : 'hammer'} it up.`);
  }
}
// where the frame would go: on the ground under the crosshair, within reach; it faces the way you look
function planSpot() {
  camera.getWorldDirection(_aim);
  const c = camera.position;
  const t = raycastWorld(env, c.x, c.y, c.z, _aim.x, _aim.y, _aim.z, 30);
  let x = c.x + _aim.x * t, z = c.z + _aim.z * t;
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  // looking up (or too far): a few steps ahead
  if (t >= 29.9 || _aim.y > -0.02) { x = me.x + fx * 3.2; z = me.z + fz * 3.2; }
  let dx = x - me.x, dz = z - me.z;
  const d = Math.hypot(dx, dz);
  const S = STRUCTS[me.plan.kind];
  const dmin = S.d / 2 + 1.0, dmax = BUILD.reach;
  if (d < dmin || d > dmax) {
    const ux = d > 1e-3 ? dx / d : fx, uz = d > 1e-3 ? dz / d : fz;
    const r = Math.max(dmin, Math.min(dmax, d));
    x = me.x + ux * r; z = me.z + uz * r;
  }
  return { x, z, ry: me.yaw };
}
function hammerClick() {
  if (!canFight()) {
    if (performance.now() > me.holdFireToastT) {
      me.holdFireToastT = performance.now() + 3000;
      toast('Build your works on the battlefield!');
    }
    return;
  }
  if (me.plan) return placePlan();
  hammerNow(true);
}
function placePlan() {
  const p = me.plan;
  if (p.why) {
    SFX.dryClick();
    if (performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 1500; toast(p.why); }
    return;
  }
  if (me.strikeCd > 0) return;
  net.send({ t: 'place', k: p.kind, x: +p.x.toFixed(2), z: +p.z.toFixed(2), ry: +p.ry.toFixed(3) });
  me.plan = null;
  hammerBlow(new THREE.Vector3(p.x, groundHeight(p.x, p.z) + 0.2, p.z));
}
// one blow on the structure in front of me (click: say so if there's nothing to work on)
function hammerNow(click) {
  if (me.strikeCd > 0 || me.burn || me.stamping) return;
  const tg = structViews.hammerTarget(me.team, me.x, me.y, me.z, me.yaw, BUILD.hammerReach);
  if (!tg) {
    // the March: a bridge site's unbuilt span within reach
    const bt = bridgeTarget();
    if (bt) {
      net.send({ t: 'bridge', b: bt.i });
      hammerBlow(new THREE.Vector3(bt.sp.x, 0.9, bt.sp.z));
      return;
    }
    if (click) bookToast('Nothing to build here. With the hammer out: Q barricade, E stakes, R caltrops.');
    return;
  }
  net.send({ t: 'hammer', id: tg.id });
  hammerBlow(new THREE.Vector3(tg.x, tg.y + Math.min(1, STRUCTS[tg.kind].h * 0.7), tg.z));
}
function hammerBlow(at) {
  me.strikeCd = BUILD.rate;
  me.faceT = 0.8;
  viewModel.strike();
  myChar.strike();
  SFX.hammerKnock(1);
  woodChips(at, 4);
}
// ============================================================== the field guns
// Serve a gun in four steps: swab out the fouled bore, load a round shot at the muzzle, ram it home with the swab,
// then man the trail (E) and fire. Float + Ignis lifts a gun on a red cloud so it can be pushed about.
const cannonViews = new CannonViews(scene, W.cannons, regionObjects);
cannonViews.attach(env);
const dirtMat = new THREE.MeshLambertMaterial({ color: 0x5a4430 });
const clodGeo = new THREE.DodecahedronGeometry(0.09);
function dirtBurst(at, k = 1) {
  for (let i = 0; i < Math.round(10 * k); i++)
    spawnParticle({ pos: at, mat: dirtMat, geo: clodGeo, size: (0.6 + Math.random()) * k, life: 0.9 + Math.random() * 0.5, gravity: 14, spin: 6, vel: new THREE.Vector3((Math.random() - 0.5) * 6 * k, 3 + Math.random() * 5 * k, (Math.random() - 0.5) * 6 * k) });
  for (let i = 0; i < Math.round(5 * k); i++)
    spawnParticle({ sprite: true, pos: _v.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.3, (Math.random() - 0.5) * 1.2)), color: 0x8a7350, opacity: 0.55, size: 1.1 * k, life: 1.6, grow: 0.9, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5) });
}
cannonViews.onBounce = (at, speed) => {
  if (currentRegion !== 'field') return;
  const k = Math.min(1.6, 0.5 + speed / 50);
  dirtBurst(at, k);
  const d = at.distanceTo(camera.position);
  SFX.ballThud(Math.max(0, 1 - d / 120) * k);
  if (d < 25) shake = Math.max(shake, 0.35 * (1 - d / 25));
};
cannonViews.onRest = (at) => { if (currentRegion === 'field') dirtBurst(at, 0.5); };
cannonViews.onTrail = (at) => {
  if (currentRegion !== 'field') return;
  spawnParticle({ sprite: true, pos: at, color: 0xcfc8bc, opacity: 0.32, size: 0.45, life: 0.9, grow: 1.4, vel: new THREE.Vector3(0, 0.25, 0) });
  // a ball tearing past close by
  if (at.distanceTo(camera.position) < 7 && performance.now() - (cannonViews.whooshAt || 0) > 600) {
    cannonViews.whooshAt = performance.now();
    SFX.ballWhoosh(0.9);
  }
};
// how loud something at a gun is, from here
function gunVol(id) {
  const c = cannonViews.get(id);
  return c && currentRegion === 'field' ? Math.max(0, 1 - Math.hypot(c.x - camera.position.x, c.z - camera.position.z) / 35) : 0;
}
// one-time tips for serving the guns
const gunTips = new Set();
function gunToast(key, text) {
  if (gunTips.has(key)) return;
  gunTips.add(key);
  toast(text);
}
// the gun whose muzzle I'm standing at, if any
function gunAtMuzzle() {
  let best = null, bd = CANNON.workReach;
  for (const c of cannonViews.list) {
    if (Math.abs(c.y - me.y) > 2.5) continue;
    const w = workSpot(c), d = Math.hypot(w.x - me.x, w.z - me.z);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function takeGunKit(c, what) {
  net.send({ t: 'ctake', id: c.id, k: what });
  me.kitHoldT = performance.now() + 800;
  if (what === 'swab') {
    me.carrySwab = true;
    c.swabBy = me.id;
    setWeapon(SWAB_W);
    SFX.woodHit(0.6);
    gunToast('swab', 'You took the swab (4). At a gun\'s muzzle, click to swab out the fouled bore, and again to ram home a loaded shot.');
  } else if (NAVAL_SHOT[what]) {
    me.carryShot = NAVAL_SHOT[what];
    setWeapon(SHOT_W);
    SFX.clink(what === 'charge' ? 0.3 : 0.8);
    gunToast('naval', 'The ship\'s guns: grapeshot carries its own charge. Chain and bar shot need an empty charge loaded first (click at the muzzle with each), then ram it home with the swab. Q tears open a charge or grapeshot and pours its powder into your flask.');
  } else if (what === 'canister') {
    me.carryShot = SHOT_CANISTER;
    setWeapon(SHOT_W);
    SFX.clink(0.5);
    gunToast('canister', 'Canister (5)! A tin of musket balls: load it like a round shot, and the gun sprays them at close range. Walls stop them.');
  } else {
    me.carryShot = SHOT_ROUND;
    setWeapon(SHOT_W);
    SFX.clink(0.7);
    gunToast('shot', 'A round shot (5)! Carry it to the muzzle of a clean gun and click to load it.');
  }
}
// a click with the swab or the ball in hand, at a gun's muzzle
function gunWorkClick() {
  if (!canFight()) return bookToast('Serve the guns on the battlefield!');
  const c = gunAtMuzzle(), mode = slotMode();
  if (!c) return bookToast(mode === 'shot' ? `Carry the ${me.carryShot === SHOT_CANISTER ? 'canister' : 'ball'} to the muzzle of a clean gun, then click to load it.` : 'Stand at the muzzle of a field gun and click: the swab cleans a fouled bore, and rams a loaded shot home.');
  if (c.fire > 0) return bookToast(`That gun is burning with ghostly fire! It can't be served for ${Math.ceil(c.fire)} more seconds.`);
  if (mode === 'shot') {
    if (c.state !== CSTATE.CLEAN) return bookToast(c.state === CSTATE.FOUL ? 'The bore is fouled: it must be swabbed out before it can take a load.' : 'That gun is already loaded.');
    const k = me.carryShot;
    if (needsCharge(k) && !c.charged) return bookToast(`The ${k === SHOT_CHAIN ? 'chain' : 'bar'} shot has no powder of its own: load an empty charge first.`);
    if (c.charged && !needsCharge(k)) return bookToast('There is a charge in the bore already: load chain or bar shot on it, or ram it home for a blank.');
    if ((k === SHOT_CHARGE || k === SHOT_GRAPE) && soggyNow()) return bookToast('You are soaked through: the powder would be ruined. Dry off first.');
    if (k === SHOT_CHARGE) {
      net.send({ t: 'cwork', id: c.id });
      c.charged = true;
      me.carryShot = 0;
      me.kitHoldT = performance.now() + 800;
      SFX.ballLoad(0.5);
      setWeapon(me.carrySwab ? SWAB_W : myKit().slot1 === 'swab' ? MUSKET : SABRE);
      gunToast('charged', 'The charge is down the bore. Now chain or bar shot on top of it, or ram it home alone for a blank (its blast still maims close in front).');
      return;
    }
    net.send({ t: 'cwork', id: c.id });
    c.charged = false;
    c.canister = me.carryShot === SHOT_CANISTER;
    me.carryShot = 0;
    me.kitHoldT = performance.now() + 800;
    c.state = CSTATE.LOADED;
    SFX.ballLoad(1);
    setWeapon(me.carrySwab ? SWAB_W : myKit().slot1 === 'swab' ? MUSKET : SABRE);
    gunToast('load', 'Loaded! Now ram it home: a swab, a click at the muzzle.');
    return;
  }
  if (c.workBy) return c.workBy === me.id ? null : bookToast('Someone is already working that gun.');
  if (c.state === CSTATE.CLEAN && !c.charged) return bookToast(c.racks ? 'The bore is clean. Load grapeshot from the rack, or an empty charge (E), and then chain or bar shot on it.' : 'The bore is clean. Fetch a round shot from the pile of balls, or canister from the crate (E), and load it.');
  if (c.state === CSTATE.READY) return bookToast('Loaded and rammed! Man the gun at its trail (E) and fire.');
  net.send({ t: 'cwork', id: c.id });
  me.workPredT = 0.5;
}
// ---- laying the gun: I stand at the trail, the mouse aims the barrel, a red arc shows where the ball will fall
function startManning(c) {
  if (c.fire > 0) return bookToast(`That gun is burning with ghostly fire! It can't be fired for ${Math.ceil(c.fire)} more seconds.`);
  me.manning = { id: c.id };
  me.ads = false; me.crouch = false; me.drawing = false; me.plan = null; me.sit = null; me.dance = false;
  me.yaw = c.ry + c.a;
  me.pitch = c.e;
  me.aimSendT = 0;
  SFX.uiClick();
  gunToast('man', 'Laying the gun: aim with the mouse (the red arc shows where the ball will fall), click to fire. E, Space or a step away leaves it.');
  if (c.state !== CSTATE.READY) bookToast(`This gun isn't ready: ${CSTATE_NAMES[c.state].toLowerCase()}.`);
}
function stopManning() {
  me.manning = null;
  cannonViews.local = null;
  aimArc.visible = aimRing.visible = false;
}
function updateManning(dt) {
  const m = me.manning;
  if (!m) return;
  const c = cannonViews.get(m.id);
  if (!c || me.dead || !canFight() || me.burn || me.stamping) return stopManning();
  let ry = c.ry, a;
  // a floating gun's whole carriage turns with the aim; on the ground only the barrel turns, so far
  if (c.floating) { ry = Math.atan2(Math.sin(me.yaw), Math.cos(me.yaw)); a = 0; }
  else { a = clampAim(me.yaw - c.ry); me.yaw = c.ry + a; }
  me.pitch = Math.max((c.dep ? -c.dep : CANNON.elevMin) - 0.3, Math.min(CANNON.elevMax + 0.3, me.pitch));
  const e = clampElev(me.pitch, c);
  cannonViews.local = { id: c.id, ry, a, e };
  const bp = breechPos({ x: c.x, z: c.z, ry });
  me.x = bp.x; me.z = bp.z; me.y = env.groundAt(bp.x, bp.z, c.y + 1.5); me.vy = 0; me.ground = true;
  me.aimSendT -= dt;
  if (me.aimSendT <= 0) {
    me.aimSendT = 0.1;
    net.send({ t: 'caim', id: c.id, a: +a.toFixed(3), e: +e.toFixed(3), ry: +ry.toFixed(3) });
  }
  drawAimArc({ x: c.x, y: c.y, z: c.z, ry, a, e }, c.state === CSTATE.READY, c.canister && c.state >= CSTATE.LOADED);
}
function fireManned() {
  const c = cannonViews.get(me.manning.id), L = cannonViews.local;
  if (!c || !L) return;
  if (!canFight()) return;
  if (c.state !== CSTATE.READY) {
    SFX.dryClick();
    return bookToast(`Not ready to fire: ${CSTATE_NAMES[c.state].toLowerCase()}.`);
  }
  net.send({ t: 'cfire', id: c.id, a: +L.a.toFixed(3), e: +L.e.toFixed(3), ry: +L.ry.toFixed(3) });
  c.state = CSTATE.FOUL;
  c.canister = false;
  me.firedT = performance.now();
  cannonFireFx(c, true);
}
// the gun going off: a great cloud of smoke, a flash, the boom, the barrel jumping back
function cannonFireFx(c, mine) {
  const mz = muzzlePos(c), d = barrelDir(c);
  const at = new THREE.Vector3(mz.x, mz.y, mz.z);
  const dist = at.distanceTo(camera.position);
  SFX.cannonBoom(mine ? 1 : Math.max(0.08, 1 - dist / 500), mine ? 0 : dist);
  cannonViews.recoil(c.id);
  if (currentRegion !== 'field') return;
  for (let i = 0; i < 26; i++) {
    const sp = 2 + Math.random() * 9, k = Math.random();
    spawnParticle({ sprite: true, pos: at.clone().addScaledVector(new THREE.Vector3(d[0], d[1], d[2]), k * 1.5), color: i % 3 ? 0xe8e2d6 : 0xb8b0a2, opacity: 0.75, size: 0.8 + Math.random() * 1.2, life: 2.5 + Math.random() * 2.5, grow: 0.8,
      vel: new THREE.Vector3(d[0] * sp + (Math.random() - 0.5) * 2, d[1] * sp + Math.random() * 1.2, d[2] * sp + (Math.random() - 0.5) * 2) });
  }
  for (let i = 0; i < 6; i++) spawnParticle({ sprite: true, additive: true, pos: at, color: 0xffb050, opacity: 0.9, size: 1.2, life: 0.18, grow: 3, vel: new THREE.Vector3(d[0] * 6, d[1] * 6, d[2] * 6) });
  muzzleLight.position.copy(at);
  muzzleLight.intensity = 26;
  shake = Math.max(shake, mine ? 0.7 : Math.max(0, 0.45 * (1 - dist / 40)));
}
// the arc the ball will fly (as far as its first touch of the earth), and a ring where it lands
const ARC_PTS = 120;
const aimArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: ARC_PTS }, () => new THREE.Vector3())),
  new THREE.LineBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.85, depthWrite: false }));
aimArc.frustumCulled = false;
aimArc.visible = false;
scene.add(aimArc);
const aimRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.55, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
aimRing.visible = false;
scene.add(aimRing);
// canister: a straight line out to the end of its reach (or where it meets the earth), no landing ring
function drawAimArc(c, ready, canister = false) {
  const mz = muzzlePos(c), d = barrelDir(c);
  const b = { x: mz.x, y: mz.y, z: mz.z, vx: d[0] * CANNON.speed, vy: d[1] * CANNON.speed, vz: d[2] * CANNON.speed };
  const pos = aimArc.geometry.attributes.position;
  let n = 0, landed = false;
  pos.setXYZ(n++, b.x, b.y, b.z);
  if (canister) {
    let t = 0;
    for (; t < CANISTER.range; t += 1) if (mz.y + d[1] * t < groundHeight(mz.x + d[0] * t, mz.z + d[2] * t)) break;
    pos.setXYZ(n++, mz.x + d[0] * t, mz.y + d[1] * t, mz.z + d[2] * t);
    b.x = mz.x + d[0] * t; b.y = mz.y + d[1] * t; b.z = mz.z + d[2] * t;
    landed = true;
  }
  for (let i = 0; i < 600 && n < ARC_PTS && !landed; i++) {
    const ev = stepRoundShot(b, SHOT_STEP);
    if (ev) landed = true;
    if (i % 5 === 4 || landed) pos.setXYZ(n++, b.x, b.y, b.z);
  }
  for (let i = n; i < ARC_PTS; i++) pos.setXYZ(i, b.x, b.y, b.z);
  pos.needsUpdate = true;
  const col = ready ? 0xff5a3a : 0x9a9a9a;
  aimArc.material.color.setHex(col);
  aimRing.material.color.setHex(col);
  aimArc.visible = true;
  aimRing.visible = landed && !canister;
  aimRing.position.set(b.x, b.y - CANNON.r + 0.06, b.z);
}
// Float + Ignis: the gun under the crosshair if it is close enough, else the nearest one in reach
function cannonToLift() {
  camera.getWorldDirection(_aim);
  const o = camera.position;
  let best = null, bd = Infinity;
  for (const c of cannonViews.list) {
    const hd = Math.hypot(c.x - me.x, c.z - me.z);
    if (hd > CANNON.floatReach + 2.4 || Math.abs(c.y - me.y) > 6) continue;
    const rx = c.x - o.x, ry = c.y + 0.8 - o.y, rz = c.z - o.z;
    const t = Math.max(0, rx * _aim.x + ry * _aim.y + rz * _aim.z);
    const off = Math.hypot(rx - _aim.x * t, ry - _aim.y * t, rz - _aim.z * t);
    const score = off < 2 ? off - 10 : hd <= CANNON.floatReach ? hd : Infinity;
    if (score < bd) { bd = score; best = c; }
  }
  return best;
}
// the gun crew's work, heard: the sponge scouring, the rammer thumping
function updateGunWork(dt) {
  for (const c of cannonViews.list) {
    if (!c.workBy || currentRegion !== 'field') continue;
    c.strokeT = (c.strokeT || 0) - dt;
    if (c.strokeT > 0) continue;
    const ram = c.state === CSTATE.LOADED;
    c.strokeT = ram ? 0.62 : 0.55;
    const d = Math.hypot(c.x - camera.position.x, c.z - camera.position.z);
    SFX.swabStroke(c.workBy === me.id ? 0.9 : Math.max(0, 1 - d / 30) * 0.8, ram);
  }
}
// splinters of wood and a little dust
const chipMat = new THREE.MeshLambertMaterial({ color: 0x9a7448 });
const chipGeo = new THREE.BoxGeometry(0.05, 0.02, 0.09);
function woodChips(at, n = 6, k = 1) {
  for (let i = 0; i < n; i++)
    spawnParticle({ pos: at, mat: chipMat, geo: chipGeo, size: (0.7 + Math.random() * 0.8) * k, life: 0.6 + Math.random() * 0.4, gravity: 10, spin: 9, vel: new THREE.Vector3((Math.random() - 0.5) * 3 * k, 1 + Math.random() * 2.5 * k, (Math.random() - 0.5) * 3 * k) });
  spawnParticle({ sprite: true, pos: at, color: 0x9a8360, opacity: 0.4, size: 0.4 * k, life: 0.8, grow: 1, vel: new THREE.Vector3(0, 0.5, 0) });
}
function updateBuilding(dt) {
  if (me.strikeCd > 0) me.strikeCd -= dt;
  if (slotMode() !== 'hammer' || me.dead || !canFight() || me.burn === 2) {
    if (me.plan && (me.dead || slotMode() !== 'hammer' || regionOf(me.x) !== 'field')) me.plan = null;
    structViews.ghost(null);
    return;
  }
  if (me.plan) {
    const p = planSpot();
    me.plan.x = p.x; me.plan.z = p.z; me.plan.ry = p.ry;
    me.plan.why = placeProblem(env, structViews.list(), me.plan.kind, p.x, p.z, p.ry, me.y);
    // (on the Naval map it stands on the deck under my feet)
    const gy = currentView === 'naval' || currentView === 'fort' ? env.groundAt(p.x, p.z, me.y + 0.6, 0.05) : null;
    structViews.ghost(me.plan.kind, p.x, p.z, p.ry, !me.plan.why, gy);
  } else {
    structViews.ghost(null);
    // hold the click to keep hammering
    if (me.lmb && G.locked && me.strikeCd <= 0) hammerNow(false);
  }
}

// ---- the musician's fife: hold the click to play. Comrades within earshot reload and build faster.
function startFife() {
  if (me.fifeOn || slotMode() !== 'fife' || me.dead || me.burn || !armedNow()) return;
  // the bugle isn't played on and on: it is sounded once it is charged
  if (myInst() === BUGLE_W) return soundBugle();
  if (floatInst()) {
    if (performance.now() > me.bugleToastT) {
      me.bugleToastT = performance.now() + 2500;
      toast(`Your ${WEAPONS[myInst()].name.toLowerCase()} is already playing itself over your shoulder (${Math.ceil((me.floatInstUntil - performance.now()) / 1000)}s).`);
    }
    return;
  }
  me.fifeOn = true;
  me.tune = { i: 0, t: 0 };
  net.send({ t: 'fife', on: 1 });
}
// my instrument floating over my shoulder, playing itself?
const floatInst = () => me.floatInstUntil > performance.now() && !me.dead;
function stopFife() {
  if (!me.fifeOn) return;
  me.fifeOn = false;
  net.send({ t: 'fife', on: 0 });
}
// the bugle: charged by the damage I deal; full, a click sounds the call (I and every comrade near me hit twice as hard)
function soundBugle() {
  if (me.charge < BUGLE.max) {
    instrumentNote(BUGLE_W, 0.35, 0);
    if (performance.now() > me.bugleToastT) {
      me.bugleToastT = performance.now() + 2500;
      toast(`The bugle isn't charged yet (${Math.floor(me.charge)} of ${BUGLE.max}). Deal damage with your sabre to charge it.`);
    }
    return;
  }
  if (!canFight()) { toast('Sound the call on the battlefield.'); return; }
  me.bugleUpT = 1.6;
  net.send({ t: 'bugle' });
}
// one note (or beat) of a musician's instrument: the fife's tune, a drum stroke, a bugle's or a horn's call
// semi: semitones above the tune's key
function instrumentNote(inst, vol, semi, len = 0.12) {
  const k = WEAPONS[inst] ? WEAPONS[inst].key : 'fife';
  if (k === 'drum') SFX.drumHit(vol, semi > 6);
  else if (k === 'horn') SFX.hornNote(293.66 * 2 ** (semi / 12), vol, len * 1.1);
  else if (k === 'bugle') SFX.hornNote(392 * 2 ** (semi / 12), vol, len, true);
  else SFX.fifeNote(587.33 * 2 ** (semi / 12), vol, len);
}
// a lively little march in D, in eighth notes: [semitones above D5, eighths]
const FIFE_TUNE = [
  [7, 1], [12, 1], [12, 1], [11, 1], [9, 1], [7, 1], [9, 1], [7, 1], [4, 1], [7, 2], [4, 1],
  [0, 1], [4, 1], [7, 1], [12, 1], [14, 1], [16, 1], [14, 1], [12, 1], [11, 1], [12, 3],
  [16, 1], [14, 1], [12, 1], [11, 1], [14, 1], [7, 1], [9, 1], [11, 1], [12, 1], [14, 2], [7, 1],
  [16, 1], [14, 1], [12, 1], [9, 1], [7, 1], [4, 1], [5, 1], [2, 1], [4, 1], [0, 3],
];
const EIGHTH = 0.16;
// advance a player's tune (st.tune = {i, t}) and sound its notes at `vol` on instrument `inst` (the fife unless given)
function playTune(st, dt, vol, inst = FIFE_W) {
  if (!st.tune) st.tune = { i: 0, t: 0 };
  const tn = st.tune;
  tn.t -= dt;
  if (tn.t > 0) return;
  const [semi, len] = FIFE_TUNE[tn.i % FIFE_TUNE.length];
  tn.i++;
  tn.t += len * EIGHTH;
  if (tn.t < -0.5) tn.t = len * EIGHTH;
  if (vol > 0.02) {
    // the drum beats the march's rhythm (an accent on every long note); the horn plays it an octave down
    if (WEAPONS[inst] && WEAPONS[inst].key === 'drum') { SFX.drumHit(vol * 0.9, len > 1); if (len > 1) SFX.drumHit(vol * 0.5, false, EIGHTH); }
    else instrumentNote(inst, vol, semi, len * EIGHTH * 0.92);
  }
}
const noteTex = noteTexture();
const NOTE_COLORS = [0xffe08a, 0xfff2c8, 0xffc85a, 0xd8f0ff];

// ---- the spellbook
// Hold right-click and flick the mouse to inscribe a glyph (up to three); left-click casts them all.
const FLICK_PX = 38;
function startDrawing() {
  if (me.dead || !armedNow() || me.piano || me.burn || me.stamping) return;
  me.drawing = true;
  me.flickX = me.flickY = 0;
}
function flick(dx, dy) {
  if (performance.now() < me.flickLock) return;
  me.flickX += dx;
  me.flickY += dy;
  if (Math.hypot(me.flickX, me.flickY) < FLICK_PX) return;
  const ax = Math.abs(me.flickX), ay = Math.abs(me.flickY);
  // the four flicks are the four common glyphs; Mend, Hide and Charge are inscribed with Q and E (see bookKeys)
  const id = ax > ay ? (me.flickX > 0 ? TEMPO_S : STICK_S) : me.flickY < 0 ? IGNIS_S : FLOAT_S;
  me.flickX = me.flickY = 0;
  // ignore the hand settling back after a flick
  me.flickLock = performance.now() + 150;
  inscribe(id);
}
function inscribe(id) {
  // Hide is a heavy glyph: it fills two of the page's three places; Charge fills the whole page (two places with the
  // ornamental knife)
  const cs = myKit().chargeSize;
  if (glyphLoad([...me.glyphs, id], cs) > MAX_GLYPHS) {
    SFX.dryClick();
    if (id === CHARGE_S || me.glyphs.includes(CHARGE_S)) bookToast(cs < 3 ? 'Charge fills two of the page\'s three places: it goes with one other glyph at most. (R erases the page.)'
      : 'Charge fills the whole page: it is cast alone. (The ornamental knife makes room for one more glyph.) R erases the page.');
    else if (id === HIDE_S || me.glyphs.includes(HIDE_S)) bookToast('Hide fills two of the page\'s three places: it goes with one other glyph at most. (R erases the page.)');
    return;
  }
  me.glyphs.push(id);
  SFX.glyph(id, me.glyphs.length - 1);
  viewModel.traceGlyph(id);
  hud.glyphFlash(id);
}
function eraseGlyphs() {
  if (!me.glyphs.length) return;
  me.glyphs = [];
  SFX.pageFlip(0.6);
}
function bookToast(text) {
  if (performance.now() < me.bookToastT) return;
  me.bookToastT = performance.now() + 2500;
  toast(text);
}
function bookClick() {
  const sp = viewModel.spell;
  if (sp && sp.stage === 'held') return throwFireball();
  if (sp) return; // still lighting the powder, or mid-throw
  if (me.grenade) return me.grenade.cookAt ? throwGrenade() : cookGrenade();
  if (me.floatAim) return floatLeap();
  if (me.charm) return charmClick();
  if (tendLocked()) return;
  if (!me.glyphs.length) return bookToast('Hold right-click and flick the mouse to inscribe spells, then click to cast.');
  const seq = me.glyphs;
  const c = castOf(seq, myKit().chargeSize);
  if (!c) {
    // not a known incantation: it fizzles harmlessly and costs nothing
    net.send({ t: 'cast', s: seq });
    me.glyphs = [];
    SFX.fizzle(1);
    bookFizzle(myChar.root.position);
    return bookToast(`The incantation fizzles. (${seq.map((i) => SPELLS[i].name).join(' + ')} is not a known spell.)`);
  }
  // Charge takes all an officer's mana (less with the spontoon), and only on the battlefield
  const cost = c.charge ? chargeCost(myMana().max, myKit().chargeLess) : castCost(c, me.cls);
  if (c.charge && !canFight()) return bookToast('Save the charge for the battlefield!');
  if (c.key === 'timestop' && ourStop()) return bookToast('Time is already stopped.');
  // the reload spells need a gun to load
  if (!myHasGun() && c.key === 'floatgun' && myInst() === BUGLE_W) {
    SFX.noMana();
    return bookToast('The bugle is sounded, not played on and on: it cannot float and play itself. (R erases the page.)');
  }
  if (!myHasGun() && RELOAD_CASTS.has(c.key) && !(c.key === 'floatgun' && myInst() >= 0)) {
    SFX.noMana();
    return bookToast(`${c.name} readies a reload, and you carry no gun. (R erases the page.)`);
  }
  // blood magic: what mana is lacking is paid in blood (never the last few drops)
  const lack = Math.max(0, cost - manaNow());
  const blood = lack > 0 && bloodMagic() && me.hp - lack >= BLOODMANA.floor;
  if (lack > 0 && !blood) {
    SFX.noMana();
    return bookToast(`Not enough mana for ${c.name} (${Math.floor(manaNow())}/${cost}). The crystal will brighten as it recovers.`);
  }
  // a Quick Mend needs a comrade under the crosshair
  let tg = 0;
  if (c.key === 'quickmend') {
    tg = allyUnderCrosshair(QUICKMEND.range);
    if (!tg) return bookToast(`Look at a comrade (within ${QUICKMEND.range} m) to Quick Mend him.`);
  }
  // Float + Ignis lifts a field gun: the one under the crosshair, or the nearest
  if (c.key === 'hover') {
    const g = regionOf(me.x) === 'field' ? cannonToLift() : null;
    if (!g) return bookToast(`Levitate Cannon needs a field gun close by (within ${CANNON.floatReach} m). Stand by one and look at it.`);
    tg = g.id;
  }
  // Revive needs a comrade's body close by
  if (c.key === 'revive') {
    const body = corpseToRevive();
    if (!body) return bookToast(`Revive needs a fallen comrade's body within ${REVIVE.reach} m (one who isn't already back in the fight).`);
    tg = body.id;
  }
  if (c.powder && soggyNow()) return bookToast('Your powder is soaked: the packet won\'t light. Dry off first.');
  if (c.powder && (prepacked() ? me.carts <= 0 : me.powder + me.premium < c.powder)) {
    SFX.dryFlask();
    return bookToast(prepacked() ? `${c.name} needs powder, and you have no cartridges left to tear open. Refill at your station.`
      : `${c.name} needs ${c.key === 'grenade' ? 'a charge' : 'a packet'} of powder (${c.powder}), and your flask has ${Math.floor(me.powder)}. Refill at your station.`);
  }
  if (c.key === 'trap' && !me.ground) return bookToast('Plant your feet on the ground to lay a flame trap.');
  if (c.key === 'garden' && !me.ground) return bookToast('Plant your feet on the ground to grow the garden.');
  me.mana = blood ? 0 : manaNow() - cost;
  me.manaT = performance.now();
  // the spells cast the way I look: where from, and which way
  let aim;
  if (c.key === 'dagger' || c.key === 'ghostfire' || c.key === 'cloud') {
    camera.getWorldDirection(_aim);
    if (firstPerson()) _org.copy(camera.position);
    else _org.set(me.x, me.y + eyeHeight() - 0.15, me.z);
    aim = { o: [+_org.x.toFixed(2), +_org.y.toFixed(2), +_org.z.toFixed(2)], d: [+_aim.x.toFixed(4), +_aim.y.toFixed(4), +_aim.z.toFixed(4)] };
  }
  net.send({ t: 'cast', s: seq, tg: tg || undefined, o: aim && aim.o, d: aim && aim.d });
  if (blood) {
    toast(`Blood magic: ${Math.ceil(lack)} blood pays for what your mana lacks.`);
    hud.hurt(() => 0, lack);
    SFX.hurt(0.5);
  }
  me.glyphs = [];
  const now = performance.now();
  if (c.key === 'ignis') {
    if (prepacked()) me.carts = Math.max(0, me.carts - 1); else me.powder -= c.powder;
    me.syncHoldT = now + 600;
    viewModel.startIgnite();
    myChar.startIgnite();
    // the crackle and whoomp land as the crystal's sparks reach the powder
    setTimeout(() => { if (viewModel.spell && viewModel.spell.stage === 'light') SFX.ignite(1); }, 560);
    return;
  }
  const color = CAST_COLORS[c.key];
  if (c.key === 'trap') {
    // palms to the earth
    viewModel.startAction('trap', 0.9);
    myChar.startAction('trap', 0.9);
    me.trapDipT = 0.9;
    me.crouch = false;
    SFX.trapSet(1);
    return;
  }
  if (c.key === 'quickmend') {
    // a frenzied blur of hands, and the comrade's wounds close (the server sends the sparkles)
    viewModel.startAction('quick', 0.7);
    myChar.startAction('quick', 0.7);
    SFX.whirr(0.8, 0.7);
    return;
  }
  viewModel.startFlourish(color);
  myChar.startAction('flourish', 0.55, color);
  SFX.charm(c.key, 1);
  me.syncHoldT = now + 600;
  if (c.key === 'tempo') {
    me.tempoNext = true;
    bookToast('Tempo: your next reload takes just 2 seconds.');
  } else if (c.key === 'hotshot') {
    me.hotNext = true;
    bookToast('Hotshot: your next reload loads hotshot. More damage, no bleeding, and it sets them alight.');
  } else if (c.key === 'stick') {
    me.stickUntil = now + STICK_SECONDS * 1000;
    bookToast('Stick: walk into a wall to climb it, or grab onto the side of a train. Space lets go.');
  } else if (c.key === 'float') {
    me.floatAim = { until: now + FLOAT.aim * 1000 };
    bookToast('Float: aim the blue arc and click to leap.');
  } else if (c.key === 'floatgun' && !myHasGun()) {
    // a musician has no gun to load: his instrument floats up and plays itself
    me.floatInstUntil = now + FLOAT_INST.dur * 1000;
    me.tune = { i: 0, t: 0 };
    bookToast(`Floating Reload: your ${WEAPONS[myInst()].name.toLowerCase()} floats up over your shoulder and plays itself for ${FLOAT_INST.dur} seconds.`);
  } else if (c.key === 'floatgun') {
    me.floatNext = true;
    // an empty gun starts loading itself straight away
    if (!viewModel.loaded || viewModel.ammo < viewModel.cap) setTimeout(() => { if (me.floatNext && !me.floatReload) startReload(); }, 350);
    else bookToast('Floating Reload: your next reload floats over your shoulder and loads itself.');
  } else if (c.key === 'rico') {
    me.ricoNext = true;
    bookToast('Ricochet: your next reload\'s rounds skip off the ground up to 3 times.');
  } else if (c.key === 'stall') {
    me.stallNext = true;
    bookToast('Stall Shot: your next reload\'s rounds hang in the air when fired. Press E to send them all at your crosshair.');
  } else if (c.key === 'hover') {
    bookToast('The cannon rises on a red cloud! For 30 seconds it hovers: walk into it to push it. It can still be served and fired, and turns freely.');
  } else if (c.key === 'grenade') {
    if (prepacked()) me.carts = Math.max(0, me.carts - 1); else me.powder -= c.powder;
    me.grenade = { cookAt: 0 };
    viewModel.grenade = { lit: 0, k: 0 };
    bookToast('Fire Grenade: click to cook it, then click again to throw. Don\'t hold it too long!');
  } else if (HELD_CASTS.includes(c.key)) {
    me.charm = c.key;
    me.charmUntil = now + (c.key === 'lightning' ? ZAP.hold : TEND.hold) * 1000;
    if (c.key === 'lightning') { SFX.zapCharge(1); bookToast('Lightning crackles in your hand! Click to loose it. A hit steals some of the enemy\'s powder.'); }
    else if (c.key === 'tonic') { SFX.clink(0.6); bookToast('A healing tonic. Look at a comrade close by and click to offer it to him.'); }
    else if (c.key === 'whiskey') { SFX.clink(0.7); bookToast('A bottle of whiskey. Look at a comrade close by and click to offer it. Drunk, it numbs him to every blow for 12 seconds.'); }
    else if (c.key === 'premium') { SFX.bandage(0.8); bookToast(`A pack of blue premium powder (${PREMIUM.pack}). Look at a comrade close by and click to offer it.`); }
    else if (c.key === 'flight') { SFX.wingFlap(0.7); bookToast(`A flying spell. Look at a comrade close by and click to offer it: ${FLIGHT.dur} seconds of flight.`); }
    else { SFX.bandage(1); bookToast(`${c.key === 'bandage' ? 'Enchanted bandages' : 'Enchanted red powder'}. Walk up to a comrade, look at him and click to offer.`); }
  } else if (c.key === 'rage') {
    me.rageUntil = now + RAGE.dur * 1000;
    SFX.rage(1);
    shake = Math.max(shake, 0.3);
    bookToast('ANGER! Your blade is set alight: draw it (2) and cut them down. You swing faster and take less damage.');
  } else if (c.key === 'wings') {
    me.wingsUntil = now + WINGS.dur * 1000;
    SFX.wingFlap(1);
    bookToast('Wings! Space to climb, C to dive, WASD to fly. Mind the ground when they fade.');
  } else if (c.key === 'garden') {
    SFX.mendChime(0.8);
    bookToast(`The ground blooms: comrades standing in the garden heal, for ${GARDEN.dur} seconds.`);
  } else if (c.key === 'dagger') {
    SFX.fireThrow(0.8);
    spawnDagger(`m${++me.ballN}`, aim.o[0], aim.o[1], aim.o[2], aim.d[0], aim.d[1], aim.d[2], true);
  } else if (c.key === 'revive') {
    SFX.mendChime(1);
  } else if (c.key === 'hide') {
    me.hideUntil = now + HIDE.dur * 1000;
    SFX.charm('hide', 1);
    bookToast(`You vanish! For up to ${HIDE.dur} seconds the enemy can't see you. Firing or cutting gives you away.`);
  } else if (c.key === 'bloodmana') {
    me.bloodManaUntil = now + BLOODMANA.dur * 1000;
    bookToast(`Blood magic: for ${BLOODMANA.dur} seconds, a spell you lack the mana for is paid for in blood.`);
  } else if (c.key === 'ghostfire') {
    ghostFireFx(new THREE.Vector3(aim.o[0], aim.o[1], aim.o[2]), aim.d[0], aim.d[2]);
    SFX.ignite(1);
  } else if (c.key === 'cloud') {
    bookToast(`A dark cloud gathers and creeps off the way you looked. Inside it nobody can be seen, for ${CLOUD.dur} seconds.`);
  } else if (c.key === 'dual') {
    me.dualUntil = now + DUAL.dur * 1000;
    bookToast(`Duplicate! For ${DUAL.dur} seconds your weapons are doubled: two guns fire together, two blades cut harder.`);
  } else if (c.key === 'hollow') {
    me.hollowNext = true;
    bookToast('Hollow points: your next reload\'s rounds seek out an enemy near your aim, but hit a little lighter.');
  } else if (c.charge) {
    // the server sends the charge itself (who it reaches); the bugle sounds as it lands
    shake = Math.max(shake, 0.2);
  }
}

// ---- what the newer spells put in the casting hand: a click looses the lightning, or offers the rest to a comrade
function charmClick() {
  if (me.charm === 'lightning') return throwLightning();
  // bandages, red powder and the tonic go to the comrade I look at, close by
  const tg = allyUnderCrosshair(TEND.reach + 0.5) || nearestAlly(TEND.reach);
  if (!tg) return bookToast(`Walk up to a comrade (within ${TEND.reach} m) and look at him to offer it.`);
  net.send({ t: 'offer', id: tg });
}
// whiskey a comrade gave me: drink it, and feel nothing for a while
function drinkWhiskey() {
  if (!me.whiskey || me.dead || me.burn === 2) return;
  me.whiskey = false;
  me.tonicPredT = performance.now() + 800;
  net.send({ t: 'drink', k: 'whiskey' });
  viewModel.drinkKind = myChar.drinkKind = 'whiskey';
  viewModel.drinkItem = myChar.drinkItem = '';
  viewModel.startAction('drink', 1.0);
  myChar.startAction('drink', 1.0);
  SFX.gulp(1);
}
function nearestAlly(range) {
  let best = 0, bd = range;
  for (const [id, o] of G.others) {
    if (o.team !== me.team || o.dead || !o.char.root.visible) continue;
    const p = o.char.root.position, d = Math.hypot(p.x - me.x, p.z - me.z);
    // in front of me, more or less
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    if (d < bd && ((p.x - me.x) * fx + (p.z - me.z) * fz) / (d || 1) > 0.3) { bd = d; best = id; }
  }
  return best;
}
// Lightning: a bolt from the crackling hand to whatever is under the crosshair
function throwLightning() {
  me.faceT = 1.2;
  const m = firstPerson() ? viewModel.charms.lightning : myChar.charms.lightning;
  if (m.visible) m.getWorldPosition(_org);
  else _org.set(me.x, me.y + eyeHeight() - 0.2, me.z);
  const h = crosshairPoint(0, ZAP.range, _ap);
  const end = _ap.clone();
  camera.getWorldDirection(_aim);
  _v.copy(end).sub(_org);
  const L = _v.length() || 1;
  _v.divideScalar(L);
  const hit = h.best && canFight() ? h.best : null;
  net.send({ t: 'zap', ox: +_org.x.toFixed(2), oy: +_org.y.toFixed(2), oz: +_org.z.toFixed(2), dx: +_v.x.toFixed(4), dy: +_v.y.toFixed(4), dz: +_v.z.toFixed(4), hit: hit ? hit.id : 0, head: hit && hit.head ? 1 : 0 });
  lightningBolt(_org.clone(), end, true);
  me.charm = '';
  me.syncHoldT = performance.now() + 600;
  viewModel.startFlourish(0x6fd8ff);
  myChar.startAction('flourish', 0.4, 0x6fd8ff);
  shake = Math.max(shake, 0.12);
}
// tending (the server's word): tn = the comrade I am tending, tb = the one tending me, tk = with what
function setTend(tn, tb, tk) {
  const was = me.tend;
  me.tend = tn;
  me.tendBy = tb;
  me.tendKind = tk;
  if (!viewModel || !myChar) return;
  if (tn && !was) {
    viewModel.tendKind = tk;
    viewModel.startAction('tend', 1e9);
    me.crouch = false; me.ads = false; me.drawing = false;
  } else if (!tn && was && viewModel.action && viewModel.action.kind === 'tend') viewModel.action = null;
  if (!tn) viewModel.tendKind = null;
  myChar.tendKind = tn ? tk : null;
  if (tn || tb) { me.sit = null; me.dance = false; me.cling = 0; me.clingN = null; me.leap = null; me.floatAim = null; }
}
// a tonic of my own (a comrade gave it me): drink it
function drinkTonic() {
  if (!me.tonic || me.dead || me.burn === 2) return;
  me.tonic = false;
  me.tonicPredT = performance.now() + 800;
  net.send({ t: 'drink', k: 'tonic' });
  viewModel.drinkKind = myChar.drinkKind = 'tonic';
  viewModel.drinkItem = myChar.drinkItem = '';
  viewModel.startAction('drink', 1.0);
  myChar.startAction('drink', 1.0);
  SFX.gulp(1);
}

// ---- the fire grenade: click to cook it (the fuse starts), click again to throw
function cookGrenade() {
  me.grenade.cookAt = performance.now();
  me.syncHoldT = performance.now() + 600;
  net.send({ t: 'cook' });
  SFX.fuse(1);
  bookToast(`The fuse is lit! You have ${GRENADE.fuse} seconds: click to throw!`);
}
function throwGrenade() {
  me.faceT = 1.2;
  if (firstPerson() && viewModel.grenadeMesh.visible) viewModel.grenadeMesh.getWorldPosition(_org);
  else if (myChar.grenadeMesh.visible) myChar.grenadeMesh.getWorldPosition(_org);
  else _org.set(me.x, me.y + eyeHeight() - 0.2, me.z);
  camera.getWorldDirection(_aim);
  _aim.y += GRENADE.lift;
  _aim.normalize();
  const n = ++me.ballN;
  const left = GRENADE.fuse - (performance.now() - me.grenade.cookAt) / 1000;
  net.send({ t: 'lob', n, ox: +_org.x.toFixed(2), oy: +_org.y.toFixed(2), oz: +_org.z.toFixed(2), dx: +_aim.x.toFixed(4), dy: +_aim.y.toFixed(4), dz: +_aim.z.toFixed(4) });
  const S = GRENADE.speed;
  spawnGrenade(`m${n}`, _org.x, _org.y, _org.z, _aim.x * S, _aim.y * S, _aim.z * S, left, true);
  me.grenade = null;
  me.syncHoldT = performance.now() + 600;
  viewModel.grenade = null;
  viewModel.throwFlame();
  myChar.throwFlame();
  SFX.fireThrow(1);
}
// the grenade leaves the hand some other way (the book put away, set on fire): the server drops or snuffs it
function dropMyGrenade() {
  me.grenade = null;
  me.syncHoldT = performance.now() + 600;
  if (viewModel) viewModel.grenade = null;
}
// each spell's colour, for its flourish and trails
const CAST_COLORS = {
  tempo: 0xffd25a, hotshot: 0xff7a2a, stick: 0x8be05a, float: 0x5fd0ff, trap: 0xff8a30, ignis: 0xff7a2a, floatgun: 0x7fd8ff, rico: 0xd8ff8a, stall: 0xbfefff, grenade: 0xff6a20,
  hover: 0xff3a2a, lightning: 0x6fd8ff, rage: 0xff2a14, bandage: 0x6aff8a, redpowder: 0xff3a30, quickmend: 0x6aff8a, wings: 0xfff0c8, tonic: 0x5affb0,
  whiskey: 0xd8902a, premium: 0x3a8aff, flight: 0xfff0c8, garden: 0x6aff5a, dagger: 0xff2a4a, revive: 0xfff4c0,
  hide: 0xb48cff, bloodmana: 0xc0102a, ghostfire: 0xf0f4ff, cloud: 0x40305a, dual: 0xb48cff, hollow: 0xc8b0ff,
  charge: 0xffc23a, chargefly: 0xfff0c8, chargestand: 0x9be06a, chargefire: 0xff7a2a, timestop: 0xffd25a,
};
// the spells that ready a reload (no use to a class without a gun)
const RELOAD_CASTS = new Set(['tempo', 'hotshot', 'floatgun', 'rico', 'stall', 'hollow']);
// the comrade under (or nearest to) the crosshair, within `range` m and in sight: his id, or 0
function allyUnderCrosshair(range) {
  camera.getWorldDirection(_aim);
  const c = camera.position;
  const wt = raycastWorld(env, c.x, c.y, c.z, _aim.x, _aim.y, _aim.z, range + cam.dist, me.team);
  let best = 0, bd = Infinity;
  for (const [id, o] of G.others) {
    if (o.team !== me.team || o.dead || !o.char.root.visible) continue;
    const p = o.char.root.position;
    const h = rayCharacter(c.x, c.y, c.z, _aim.x, _aim.y, _aim.z, p.x, p.y, p.z, wt, o.pose || 0);
    if (h) { if (h.t - 10 < bd) { bd = h.t - 10; best = id; } continue; }
    // a little leeway: the nearest to the crosshair within a few degrees
    const tx = p.x - c.x, ty = p.y + 1.1 - c.y, tz = p.z - c.z;
    const d = Math.hypot(tx, ty, tz);
    if (d > range + cam.dist) continue;
    const ang = Math.acos(Math.min(1, (tx * _aim.x + ty * _aim.y + tz * _aim.z) / d));
    if (ang > 0.09 || raycastWorld(env, c.x, c.y, c.z, tx / d, ty / d, tz / d, d, me.team) < d - 0.6) continue;
    if (ang < bd) { bd = ang; best = id; }
  }
  return best;
}
// ---- Mend: healing light. Sparkles rise around whoever is healed.
const healMats = {};
function healSparkles(x, y, z, color = 0x6aff8a, n = 14) {
  const m1 = healMats[color] || (healMats[color] = new THREE.MeshBasicMaterial({ color }));
  const m2 = healMats.white || (healMats.white = new THREE.MeshBasicMaterial({ color: 0xeafff0 }));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.4;
    spawnParticle({ pos: _v.set(x + Math.cos(a) * r, y + 0.2 + Math.random() * 1.3, z + Math.sin(a) * r), mat: Math.random() < 0.6 ? m1 : m2, geo: starGeo, size: 0.4 + Math.random() * 0.4, life: 0.8 + Math.random() * 0.5, gravity: -1.5, spin: 8, vel: new THREE.Vector3(Math.cos(a) * 0.3, 0.8 + Math.random() * 0.6, Math.sin(a) * 0.3) });
  }
  spawnParticle({ sprite: true, additive: true, pos: _v.set(x, y + 1, z), color, opacity: 0.6, size: 1.2, life: 0.5, grow: 1.5, vel: new THREE.Vector3(0, 0.3, 0) });
}
function soldierPos(id) {
  if (id === me.id) return new THREE.Vector3(me.x, me.y, me.z);
  const o = G.others.get(id);
  return o && o.char.root.visible ? o.char.root.position.clone() : null;
}
const nameOf = (id, fallback = 'A comrade') => (id === me.id ? 'You' : G.roster.get(id)?.name || fallback);

// ---- Lightning: a jagged bolt from the hand to where it struck, forking as it goes, with a crack of thunder
function lightningBolt(from, to, mine) {
  const pts = [], n = Math.max(6, Math.min(30, Math.ceil(from.distanceTo(to) / 1.5)));
  _fwd.copy(to).sub(from);
  const len = _fwd.length();
  for (let i = 0; i <= n; i++) {
    const p = from.clone().lerp(to, i / n);
    if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(Math.min(1.2, len * 0.04 + 0.15)));
    pts.push(p);
  }
  for (const [ps, color] of [[pts, 0xeafcff], [pts.map((p) => p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, 0))), 0x6fd8ff]]) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ps), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(line);
    tracers.push({ line, t: 0.28 });
  }
  // a fork or two off the main bolt
  for (let f = 0; f < 2; f++) {
    const at = pts[1 + Math.floor(Math.random() * (pts.length - 2))];
    const fork = [at.clone()];
    for (let i = 1; i < 4; i++) fork.push(fork[i - 1].clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.6) * 1.2, (Math.random() - 0.5) * 1.4)));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fork), new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(line);
    tracers.push({ line, t: 0.2 });
  }
  for (let i = 0; i < pts.length; i += 2) spawnParticle({ sprite: true, additive: true, pos: pts[i], color: 0x6fd8ff, opacity: 0.6, size: 0.35, life: 0.25, grow: 0.5, vel: new THREE.Vector3(0, 0, 0) });
  for (let i = 0; i < 10; i++) spawnParticle({ pos: to, mat: floatMat, geo: starGeo, size: 0.4, life: 0.5, gravity: 6, spin: 10, vel: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5) });
  spawnParticle({ sprite: true, additive: true, pos: to, color: 0xbfefff, opacity: 0.9, size: 1.6, life: 0.25, grow: 1.5, vel: new THREE.Vector3(0, 0, 0) });
  const d = from.distanceTo(camera.position);
  SFX.zap(mine ? 1 : Math.max(0, 1 - d / 80), d);
}

// ---- Float: aim a blue arc with the crosshair, click to leap to the circle at its end
function floatTargetNow(out) {
  camera.getWorldDirection(_aim);
  const ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
  const t = raycastWorld(env, ox, oy, oz, _aim.x, _aim.y, _aim.z, 70);
  out.set(ox + _aim.x * t, oy + _aim.y * t, oz + _aim.z * t);
  let dx = out.x - me.x, dz = out.z - me.z;
  const hd = Math.hypot(dx, dz);
  if (t >= 69.9 || hd > FLOAT.range) {
    // past the reach (or at the sky): come down at the edge of it
    const hx = hd > 1e-3 ? dx / hd : -Math.sin(me.yaw), hz = hd > 1e-3 ? dz / hd : -Math.cos(me.yaw);
    const r = Math.min(hd, FLOAT.range);
    out.x = me.x + hx * r;
    out.z = me.z + hz * r;
    out.y = env.groundAt(out.x, out.z, Math.max(me.y, out.y) + 6);
  } else if (_aim.y < 0.2) out.y = env.groundAt(out.x, out.z, out.y + 0.6);
  return out;
}
function leapVelocity(tx, ty, tz) {
  const dx = tx - me.x, dz = tz - me.z, dy = ty - me.y;
  const hd = Math.hypot(dx, dz);
  const T = Math.max(0.75, Math.min(2.1, 0.75 + hd / 22 + Math.max(0, dy) / 12));
  return { vx: dx / T, vz: dz / T, vy: (dy + 0.5 * PLAYER.G * T * T) / T, T };
}
function floatLeap() {
  if (!me.ground && !me.cling) return bookToast('Get your feet (or your hands) on something first, then leap.');
  const tg = me.floatTarget || floatTargetNow(new THREE.Vector3());
  const v = leapVelocity(tg.x, tg.y, tg.z);
  me.cling = 0;
  me.clingN = null;
  me.vy = v.vy;
  me.ground = false;
  me.leap = { vx: v.vx, vz: v.vz, t: 0 };
  me.floatAim = null;
  me.crouch = false;
  me.faceT = 0.6;
  SFX.leap(1);
  for (let i = 0; i < 16; i++) spawnParticle({ pos: _v.set(me.x + (Math.random() - 0.5) * 0.8, me.y + 0.1, me.z + (Math.random() - 0.5) * 0.8), mat: floatMat, geo: starGeo, size: 0.6, life: 0.7, gravity: -2, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3) });
}
// fling the lit packet at whatever is under the crosshair, lobbed so its arc comes down on it
const _org = new THREE.Vector3(), _tgt = new THREE.Vector3();
function throwFireball() {
  me.faceT = 1.2;
  if (firstPerson()) viewModel.flameWorld(_org);
  else myChar.flameWorld(_org);
  const aim = crosshairPoint(0, 80, _ap);
  const d = aim.t < 79 ? _ap : null;
  camera.getWorldDirection(_aim);
  _tgt.copy(d || _aim.clone().multiplyScalar(80).add(camera.position));
  const dx = _tgt.x - _org.x, dz = _tgt.z - _org.z, dy = _tgt.y - _org.y;
  const hd = Math.hypot(dx, dz);
  const S = FIREBALL.speed;
  // flight time over the horizontal distance (capped: far throws just drop), then the lift to arrive on target
  const T = Math.min(hd, 45) / S;
  let vx, vy, vz;
  if (hd > 0.5 && T > 0) {
    const vyNeed = (dy * Math.min(1, 45 / hd) + 0.5 * FIREBALL.gravity * T * T) / T;
    vx = (dx / hd) * S; vz = (dz / hd) * S; vy = vyNeed;
  } else {
    vx = _aim.x * S; vy = _aim.y * S; vz = _aim.z * S;
  }
  const L = Math.hypot(vx, vy, vz);
  const n = ++me.ballN;
  // the server keeps the fireball at this speed; send the direction
  net.send({ t: 'launch', n, ox: +_org.x.toFixed(2), oy: +_org.y.toFixed(2), oz: +_org.z.toFixed(2), dx: +(vx / L).toFixed(4), dy: +(vy / L).toFixed(4), dz: +(vz / L).toFixed(4) });
  spawnFireball(`m${n}`, _org.x, _org.y, _org.z, (vx / L) * S, (vy / L) * S, (vz / L) * S, true);
  viewModel.throwFlame();
  myChar.throwFlame();
  SFX.fireThrow(1);
}
// a puff of grey smoke and a few dying sparks over the book
const fizzleMat = new THREE.MeshBasicMaterial({ color: 0x8fdfff });
function bookFizzle(at) {
  for (let i = 0; i < 4; i++)
    spawnParticle({ sprite: true, pos: _v.set(at.x, at.y + 1.25, at.z), color: 0x9a9690, opacity: 0.45, size: 0.3, life: 1.1, grow: 1, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6) });
  for (let i = 0; i < 6; i++)
    spawnParticle({ pos: _v.set(at.x, at.y + 1.2, at.z), mat: fizzleMat, geo: starGeo, size: 0.3, life: 0.5, gravity: 4, spin: 6, vel: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2) });
}

// ---- fireballs in flight (mine are predicted; everyone's are confirmed and ended by the server)
const fireballs = new Map();
const emberMat = new THREE.MeshBasicMaterial({ color: 0xffa040 });
const emberMat2 = new THREE.MeshBasicMaterial({ color: 0xffe08a });
const fireGlowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 });
function spawnFireball(key, x, y, z, vx, vy, vz, mine) {
  const mesh = makePowderPacket(2.4);
  mesh.userData.flame.visible = true;
  mesh.userData.flame.scale.set(0.1, 0.2, 1);
  const glow = new THREE.Sprite(fireGlowMat);
  glow.scale.setScalar(1.1);
  mesh.add(glow);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const b = { key, x, y, z, vx, vy, vz, mesh, age: 0, mine, sid: 0, done: false, emberT: 0 };
  fireballs.set(key, b);
  return b;
}
function endFireball(b, x, y, z, explode) {
  if (!b.done) {
    b.done = true;
    if (explode) fireBurst(_v.set(x, y, z));
  }
  scene.remove(b.mesh);
  fireballs.delete(b.key);
}
function updateFireballs(dt) {
  for (const b of [...fireballs.values()]) {
    b.age += dt;
    if (b.age > FIREBALL.life + 0.6) { endFireball(b, b.x, b.y, b.z, false); continue; }
    if (b.done) continue;
    const x0 = b.x, y0 = b.y, z0 = b.z;
    stepFireball(b, dt);
    // stop at walls and the ground at once (the server's word on who was hit follows)
    let dx = b.x - x0, dy = b.y - y0, dz = b.z - z0;
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    dx /= len; dy /= len; dz /= len;
    const tw = raycastWorld(env, x0, y0, z0, dx, dy, dz, len);
    if (tw < len) {
      b.x = x0 + dx * tw; b.y = y0 + dy * tw; b.z = z0 + dz * tw;
      fireBurst(_v.set(b.x, b.y, b.z));
      b.done = true;
      b.mesh.visible = false;
      continue;
    }
    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.rotation.x += dt * 9;
    b.mesh.rotation.z += dt * 5;
    const fl = b.mesh.userData.flame;
    const f = 0.9 + Math.random() * 0.25;
    fl.scale.set(0.11 * f, 0.22 * f, 1);
    b.emberT -= dt;
    if (b.emberT <= 0) {
      b.emberT = 0.025;
      spawnParticle({ pos: b.mesh.position, mat: Math.random() < 0.5 ? emberMat : emberMat2, geo: starGeo, size: 0.4 + Math.random() * 0.4, life: 0.35 + Math.random() * 0.3, gravity: -1.5, vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2) });
      if (Math.random() < 0.4) spawnParticle({ sprite: true, pos: b.mesh.position, color: 0x5a5550, opacity: 0.35, size: 0.35, life: 0.9, grow: 1.2, vel: new THREE.Vector3(0, 0.6, 0) });
    }
  }
}
// the packet bursting: a flash, a ball of flame, embers and a little black smoke
const boomLight = new THREE.PointLight(0xff8a30, 0, 14, 1.6);
scene.add(boomLight);
function fireBurst(at) {
  const vol = Math.max(0, 1 - at.distanceTo(camera.position) / 45);
  SFX.fireBoom(vol);
  boomLight.position.copy(at);
  boomLight.intensity = 45;
  for (let i = 0; i < 7; i++)
    spawnParticle({ sprite: true, pos: at, color: i < 3 ? 0xffd070 : 0xff6a20, opacity: 0.9, size: 0.45, life: 0.3 + Math.random() * 0.2, grow: 3, vel: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2) });
  for (let i = 0; i < 16; i++)
    spawnParticle({ pos: at, mat: Math.random() < 0.5 ? emberMat : emberMat2, geo: starGeo, size: 0.4 + Math.random() * 0.6, life: 0.5 + Math.random() * 0.5, gravity: 8, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6) });
  for (let i = 0; i < 4; i++)
    spawnParticle({ sprite: true, pos: at, color: 0x3a3530, opacity: 0.5, size: 0.6, life: 1.6, grow: 0.9, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8) });
}
// held flames glow; a small pool of lights (fixed, so the shaders never recompile) follows the nearest
const flameLights = [0, 1].map(() => {
  const l = new THREE.PointLight(0xff9a40, 0, 9, 1.6);
  scene.add(l);
  return l;
});
const _fl = new THREE.Vector3();
function updateFlameLights(dt, third) {
  const srcs = [];
  if (!me.dead && me.weapon === SPELLBOOK) {
    if (!third && viewModel.flameLit) srcs.push(viewModel.flameWorld(new THREE.Vector3()));
    else if (third && myChar.flameLit) srcs.push(myChar.flameWorld(new THREE.Vector3()));
  }
  for (const o of G.others.values()) if (o.char.root.visible && o.char.flameLit) srcs.push(o.char.flameWorld(new THREE.Vector3()));
  for (const b of fireballs.values()) if (!b.done) srcs.push(b.mesh.position.clone());
  // soldiers on fire light up their surroundings
  for (const o of G.others.values()) if (o.char.root.visible && o.f & (CF.BURN | CF.ENGULF) && !o.dead) srcs.push(o.char.root.position.clone().add(new THREE.Vector3(0, 0.6, 0)));
  if (me.burn && !me.dead) srcs.push(new THREE.Vector3(me.x, me.y + 0.6, me.z));
  srcs.sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position));
  flameLights.forEach((l, i) => {
    const p = srcs[i];
    l.intensity = p ? 5 + Math.random() * 2 : 0;
    if (p) l.position.copy(p);
  });
  boomLight.intensity *= Math.max(0, 1 - dt * 12);
  // embers drifting off every lit packet still in hand
  me.emberT = (me.emberT || 0) - dt;
  if (me.emberT <= 0) {
    me.emberT = 0.07;
    for (const p of srcs.slice(0, 4)) {
      if ([...fireballs.values()].some((b) => b.mesh.position.equals(p))) continue;
      spawnParticle({ pos: p, mat: emberMat, geo: starGeo, size: 0.12 + Math.random() * 0.12, life: 0.4 + Math.random() * 0.3, gravity: -1.2, vel: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.3, (Math.random() - 0.5) * 0.3) });
    }
  }
}

// nearest wall or enemy along a ray (my own side's barricades let it through): { best (enemy hit or null), t,
// sid (the enemy barricade it buried itself in, or 0) }
function firstHit(ox, oy, oz, dx, dy, dz, range) {
  const wt = raycastWorld(env, ox, oy, oz, dx, dy, dz, range, me.team);
  let best = null;
  enemiesOf((id, o) => {
    const p = o.char.root.position;
    const h = rayCharacter(ox, oy, oz, dx, dy, dz, p.x, p.y, p.z, wt, o.pose || 0);
    if (h && (!best || h.t < best.t)) best = { ...h, id };
  });
  const sh = best ? null : rayStructure(env, ox, oy, oz, dx, dy, dz, wt + 0.02, me.team);
  return { best, t: best ? best.t : wt, sid: sh ? sh.sid : 0 };
}

// what's under the crosshair (within a random cone of `spread`): a ray from the camera that only
// starts counting past our own body, so nothing between a third-person camera and us gets in the way.
// Writes the point to `out`; t is measured from where the ray started counting.
const _aim = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3();
function crosshairPoint(spread, range, out) {
  const c = camera.position;
  camera.getWorldDirection(_aim);
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
  _right.crossVectors(_aim, _v.set(0, 1, 0)).normalize();
  _up.crossVectors(_right, _aim);
  _aim.addScaledVector(_right, Math.cos(a) * r).addScaledVector(_up, Math.sin(a) * r).normalize();
  const t0 = firstPerson() ? 0 : Math.max(0, (me.x - c.x) * _aim.x + (me.y + eyeHeight() - c.y) * _aim.y + (me.z - c.z) * _aim.z);
  const ox = c.x + _aim.x * t0, oy = c.y + _aim.y * t0, oz = c.z + _aim.z * t0;
  const h = firstHit(ox, oy, oz, _aim.x, _aim.y, _aim.z, range);
  out.set(ox + _aim.x * h.t, oy + _aim.y * h.t, oz + _aim.z * h.t);
  return h;
}

// one shot with a random cone of `spread`; returns where it stopped and whom it struck.
// First person: the camera is the eye, so the crosshair ray is the shot. Third person: the ball
// really leaves the gun, so it's cast again from the muzzle toward the crosshair point, and a wall
// between the gun and the target stops it even if the camera could see past.
const _ap = new THREE.Vector3(), _so = new THREE.Vector3();
function castShot(spread, range) {
  const h = crosshairPoint(spread, range, _ap);
  if (firstPerson()) return { best: h.best, t: h.t, end: _ap.clone(), sid: h.sid };
  // start at the muzzle, unless the gun is poking through a wall: then from the eye
  const ex = me.x, ey = me.y + eyeHeight(), ez = me.z;
  myChar.muzzleWorld(_so);
  _v.set(_so.x - ex, _so.y - ey, _so.z - ez);
  const md = _v.length();
  if (md > 0.01 && raycastWorld(env, ex, ey, ez, _v.x / md, _v.y / md, _v.z / md, md) < md) _so.set(ex, ey, ez);
  _v.subVectors(_ap, _so);
  const len = _v.length();
  if (len < 0.05) return { best: h.best, t: h.t, end: _ap.clone(), sid: h.sid };
  _v.divideScalar(len);
  const s = firstHit(_so.x, _so.y, _so.z, _v.x, _v.y, _v.z, range);
  return { best: s.best, t: s.t, end: _so.clone().addScaledVector(_v, s.t), sid: s.sid };
}

// fan: the breech revolver's charged chambers, fired all at once (0: one shot)
function fireMusket(fan = 0) {
  // a doppel fires its top barrel (a rifle) and then its bottom one (a carbine): that barrel's accuracy and range
  const gun = myGun(), W0 = WEAPONS[gun], W = W0.barrels ? { ...W0, ...WEAPONS[barrelOf(gun, viewModel.ammo, myPlug())] } : W0;
  // accuracy: aimed & still is precise, hip-firing on the move is not
  let spread = me.ads ? W.ads : W.hip;
  if (me.moving) spread += me.ads ? 0.01 : 0.02;
  if (!me.ground && !me.cling) spread += 0.05;
  if (me.cling) spread += 0.012;
  if (me.crouch && !me.moving) spread *= 0.75;
  // a horse artillery pistol: the first barrel is bored true, the second throws wide
  if (W.spreads) spread *= W.spreads[Math.max(0, Math.min(W.spreads.length - 1, W.cap - viewModel.ammo))];
  // the revolver stock at the shoulder, and fire discipline (Charge + Ignis): far steadier
  if (myStock()) spread *= STOCK.spread;
  if (cfire()) spread *= CHARGE.fire.spread;
  // a volley gun set on its tripod: steady as a rock
  const onTripod = !!W.tripod && !!me.tripod && me.tripod.up && me.tripod.t >= TRIPOD.setup;
  if (onTripod) spread = (spread - (me.moving ? 0.02 : 0)) * TRIPOD.spread;
  // every loaded barrel of a volley gun goes at once (and the breech revolver's charged chambers)
  fan = W.breech ? Math.min(fan, viewModel.ammo) : 0;
  const volley = W.volley ? viewModel.ammo : fan > 1 ? fan : 1;
  if (fan > 1) spread = spread * BREECH.fanSpread + 0.01;
  // a fusil: the packed charge hits harder, or blows back in my face
  let mult = 1;
  if (W.packs) {
    const load = me.pack;
    stopPack(false);
    me.pack = 0;
    if (load >= PACK.full) return fusilBurst();
    if (Math.random() < backfireChance(load)) return fusilBackfire();
    mult = fusilMult(load);
  }
  // shooting across a molten barricade of ours: hotshot, and my own hotshot rounds kept (as the server reckons it)
  const molten = !!moltenCover(structViews.list(), me.team, me.x, me.y, me.z, -Math.sin(me.yaw), -Math.cos(me.yaw));
  const hot = me.hotRounds > 0 || molten, rico = me.ricoRounds > 0, stall = me.stallRounds > 0;
  if (me.hotRounds > 0 && !molten) me.hotRounds--;
  if (rico) me.ricoRounds--;
  // my side's Time Stop: the ball hangs in the air, and flies on the way it was going when time starts again
  if (ourStop()) {
    if (me.premRounds > 0) me.premRounds--;
    if (me.hollowRounds > 0) me.hollowRounds--;
    return fireTimeStopped(gun, W, hot, rico, spread + (myStock() ? rangeSpread(W, castShot(0, SHOT_REACH).t) * STOCK.drift : rangeSpread(W, castShot(0, SHOT_REACH).t)));
  }
  if (stall) {
    me.stallRounds--;
    return fireStall(gun, W, hot, rico);
  }
  // premium powder flies true at any range; hollow points seek out an enemy near the aim
  const prem = me.premRounds > 0, hollow = me.hollowRounds > 0;
  if (prem) me.premRounds--;
  if (hollow) me.hollowRounds--;
  // no range limit, but accuracy falls off with distance to whatever is under the crosshair (far less with the stock)
  if (!prem) spread += rangeSpread(W, castShot(0, SHOT_REACH).t) * (myStock() ? STOCK.drift : 1);
  const seek = hollow ? hollowTarget() : null;
  // every pellet is its own ray (a volley gun: every barrel); tally what each victim took
  const n = W.volley || fan > 1 ? volley : W.pellets || 1;
  const tally = new Map();
  // balls that buried themselves in an enemy barricade
  const stally = new Map();
  const ends = [];
  let first = null;
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  // a ricochet round's path is measured from where the ray set off (the eye in first person, the muzzle otherwise)
  const from = firstPerson() ? camera.position.clone() : _muz.clone();
  // Duplicate: the second gun fires with the first, its balls counted with the rest
  const guns = dualOn() ? 2 : 1;
  for (let i = 0; i < n * guns; i++) {
    // a mousqueton: the first is the heavy ball, on the aim; the buckshot spreads round it (a volley gun's barrels
    // don't all point quite the same way)
    const sp = i % n > 0 && W.pelletSpread ? spread + W.pelletSpread : W.volley && i > 0 ? spread * 1.15 + (onTripod ? 0.002 : 0.006) : spread;
    let shot = seek ? seekShot(from, seek, sp) : castShot(sp, SHOT_REACH);
    if (rico) shot = ricochetOn(shot, from, SHOT_REACH);
    if (!first) first = shot;
    ends.push(shot);
    if (shot.best) {
      const tl = tally.get(shot.best.id) || { n: 0, nh: 0, b: 0, s: 0 };
      tl.n++;
      if (shot.best.head) tl.nh++;
      tl.b = Math.max(tl.b, shot.b || 0);
      if (i === 0 && W.slug) tl.s = shot.best.head ? 2 : 1;
      tally.set(shot.best.id, tl);
    } else if (shot.sid) stally.set(shot.sid, (stally.get(shot.sid) || 0) + 1);
  }
  const end = first.end;
  if (rico) {
    // a pale green streak skipping off the ground, a spark and a whine at every bounce
    for (const sh of ends) ricoStreak([_muz, ...sh.pts, sh.end], hot, true);
  } else if (hot) hotTracer(_muz, end);
  net.send({
    t: 'fire', ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2),
    ex: +end.x.toFixed(2), ey: +end.y.toFixed(2), ez: +end.z.toFixed(2), hits: [...tally].map(([id, t]) => (t.s ? [id, t.n, t.nh, t.b, t.s] : [id, t.n, t.nh, t.b])),
    pts: rico && first.pts.length ? first.pts.map((q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)]) : undefined,
    sh: stally.size ? [...stally] : undefined, fan: fan > 1 ? fan : undefined,
  });
  if (fan > 1) { viewModel.fire(false); viewModel.ammo = Math.max(0, viewModel.ammo - (fan - 1)); }
  else viewModel.fire(volley > 1);
  if (W.breech) heatBreech(volley);
  if (volley > 1) { me.hotRounds = me.ricoRounds = me.stallRounds = me.premRounds = me.hollowRounds = 0; }
  myChar.fire();
  SFX.gunShot(gun, Math.min(1.6, mult > 1 ? 0.8 + mult * 0.25 : volley > 1 ? 0.7 + volley * 0.06 : 1), 0);
  const fx = GUN_FX[gun] || GUN_FX[MUSKET];
  // a packed fusil kicks like a mule
  const kk = mult > 1 ? 0.6 + mult * 0.4 : 1;
  me.pitch = Math.min(1.45, me.pitch + fx.kick * kk * (me.ads ? 0.65 : 1) * (onTripod ? 0.25 : 1) * (W.volley ? 0.4 + volley * 0.07 : 1) * (fan > 1 ? 0.6 + fan * 0.3 : 1));
  me.yaw += (Math.random() - 0.5) * fx.yaw * kk;
  shake = Math.max(shake, fx.shake * kk);
  shotFx(_muz, end, !first.best, true, gun, mult);
  // the doubled gun's flash and tracer, from the left hand
  if (guns > 1) {
    const m2 = (firstPerson() ? viewModel.dualMuzzleWorld(_muz2) : myChar.dualMuzzleWorld(_muz2)) || _muz2.copy(_muz).addScaledVector(_right.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw)), -0.5);
    const e2 = ends[n] || first;
    shotFx(m2.clone(), e2.end, !e2.best, true, gun, mult);
  }
  if (seek) hotTracer(_muz, end, 0xc8b0ff, false);
  // the extra pellets kick up dirt where they land
  for (let i = 1; i < ends.length; i++) if (!ends[i].best) impactPuff(ends[i].end, 0.5);
  me.shotCd = (W.rof || 0) / (high() ? MALT.rate : 1);
  me.autoReloadT = viewModel.ammo <= 0 ? 0.9 : -1;
}

// ---- the breech revolver: right click held charges its chambers (one every BREECH.charge s, as many as are loaded),
// letting go fires them all at once. Every round heats it; too hot, it burns my hand and must cool.
function breechCoolToast() {
  if (performance.now() < me.holdFireToastT) return;
  me.holdFireToastT = performance.now() + 2000;
  toast(`The breech revolver is still too hot to fire: ${Math.ceil((me.bhLock - performance.now()) / 1000)}s to cool.`);
}
function startFan() {
  if (me.fan || me.dead || !viewModel || me.burn || me.stamping || stunned()) return;
  if (viewModel.reloading) return;
  if (overheated()) { SFX.dryClick(); breechCoolToast(); return; }
  if (viewModel.ammo <= 0) { SFX.dryClick(); startReload(); return; }
  if (!canFight()) {
    SFX.dryClick();
    if (performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 3000; toast('Save your powder for the battlefield!'); }
    return;
  }
  me.fan = { t: 0, n: 0 };
}
function updateFan(dt) {
  const f = me.fan;
  if (!f) return;
  if (!breechIn() || me.dead || viewModel.reloading || me.burn || overheated() || !canFight()) { me.fan = null; return; }
  f.t += dt;
  const n = Math.min(viewModel.ammo, BREECH.max, Math.floor(f.t / BREECH.charge));
  if (n > f.n) {
    f.n = n;
    SFX.reloadSfx(n >= viewModel.ammo ? 'fullCock' : 'halfCock', 0.55);
  }
}
function releaseFan() {
  const f = me.fan;
  me.fan = null;
  if (!f || f.n <= 0 || !breechIn() || viewModel.reloading || overheated() || me.shotCd > 0 || !canFight() || me.burn) return;
  fireMusket(f.n);
}
// my own shot's heat, as the server reckons it (it burns me; the server's word follows)
function heatBreech(rounds) {
  const h = heatNow() + (rounds > 1 ? BREECH.fan * rounds : BREECH.heat);
  me.bheatAt = performance.now();
  if (h < BREECH.max) { me.bheat = h; return; }
  me.bheat = 0;
  me.bhLock = performance.now() + BREECH.lock * 1000;
  me.fan = null;
  SFX.sizzle(1);
  toast(`The breech revolver overheats and burns your hand! ${BREECH.lock} seconds before it can be fired again.`);
}
// the heat gauge under the crosshair (and the shroud's glow), while the breech revolver is in hand
function updateHeatBar() {
  const el = $('heatBar');
  const show = breechIn() && !me.dead && armedNow() && !!viewModel;
  const k = show ? heatNow() / BREECH.max : 0;
  if (viewModel && viewModel.musket.userData.setHeat) viewModel.musket.userData.setHeat(breechIn() ? heatNow() / BREECH.max : 0);
  if (myChar && myChar.musket && myChar.musket.userData.setHeat) myChar.musket.userData.setHeat(breechIn() ? heatNow() / BREECH.max : 0);
  if (!el) return;
  el.classList.toggle('hidden', !show);
  if (!show) return;
  $('heatFill').style.width = `${(k * 100).toFixed(1)}%`;
  const locked = overheated();
  $('heatText').textContent = locked ? `OVERHEATED · cooling ${Math.ceil((me.bhLock - performance.now()) / 1000)}s`
    : me.fan ? `Fanning: ${me.fan.n} / ${viewModel.ammo} chambers · let go to fire`
    : k < 0.02 ? 'Hold right click to fan the chambers' : `Heat ${Math.round(k * 100)}%`;
  el.classList.toggle('warn', !locked && k >= 0.55 && k < 0.8);
  el.classList.toggle('danger', locked || k >= 0.8);
  el.classList.toggle('pouring', !!me.fan);
}

// ---- the crossbow: a bolt that flies (BOLT), shot from the muzzle toward the crosshair, raised a little for the drop.
// My own flies at once; the server flies the real one, and its word on whom it struck follows.
const bolts = new Map();
const stuckBolts = [];
let boltN = 0;
const _bdir = new THREE.Vector3();
function fireCrossbow() {
  const W = myGunW();
  let spread = me.ads ? W.ads : W.hip;
  if (me.moving) spread += me.ads ? 0.008 : 0.016;
  if (!me.ground && !me.cling) spread += 0.04;
  if (me.crouch && !me.moving) spread *= 0.75;
  crosshairPoint(spread, SHOT_REACH, _ap);
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  // (the bow poking through a wall: from the eye)
  const ex = me.x, ey = me.y + eyeHeight() + (riding() ? GOLEM.lift : 0), ez = me.z;
  _v.set(_muz.x - ex, _muz.y - ey, _muz.z - ez);
  const md = _v.length();
  if (md > 0.01 && raycastWorld(env, ex, ey, ez, _v.x / md, _v.y / md, _v.z / md, md) < md) _muz.set(ex, ey, ez);
  _bdir.subVectors(_ap, _muz);
  const dist = Math.max(0.5, _bdir.length());
  _bdir.divideScalar(dist);
  const tt = dist / BOLT.speed;
  _bdir.y += (0.5 * BOLT.grav * tt * tt) / dist;
  _bdir.normalize();
  const n = ++boltN;
  spawnBolt(`m${n}`, _muz.x, _muz.y, _muz.z, _bdir.x * BOLT.speed, _bdir.y * BOLT.speed, _bdir.z * BOLT.speed, true);
  net.send({ t: 'bolt', ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2), dx: +_bdir.x.toFixed(4), dy: +_bdir.y.toFixed(4), dz: +_bdir.z.toFixed(4), n });
  viewModel.fire(false, 0.6);
  myChar.fire();
  SFX.crossbowShot(1, 0);
  const fx = GUN_FX[CROSSBOW];
  me.pitch = Math.min(1.45, me.pitch + fx.kick * (me.ads ? 0.65 : 1));
  me.yaw += (Math.random() - 0.5) * fx.yaw;
  shake = Math.max(shake, fx.shake);
  me.shotCd = (W.rof || 0) / (high() ? MALT.rate : 1);
  me.autoReloadT = viewModel.ammo <= 0 ? 0.9 : -1;
}
function spawnBolt(key, x, y, z, vx, vy, vz, mine) {
  const mesh = makeBolt(1.4);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const b = { key, x, y, z, vx, vy, vz, mesh, age: 0, mine, done: false };
  bolts.set(key, b);
  return b;
}
// a bolt that struck the ground or a wall stays there a while
function plantBolt(b, x, y, z) {
  b.mesh.position.set(x, y, z);
  _v.set(b.vx, b.vy, b.vz).normalize();
  b.mesh.position.addScaledVector(_v, 0.12);
  b.mesh.lookAt(_v.add(b.mesh.position));
  stuckBolts.push({ mesh: b.mesh, until: performance.now() + 12000 });
  if (stuckBolts.length > 40) scene.remove(stuckBolts.shift().mesh);
  const d = b.mesh.position.distanceTo(camera.position);
  SFX.boltThud(Math.max(0, 1 - d / 40));
  impactPuff(b.mesh.position, 0.35);
}
function endBolt(key, x, y, z, hit) {
  const b = bolts.get(key);
  if (!b) return;
  bolts.delete(key);
  if (hit || b.done === 'hit') { scene.remove(b.mesh); return; }
  if (!b.done) plantBolt(b, x, y, z);
}
function updateBolts(dt) {
  const now = performance.now();
  while (stuckBolts.length && stuckBolts[0].until < now) scene.remove(stuckBolts.shift().mesh);
  for (const b of [...bolts.values()]) {
    b.age += dt;
    if (b.age > BOLT.life + 1) { if (!b.done) scene.remove(b.mesh); bolts.delete(b.key); continue; }
    if (b.done) continue;
    const x0 = b.x, y0 = b.y, z0 = b.z;
    b.vy -= BOLT.grav * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    let dx = b.x - x0, dy = b.y - y0, dz = b.z - z0;
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    dx /= len; dy /= len; dz /= len;
    // a wall or the ground stops it at once; a soldier it passes through is the server's to say
    const tw = raycastWorld(env, x0, y0, z0, dx, dy, dz, len);
    let hitChar = false;
    // (my own bolt: it vanishes into the enemy it strikes; anyone else's, the server's word ends it)
    if (b.mine) enemiesOf((id, o) => {
      if (hitChar) return;
      const p = o.char.root.position;
      const h = rayCharacter(x0, y0, z0, dx, dy, dz, p.x, p.y, p.z, Math.min(tw, len), o.pose || 0);
      if (h) hitChar = true;
    });
    if (hitChar) { b.done = 'hit'; b.mesh.visible = false; continue; }
    if (tw < len) {
      b.done = true;
      plantBolt(b, x0 + dx * tw, y0 + dy * tw, z0 + dz * tw);
      continue;
    }
    b.mesh.position.set(b.x, b.y, b.z);
    _v.set(b.vx, b.vy, b.vz).add(b.mesh.position);
    b.mesh.lookAt(_v);
  }
}

// ---- Hollow points (Tempo + Hide): the enemy the round will seek, within HOLLOW.cone of the aim and in sight; or null
const _muz2 = new THREE.Vector3();
function hollowTarget() {
  camera.getWorldDirection(_aim);
  const c = camera.position;
  let best = null, ba = HOLLOW.cone;
  enemiesOf((id, o) => {
    const p = o.char.root.position;
    const tx = p.x - c.x, ty = p.y + 1.1 - c.y, tz = p.z - c.z, d = Math.hypot(tx, ty, tz);
    if (d > HOLLOW.range + cam.dist || d < 0.5) return;
    const ang = Math.acos(Math.min(1, (tx * _aim.x + ty * _aim.y + tz * _aim.z) / d));
    if (ang >= ba || raycastWorld(env, c.x, c.y, c.z, tx / d, ty / d, tz / d, d, me.team) < d - 0.6) return;
    ba = ang;
    best = o;
  });
  return best;
}
// a hollow point bends onto its man: a ray from where the shot sets off to his chest, with the gun's own spread
function seekShot(from, o, spread) {
  const p = o.char.root.position;
  _fwd.set(p.x - from.x, p.y + (o.pose === 2 ? 0.4 : o.pose === 1 ? 0.8 : 1.1) - from.y, p.z - from.z).normalize();
  const d = coneDir(_fwd, spread);
  const h = firstHit(from.x, from.y, from.z, d.x, d.y, d.z, SHOT_REACH);
  return { best: h.best, t: h.t, end: from.clone().addScaledVector(d, h.t), sid: h.sid };
}

// ---- Ricochet: follow a round on from where it struck the ground, up to RICO.bounces skips.
// shot: {best, t, end} from castShot; from: where that ray set off. Returns {best, t, end, pts (bounce points), b}.
const _rd = new THREE.Vector3();
function ricochetOn(shot, from, reach) {
  const pts = [];
  let cur = shot, start = from.clone(), left = reach;
  while (!cur.best && pts.length < RICO.bounces) {
    _rd.subVectors(cur.end, start);
    const L = _rd.length();
    // flew off into the sky, or nothing to bounce off
    if (L < 1e-3 || L >= left - 0.5) break;
    _rd.divideScalar(L);
    const d = ricochetDir(env, cur.end.x, cur.end.y, cur.end.z, _rd.x, _rd.y, _rd.z);
    if (!d) break;
    left -= L;
    pts.push(cur.end.clone());
    start = cur.end.clone();
    const o = cur.end.clone().add(new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(0.05));
    const h = firstHit(o.x, o.y, o.z, d[0], d[1], d[2], Math.min(left, 400));
    cur = { best: h.best, t: h.t, end: o.clone().add(new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(h.t)), sid: h.sid };
  }
  return { best: cur.best, t: cur.t, end: cur.end, pts, b: pts.length, sid: cur.sid };
}
// a ricochet's flight: a streak along every leg, sparks and a whine at each bounce
function ricoStreak(points, hot, near) {
  hotTracer(points[0], points[1], hot ? 0xff9a3a : 0xd8ff8a, points.length <= 2);
  for (let i = 1; i < points.length - 1; i++) {
    hotTracer(points[i], points[i + 1], hot ? 0xff9a3a : 0xd8ff8a, i === points.length - 2);
    const at = points[i];
    for (let k = 0; k < 6; k++) spawnParticle({ pos: at, mat: sparkMat, geo: starGeo, size: 0.35, life: 0.4, gravity: 9, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 3) });
    impactPuff(at, 0.4);
    const vol = Math.max(0, 1 - at.distanceTo(camera.position) / 40);
    setTimeout(() => SFX.ricochet(near ? Math.max(0.35, vol) : vol), 40 + i * 50);
  }
}

// ---- Stall Shot: the ball stops dead just past the muzzle and hangs there until E sends it on
function fireStall(gun, W, hot, rico) {
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  crosshairPoint(0, SHOT_REACH, _ap);
  _rd.subVectors(_ap, _muz);
  if (_rd.lengthSq() < 1e-6) camera.getWorldDirection(_rd);
  _rd.normalize();
  const wt = raycastWorld(env, _muz.x, _muz.y, _muz.z, _rd.x, _rd.y, _rd.z, STALL.hold + 0.3);
  const hang = _muz.clone().addScaledVector(_rd, Math.max(0.2, Math.min(STALL.hold, wt - 0.2)));
  const n = ++me.stallN;
  const st = addStall(`m${n}`, hang.x, hang.y, hang.z, gun, true);
  st.hot = hot;
  st.rico = rico;
  net.send({ t: 'fire', n, ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2), ex: +hang.x.toFixed(2), ey: +hang.y.toFixed(2), ez: +hang.z.toFixed(2), hits: [] });
  viewModel.fire();
  myChar.fire();
  SFX.gunShot(gun, 0.7, 0);
  SFX.stallHang(1);
  const fx = GUN_FX[gun] || GUN_FX[MUSKET];
  me.pitch = Math.min(1.45, me.pitch + fx.kick * 0.5);
  shake = Math.max(shake, fx.shake * 0.5);
  shotFx(_muz, hang, false, true, gun);
  me.shotCd = (W.rof || 0) / (high() ? MALT.rate : 1);
  me.autoReloadT = viewModel.ammo <= 0 ? 0.9 : -1;
  if (me.stallRounds === 0 || W.cap === 1) bookToast('The ball hangs in the air. Press E to send it at your crosshair.');
}
// every stall round in the air: key -> {key, sid (server id), x, y, z, g (gun), mine, mesh, t}
const stalls = new Map();
const stallGlowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xbfefff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 });
const stallBallMat = new THREE.MeshStandardMaterial({ color: 0x8d9096, metalness: 0.7, roughness: 0.35, emissive: 0x203040 });
const stallBallGeo = new THREE.SphereGeometry(0.035, 10, 8);
function addStall(key, x, y, z, g, mine, sid = 0) {
  if (stalls.has(key)) return stalls.get(key);
  const mesh = new THREE.Group();
  const pel = WEAPONS[g] && WEAPONS[g].pellets;
  // a blunderbuss's charge hangs as a little cluster of shot
  const nb = pel ? 5 : 1;
  for (let i = 0; i < nb; i++) {
    const b = new THREE.Mesh(stallBallGeo, stallBallMat);
    if (nb > 1) { b.position.set((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14); b.scale.setScalar(0.7); }
    mesh.add(b);
  }
  const glow = new THREE.Sprite(stallGlowMat);
  glow.scale.setScalar(0.35);
  mesh.add(glow);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const st = { key, sid, x, y, z, g, mine, mesh, t: Math.random() * 6 };
  stalls.set(key, st);
  // a ring of pale sparks where it stopped
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spawnParticle({ pos: mesh.position, mat: fizzleMat, geo: starGeo, size: 0.25, life: 0.45, gravity: 0, spin: 6, vel: new THREE.Vector3(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0) });
  }
  return st;
}
function removeStall(key, fall = false) {
  const st = stalls.get(key);
  if (!st) return;
  scene.remove(st.mesh);
  stalls.delete(key);
  if (fall) for (let i = 0; i < 4; i++) spawnParticle({ pos: st.mesh.position, mat: fizzleMat, geo: starGeo, size: 0.2, life: 0.6, gravity: 6, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.5, (Math.random() - 0.5) * 0.6) });
}
function stallBySid(sid) {
  for (const st of stalls.values()) if (st.sid === sid) return st;
  return null;
}
function updateStalls(dt) {
  for (const st of stalls.values()) {
    st.t += dt;
    // trembling against the magic that holds it
    st.mesh.position.set(st.x + Math.sin(st.t * 31) * 0.004, st.y + Math.sin(st.t * 2.4) * 0.015, st.z + Math.cos(st.t * 27) * 0.004);
    st.mesh.rotation.y += dt * 2;
    st.mesh.children[st.mesh.children.length - 1].material.opacity = 0.6 + Math.sin(st.t * 6) * 0.2;
  }
}
const myStalls = () => [...stalls.values()].filter((st) => st.mine && st.sid && !st.ts);
// E: every stall round I have in the air flies at whatever is under my crosshair now
function releaseStalls() {
  const mine = myStalls();
  if (!mine.length) return false;
  if (!canFight() || me.burn || me.stamping) {
    if (me.burn) toast('Wipe the flames off first!');
    return true;
  }
  crosshairPoint(0, SHOT_REACH, _ap);
  const target = _ap.clone();
  const shots = [];
  let g0 = MUSKET;
  for (const st of mine) {
    const W = WEAPONS[st.g] || WEAPONS[MUSKET];
    g0 = st.g;
    const o = new THREE.Vector3(st.x, st.y, st.z);
    const dir0 = target.clone().sub(o);
    if (dir0.lengthSq() < 1e-6) camera.getWorldDirection(dir0);
    dir0.normalize();
    const n = W.pellets || 1, spread = W.pellets ? W.ads : 0.0015;
    const tally = new Map(), stally = new Map();
    let first = null;
    for (let i = 0; i < n; i++) {
      const d = coneDir(dir0, spread);
      const h = firstHit(o.x, o.y, o.z, d.x, d.y, d.z, SHOT_REACH);
      let shot = { best: h.best, t: h.t, end: o.clone().addScaledVector(d, h.t), pts: [], b: 0, sid: h.sid };
      if (st.rico) shot = ricochetOn(shot, o, SHOT_REACH);
      if (!first) first = shot;
      if (shot.best) {
        const tl = tally.get(shot.best.id) || { n: 0, nh: 0, b: 0 };
        tl.n++;
        if (shot.best.head) tl.nh++;
        tl.b = Math.max(tl.b, shot.b || 0);
        tally.set(shot.best.id, tl);
      } else {
        if (shot.sid) stally.set(shot.sid, (stally.get(shot.sid) || 0) + 1);
        impactPuff(shot.end, i ? 0.5 : 1);
      }
      ricoStreak([o, ...shot.pts, shot.end], !!st.hot, true);
    }
    shots.push({
      s: st.sid, ex: +first.end.x.toFixed(2), ey: +first.end.y.toFixed(2), ez: +first.end.z.toFixed(2),
      hits: [...tally].map(([id, t]) => [id, t.n, t.nh, t.b]),
      pts: first.pts.length ? first.pts.map((q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)]) : undefined,
      sh: stally.size ? [...stally] : undefined,
    });
    spawnParticle({ sprite: true, pos: o, color: 0xe6e2da, opacity: 0.4, size: 0.4, life: 1.2, grow: 0.6, vel: new THREE.Vector3(0, 0.3, 0) });
    removeStall(st.key);
  }
  net.send({ t: 'release', shots });
  SFX.stallRelease(1);
  SFX.gunShot(g0, 0.55, 0);
  shake = Math.max(shake, 0.1);
  return true;
}
// a random direction within `spread` radians of `dir`
function coneDir(dir, spread) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
  const right = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, dir);
  return dir.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
}


// ============================================================== the officer's update
// ---- the revolver stock: Q with the gun in hand clips it on (steadier, harder-hitting, slower loads and mana) and off
function toggleStock() {
  if (me.dead || !viewModel || me.weapon !== MUSKET || performance.now() < me.fixT) return;
  // the mana comes back at a new rate from here
  me.mana = manaNow(); me.manaT = performance.now();
  me.stock = !me.stock;
  me.mana = Math.min(me.mana, myMana().max);
  me.fixT = performance.now() + 300;
  me.stockHoldT = performance.now() + 800;
  net.send({ t: 'stock', on: me.stock ? 1 : 0 });
  viewModel.setStock(me.stock);
  myChar.setStock(me.stock);
  viewModel.switchT = 0.3;
  SFX.clink(0.5);
  SFX.reloadSfx('tap', 0.6);
  toast(me.stock ? `Stock clipped on: far truer at range and ${Math.round((STOCK.damage - 1) * 100)}% harder, but reloads take longer and your mana comes back at half the rate. Q takes it off.`
    : 'Stock off: quick to load again, and your mana flows freely.');
}
// ---- the steel revolver's pistol bayonet: the enemy in front within reach (and whether the point finds his head)
const _sf = new THREE.Vector3();
function stabTarget() {
  if (!canFight()) return null;
  const B = WEAPONS[PISTOL_BAYONET];
  const ox = me.x, oy = me.y + eyeHeight(), oz = me.z;
  _e.set(me.pitch, me.yaw, 0);
  _q.setFromEuler(_e);
  _sf.set(0, 0, -1).applyQuaternion(_q);
  const wt = raycastWorld(env, ox, oy, oz, _sf.x, _sf.y, _sf.z, B.reach + 0.3);
  let best = null;
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  enemiesOf((id, o) => {
    const p = o.char.root.position;
    const h = rayCharacter(ox, oy, oz, _sf.x, _sf.y, _sf.z, p.x, p.y, p.z, wt, o.pose || 0);
    if (h) { if (!best || h.t < best.d) best = { id, d: h.t, head: h.head }; return; }
    // a generous cone close in: he is right on top of me
    const dx = p.x - ox, dz = p.z - oz, d = Math.hypot(dx, dz);
    if (d > B.reach + 0.2 || Math.abs(p.y - me.y) > 1.6 || (dx * fx + dz * fz) / (d || 1) < 0.82) return;
    if (!best || d < best.d) best = { id, d, head: false };
  });
  return best;
}
function pistolStab() {
  const B = WEAPONS[PISTOL_BAYONET], now = performance.now();
  if (now < me.stabReady || me.braced) return;
  me.stabReady = now + (B.cooldown * 1000) / (buffed() ? CHARGE.attack : 1) / (high() ? MALT.rate : 1);
  const t = stabTarget();
  if (viewModel.reloading) { viewModel.cancelReload(); myChar.reloadT = -1; }
  viewModel.jab();
  myChar.jab();
  SFX.swish(0.6, true);
  if (t) shake = Math.max(shake, 0.12);
  net.send({ t: 'stab', hit: t ? t.id : 0, head: t && t.head ? 1 : 0 });
}
// ---- Stand Firm (Charge + Stick): E braces a pike, a bayonet or a heavy blade, crouched with the point out
function braceW() {
  const w = myMelee();
  return w >= 0 && bracesW(w) ? w : -1;
}
function setBrace(on) {
  if (on === me.braced) return;
  if (on && (me.dead || !standing() || braceW() < 0 || !canFight() || me.burn || me.swing)) {
    if (on && standing() && braceW() < 0) toast('Only a pike, a bayonet, a spontoon or a heavy blade can be braced. Draw one first.');
    return;
  }
  me.braced = on;
  me.crouch = on;
  me.ads = false;
  me.level = on && myFix() >= 0;
  net.send({ t: 'brace', on: on ? 1 : 0 });
  if (on) { SFX.woodHit(0.5); toast('BRACED! The point is out: any enemy who runs onto it dies. You can\'t move. E (or Space) rises.'); }
  else SFX.reloadSfx('lower', 0.5);
}
// ---- the artilleryman's ammo box: R picks a round, click takes it out, Q heats it in the fire pot first
const BOX_NAMES = ['round shot', 'canister', 'case shot'];
function boxCycle() {
  me.boxSel = (me.boxSel + 1) % 3;
  SFX.clink(0.3);
  itemToast(`Ammo box: ${BOX_NAMES[me.boxSel]} (${me.box[me.boxSel]} left). Click takes one${me.boxSel < 2 ? ', Q heats it in the fire pot first' : ''}.`, 600);
}
function boxTake(hot) {
  const now = performance.now();
  if (!canFight()) return itemToast('Save your shot for the battlefield.');
  if (me.carryShot) return itemToast('Your arms are full: load the round you carry into a gun first.');
  if (now < me.heatUntil) return itemToast('A round is already heating in the fire pot.');
  const k = me.boxSel;
  if (hot && k === 2) return itemToast('Case shot can\'t go in the fire: its fuse would light. Heat round shot or canister.');
  if (me.box[k] <= 0) { SFX.dryClick(); return itemToast(`No ${BOX_NAMES[k]} left in the box. R picks another round.`); }
  me.box[k]--;
  me.itemHoldT = now + 900;
  net.send({ t: 'box', a: hot ? 'heat' : 'take', k: ['round', 'can', 'case'][k] });
  if (hot) {
    me.heatUntil = now + AMMOBOX.heat * 1000;
    SFX.catchFire(0.4, false);
    toast(k === 0 ? 'Into the fire pot: the ball is heating red hot…' : 'Into the fire pot: the canister is catching…');
  } else {
    me.carryShot = [SHOT_ROUND, SHOT_CANISTER, SHOT_CASE][k];
    me.kitHoldT = now + 900;
    setWeapon(SHOT_W);
    SFX.clink(0.5);
    toast(`${BOX_NAMES[k][0].toUpperCase() + BOX_NAMES[k].slice(1)} in your arms: load it at a clean gun's muzzle.${k === 2 ? ' It bursts in the air over the enemy.' : ''}`);
  }
}
// ---- the portable mortar: set down (click), manned (E), fired at the crosshair (click), packed up (Q beside it)
// every portable mortar on the field: id -> {id, team, x, y, z, ry, e, shells, manBy, owner, mesh}
const pmViews = new Map();
function pmUpsert(a) {
  const [id, team, x, y, z, ry, e, shells, manBy, owner] = a;
  let m = pmViews.get(id);
  if (!m) {
    const mesh = makePortableMortar();
    mesh.scale.setScalar(1.25);
    scene.add(mesh);
    m = { id, mesh };
    pmViews.set(id, m);
  }
  Object.assign(m, { team, x, y, z, ry, e, shells, manBy, owner, seen: performance.now() });
  m.mesh.position.set(x, y, z);
  // (my own aim leads the server's word on the tube)
  if (me.pmMan !== id) { m.mesh.rotation.y = ry; if (m.mesh.userData.tube) m.mesh.userData.tube.rotation.x = e; }
  m.mesh.visible = currentRegion === 'field';
  return m;
}
function pmRemove(id) {
  const m = pmViews.get(id);
  if (!m) return;
  scene.remove(m.mesh);
  pmViews.delete(id);
  if (me.pmMan === id) { me.pmMan = 0; pmAim.visible = false; }
}
function pmSnap(list) {
  const now = performance.now();
  if (list) for (const a of list) pmUpsert(a);
  for (const [id, m] of pmViews) if (now - m.seen > 400) pmRemove(id);
}
// my own mortar, if I stand beside it
function myPmNear() {
  for (const m of pmViews.values()) {
    if (m.owner === me.id && Math.hypot(m.x - me.x, m.z - me.z) < PMORTAR.man + 0.5 && Math.abs(m.y - me.y) < 2) return m;
  }
  return null;
}
function packMortar() {
  const m = myPmNear();
  if (!m || me.dead) return;
  if (myItem() !== PMORTAR_I) return toast('Carry the portable mortar in your Other slot to pack it up.');
  net.send({ t: 'pm', a: 'pack', id: m.id });
  me.itemUses = 1;
  me.itemHoldT = performance.now() + 900;
  SFX.woodHit(0.5);
  toast(`Mortar packed up, ${m.shells} shells with it. Take it up (4) and click to set it down again.`);
}
function manMortar(m) {
  if (me.dead || !canFight()) return;
  me.pmMan = m.id;
  me.pmReady = Math.max(me.pmReady, performance.now() + 300);
  net.send({ t: 'pm', a: 'man', id: m.id });
  if (me.weapon === ITEM_W) setWeapon(SABRE);
  SFX.woodHit(0.4);
  toast(`Manning the mortar (${m.shells} shells). Look where the shell should fall and click to fire. E, Space or a step away leaves it.`);
}
function leaveMortar() {
  if (!me.pmMan) return;
  net.send({ t: 'pm', a: 'leave', id: me.pmMan });
  me.pmMan = 0;
  pmAim.visible = pmArc.visible = false;
}
// the landing marker and the arc of the shell, while I man a mortar
const pmAim = new THREE.Group();
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(PMORTAR.radius - 0.25, PMORTAR.radius, 40), new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), ring.material);
  dot.rotation.x = -Math.PI / 2;
  pmAim.add(ring, dot);
  pmAim.visible = false;
  pmAim.renderOrder = 5;
}
const pmArcGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
const pmArc = new THREE.Line(pmArcGeo, new THREE.LineDashedMaterial({ color: 0xff7a3a, dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.8 }));
pmArc.frustumCulled = false;
pmAim.userData.arc = pmArc;
const _pmT = new THREE.Vector3();
// the high-arc direction that drops the shell on (tx, ty, tz) from the mortar's mouth, or null when out of reach
function pmSolve(m, tx, ty, tz) {
  const ox = m.x, oy = m.y + 0.55, oz = m.z;
  let dx = tx - ox, dz = tz - oz;
  let D = Math.hypot(dx, dz);
  if (D < 0.01) { dx = -Math.sin(me.yaw); dz = -Math.cos(me.yaw); D = 0.01; }
  const ux = dx / D, uz = dz / D;
  D = Math.max(PMORTAR.min, Math.min(PMORTAR.range, D));
  const v = PMORTAR.speed, g = GRENADE.gravity, h = ty - oy;
  const disc = v ** 4 - g * (g * D * D + 2 * h * v * v);
  // out of reach: as far as it will throw (45 degrees, near enough)
  const th = disc < 0 ? Math.PI / 4 : Math.atan((v * v + Math.sqrt(disc)) / (g * D));
  const c = Math.cos(th);
  return { d: [ux * c, Math.sin(th), uz * c], o: [ox + ux * c * 0.5, oy + Math.sin(th) * 0.5, oz + uz * c * 0.5], far: disc < 0, th };
}
function updateMortarAim(dt) {
  const m = me.pmMan ? pmViews.get(me.pmMan) : null;
  if (!m || me.dead || !canFight() || Math.hypot(m.x - me.x, m.z - me.z) > PMORTAR.man + 1.2) {
    if (me.pmMan) leaveMortar();
    pmAim.visible = pmArc.visible = false;
    return;
  }
  if (!pmAim.parent) { scene.add(pmAim); scene.add(pmArc); }
  crosshairPoint(0, PMORTAR.range + 60, _pmT);
  const sol = pmSolve(m, _pmT.x, _pmT.y, _pmT.z);
  m.mesh.rotation.y = Math.atan2(-sol.d[0], -sol.d[2]);
  if (m.mesh.userData.tube) m.mesh.userData.tube.rotation.x = sol.th;
  // trace the shell's flight to where it comes down
  const pos = pmArcGeo.attributes.position.array, S = PMORTAR.speed;
  let x = sol.o[0], y = sol.o[1], z = sol.o[2], vx = sol.d[0] * S, vy = sol.d[1] * S, vz = sol.d[2] * S;
  let n = 0;
  for (; n < 40; n++) {
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    for (let k = 0; k < 6; k++) { vy -= GRENADE.gravity * 0.025; x += vx * 0.025; y += vy * 0.025; z += vz * 0.025; }
    if (y < groundHeight(x, z) && vy < 0) { n++; pos[n * 3] = x; pos[n * 3 + 1] = groundHeight(x, z); pos[n * 3 + 2] = z; n++; break; }
  }
  pmArcGeo.setDrawRange(0, Math.min(40, n));
  pmArcGeo.attributes.position.needsUpdate = true;
  pmArc.computeLineDistances();
  pmAim.position.set(x, groundHeight(x, z) + 0.08, z);
  pmAim.visible = pmArc.visible = true;
  pmAim.children[0].material.color.setHex(sol.far ? 0xffd24a : 0xff5a2a);
  me.pmAimT -= dt;
  if (me.pmAimT <= 0) {
    me.pmAimT = 0.15;
    net.send({ t: 'pm', a: 'aim', id: m.id, ry: +m.mesh.rotation.y.toFixed(3), e: +sol.th.toFixed(3) });
  }
}
function fireMortarPm() {
  const m = pmViews.get(me.pmMan), now = performance.now();
  if (!m) return leaveMortar();
  if (!canFight()) return;
  if (m.shells <= 0) { SFX.dryClick(); return toast('The mortar is out of shells.'); }
  if (now < me.pmReady) return;
  me.pmReady = now + PMORTAR.cd * 1000;
  crosshairPoint(0, PMORTAR.range + 60, _pmT);
  const sol = pmSolve(m, _pmT.x, _pmT.y, _pmT.z);
  const n = ++me.ballN;
  net.send({ t: 'pm', a: 'fire', id: m.id, n, d: sol.d.map((v) => +v.toFixed(4)) });
  const S = PMORTAR.speed;
  spawnGrenade(`m${n}`, sol.o[0], sol.o[1], sol.o[2], sol.d[0] * S, sol.d[1] * S, sol.d[2] * S, 12, true, true, false, true);
  m.shells--;
  SFX.gunShot(PMORTAR_I, 1, 0);
  shake = Math.max(shake, 0.25);
  for (let i = 0; i < 10; i++) spawnParticle({ sprite: true, pos: _v.set(sol.o[0], sol.o[1], sol.o[2]), color: 0xd8d2c6, opacity: 0.6, size: 0.9, life: 1.6, grow: 1.6, vel: new THREE.Vector3(sol.d[0] * 3 + (Math.random() - 0.5), sol.d[1] * 3 + Math.random(), sol.d[2] * 3 + (Math.random() - 0.5)) });
}
// ---- Time Stop (Charge + Tempo): my side's balls hang just past the muzzle, and fly on the way they were going when
// time starts again
function fireTimeStopped(gun, W, hot, rico, spread) {
  if (firstPerson()) viewModel.muzzleWorld(_muz);
  else myChar.muzzleWorld(_muz);
  const n0 = W.volley ? viewModel.ammo : W.pellets || 1;
  const dirs = [];
  for (let i = 0; i < n0 * (dualOn() ? 2 : 1); i++) {
    const sp = i % n0 > 0 && W.pelletSpread ? spread + W.pelletSpread : spread;
    crosshairPoint(sp, SHOT_REACH, _ap);
    const d = _ap.clone().sub(_muz);
    if (d.lengthSq() < 1e-6) camera.getWorldDirection(d);
    dirs.push(d.normalize());
  }
  const d0 = dirs[0];
  const wt = raycastWorld(env, _muz.x, _muz.y, _muz.z, d0.x, d0.y, d0.z, 2.6);
  const hang = _muz.clone().addScaledVector(d0, Math.max(0.3, Math.min(2.2, wt - 0.2)));
  const n = ++me.stallN;
  const st = addStall(`m${n}`, hang.x, hang.y, hang.z, gun, true);
  st.hot = hot;
  st.rico = rico;
  st.ts = true;
  st.dirs = dirs;
  net.send({ t: 'fire', n, ox: +_muz.x.toFixed(2), oy: +_muz.y.toFixed(2), oz: +_muz.z.toFixed(2), ex: +hang.x.toFixed(2), ey: +hang.y.toFixed(2), ez: +hang.z.toFixed(2), hits: [] });
  viewModel.fire(W.volley && viewModel.ammo > 1);
  myChar.fire();
  SFX.gunShot(gun, 0.6, 0);
  SFX.stallHang(1);
  const fx = GUN_FX[gun] || GUN_FX[MUSKET];
  me.pitch = Math.min(1.45, me.pitch + fx.kick * 0.6);
  shotFx(_muz, hang, false, true, gun);
  me.shotCd = (W.rof || 0) / (high() ? MALT.rate : 1);
  me.autoReloadT = viewModel.ammo <= 0 ? 0.9 : -1;
}
// time starts again: every ball I fired in the stop flies on, the way it was going
function releaseTimeStopped() {
  const mine = [...stalls.values()].filter((st) => st.mine && st.ts);
  if (!mine.length) return;
  const shots = [];
  let g0 = MUSKET;
  for (const st of mine) {
    if (!st.sid) { removeStall(st.key, true); continue; }
    g0 = st.g;
    const o = new THREE.Vector3(st.x, st.y, st.z);
    const tally = new Map(), stally = new Map();
    let first = null;
    for (const d of st.dirs || []) {
      const h = firstHit(o.x, o.y, o.z, d.x, d.y, d.z, SHOT_REACH);
      let shot = { best: h.best, t: h.t, end: o.clone().addScaledVector(d, h.t), pts: [], b: 0, sid: h.sid };
      if (st.rico) shot = ricochetOn(shot, o, SHOT_REACH);
      if (!first) first = shot;
      if (shot.best) {
        const tl = tally.get(shot.best.id) || { n: 0, nh: 0, b: 0 };
        tl.n++;
        if (shot.best.head) tl.nh++;
        tl.b = Math.max(tl.b, shot.b || 0);
        tally.set(shot.best.id, tl);
      } else {
        if (shot.sid) stally.set(shot.sid, (stally.get(shot.sid) || 0) + 1);
        impactPuff(shot.end, 0.6);
      }
      ricoStreak([o, ...shot.pts, shot.end], !!st.hot, true);
    }
    if (!first) { removeStall(st.key, true); continue; }
    shots.push({
      s: st.sid, ex: +first.end.x.toFixed(2), ey: +first.end.y.toFixed(2), ez: +first.end.z.toFixed(2),
      hits: [...tally].map(([id, t]) => [id, t.n, t.nh, t.b]),
      pts: first.pts.length ? first.pts.map((q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)]) : undefined,
      sh: stally.size ? [...stally] : undefined,
    });
    removeStall(st.key);
  }
  if (shots.length) {
    net.send({ t: 'release', shots: shots.slice(0, STALL.max) });
    if (shots.length > STALL.max) net.send({ t: 'release', shots: shots.slice(STALL.max) });
    SFX.stallRelease(1);
    SFX.gunShot(g0, 0.7, 0);
  }
}
// the world while time stands still: a pale gold, drained of colour
let tsK = 0;
function updateTimeStopFx(dt) {
  const on = G.state === 'playing' && (ourStop() || timeFrozen()) && currentRegion === 'field';
  tsK += ((on ? 1 : 0) - tsK) * Math.min(1, dt * 6);
  const el = overlay('tstop', 'background:radial-gradient(ellipse at center, rgba(255,230,160,0.05) 30%, rgba(120,100,60,0.35) 100%);backdrop-filter:grayscale(0.85) sepia(0.25);-webkit-backdrop-filter:grayscale(0.85) sepia(0.25);transition:none;');
  el.style.opacity = tsK.toFixed(3);
  el.style.display = tsK > 0.01 ? '' : 'none';
}
// first person: the floating gun of a Floating Reload, hung at the top left of the view
const fpFloat = new FloatingGun(0.3);
fpFloat.group.position.set(-0.62, 0.3, -0.95);
// and a musician's floating instrument, playing itself
const fpFloatInst = new FloatingInstrument(0.3);
fpFloatInst.group.position.set(-0.62, 0.3, -0.95);

// ---- fire grenades in flight. Simulated in the same fixed steps as the server, so the bounces match.
// key -> {key, x,y,z,vx,vy,vz,rest, px,py,pz (the step before), acc, left (fuse seconds), mesh, mine}
const grenades = new Map();
const G_STEP = 1 / 20;
// shell: a hand mortar's iron shell rather than the spell's fire grenade
// tar: a tar bottle (it bursts where it first strikes, so it stops there and waits for the server's word)
// pm: a portable mortar's shell, which bursts where it lands
function spawnGrenade(key, x, y, z, vx, vy, vz, left, mine, shell = false, tar = false, pm = false) {
  let mesh;
  if (tar) { mesh = makeItemModel('tar'); mesh.scale.setScalar(1.6); }
  else if (pm) mesh = makeMortarBomb(1.3);
  else mesh = shell ? makeMortarShell(1.6) : makeFireGrenade(2.6);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const g = { key, x, y, z, vx, vy, vz, rest: false, px: x, py: y, pz: z, acc: 0, left, max: shell ? MORTAR.fuse : tar ? TAR.life : GRENADE.fuse, mesh, mine, sparkT: 0, bounceV: 0, shell, tar, impact: pm };
  grenades.set(key, g);
  return g;
}
function endGrenade(g) {
  scene.remove(g.mesh);
  grenades.delete(g.key);
}
function updateGrenades(dt, time) {
  for (const g of [...grenades.values()]) {
    g.left -= dt;
    // the server's blast ends it; if that never comes, let it go quietly
    if (g.left < -1.5) { endGrenade(g); continue; }
    g.acc += dt;
    while (g.acc >= G_STEP) {
      g.acc -= G_STEP;
      g.px = g.x; g.py = g.y; g.pz = g.z;
      const vy0 = g.vy, sp0 = Math.hypot(g.vx, g.vy, g.vz);
      stepGrenade(env, g, G_STEP);
      // a clunk when it bounces hard
      const sp1 = Math.hypot(g.vx, g.vy, g.vz);
      if (!g.rest && sp0 - sp1 > 2.5 && vy0 < -1) SFX.clink(Math.max(0, 1 - g.mesh.position.distanceTo(camera.position) / 25) * 0.7);
    }
    const k = g.acc / G_STEP;
    g.mesh.position.set(g.px + (g.x - g.px) * k, g.py + (g.y - g.py) * k, g.pz + (g.z - g.pz) * k);
    if (!g.rest) { g.mesh.rotation.x += dt * 8; g.mesh.rotation.z += dt * 5; }
    const fk = Math.min(1, Math.max(0, 1 - g.left / g.max));
    // a tar bottle that struck something has smashed (the server's blast is on its way)
    if (g.tar) { g.mesh.visible = !g.hit; animateItem(g.mesh, time); if (g.hit) continue; }
    else if (g.shell) g.mesh.userData.flame.material.opacity = 0.6 + Math.random() * 0.4;
    else animateGrenade(g.mesh, 1, fk, time);
    g.sparkT -= dt;
    if (g.sparkT <= 0) {
      g.sparkT = 0.04;
      g.mesh.userData.flame.getWorldPosition(_v);
      spawnParticle({ pos: _v, mat: Math.random() < 0.5 ? emberMat : emberMat2, geo: starGeo, size: 0.3 + Math.random() * 0.3, life: 0.3 + Math.random() * 0.2, gravity: -1, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.6 + Math.random(), (Math.random() - 0.5) * 1.5) });
    }
  }
}
// the grenade bursting: a white flash, a rolling ball of fire, flaming debris, a shockwave of dust and black smoke
function grenadeBurst(at) {
  const d = at.distanceTo(camera.position);
  SFX.grenadeBoom(Math.max(0.05, 1 - d / 90), d);
  boomLight.position.copy(at);
  boomLight.intensity = 140;
  shake = Math.max(shake, Math.max(0, 0.7 - d / 30));
  for (let i = 0; i < 4; i++)
    spawnParticle({ sprite: true, additive: true, pos: at, color: 0xfff2c0, opacity: 1, size: 1.4, life: 0.15, grow: 6, vel: new THREE.Vector3(0, 0, 0) });
  for (let i = 0; i < 18; i++)
    spawnParticle({ sprite: true, additive: true, pos: at, color: i < 6 ? 0xffd070 : Math.random() < 0.5 ? 0xff7a20 : 0xff4a10, opacity: 0.9, size: 0.9, life: 0.45 + Math.random() * 0.35, grow: 2.2, vel: new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7) });
  for (let i = 0; i < 30; i++)
    spawnParticle({ pos: at, mat: Math.random() < 0.5 ? emberMat : emberMat2, geo: starGeo, size: 0.5 + Math.random() * 0.8, life: 0.7 + Math.random() * 0.7, gravity: 9, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 14, 2 + Math.random() * 8, (Math.random() - 0.5) * 14) });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    spawnParticle({ sprite: true, pos: _v.set(at.x, at.y + 0.1, at.z), color: 0x8a7350, opacity: 0.55, size: 0.8, life: 1.1, grow: 1.2, vel: new THREE.Vector3(Math.cos(a) * 7, 0.4, Math.sin(a) * 7) });
  }
  for (let i = 0; i < 8; i++)
    spawnParticle({ sprite: true, pos: at, color: 0x2e2a26, opacity: 0.6, size: 1.2, life: 2.8, grow: 0.8, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.2 + Math.random() * 1.2, (Math.random() - 0.5) * 1.5) });
}

// local sabre hit sweep over this frame's slice of the strike
const _bd = [0, 0, 0];
const THRUST_RAYS = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]];
function sabreSweep(sw) {
  if (!me.swing || me.swing.hit || !canFight()) return;
  const ox = me.x, oy = me.y + eyeHeight(), oz = me.z;
  _e.set(me.pitch, me.yaw, 0);
  _q.setFromEuler(_e);
  const reach = bladeStats(me.swing.w ?? SABRE, me.swing.alt).reach;
  // a thrust drives straight out along the aim (a touch high for an overhead, low for a rising one), with a narrow spread;
  // a bayonet levelled in first person drives exactly at the crosshair, a touch further
  const level = sw.thrust && me.level && firstPerson() && WEAPONS[me.swing.w]?.fixed != null;
  const N = sw.thrust ? THRUST_RAYS.length - 1 : 5;
  for (let i = 0; i <= N; i++) {
    if (sw.thrust) {
      const r = THRUST_RAYS[i], lift = level ? 0 : sw.dir === 2 ? 0.05 : sw.dir === 3 ? -0.05 : 0, k = level ? 0.5 : 1;
      _bd[0] = r[0] * k; _bd[1] = r[1] * k + lift; _bd[2] = -1;
    } else bladeDir(sw.dir, strikeAngle(sw.dir, sw.t0 + ((sw.t1 - sw.t0) * i) / N), _bd);
    _fwd.set(_bd[0], _bd[1], _bd[2]).normalize().applyQuaternion(_q);
    const wt = raycastWorld(env, ox, oy, oz, _fwd.x, _fwd.y, _fwd.z, reach + (level ? 0.25 : 0));
    let best = null;
    enemiesOf((id, o) => {
      const p = o.char.root.position;
      const h = rayCharacter(ox, oy, oz, _fwd.x, _fwd.y, _fwd.z, p.x, p.y, p.z, wt, o.pose || 0);
      if (h && (!best || h.t < best.t)) best = { ...h, id };
    });
    if (best) {
      me.swing.hit = true;
      const hx = ox + _fwd.x * best.t, hy = oy + _fwd.y * best.t, hz = oz + _fwd.z * best.t;
      net.send({ t: 'slashHit', hit: best.id, head: best.head ? 1 : 0, hx: +hx.toFixed(2), hy: +hy.toFixed(2), hz: +hz.toFixed(2) });
      shake = Math.max(shake, me.swing.charge ? 0.3 : me.swing.w === AXE || me.swing.alt ? 0.22 : 0.12);
      return;
    }
    // the blade bites into an enemy barricade (or hacks at his stakes)
    const sh = rayStructure(env, ox, oy, oz, _fwd.x, _fwd.y, _fwd.z, reach, me.team, true);
    if (sh) {
      me.swing.hit = true;
      net.send({ t: 'slashHit', s: sh.sid });
      woodChips(_v.set(ox + _fwd.x * sh.t, oy + _fwd.y * sh.t, oz + _fwd.z * sh.t), (bladeStats(me.swing.w, me.swing.alt).struct || 1) >= 2.5 ? 9 : 4);
      SFX.woodHit(1);
      shake = Math.max(shake, 0.15);
      return;
    }
  }
}

// ---- effects
// per gun: recoil (kick, yaw jitter, screen shake) and black-powder smoke (puffs, size, light)
const GUN_FX = {
  [MUSKET]: { kick: 0.07, yaw: 0.025, shake: 0.18, puffs: 9, big: 1, light: 60 },
  [BLUNDERBUSS]: { kick: 0.13, yaw: 0.05, shake: 0.3, puffs: 12, big: 1.35, light: 90 },
  [REVOLVER]: { kick: 0.035, yaw: 0.025, shake: 0.08, puffs: 4, big: 0.6, light: 30, small: true },
  [CARBINE]: { kick: 0.06, yaw: 0.025, shake: 0.15, puffs: 7, big: 0.85, light: 50 },
  [NAVY_PISTOL]: { kick: 0.09, yaw: 0.04, shake: 0.18, puffs: 7, big: 0.9, light: 60, small: true },
  [DOUBLE_PISTOL]: { kick: 0.06, yaw: 0.03, shake: 0.12, puffs: 5, big: 0.75, light: 40, small: true },
  [RIFLE]: { kick: 0.1, yaw: 0.02, shake: 0.22, puffs: 10, big: 1.1, light: 70 },
  [HORSE_PISTOL]: { kick: 0.07, yaw: 0.035, shake: 0.14, puffs: 6, big: 0.8, light: 45, small: true },
  [MOUSQUETON]: { kick: 0.11, yaw: 0.045, shake: 0.26, puffs: 11, big: 1.2, light: 80 },
  [FUSIL]: { kick: 0.05, yaw: 0.02, shake: 0.12, puffs: 6, big: 0.75, light: 40 },
  [BRASS_PISTOL]: { kick: 0.07, yaw: 0.035, shake: 0.14, puffs: 6, big: 0.75, light: 45, small: true },
  [DOPPEL]: { kick: 0.09, yaw: 0.022, shake: 0.2, puffs: 9, big: 1, light: 65 },
  [REPEATER]: { kick: 0.075, yaw: 0.02, shake: 0.16, puffs: 7, big: 0.9, light: 55 },
  [DBL_BUSS]: { kick: 0.1, yaw: 0.04, shake: 0.24, puffs: 11, big: 1.25, light: 80 },
  [AXE_GUN]: { kick: 0.1, yaw: 0.035, shake: 0.22, puffs: 10, big: 1.2, light: 75 },
  [VOLLEY]: { kick: 0.16, yaw: 0.05, shake: 0.4, puffs: 18, big: 1.8, light: 120 },
  [MORTAR_W]: { kick: 0.2, yaw: 0.04, shake: 0.4, puffs: 14, big: 1.6, light: 100 },
  // the Magicpiercer: a wisp of smoke and a blue flash a round, and a shudder
  [MAGICPIERCER]: { kick: 0.0035, yaw: 0.004, shake: 0.06, puffs: 1, big: 0.35, light: 30, small: true },
  [BREECH_REV]: { kick: 0.038, yaw: 0.028, shake: 0.09, puffs: 4, big: 0.6, light: 30, small: true },
  // the crossbow: no smoke, no flash, a jolt
  [CROSSBOW]: { kick: 0.025, yaw: 0.01, shake: 0.06, puffs: 0, big: 0, light: 0, small: true },
  // the Prototype: no powder, so no smoke; a jolt and a flash
  [PROTOTYPE]: { kick: 0.055, yaw: 0.018, shake: 0.12, puffs: 1, big: 0.4, light: 45 },
};
// engineer structures on the field, drawn and (once finished) solid
const structViews = new StructureViews(scene);
// the server's word on a structure: draw it, and make it solid as it is finished
function upsertStruct(m) {
  const had = structViews.map.get(m.id);
  const wasDone = had ? had.done : false, hpWas = had ? had.hp : null;
  const v = structViews.upsert(m);
  if (!v) return;
  const near = regionOf(m.x) === currentRegion;
  const d = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
  if (v.done && !wasDone) {
    env.removeDyn(m.id);
    env.addDyn(structColliders({ id: m.id, kind: m.k, team: m.team, x: m.x, y: m.y, gmin: m.gm, z: m.z, ry: m.ry }));
    if (near && d < 40) {
      SFX.hammerKnock(Math.max(0, 1 - d / 40));
      woodChips(new THREE.Vector3(m.x, m.y + 0.6, m.z), 8);
    }
    if (m.owner === me.id) bookToast(`Your ${STRUCTS[m.k].name.toLowerCase()} is built!`);
  }
  // struck: splinters fly from where it was hit
  if (hpWas != null && m.hp < hpWas - 0.5 && near) {
    const at = m.hx != null ? new THREE.Vector3(m.hx, m.hy, m.hz) : new THREE.Vector3(m.x, m.y + 0.7, m.z);
    woodChips(at, 5);
    SFX.woodHit(Math.max(0, 1 - d / 40) * 0.8);
  }
}
function removeStruct(id, smashed) {
  const v = structViews.remove(id);
  env.removeDyn(id);
  if (!v || !smashed || currentRegion !== 'field') return;
  const at = new THREE.Vector3(v.x, v.y + 0.5, v.z);
  const d = at.distanceTo(camera.position);
  SFX.structCollapse(Math.max(0, 1 - d / 50));
  for (let i = 0; i < 4; i++) woodChips(_v.set(v.x + (Math.random() - 0.5) * 2, v.y + 0.3 + Math.random() * 0.8, v.z + (Math.random() - 0.5) * 2).clone(), 6, 1.6);
  for (let i = 0; i < 6; i++) spawnParticle({ sprite: true, pos: at, color: 0x8a7350, opacity: 0.55, size: 0.9, life: 1.6, grow: 1, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2) });
}
const muzzleLight = new THREE.PointLight(0xffb060, 0, 18, 1.6);
scene.add(muzzleLight);
const bloodMat = new THREE.MeshLambertMaterial({ color: 0x8a0a14 });
const bloodMat2 = new THREE.MeshLambertMaterial({ color: 0xb3121f });
const dropGeo = new THREE.SphereGeometry(0.03, 6, 4);
// canister's balls: a faint streak to where each one stopped, and dust where it struck the earth or a wall
const canMat = new THREE.LineBasicMaterial({ color: 0xd8d0c0, transparent: true, opacity: 0.55, depthWrite: false });
function canisterFx(o, pts) {
  const verts = [];
  for (const q of pts) {
    if (!Array.isArray(q)) continue;
    const end = new THREE.Vector3(+q[0] || 0, +q[1] || 0, +q[2] || 0);
    verts.push(o.x, o.y, o.z, end.x, end.y, end.z);
    if (!q[3]) impactPuff(end, 0.4);
  }
  if (!verts.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const mat = canMat.clone();
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  scene.add(lines);
  const t0 = performance.now();
  const fade = () => {
    const k = 1 - (performance.now() - t0) / 220;
    if (k <= 0) { scene.remove(lines); geo.dispose(); mat.dispose(); return; }
    mat.opacity = 0.55 * k;
    requestAnimationFrame(fade);
  };
  requestAnimationFrame(fade);
}
function impactPuff(at, k = 1) {
  for (let i = 0; i < Math.ceil(5 * k); i++)
    spawnParticle({
      sprite: true, pos: at.clone(), color: 0x8a7350, opacity: 0.6, size: 0.35 * (0.6 + k * 0.4), life: 1.2, grow: 0.8,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5),
    });
}
// a hotshot round: a streak of orange from the muzzle to wherever it struck, and sparks there
const tracers = [];
function hotTracer(from, to, color = 0xff9a3a, endSparks = true) {
  const g = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(line);
  tracers.push({ line, t: 0.18 });
  const n = Math.min(40, Math.ceil(from.distanceTo(to) / 3));
  for (let i = 1; i <= n; i++) {
    _v.copy(from).lerp(to, i / n);
    spawnParticle({ sprite: true, additive: true, pos: _v, color: color === 0xff9a3a ? 0xff7a2a : color, opacity: 0.55, size: 0.12, life: 0.25 + Math.random() * 0.15, vel: new THREE.Vector3(0, 0.3, 0) });
  }
  if (endSparks && color === 0xff9a3a) for (let i = 0; i < 8; i++) spawnParticle({ pos: to, mat: emberMat, geo: starGeo, size: 0.4, life: 0.5, gravity: 8, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4) });
}
function updateTracers(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i];
    tr.t -= dt;
    tr.line.material.opacity = Math.max(0, Math.min(1, tr.t / 0.18));
    if (tr.t <= 0) {
      scene.remove(tr.line);
      tr.line.geometry.dispose();
      tr.line.material.dispose();
      tracers.splice(i, 1);
    }
  }
}
// mult: a packed fusil's charge (a bigger cloud and flash)
function shotFx(muzzle, end, impact, mine, gun = MUSKET, mult = 1) {
  muzzleLight.position.copy(muzzle);
  const fx = GUN_FX[gun] || GUN_FX[MUSKET];
  muzzleLight.intensity = fx.light * Math.sqrt(mult);
  // black powder: a thick white cloud that lingers (a pistol makes a smaller puff, a blunderbuss a bank of it)
  const puffs = Math.round(fx.puffs * (mult > 1 ? 0.6 + mult * 0.4 : 1)), big = fx.big * (mult > 1 ? 0.8 + mult * 0.2 : 1);
  _fwd.copy(end).sub(muzzle).normalize();
  for (let i = 0; i < puffs; i++) {
    spawnParticle({
      sprite: true, pos: muzzle.clone().addScaledVector(_fwd, 0.2 + i * 0.25), color: i < 2 ? 0xfff0d8 : 0xe6e2da, opacity: mine ? 0.42 : 0.6,
      size: (0.5 + i * 0.12) * big, life: (3 + Math.random() * 2.5) * (fx.small ? 0.6 : 1), grow: 0.45,
      vel: new THREE.Vector3(_fwd.x * (2.5 - i * 0.2) + (Math.random() - 0.5) * 0.4, 0.25 + Math.random() * 0.3, _fwd.z * (2.5 - i * 0.2) + (Math.random() - 0.5) * 0.4),
    });
  }
  if (!mine) {
    // the flash itself is only drawn on the shooter's first-person rig; others get a burst of sparks
    for (let i = 0; i < 4; i++)
      spawnParticle({ sprite: true, pos: muzzle.clone(), color: 0xffc070, opacity: 0.95, size: 0.5, life: 0.08, vel: _fwd.clone().multiplyScalar(4) });
  }
  if (impact) impactPuff(end);
}
// gold sparks swirling up around a soldier (the officer's charge)
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd25a });
function chargeSparks(x, y, z, n = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.4;
    spawnParticle({
      pos: _v.set(x + Math.cos(a) * r, y + 0.2 + Math.random() * 1.4, z + Math.sin(a) * r), mat: sparkMat, geo: starGeo, size: 0.5 + Math.random() * 0.5,
      life: 0.5 + Math.random() * 0.4, gravity: -2, spin: 9, vel: new THREE.Vector3(Math.cos(a) * 0.6, 1 + Math.random(), Math.sin(a) * 0.6),
    });
  }
}
function bloodFx(pos, amount = 1) {
  for (let i = 0; i < 12 * amount; i++)
    spawnParticle({
      pos, mat: Math.random() < 0.5 ? bloodMat : bloodMat2, geo: dropGeo, size: 0.6 + Math.random() * 0.9, life: 0.7 + Math.random() * 0.4, gravity: 11,
      vel: new THREE.Vector3((Math.random() - 0.5) * 3.5, Math.random() * 2.5, (Math.random() - 0.5) * 3.5),
    });
  spawnParticle({ sprite: true, pos, color: 0x9a0a14, opacity: 0.55, size: 0.5, life: 0.5, grow: 1.8, vel: new THREE.Vector3(0, 0.2, 0) });
}
function killToast(m) {
  // at the courthouse the corrupted fall by the dozen: only my own kills, and the garrison's dead, are told
  if (G.siege && m.k !== me.id && m.v !== me.id && G.roster.get(m.v)?.z) return;
  const nm = (id) => {
    if (id === me.id) return { n: settings.name || 'You', t: me.team };
    const r = G.roster.get(id);
    return r ? { n: r.name, t: r.team } : { n: 'Someone', t: 0 };
  };
  const v = nm(m.v);
  const el = document.createElement('div');
  el.className = 'toast kill' + (m.k === me.id || m.v === me.id ? ' mine' : '');
  const b = (x) => `<b class="${x.t === 0 ? 'u' : 'c'}">${escapeHtml(x.n)}</b>`;
  const how = m.w === RAILS_W ? 'under the wheels' : WEAPONS[m.w] ? WEAPONS[m.w].key : 'bled out';
  if (m.k && m.k !== m.v) el.innerHTML = `${b(nm(m.k))}<span class="wpn">[${how}${m.h ? ' · head' : ''}]</span>${b(v)}`;
  else el.innerHTML = `${b(v)}<span class="wpn">[${how}]</span>`;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 6000);
  while ($('toasts').children.length > 6) $('toasts').firstChild.remove();
}

// ============================================================== networking handlers
net.on('welcome', (m) => {
  me.id = m.id;
  me.team = m.team;
  G.duel = !!m.duel;
  G.siege = m.siege || null;
  clearDrops();
  if (Array.isArray(m.drops)) for (const d of m.drops) addDrop(d);
  G.party = null; G.invite = null;
  renderDuel();
  setMap(m.map);
  G.votes = m.votes || null; G.myVote = '';
  G.phase = m.phase;
  G.phaseEnd = m.phaseEnd;
  G.matchStart = m.matchStart;
  if (m.results && m.phase === 'intermission') showResults(m.results);
  G.results = m.phase === 'intermission' ? m.results || null : null;
  myChar = new Character(me.team, settings.name, false);
  scene.add(myChar.root);
  me.cls = 0;
  me.charge = 0;
  spawnOfficers();
  spawnVendor();
  viewModel = new FirstPersonRig(me.team);
  viewModel.onEvent = (name) => { if (name !== 'done') SFX.reloadSfx(name, 1); };
  camera.add(viewModel.group);
  camera.add(fpFloat.group);
  camera.add(fpFloatInst.group);
  armGun();
  if (Array.isArray(m.traps)) for (const t of m.traps) addTrap(t);
  structViews.clear();
  env.clearDyn();
  cannonViews.attach(env);
  cannonViews.clearBalls();
  if (Array.isArray(m.structs)) for (const s of m.structs) upsertStruct(s);
  clearMines();
  if (Array.isArray(m.mines)) for (const q of m.mines) addMine(q);
  // the newest spells already about: bodies, gardens, dark clouds, and cover burning or burned down
  clearNewSpells();
  if (Array.isArray(m.corpses)) for (const c of m.corpses) addCorpse(c, true);
  if (Array.isArray(m.gardens)) for (const g of m.gardens) addGarden(g);
  if (Array.isArray(m.clouds)) for (const c of m.clouds) addCloud(c);
  if (Array.isArray(m.burned)) for (const g of m.burned) if (!isConvoyGroup(g | 0)) coverBurnt(g | 0, true);
  applyConvoy(m.cv | 0);
  if (Array.isArray(m.pmortars)) for (const a of m.pmortars) pmUpsert(a);
  if (Array.isArray(m.burning)) {
    const bt = new Map(Array.isArray(m.burnT) ? m.burnT.filter(Array.isArray).map((e) => [e[0] | 0, e]) : []);
    for (const g of m.burning) { const e = bt.get(g | 0); coverBurn(g | 0, Array.isArray(m.fires) && m.fires.includes(g), e ? +e[1] || 0 : 0, e ? +e[2] || 0 : 0); }
  }
  const badge = $('teamBadge');
  badge.textContent = me.team === 0 ? '★ UNION · Arcane Corps' : '☠ CONFEDERACY · Shadow Brigade';
  badge.className = me.team === 0 ? 'u' : 'c';
  toast(G.siege ? `You hold the Appomattox courthouse for the Union. The dead are coming: beat ${CORRUPT.waves} waves of them.`
    : G.duel ? `A duel! You fight for the ${TEAMS[me.team].name}. No bots: just you and your rivals.` : `You enlisted with the ${TEAMS[me.team].name}!`);
});
net.on('roster', (m) => {
  const seen = new Set();
  for (const r of m.list) {
    if (r.id === me.id && (r.c | 0) !== me.cls) applyClass(r.c | 0);
    if (r.id === me.id) armGun();
    const prev = G.roster.get(r.id);
    if (!prev && G.roster.size && r.id !== me.id && !r.bot) toast(G.siege ? `${r.name} came to hold the courthouse` : `${r.name} joined the ${TEAMS[r.team].name}`);
    G.roster.set(r.id, r);
    seen.add(r.id);
    if (r.id !== me.id && !G.others.has(r.id) && r.z) {
      // one of the corrupted (just risen, he climbs out of the earth)
      const char = takeCorrupt();
      const rose = G.rising.get(r.id);
      if (rose && performance.now() - rose < 1200) char.rise(1.4 - (performance.now() - rose) / 1000);
      G.rising.delete(r.id);
      G.others.set(r.id, { char, last: null, team: 1, dead: false, dripT: 0, cls: 0, z: true, gun: undefined, blade: undefined, pick: -1, item: -1 });
    }
    if (r.id !== me.id && !G.others.has(r.id)) {
      const char = new Character(r.team, r.name + (r.bot ? '' : ''), true);
      scene.add(char.root);
      char.root.visible = false;
      char.onReloadEvent = (name) => {
        const d = char.root.position.distanceTo(camera.position);
        if (d < 20 && char.root.visible) SFX.reloadSfx(name, (1 - d / 20) * 0.5);
      };
      G.others.set(r.id, { char, last: null, team: r.team, dead: false, dripT: 0, cls: -1 });
    }
    const o = G.others.get(r.id);
    if (o && o.z) continue;
    // the item in his Other slot (siege armour shows on him; a standard, a spyglass... in his hands when taken up)
    if (o) { o.item = r.it ?? -1; o.char.setItem(WEAPONS[o.item] && WEAPONS[o.item].item ? WEAPONS[o.item].key : ''); }
    if (o && (o.cls !== (r.c | 0) || o.gun !== r.g || o.blade !== r.b || o.pick !== r.s1)) {
      o.cls = r.c | 0;
      o.gun = r.g;
      o.blade = r.b;
      o.pick = r.s1;
      o.char.setClass(o.cls, WEAPONS[r.g] ? r.g : undefined, r.b, r.s1 ?? -1);
    }
  }
  for (const [id, o] of G.others) {
    if (!seen.has(id)) {
      if (o.z) releaseCorrupt(o.char);
      else { scene.remove(o.char.root); o.char.dispose(); }
      G.others.delete(id);
    }
  }
  for (const id of [...G.roster.keys()]) if (!seen.has(id)) G.roster.delete(id);
  if (!$('scoreboard').classList.contains('hidden')) showScoreboard(true);
});
net.on('s', (m) => {
  const map = new Map();
  for (const e of m.p) map.set(e[0], e);
  G.snaps.push({ n: m.n, p: map });
  if (G.snaps.length > 40) G.snaps.shift();
  G.phase = m.ph;
  G.phaseEnd = m.pe;
  G.matchStart = m.ms;
  G.scores = m.sc;
  cannonViews.onSnap(m.cn);
  boatViews.onSnap(m.bt);
  pmSnap(m.pm);
  G.golems = Array.isArray(m.gm) ? m.gm : [];
  for (const o of m.o) {
    const p = props.get(o[0]);
    if (!p) continue;
    p.px = p.x; p.py = p.y; p.pz = p.z;
    p.x = o[1]; p.y = o[2]; p.z = o[3];
    p.holder = o[4];
    p.broken = !!o[5];
    p.full = !!o[6];
    p.recv = performance.now();
  }
});
net.on('cls', (m) => applyClass(m.c | 0));
net.on('purse', (m) => {
  purse.n = m.n | 0;
  if (m.w != null) purse.w = m.w | 0;
  if (m.fz != null) purse.fz = m.fz ? 1 : 0;
  purse.owned = Array.isArray(m.owned) ? m.owned : [];
  if (Array.isArray(m.loadout)) purse.loadout = m.loadout;
  if (Array.isArray(m.blades)) purse.blades = m.blades;
  if (Array.isArray(m.items)) purse.items = m.items;
  savePurse();
  updatePurseHud();
  if (m.gain) {
    SFX.coins(0.7);
    toast(`+${m.gain}¢ for ${m.why}`);
  }
  // the class a piece went to (a gun names its own; a blade fits several)
  const clsOf = (g) => (WEAPONS[g] && WEAPONS[g].cls != null ? WEAPONS[g].cls : m.c | 0);
  if (m.bought != null && WEAPONS[m.bought]) {
    SFX.coins(1);
    const W = WEAPONS[m.bought], c = clsOf(m.bought);
    toast(`Bought the ${W.name}! ${!m.held ? 'It\'s yours: equip it from the loadout (Esc).' : c === me.cls ? 'It\'s in your hands.' : `Your ${CLASSES[c].name} loadout now carries it.`}`);
  } else if (m.equipped != null && WEAPONS[m.equipped]) {
    SFX.uiClick();
    toast(m.equipped === ITEM_W ? `${CLASSES[m.c | 0].name} loadout: nothing in the Other slot.` : `${CLASSES[clsOf(m.equipped)].name} loadout: ${WEAPONS[m.equipped].name}.`);
  } else if (m.deny != null) {
    SFX.dryClick();
    toast(m.why === 'field' ? `You can't change the ${CLASSES[clsOf(m.deny)].name} kit in your hands in the middle of a battle. Change it at the station or in the saloon.` : 'You can\'t carry that.');
  } else if (m.short != null) toast('Not enough nickels for that.');
  armGun();
  if (shopOpen) renderShop();
  if (loadoutOpen) renderLoadout();
});
net.on('phase', (m) => {
  G.phase = m.phase;
  G.phaseEnd = m.phaseEnd;
  G.matchStart = m.matchStart;
  if (m.map) setMap(m.map);
  applyConvoy(m.cv | 0);
  if (m.phase === 'intermission' && m.results) showResults(m.results);
  G.results = m.phase === 'intermission' ? m.results || null : null;
  if (m.n) { G.votes = m.n; G.myVote = ''; }
  if (m.phase === 'match') {
    G.myVote = '';
    const where = G.map === 'town' ? 'in the streets of Fredericksburg' : G.map === 'naval' ? 'on the water at Hampton Roads' : G.map === 'fort' ? 'at Fort Sumter' : G.map === 'march' ? 'on the March, at the river' : G.map === 'convoy' ? 'aboard the Convoy' : 'at Gettysburg';
    const kind = rideOf(G.map, me.team);
    const ride = kind === 'steam' ? 'Get to the steamer!' : kind === 'golem' ? 'Get to the golems!' : 'Get to the train!';
    toast(G.duel ? `The duel begins ${where}! ${ride}` : `The battle begins ${where}! ${ride}`);
  }
  renderVote();
});
net.on('votes', (m) => {
  G.votes = m.n || null;
  renderVote();
});
net.on('tp', (m) => {
  closeShop();
  me.mount = 0;
  me.boat = 0; boatViews.local = null; me.swimT = 0; me.soggyUntil = 0;
  me.x = m.x; me.y = m.y; me.z = m.z; me.yaw = m.yaw; me.pitch = 0;
  me.vy = 0; me.sit = null; me.piano = false; me.dance = false; me.rider = 0; me.ads = false; me.swing = null;
  // a fresh soldier: bayonet off, the doppel unplugged
  me.fix = me.plug = me.level = false;
  if (viewModel) { viewModel.setPlug(false); armGun(); }
  // the server issues every (re)spawned soldier a loaded gun
  if (viewModel) { viewModel.loaded = true; viewModel.reloadT = -1; viewModel.spell = null; }
  me.buffUntil = 0;
  me.mana = myMana().max;
  me.manaT = performance.now();
  me.glyphs = [];
  me.drawing = false;
  if (myChar) myChar.spell = null;
  resetSoldier();
  me.bodyYaw = me.yaw;
  // a Warlock spawns with the sabre drawn
  if (me.weapon === MUSKET && myKit().slot1 === 'none') setWeapon(SABRE);
  // raised where I fell by a comrade's Revive
  if (m.revived) {
    me.dead = false;
    me.killer = '';
    hud.shownHp = REVIVE.hp;
    myChar?.setDead(false);
    toast(`${nameOf(m.revived)} raised you where you fell! Back into the fight.`);
    SFX.mendChime(1);
    healSparkles(me.x, me.y, me.z, 0xfff4c0, 24);
  }
});
// a fresh soldier: full flask, no spells waiting, not burning or hanging off anything
function resetSoldier() {
  me.powder = powderMax(me.cls, purse.items); me.tempoNext = me.hotNext = false; me.hotRounds = 0; me.dry = false;
  me.carts = PREPACK.carts; me.bolts = 0; me.bheat = me.bheatAt = me.bhLock = 0; me.breechN = 0; me.fan = null; me.gfly = 0;
  me.pack = 0; me.packing = false;
  me.stickUntil = 0; me.cling = 0; me.clingN = null; me.leap = null; me.mantle = null; me.floatAim = null; me.floatTarget = null;
  me.burn = 0; me.stampBy = 0; me.stamping = null; me.crouch = false; me.trapDipT = 0;
  me.floatNext = me.ricoNext = me.stallNext = false; me.ricoRounds = me.stallRounds = 0; me.floatReload = null; me.grenade = null;
  me.plan = null; me.inspired = false;
  me.carrySwab = me.carryShot = false; me.workPredT = 0;
  me.slowUntil = me.stunUntil = 0;
  me.charm = ''; me.rageUntil = me.wingsUntil = me.tonicUntil = 0; me.tonic = false; me.offer = null; me.flying = false;
  me.whiskey = false; me.numbUntil = 0; me.premium = 0; me.premRounds = 0; me.hideUntil = 0; me.bloodManaUntil = 0; me.dualUntil = 0;
  me.hollowNext = false; me.hollowRounds = 0;
  me.tripod = null; me.mortarCook = 0; me.bugleUntil = 0; me.bugleUpT = 0; me.drummed = me.horned = false; me.floatInstUntil = 0;
  if (me.gat) { me.gat.on = false; me.gat.spin = 0; me.gat.snd?.stop(0.2); me.gat.snd = null; }
  me.glassing = false; me.bandUntil = 0; me.maltUntil = me.crashUntil = 0; me.markUntil = 0; me.flagHp = STANDARD.hp;
  me.cflyUntil = me.standUntil = me.cfireUntil = 0; me.braced = false; me.heatUntil = 0;
  if (me.stock) { me.stock = false; viewModel?.setStock(false); myChar?.setStock(false); }
  me.box = [AMMOBOX.round, AMMOBOX.can, AMMOBOX.caseShot];
  if (me.pmMan) leaveMortar();
  if (viewModel) viewModel.drinkItem = '';
  if (me.tend || me.tendBy) setTend(0, 0, '');
  if (me.manning) stopManning();
  stopFife();
  if (viewModel) { viewModel.action = null; viewModel.flourish = null; viewModel.tempo = false; viewModel.grenade = null; }
}
net.on('unbrace', () => { if (me.braced) { me.braced = false; me.crouch = false; me.level = false; } });
net.on('pack', (m) => {
  if (!me.packing) me.pack = Math.max(0, Math.min(1, +m.l || 0));
});
net.on('noManaReload', (m) => {
  SFX.noMana();
  if (performance.now() > me.holdFireToastT) { me.holdFireToastT = performance.now() + 2500; toast(`Not enough mana to load the Prototype (it needs ${+m.need || 30}).`); }
});
net.on('mana', (m) => {
  me.mana = Math.max(0, Math.min(myMana().max, +m.m || 0));
  me.manaT = performance.now();
});
net.on('v', (m) => {
  me.hp = m.hp;
  me.bleed = m.bl;
  me.respawnAt = m.ra;
  // powder and readied spells (my own prediction wins for a moment after I change them)
  if (m.pw != null && m.pw > me.powder + 15 && !m.dead && !me.dead && regionOf(me.x) === 'station') toast('Powder flask topped up from the station magazine.');
  // the newer spells: Anger, wings and a tonic's resistance (server times, turned into mine), a tonic to drink,
  // and who is tending whom
  const toLocal = (t) => (t ? performance.now() + (t - net.serverNow()) : 0);
  me.srv = {
    pw: m.pw ?? me.powder, tn: !!m.tn, hn: !!m.hn, fn: !!m.fn, rn: !!m.rn, sn: !!m.sn, gk: m.gk | 0, ck: m.ck || '',
    rg: toLocal(m.rg || 0), wg: toLocal(m.wg || 0),
  };
  syncFromServer();
  me.tonicUntil = toLocal(m.tu || 0);
  if (performance.now() > (me.tonicPredT || 0)) me.tonic = !!m.to;
  setTend(m.td | 0, m.tb | 0, m.tk || '');
  if (m.hr != null) me.hotRounds = m.hr | 0;
  if (m.rr != null) me.ricoRounds = m.rr | 0;
  // the newest spells
  if (performance.now() > (me.tonicPredT || 0)) me.whiskey = !!m.wh;
  const nu = toLocal(m.nu || 0);
  if (nu && !numb() && !me.dead) { toast(`The whiskey takes hold: you feel nothing for ${WHISKEY.dur} seconds, and your legs are quick. It will all land when it wears off.`); SFX.gulp(0.5); }
  me.numbUntil = nu;
  me.premium = +m.pm || 0;
  me.premRounds = m.pn | 0;
  if (performance.now() > me.syncHoldT) {
    me.hideUntil = toLocal(m.hd || 0);
    me.bloodManaUntil = toLocal(m.bm || 0);
    me.dualUntil = toLocal(m.du || 0);
    me.hollowNext = !!m.hn2;
  }
  me.hollowRounds = m.hr2 | 0;
  if (!!m.cl !== me.inCloud) { me.inCloud = !!m.cl; if (me.inCloud && !me.dead) toast('Inside the dark cloud: nobody can see you, and you can hardly see a thing.'); }
  // the fusil's charge, as the server has it (unless I am pouring right now)
  if (m.pk != null && !me.packing && performance.now() > me.syncHoldT) me.pack = +m.pk || 0;
  if (m.sr != null) me.stallRounds = m.sr | 0;
  // the server turned the floating reload down (it had no powder, say): the gun never left
  if (m.fr != null && !m.fr && me.floatReload && me.floatReload.t > 1 && me.floatReload.t < me.floatReload.dur - 0.8) me.floatReload = null;
  me.stampBy = m.sb | 0;
  me.inspired = !!m.ins;
  // the newest pieces: a drum or a French horn within earshot, a bugle's call ringing, the tripod, a mortar's fuse
  if (!!m.dr !== me.drummed && m.dr && !me.dead) toast(`A drum beats nearby: your blade swings ${Math.round((DRUM.rate - 1) * 100)}% faster.`);
  if (!!m.ho !== me.horned && m.ho && !me.dead) toast(`A French horn plays nearby: you hit ${Math.round((HORN.damage - 1) * 100)}% harder and your mana returns faster.`);
  if (!!m.ho !== me.horned) { me.mana = manaNow(); me.manaT = performance.now(); }
  me.drummed = !!m.dr;
  me.horned = !!m.ho;
  // the rounds the server counts in my gun (the Magicpiercer's hopper is put right by it between bursts)
  if (m.am != null) me.srvAmmo = m.am | 0;
  // the Other slot: what is left of it this life, a swig working, bandaging, malt and its crash, the spyglass, marked,
  // my standard's flag, a comrade's standard near me, and the most blood I hold
  if (performance.now() > me.itemHoldT) me.itemUses = m.iu | 0;
  const water = !!m.wa, rally = +m.ry || 0;
  if (water !== me.water || rally !== me.rally) { me.mana = manaNow(); me.manaT = performance.now(); }
  if (rally > 0 && me.rally <= 0 && !me.dead) toast('Your side\'s standard flies nearby: you move faster and your mana comes back quicker.');
  me.water = water;
  me.waterUntil = toLocal(m.wa || 0);
  me.rally = rally;
  me.bandUntil = toLocal(m.ba || 0);
  const wasHigh = high();
  me.maltUntil = toLocal(m.mu || 0);
  me.crashUntil = toLocal(m.cu || 0);
  if (wasHigh && !high() && crashing()) toast(`The malt wears off… you crash. Slow legs and sluggish mana for ${MALT.crash} seconds.`);
  me.glassAt = toLocal(m.ga || 0);
  const mk = toLocal(m.mk || 0);
  if (!mk && me.markUntil > performance.now() && !me.dead) toast('You are no longer marked.');
  me.markUntil = mk;
  me.flagHp = m.fh ?? STANDARD.hp;
  me.hpMax = m.hm || MAX_BLOOD;
  // the officer's update: the stock, the variants of Charge, braced
  if (performance.now() > (me.stockHoldT || 0) && !!m.sk !== me.stock) {
    me.mana = manaNow(); me.manaT = performance.now();
    me.stock = !!m.sk;
    if (viewModel) viewModel.setStock(me.stock);
    myChar?.setStock(me.stock);
  }
  me.buffUntil = toLocal(m.bf || 0);
  me.cflyUntil = toLocal(m.cf || 0);
  me.standUntil = toLocal(m.cs2 || 0);
  me.cfireUntil = toLocal(m.ci || 0);
  if (!m.br && me.braced && performance.now() > (me.braceHoldT || 0)) { me.braced = false; me.crouch = false; me.level = false; }
  // the artilleryman's ammo box and portable mortar
  if (performance.now() > me.itemHoldT && Array.isArray(m.bx)) me.box = m.bx.map((v) => v | 0);
  if (!m.ht && me.heatUntil > performance.now() + 300 && performance.now() > me.itemHoldT) me.heatUntil = 0;
  me.pmShells = m.pms ?? PMORTAR.shells;
  if (performance.now() > me.itemHoldT) me.pmId = m.pmi | 0;
  // prepackaged cartridges, the breech revolver's reloads and heat, crossbow bolts in me, my golem in the air
  if (performance.now() > me.syncHoldT) {
    if (m.ct != null) me.carts = m.ct | 0;
    if (m.brn != null) me.breechN = m.brn | 0;
  }
  if (m.bha != null) {
    const lockL = toLocal(m.bhl || 0);
    // (the server's heat, unless my own shot since is fresher)
    if (lockL > performance.now() || (m.bha && toLocal(m.bha) >= me.bheatAt - 400) || !m.bha) { me.bheat = m.bh || 0; me.bheatAt = m.bha ? toLocal(m.bha) : 0; me.bhLock = lockL; }
  }
  if (m.bo != null && (m.bo | 0) !== me.bolts) {
    const was = me.bolts;
    me.mana = manaNow(); me.manaT = performance.now();
    me.bolts = m.bo | 0;
    if (me.bolts > was) toast(`A crossbow bolt is stuck in you (${me.bolts}): your mana is sapped${me.bolts >= 2 ? ' further' : ''}. A Warlock's healing draws it out.`);
    me.mana = Math.min(me.mana, myMana().max);
  }
  if (m.gf != null && !(m.gf | 0) && me.gfly && performance.now() > (me.gflyHoldT || 0)) me.gfly = 0;
  if (!m.pmm && me.pmMan && performance.now() > me.pmReady - PMORTAR.cd * 1000 + 600) { me.pmMan = 0; pmAim.visible = false; }
  // malt's high and its crash change how fast the mana comes back
  const ms = maltState();
  // (the server sends the banked mana as the rate changes)
  me.maltSt = ms;
  if (performance.now() > me.syncHoldT) {
    me.bugleUntil = toLocal(m.bu || 0);
    if (!m.mc && me.mortarCook) me.mortarCook = 0;
  }
  // the server packed the tripod away (I died, or switched): so it is
  if (!m.tp && me.tripod && me.tripod.up && me.tripod.t > 1.5) me.tripod = null;
  // the swab and the ball I carry: the server's word, unless I just picked one up or put one down
  if (performance.now() > me.kitHoldT) {
    me.carrySwab = !!m.cs;
    me.carryShot = m.cb | 0;
    if ((me.weapon === SWAB_W && !me.carrySwab) || (me.weapon === SHOT_W && !me.carryShot)) setWeapon(myKit().slot1 === 'swab' ? MUSKET : SABRE);
  }
  if (m.bk != null && (m.bk | 0) !== me.burn && !m.dead) setBurn(m.bk | 0);
  if (m.ch != null) {
    if (m.ch >= CHARGE.max && me.charge < CHARGE.max && CLASSES[me.cls].charge) {
      toast('CHARGE READY: draw your sabre (2) and press Q!');
      SFX.hitTick(true, true);
    }
    if (m.ch >= BUGLE.max && me.charge < BUGLE.max && myInst() === BUGLE_W) {
      toast('BUGLE READY: take it up (1) and click to sound the call!');
      SFX.hitTick(true, true);
    }
    me.charge = m.ch;
  }
  if (m.dead && !me.dead) {
    me.buffUntil = 0;
    me.dead = true;
    resetSoldier();
    me.sit = null; me.dance = false; me.piano = false; me.ads = false; me.swing = null;
    me.glyphs = []; me.drawing = false;
    if (viewModel) viewModel.spell = null;
    if (!me.killer) me.killer = 'You bled out.';
    myChar?.setDead(true);
    SFX.bodyFall(1);
  } else if (!m.dead && me.dead) {
    me.dead = false;
    me.killer = '';
    hud.shownHp = me.hpMax;
    if (viewModel) { viewModel.loaded = true; viewModel.reloadT = -1; }
    myChar?.setDead(false);
  }
});
// the server's word on powder and readied spells wins, except for a moment after I predicted a change
function syncFromServer() {
  if (!me.srv || performance.now() < me.syncHoldT) return;
  me.powder = me.srv.pw;
  me.tempoNext = me.srv.tn;
  me.hotNext = me.srv.hn;
  me.floatNext = me.srv.fn;
  me.ricoNext = me.srv.rn;
  me.stallNext = me.srv.sn;
  // the grenade in hand, as the server sees it; whatever else the newer spells put there
  if (!me.srv.gk && me.grenade) dropMyGrenade();
  me.charm = me.srv.ck;
  me.rageUntil = me.srv.rg;
  me.wingsUntil = me.srv.wg;
  if (me.powder >= powderMax(me.cls, purse.items) - 0.01) me.dry = false;
  if (prepacked() && me.carts > 0) me.dry = false;
}
// fire on me: a little (wipe it off) or a lot (down on my back)
function setBurn(b) {
  const was = me.burn;
  me.burn = b;
  // a cooking grenade is dropped as the flames take you; going down drops even an unlit one
  if (me.grenade && b && (me.grenade.cookAt || b === 2)) {
    if (me.grenade.cookAt) toast('You dropped the cooking grenade!');
    dropMyGrenade();
  }
  if (b === 1 && was === 0) {
    viewModel.startAction('wipe', FIRE.wipe);
    SFX.catchFire(1, false);
    SFX.wipe(1);
    me.ads = false;
    me.drawing = false;
    shake = Math.max(shake, 0.15);
  } else if (b === 2) {
    // knocked flat: everything in hand is dropped
    me.ads = false; me.drawing = false; me.crouch = false; me.cling = 0; me.clingN = null; me.leap = null; me.floatAim = null; me.stamping = null;
    viewModel.cancelReload();
    viewModel.spell = null;
    viewModel.action = null;
    myChar.spell = null;
    SFX.catchFire(1, true);
    shake = Math.max(shake, 0.35);
  } else if (b === 0) {
    viewModel.action = null;
  }
}
net.on('dry', (m) => {
  SFX.dryFlask();
  me.dry = true;
  if (m.why === 'ignis') bookToast('Not enough powder in your flask for Ignis.');
  if (m.why === 'grenade') { bookToast('Not enough powder in your flask for the grenade.'); dropMyGrenade(); }
});
net.on('hurt', (m) => {
  // numb with whiskey: the blow is stored up, not felt
  if (m.numb) { SFX.fleshHit(0.4, false); return; }
  const ayaw = Math.atan2(-(m.ax - me.x), -(m.az - me.z));
  hud.hurt((yaw) => yaw - ayaw, m.amt);
  SFX.hurt(Math.min(1, 0.5 + m.amt / 30));
  shake = Math.max(shake, 0.2 + m.amt / 80);
});
// hamstrung by a heavy sabre's side cut, or stunned by a knife's hilt
net.on('afflict', (m) => {
  const until = performance.now() + (+m.s || 0) * 1000;
  if (m.k === 'stun') {
    me.stunUntil = Math.max(me.stunUntil, until);
    me.swing = null;
    shake = Math.max(shake, 0.35);
    SFX.bonk(1);
    toast('Stunned!');
  } else {
    me.slowUntil = Math.max(me.slowUntil, until);
    toast('Hamstrung! You can barely run.');
  }
});
// an enemy marked me through his spyglass
net.on('spotted', (m) => {
  toast(`${nameOf(m.by, 'An enemy officer')} spotted you through a spyglass! For ${m.s || SPYGLASS.mark} seconds his side sees you through walls, and you take 50% more damage.`);
  SFX.hitTick(true, true);
  shake = Math.max(shake, 0.15);
});
net.on('hitm', (m) => {
  hud.hitmarker(!!m.h, !!m.k);
  SFX.hitTick(!!m.h, !!m.k);
});
net.on('kill', (m) => {
  killToast(m);
  if (m.v === me.id) {
    const r = G.roster.get(m.k);
    const name = r ? r.name : 'the enemy';
    const Wk = WEAPONS[m.w];
    me.killer = m.w === RAILS_W ? (m.k && m.k !== me.id ? `Knocked off the train by ${name}, and under the wheels` : 'You fell off the train, under the wheels.')
      : m.w === MUSKET ? `Shot by ${name}${m.h ? ' — clean through the head' : ''}`
      : m.w === SABRE ? `Cut down by ${name}'s sabre${m.h ? ' — a blow to the head' : ''}`
      : m.w === AXE ? `Felled by ${name}'s axe${m.h ? ' — split clean through the skull' : ''}`
      : m.w === HAND_AXE ? `Hacked down by ${name}'s hand axe${m.h ? ' — buried in the skull' : ''}`
      : m.w === PIKE ? `Run through by ${name}'s pike${m.h ? ' — through the head' : ''}`
      : m.w === BAYONET || m.w === PLUG_BAYONET ? `Bayoneted by ${name}${m.h ? ' — through the throat' : ''}`
      : m.w === RIFLE_BAYONET ? `Run through by ${name}'s sword bayonet${m.h ? ' — through the throat' : ''}`
      : m.w === SWORD_BAYONET ? `Cut down by ${name}'s sword bayonet${m.h ? ' — a blow to the head' : ''}`
      : WEAPONS[m.w]?.barrel ? `Shot by ${name}'s doppel${m.h ? ' — clean through the head' : ''}`
      : m.w === AXE_GUN_AXE ? `Felled by the axe on ${name}'s axe gun${m.h ? ' — split clean through the skull' : ''}`
      : m.w === MORTAR_W ? (m.k === me.id ? 'Your own mortar shell burst in your hands. Fire it sooner!' : `Blown apart by ${name}'s hand mortar`)
      : m.w === VOLLEY ? `Riddled by ${name}'s volley gun${m.h ? ' — full in the face' : ''}`
      : m.w === SCALPEL ? `Carved up by ${name}'s surgical knife${m.h ? ' — across the throat' : ''}`
      : m.w === BOARD_PIKE ? `Skewered on ${name}'s boarding pike${m.h ? ' — through the head' : ''}`
      : m.w === PICKAXE ? `Picked apart by ${name}'s pickaxe${m.h ? ' — through the skull' : ''}`
      : m.w === SPADE ? `Brained with ${name}'s spade${m.h ? ' — flat across the head' : ''}`
      : m.w === FORGEHAMMER ? `Flattened by ${name}'s forgehammer${m.h ? ' — the skull stove in' : ''}`
      : m.w === INFERNAL_I ? `Blown sky-high by ${name}'s infernal` 
      : m.w === HEAVY_SABRE ? `Cut down by ${name}'s heavy sabre${m.h ? ' — a blow to the head' : ''}`
      : m.w === BOARD_AXE ? `Hacked down by ${name}'s boarding axe${m.h ? ' — split the skull' : ''}`
      : m.w === KNIFE ? `Knifed by ${name}${m.h ? ' — in the neck' : ''}`
      : m.w === FUSIL_BURST ? (m.k === me.id ? 'Your own fusil blew up in your hands. Pack it lighter!' : `Caught in the blast of ${name}'s bursting fusil`)
      : m.w === STAKES_W ? `Impaled on ${name}'s stakes`
      : m.w === RIFLE ? `Picked off by ${name}'s rifle${m.h ? ' — a marksman\'s shot to the head' : ''}`
      : m.w === IGNIS ? `Burned by ${name}'s Ignis fireball${m.h ? ' — full in the face' : ''}`
      : m.w === TAR_I ? `Burned by ${name}'s tar bottle`
      : m.w === GRENADE_W ? (m.k === me.id ? 'Your own grenade went off in your hand. Throw it sooner!' : `Blown apart by ${name}'s fire grenade`)
      : m.w === CLAW_W ? 'Torn apart by the corrupted'
      : m.w === POLEAXE ? `Cleaved by ${name}'s poleaxe${m.h ? ' — through the helm' : ''}`
      : m.w === KNIGHT_SWORD ? `Cut down by ${name}'s knight's sword${m.h ? ' — a blow to the head' : ''}`
      : m.w === MACE ? `Battered to death by ${name}'s mace${m.h ? ' — the skull crushed' : ''}`
      : m.w === MAGICPIERCER ? `Shredded by ${name}'s Magicpiercer${m.h ? ' — a storm of rounds to the head' : ''}`
      : m.w === SHIELD_BASH_W ? `Battered down by ${name}'s shield`
      : m.w === CANNON_W ? `Torn in two by ${name}'s cannonball`
      : m.w === CANISTER_W ? `Cut down by ${name}'s canister shot${m.h ? ' — full in the face' : ''}`
      : m.w === LIGHTNING_W ? `Struck down by ${name}'s lightning${m.h ? ' — right between the eyes' : ''}`
      : m.w === DAGGER_W ? `Drained dry by ${name}'s blood dagger`
      : m.w === NUMB_W ? `The whiskey wore off, and it all caught up with you at once${m.k && m.k !== me.id ? ` (last blow: ${name})` : ''}`
      : m.w === FLAMES ? (m.k && m.k !== me.id ? `Burned alive by ${name}'s fire. Nobody stamped it out.` : 'You burned to death.')
      : Wk && Wk.pellets ? `Blasted by ${name}'s ${Wk.name.toLowerCase()}${m.h ? ' — full in the face' : ''}`
      : Wk ? `Shot by ${name}'s ${Wk.name.toLowerCase()}${m.h ? ' — through the head' : ''}`
      : m.k && m.k !== me.id ? `You bled out from ${name}'s wounds.` : 'You bled out.';
  } else {
    const o = G.others.get(m.v);
    if (o) {
      SFX.bodyFall(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 30));
    }
  }
});
net.on('note', (m) => {
  const o = G.others.get(m.id);
  if (!o) return;
  const d = o.char.root.position.distanceTo(camera.position);
  SFX.pianoNote(m.n, Math.max(0, 1 - d / 30));
  o.pianoT = 0.3;
});
net.on('fx', (m) => {
  if (fallenFx(m)) return;
  const pos = new THREE.Vector3(m.x, m.y, m.z);
  const vol = Math.max(0, 1 - pos.distanceTo(camera.position) / 35);
  if (m.k === 'smash') {
    SFX.smash(vol);
    for (let i = 0; i < 14; i++)
      spawnParticle({ pos, vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), life: 0.9, gravity: 12, mat: shardMat, spin: 10 });
  } else if (m.k === 'shot') {
    const o = G.others.get(m.id);
    const end = new THREE.Vector3(m.ex, m.ey, m.ez);
    const muzzle = new THREE.Vector3(m.x, m.y, m.z);
    if (o && o.char.root.visible) {
      o.char.fire();
      o.char.root.updateMatrixWorld(true);
      o.char.muzzleWorld(muzzle);
    }
    if (regionOf(m.x) === currentRegion) {
      const d = muzzle.distanceTo(camera.position);
      const pk = +m.pk || 1;
      SFX.gunShot(m.g | 0, Math.max(0.06, 1 - d / 320) * (m.st ? 0.7 : 1) * (pk > 1 ? 0.8 + pk * 0.25 : 1), d);
      shotFx(muzzle, end, !m.hit && !m.st, false, m.g | 0, pk);
      if (m.st) {
        // a stall round: it hangs in the air where it stopped
        addStall(`s${m.st}`, m.ex, m.ey, m.ez, m.g | 0, false, m.st);
        SFX.stallHang(Math.max(0, 1 - d / 30));
      } else if (m.rico) ricoStreak([muzzle, ...(m.pts || []).map((q) => new THREE.Vector3(q[0], q[1], q[2])), end], !!m.hot, false);
      else if (m.hot) hotTracer(muzzle, end);
    }
    if (m.g === MAGICPIERCER && regionOf(m.x) === currentRegion && Math.random() < 0.5) gatTracer(muzzle, end);
  } else if (m.k === 'spin') {
    // someone's Magicpiercer winding up, or running down
    const o = G.others.get(m.id);
    if (o) {
      o.gatOn = !!m.on;
      o.gatSnd?.stop(m.on ? 0.3 : GATLING.spinDown);
      o.gatSnd = null;
      if (m.on && o.char.root.visible) o.gatSnd = SFX.gatlingSpin(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 60));
    }
  } else if (m.k === 'shatter') {
    shatterFx(m);
  } else if (m.k === 'stallId') {
    // the server's id for a stall round I fired
    const st = stalls.get(`m${m.n}`) || addStall(`m${m.n}`, m.x, m.y, m.z, m.g | 0, true);
    st.sid = m.s;
  } else if (m.k === 'release') {
    // someone else's stall rounds let go
    const st = stallBySid(m.s);
    const o = new THREE.Vector3(m.x, m.y, m.z), end = new THREE.Vector3(m.ex, m.ey, m.ez);
    if (st) removeStall(st.key);
    if (regionOf(m.x) === currentRegion) {
      ricoStreak([o, ...(m.pts || []).map((q) => new THREE.Vector3(q[0], q[1], q[2])), end], !!m.hot, false);
      if (!m.hit) impactPuff(end);
      const d = o.distanceTo(camera.position);
      SFX.stallRelease(Math.max(0, 1 - d / 40));
      SFX.gunShot(m.g | 0, Math.max(0.05, 1 - d / 320) * 0.5, d);
    }
  } else if (m.k === 'stallEnd') {
    // it ran out of magic and dropped
    const st = stallBySid(m.s);
    if (st) {
      if (st.mine && G.phase === 'match' && !me.dead) bookToast('A stall round lost its magic and fell.');
      removeStall(st.key, true);
    }
  } else if (m.k === 'mcook') {
    // someone lit a hand mortar's fuse
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) SFX.fuse(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25));
  } else if (m.k === 'bugle') {
    // a musician's bugle call: everyone it reached hits twice as hard
    const d = pos.distanceTo(camera.position);
    if (regionOf(m.x) === currentRegion) SFX.bugle(Math.max(0.15, 1 - d / 120));
    const o = G.others.get(m.id);
    if (o) o.char.bugleT = 1.6;
    const ids = Array.isArray(m.ids) ? m.ids : [];
    if (ids.includes(me.id)) {
      me.bugleUntil = performance.now() + (+m.dur || BUGLE.dur) * 1000;
      toast(m.id === me.id ? `The call rings out! You and your comrades hit twice as hard for ${m.dur || BUGLE.dur} seconds.` : `${nameOf(m.id)}'s bugle sounds the charge: you hit twice as hard for ${m.dur || BUGLE.dur} seconds!`);
      shake = Math.max(shake, 0.15);
    }
    for (const id of ids) { const p = soldierPos(id); if (p) chargeSparks(p.x, p.y, p.z, 12); }
  } else if (m.k === 'cook') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) SFX.fuse(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25));
  } else if (m.k === 'gout') {
    if (m.id === me.id && me.grenade) {
      toast('The grenade\'s magic faded before you used it.');
      dropMyGrenade();
    }
  } else if (m.k === 'grenade') {
    const left = +m.left || 0;
    const mine = m.id === me.id;
    const b = mine && m.n ? grenades.get(`m${m.n}`) : null;
    if (b) {
      // match the server's grenade to my predicted one
      grenades.delete(b.key);
      b.key = `s${m.g}`;
      grenades.set(b.key, b);
    } else {
      if (mine && !m.sh && !m.tar && !m.pm) dropMyGrenade();
      const o = G.others.get(m.id);
      if (!mine && m.n && !m.sh && o && o.char.root.visible) {
        o.char.throwFlame();
        SFX.fireThrow(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 30));
      }
      if (regionOf(m.x) === currentRegion) {
        spawnGrenade(`s${m.g}`, m.x, m.y, m.z, m.vx, m.vy, m.vz, left, mine, !!m.sh, !!m.tar, !!m.pm);
        // someone else's hand mortar going off (a shell dropped at his feet makes no report)
        if (m.sh && m.n && !mine) {
          const at = new THREE.Vector3(m.x, m.y, m.z), d = at.distanceTo(camera.position);
          if (o && o.char.root.visible) o.char.fire();
          SFX.gunShot(MORTAR_W, Math.max(0.06, 1 - d / 320), d);
          shotFx(at, _v.set(m.x + m.vx * 0.15, m.y + m.vy * 0.15, m.z + m.vz * 0.15), false, false, MORTAR_W);
        }
      }
    }
    // my own shell dropped from the gun (put away, or I fell): the fuse is out of my hands
    if (mine && m.sh && !m.n) {
      me.mortarCook = 0;
      if (viewModel && WEAPONS[viewModel.gunId] && WEAPONS[viewModel.gunId].mortar) viewModel.ammo = 0;
    }
  } else if (m.k === 'fboom') {
    // a fusil packed full bursts apart
    if (m.id === me.id) {
      me.pack = 0;
      stopPack(false);
      if (viewModel) { viewModel.ammo = 0; viewModel.reloadT = -1; }
      shake = Math.max(shake, 0.9);
      toast('Your fusil BURST! Never pack it full.');
    } else {
      const o = G.others.get(m.id);
      if (o) o.char.fire();
    }
    if (regionOf(m.x) === currentRegion) {
      grenadeBurst(pos);
      backfireFx(pos, false);
      SFX.backfire(Math.max(0.1, 1 - pos.distanceTo(camera.position) / 60), pos.distanceTo(camera.position));
    }
  } else if (m.k === 'backfire') {
    // someone else's overpacked fusil blew back (my own was shown when it happened)
    if (m.id !== me.id && regionOf(m.x) === currentRegion) {
      const o = G.others.get(m.id);
      if (o && o.char.root.visible) o.char.fire();
      const d = pos.distanceTo(camera.position);
      SFX.backfire(Math.max(0.06, 1 - d / 120), d);
      backfireFx(pos, false);
    }
  } else if (m.k === 'gboom') {
    const b = m.g ? grenades.get(`s${m.g}`) : null;
    if (b) endGrenade(b);
    if (m.held && m.id === me.id) {
      if (m.sh) {
        // the shell burst in my own hand mortar
        me.mortarCook = 0;
        if (viewModel) viewModel.ammo = 0;
        toast('The shell burst in the gun! Fire it sooner.');
      } else {
        dropMyGrenade();
        viewModel.spell = null;
      }
    }
    if (regionOf(m.x) === currentRegion) { if (m.tar) tarBurst(pos); else { grenadeBurst(pos); if (m.pm) dirtBurst(pos, 1.6); if (m.inf) { grenadeBurst(pos); dirtBurst(pos, 2.4); SFX.cannonBoom(Math.max(0.2, 1 - pos.distanceTo(camera.position) / 80)); shake = Math.max(shake, Math.max(0, 0.6 - pos.distanceTo(camera.position) / 30)); } } }
  } else if (m.k === 'splash') {
    // a canteen's water thrown over a burning soldier
    if (regionOf(m.x) === currentRegion) splashFx(pos);
    if (m.v === me.id) toast(`${nameOf(m.id)} threw water over you: the fire's out!`);
    else if (m.id === me.id) toast(`You put out ${nameOf(m.v, 'your comrade')}.`);
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) { o.char.drinkItem = 'canteen'; o.char.startAction('drink', 0.35); }
  } else if (m.k === 'swig') {
    // someone drank from a canteen, or a bottle of malt
    const o = G.others.get(m.id);
    const key = WEAPONS[m.it] ? WEAPONS[m.it].key : '';
    if (o && o.char.root.visible) {
      o.char.drinkItem = key;
      o.char.startAction('drink', m.it === MALT_I ? MALT.drink : 0.9);
      SFX.gulp(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 20) * 0.6);
    }
    if (m.id === me.id && m.it === CANTEEN_I) toast(`Cool water: your mana comes back ${CANTEEN.mana}x as fast for ${CANTEEN.dur} seconds.`);
    if (m.id === me.id && m.it === MALT_I) { toast(`The malt hits! ${MALT.dur} seconds: quicker feet, quicker hands, and your mana floods back toward the next Charge. Then the crash.`); shake = Math.max(shake, 0.2); }
  } else if (m.k === 'bandage') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) o.char.startAction('bandage', +m.d || BANDAGES.dur);
    if (m.id === me.id) toast('The bleeding stops. Hold still while the bandage goes on…');
  } else if (m.k === 'mark') {
    // an enemy spotted through a spyglass
    if (m.id === me.id) { toast(`Marked ${nameOf(m.v, 'the enemy')}! Your side sees him through walls, and he takes 50% more damage, for ${m.s || SPYGLASS.mark} seconds.`); SFX.hitTick(true, false); }
    else if (G.others.get(m.id)?.team === me.team) toast(`${nameOf(m.id)} marked ${nameOf(m.v, 'an enemy')} with the spyglass.`);
  } else if (m.k === 'wind') {
    // someone's forgehammer wound up (or let go)
    const o = G.others.get(m.id);
    if (o) o.char.windAt = m.on ? performance.now() : 0;
  } else if (m.k === 'parry') {
    const o = G.others.get(m.id);
    if (o) o.char.parry = !!m.on;
  } else if (m.k === 'parried') {
    // a blade turned on a raised forgehammer: sparks, a clang, and the swordsman reels
    if (regionOf(m.x) === currentRegion) {
      for (let i = 0; i < 14; i++) spawnParticle({ sprite: true, pos: pos.clone(), color: 0xffd080, opacity: 1, size: 0.18, life: 0.35, gravity: 9, vel: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6) });
      SFX.clang(Math.max(0.2, 1 - pos.distanceTo(camera.position) / 30));
    }
    if (m.a === me.id) { toast(`${nameOf(m.id, 'The enemy')} parried your blow! You're stunned for ${FORGE.stun} seconds.`); shake = Math.max(shake, 0.25); if (me.swing) me.swing.hit = true; }
    if (m.id === me.id) { toast(`Parried! ${nameOf(m.a, 'Your attacker')} is stunned for ${FORGE.stun} seconds. Let him have it.`); shake = Math.max(shake, 0.12); }
  } else if (m.k === 'ghit') {
    // a round shot through a piece of the field's cover: it's battered (another will bring it down)
    if (currentRegion === 'field') coverHitFx(m.g | 0, pos, false);
  } else if (m.k === 'gsmash') {
    coverBurning.delete(m.g | 0);
    coverBurnt(m.g | 0, true);
    if (currentRegion === 'field') coverHitFx(m.g | 0, pos, true);
  } else if (m.k === 'mine') {
    addMine(m);
  } else if (m.k === 'mineEnd') {
    removeMine(m.id);
  } else if (m.k === 'iplant') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible && m.on) o.char.startAction('trap', INFERNAL.plant);
  } else if (m.k === 'slash') {
    const o = G.others.get(m.id);
    if (o) o.char.windAt = 0;
    if (o && o.char.root.visible) {
      o.char.setAlt(!!m.a);
      o.char.startSlash(m.d, slotOfBlade(m.w));
      const sv = Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25);
      bladeSwish(m.w, sv, m.d, !!m.a);
    }
  } else if (m.k === 'bash') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) {
      o.char.jab();
      SFX.swish(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25) * 0.5, false);
    }
  } else if (m.k === 'dig') {
    // a spade banking earth against a work
    const o = m.id === me.id ? null : G.others.get(m.id);
    if (o && o.char.root.visible) o.char.startSlash(2, MUSKET);
    const v = structViews.map.get(m.s);
    if (v && regionOf(v.x) === currentRegion) {
      const d = v.root.position.distanceTo(camera.position);
      SFX.thunk(Math.max(0, 1 - d / 30));
      for (let i = 0; i < 14; i++) {
        spawnParticle({ sprite: true, pos: _v.set(v.x + (Math.random() - 0.5) * 2.5, v.y + 0.3, v.z + (Math.random() - 0.5) * 1.5), color: 0x5a4228, opacity: 0.7, size: 0.5, life: 0.9, grow: 1.4,
          vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 2) });
      }
      if (m.id === me.id) toast('Earth banked against it: half again as strong, and it takes a third less damage.');
    }
  } else if (m.k === 'afflict') {
    // someone else hamstrung or stunned: a puff of dust (slowed) or a ring of stars (stunned)
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) {
      const p = o.char.root.position;
      for (let i = 0; i < (m.a === 'stun' ? 8 : 5); i++) {
        const a = (i / 8) * Math.PI * 2;
        spawnParticle({ sprite: true, pos: _v.set(p.x + Math.cos(a) * 0.35, p.y + (m.a === 'stun' ? 1.95 : 0.3), p.z + Math.sin(a) * 0.35), color: m.a === 'stun' ? 0xffe680 : 0x8a7350,
          opacity: 0.85, size: m.a === 'stun' ? 0.14 : 0.4, life: m.a === 'stun' ? Math.min(1.2, m.s) : 0.6, grow: 0.3, vel: new THREE.Vector3(-Math.sin(a) * 0.8, 0.1, Math.cos(a) * 0.8) });
      }
    }
  } else if (m.k === 'cshot') {
    // a field gun fires (my own shot's boom was heard at once)
    const c = cannonViews.get(m.c);
    if (c) {
      c.ta = m.a; c.te = m.e; c.tr = m.ry; c.state = CSTATE.FOUL;
      if (!(m.id === me.id && performance.now() - (me.firedT || 0) < 2000)) cannonFireFx({ x: c.x, y: c.y, z: c.z, ry: m.ry, a: m.a, e: m.e, id: c.id }, false);
    }
    cannonViews.spawnBall(`c${m.b}`, m.x, m.y, m.z, m.vx, m.vy, m.vz, m.hot ? 'hot' : m.cs ? 'case' : m.sk === SHOT_CHAIN ? 'chain' : m.sk === SHOT_BAR ? 'bar' : '', m.sk | 0);
    if (c) c.charged = false;
  } else if (m.k === 'cblank') {
    // an empty charge fired alone: flame, smoke and a thunderclap, and no ball
    const c = cannonViews.get(m.c);
    if (c) {
      c.ta = m.a; c.te = m.e; c.tr = m.ry; c.state = CSTATE.FOUL; c.charged = false;
      if (!(m.id === me.id && performance.now() - (me.firedT || 0) < 2000)) cannonFireFx({ x: c.x, y: c.y, z: c.z, ry: m.ry, a: m.a, e: m.e, id: c.id }, false);
    }
  } else if (m.k === 'haul') {
    // a comrade hauled out of the water: a great splash
    if (regionOf(m.x) === currentRegion) { splashFx(new THREE.Vector3(m.x, WATER.surface, m.z)); SFX.splash(0.8); }
    if (m.id === me.id) toast(`You hauled ${nameOf(m.v)} out of the water!`);
  } else if (m.k === 'ccan') {
    // a field gun fires canister: the balls are already where they stopped
    const c = cannonViews.get(m.c);
    if (c) {
      c.ta = m.a; c.te = m.e; c.tr = m.ry; c.state = CSTATE.FOUL; c.canister = false;
      if (!(m.id === me.id && performance.now() - (me.firedT || 0) < 2000)) cannonFireFx({ x: c.x, y: c.y, z: c.z, ry: m.ry, a: m.a, e: m.e, id: c.id }, false);
    }
    if (regionOf(m.x) === currentRegion) canisterFx(new THREE.Vector3(m.x, m.y, m.z), Array.isArray(m.pts) ? m.pts : []);
  } else if (m.k === 'cshotEnd') {
    cannonViews.endBall(`c${m.b}`, m.x, m.y, m.z);
    if (regionOf(m.x) === currentRegion) {
      const at = new THREE.Vector3(m.x, m.y, m.z), d = at.distanceTo(camera.position);
      // rung off an ironclad's armour: sparks and a great clang, and the ball drops into the sea
      if (m.iron) {
        for (let i = 0; i < 16; i++) spawnParticle({ sprite: true, additive: true, pos: at, color: 0xffd080, opacity: 0.9, size: 0.18, life: 0.35, vel: new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 5, (Math.random() - 0.5) * 9), gravity: 9 });
        SFX.clink(Math.max(0.1, 1.2 - d / 60));
        SFX.cannonBoom(Math.max(0.05, 0.4 - d / 200), d);
        shake = Math.max(shake, Math.max(0, 0.35 - d / 40));
      } else if (m.sp) splashFx(at);
    }
  } else if (m.k === 'ctake') {
    SFX[m.w === 1 ? 'woodHit' : 'clink'](gunVol(m.c) * 0.6);
  } else if (m.k === 'cload') {
    if (m.id !== me.id) SFX.ballLoad(gunVol(m.c));
    const lc = cannonViews.get(m.c);
    if (lc && m.w === SHOT_CHARGE) lc.charged = true;
    else if (lc) { lc.canister = isCanLoad(m.w); lc.charged = false; }
  } else if (m.k === 'cdone') {
    SFX.swabStroke(m.id === me.id ? 1 : gunVol(m.c), true);
    if (m.id === me.id) {
      const nc = cannonViews.get(m.c);
      if (m.w === 1 && nc && nc.racks) gunToast('nclean', 'The bore is clean! From the rack (E): grapeshot, or an empty charge and then chain or bar shot on it.');
      else if (m.w === 1) gunToast('clean', 'The bore is clean! Now load a round shot (from the pile of balls) or canister (from the crate) with E.');
      else gunToast('ram', 'Rammed home: the gun is ready! Man it at the trail (E), aim, and click to fire.');
      bookToast(m.w === 1 ? 'Bore clean: load a round shot.' : 'Shot rammed home: ready to fire!');
    }
  } else if (m.k === 'cfloat') {
    const c = cannonViews.get(m.c);
    if (c) {
      const at = new THREE.Vector3(c.x, c.y + 0.2, c.z);
      SFX.cannonLift(Math.max(0, 1 - at.distanceTo(camera.position) / 50));
      if (m.id === me.id) toast('The gun floats! Click and hold on it to drag it about, or walk into it to push it.');
      for (let i = 0; i < 18; i++) spawnParticle({ sprite: true, pos: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 3)), color: 0xe0201e, opacity: 0.7, size: 0.9, life: 1.4, grow: 1.2, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2) });
    }
  } else if (m.k === 'cland') {
    SFX.ballThud(vol * 0.5);
    dirtBurst(pos, 0.5);
  } else if (m.k === 'struct') {
    upsertStruct({ ...m, k: m.sk });
  } else if (m.k === 'melt') {
    // a Flame Trap cast onto a work: it goes up in a rush of flame and turns molten
    if (regionOf(m.x) === currentRegion) {
      const S = STRUCTS[m.sk], d = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
      SFX.catchFire(Math.max(0, 1 - d / 40), true);
      if (S) for (let i = 0; i < 26; i++) {
        const a = (Math.random() - 0.5) * S.w, b = (Math.random() - 0.5) * S.d;
        spawnParticle({ sprite: true, additive: true, pos: _v.set(m.x + a, m.y + Math.random() * Math.max(0.3, S.h), m.z + b), color: Math.random() < 0.5 ? 0xffa040 : 0xff5a10, opacity: 0.85, size: 0.6, life: 0.7 + Math.random() * 0.4, grow: 1.3, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 0.8) });
      }
    }
    if (m.by === me.id) {
      const what = { barricade: 'Your barricade is molten: fire can\'t touch it, and every comrade shooting across it fires hotshot.',
        stakes: 'The stakes are molten: they bite harder, and set alight whoever touches them.',
        caltrops: 'The caltrops are molten: they sear whoever stands on them.' }[m.sk];
      if (what) bookToast(what);
    }
  } else if (m.k === 'structEnd') {
    removeStruct(m.id, !!m.d);
  } else if (m.k === 'strike') {
    // someone else's hammer
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) {
      o.char.strike();
      SFX.hammerKnock(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 35));
    }
  } else if (m.k === 'zap') {
    // someone else's lightning (mine was drawn when I loosed it)
    if (m.id !== me.id && regionOf(m.x) === currentRegion) {
      const o = G.others.get(m.id), from = new THREE.Vector3(m.x, m.y, m.z);
      if (o && o.char.root.visible) {
        o.char.startAction('flourish', 0.4, 0x6fd8ff);
        if (o.char.charms.lightning.visible) o.char.charms.lightning.getWorldPosition(from);
      }
      lightningBolt(from, new THREE.Vector3(m.ex, m.ey, m.ez), false);
    }
    if (m.hit === me.id) {
      shake = Math.max(shake, 0.35);
      if (m.sh) toast(`${nameOf(m.id, 'The enemy')}'s lightning blew apart the cannon shot in your hands!`);
      else if (m.st > 0) toast(`${nameOf(m.id, 'The enemy')}'s lightning stole ${m.st} of your powder!`);
    } else if (m.id === me.id && m.hit && m.sh) toast(`Lightning! You blew apart ${nameOf(m.hit, 'the enemy')}'s cannon shot${m.st > 0 ? ` and took ${m.st} powder from its charge` : ''}.`);
    else if (m.id === me.id && m.hit && m.st > 0) toast(`Lightning! You stole ${m.st} powder from ${nameOf(m.hit, 'him')}.`);
  } else if (m.k === 'qmend') {
    if (regionOf(m.x) === currentRegion) {
      const p = soldierPos(m.v) || new THREE.Vector3(m.x, m.y, m.z);
      healSparkles(p.x, p.y, p.z);
      SFX.mendChime(m.id === me.id || m.v === me.id ? 1 : Math.max(0, 1 - p.distanceTo(camera.position) / 35));
      const o = G.others.get(m.id);
      if (m.id !== me.id && o && o.char.root.visible) o.char.startAction('quick', 0.7);
    }
    if (m.v === me.id) toast(`${nameOf(m.id)}'s Quick Mend closes your wounds (+${QUICKMEND.heal}).`);
    else if (m.id === me.id) bookToast(`Quick Mend: ${nameOf(m.v, 'your comrade')} is healed.`);
  } else if (m.k === 'tend') {
    // a comrade being bandaged (or given red powder): both stand still while it goes on
    if (m.v === me.id) toast(`${nameOf(m.id)} is ${m.c === 'bandage' ? 'bandaging your wounds' : 'filling your flask with red powder'}. Jump to stop.`);
    if (m.id === me.id) bookToast(`${m.c === 'bandage' ? 'Bandaging' : 'Pouring red powder for'} ${nameOf(m.v, 'your comrade')}. Jump to stop.`);
    const p = soldierPos(m.v);
    if (p && regionOf(p.x) === currentRegion) SFX.bandage(m.id === me.id || m.v === me.id ? 1 : Math.max(0, 1 - p.distanceTo(camera.position) / 30));
  } else if (m.k === 'tendEnd') {
    if (m.why === 'full' && (m.v === me.id || m.id === me.id)) {
      const p = soldierPos(m.v);
      if (p) healSparkles(p.x, p.y, p.z, m.c === 'redpowder' ? 0xff3a30 : 0x6aff8a);
      SFX.mendChime(0.8);
      toast(m.c === 'redpowder' ? (m.v === me.id ? 'Your flask is full!' : `${nameOf(m.v)}'s flask is full.`) : (m.v === me.id ? 'Your wounds are bound: full blood!' : `${nameOf(m.v)} is fully healed.`));
    } else if (m.id === me.id || m.v === me.id) toast(m.c === 'redpowder' ? 'The red powder is spent.' : 'The bandaging is over.');
  } else if (m.k === 'tonicGiven') {
    if (m.v === me.id) {
      me.tonic = true;
      me.tonicPredT = 0;
      SFX.clink(0.8);
      toast(`${nameOf(m.id)} gave you a healing tonic. Press F to drink it when you need it.`);
    } else if (m.id === me.id) bookToast(`You gave ${nameOf(m.v, 'your comrade')} the tonic.`);
  } else if (m.k === 'drink') {
    if (regionOf(m.x) === currentRegion) {
      healSparkles(m.x, m.y, m.z, 0x5affb0, 10);
      const o = G.others.get(m.id);
      if (m.id !== me.id && o && o.char.root.visible) { o.char.drinkKind = 'tonic'; o.char.drinkItem = ''; o.char.startAction('drink', 1.0); SFX.gulp(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25)); }
    }
    if (m.id === me.id) toast(`The tonic warms you: +${TONIC.heal} blood, and you shrug off blows for ${TONIC.dur} seconds.`);
  } else if (m.k === 'charge') {
    // the officer's Charge, or one of its variants: kind 'charge' | 'chargefly' | 'chargestand' | 'chargefire'
    const kind = m.kind || 'charge';
    if (m.ids.includes(me.id)) {
      const until = performance.now() + m.dur * 1000;
      if (kind === 'chargefly') { me.cflyUntil = until; me.wingsUntil = Math.max(me.wingsUntil, until); }
      else if (kind === 'chargestand') me.standUntil = until;
      else if (kind === 'chargefire') me.cfireUntil = until;
      else me.buffUntil = until;
      SFX.bugle(1);
      if (kind === 'chargefly') SFX.wingFlap(1);
      shake = Math.max(shake, 0.25);
      const r = m.id === me.id ? null : G.roster.get(m.id);
      const who = r ? `${r.name} sounds the` : 'You sound the';
      toast(kind === 'chargefly' ? `${who} FLYING CHARGE! Wings for ${m.dur} seconds: Space climbs, C dives.`
        : kind === 'chargestand' ? `${who} call to STAND FIRM! You take far less harm and sappers build faster.${braceW() >= 0 ? ' E braces your point: whoever runs onto it dies.' : ' A pike or bayonet can be braced with E.'}`
        : kind === 'chargefire' ? `${who} call to FIRE DISCIPLINE! Quicker loads, truer and harder shots, and whoever you hit is marked.`
        : `${who} CHARGE! Faster feet, faster blades, and you take less harm!`);
    } else if (regionOf(m.x) === currentRegion) SFX.bugle(vol * 0.8);
    if (regionOf(m.x) === currentRegion) chargeSparks(m.x, m.y, m.z, 40);
  } else if (m.k === 'tstop') {
    // Charge + Tempo: time stops (for the enemy of whoever cast it)
    const until = performance.now() + m.dur * 1000;
    if (m.team === me.team) {
      me.tstopUntil = until;
      toast(m.id === me.id ? `TIME STOPS! For ${m.dur} seconds the enemy is frozen. Your shots hang in the air until it starts again.` : `${nameOf(m.id)} STOPS TIME! The enemy is frozen for ${m.dur} seconds. Shoot: your balls fly when it starts again.`);
    } else if (regionOf(me.x) === 'field' && !me.dead) {
      me.frozenUntil = until;
      me.ads = me.drawing = false;
      if (me.braced) setBrace(false);
      toast(`${nameOf(m.id, 'An enemy officer')} has STOPPED TIME! You are frozen for ${m.dur} seconds… (nothing can harm you meanwhile)`);
    }
    SFX.bell(0.9);
    SFX.whirr(0.8, 0.6);
  } else if (m.k === 'tstopEnd') {
    const mine = performance.now() < me.tstopUntil;
    me.frozenUntil = 0;
    me.tstopUntil = 0;
    if (mine || m.team === me.team) releaseTimeStopped();
    if (m.team >= 0 && currentRegion === 'field') { SFX.bell(0.6); toast('Time starts again!'); }
  } else if (m.k === 'stab') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) { o.char.jab(); SFX.swish(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 20) * 0.6, true); }
  } else if (m.k === 'impale') {
    // braced: someone ran onto the point
    const p = soldierPos(m.v);
    if (p && regionOf(p.x) === currentRegion) bloodFx(new THREE.Vector3(p.x, p.y + 1, p.z), 3);
    if (m.id === me.id) { toast(`${nameOf(m.v, 'An enemy')} ran onto your point!`); shake = Math.max(shake, 0.2); }
  } else if (m.k === 'heat') {
    if (m.id === me.id) me.heatUntil = performance.now() + (+m.d || AMMOBOX.heat) * 1000;
  } else if (m.k === 'heated') {
    if (m.id === me.id) {
      me.heatUntil = 0;
      me.carryShot = m.w | 0;
      me.kitHoldT = performance.now() + 900;
      if (me.weapon !== SHOT_W) setWeapon(SHOT_W);
      SFX.catchFire(0.7, false);
      toast(m.w === SHOT_HOT ? 'RED-HOT SHOT in your arms! Load it at a clean gun: it deals terrible damage and sets the field alight.'
        : 'BURNING CANISTER in your arms! Load it at a clean gun: a short, savage blast that sets everyone it catches ablaze.');
    }
  } else if (m.k === 'pmset') {
    pmUpsert(m.m);
    if (m.id === me.id) { me.pmId = m.m[0]; me.itemUses = 0; me.itemHoldT = performance.now() + 900; toast('Mortar set down. Press E beside it to man it; Q beside it packs it up.'); }
    if (regionOf(m.m[2]) === currentRegion) SFX.woodHit(0.5);
  } else if (m.k === 'pmend') {
    pmRemove(m.m);
    if (me.pmId === m.m) me.pmId = 0;
  } else if (m.k === 'pmfire') {
    const pm = pmViews.get(m.m);
    if (pm && m.id !== me.id && regionOf(m.x) === currentRegion) {
      const d = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
      SFX.gunShot(PMORTAR_I, Math.max(0, 1 - d / 150), d);
      for (let i = 0; i < 8; i++) spawnParticle({ sprite: true, pos: _v.set(m.x, m.y, m.z), color: 0xd8d2c6, opacity: 0.6, size: 0.9, life: 1.6, grow: 1.6, vel: new THREE.Vector3((Math.random() - 0.5), 2 + Math.random() * 2, (Math.random() - 0.5)) });
    }
  } else if (m.k === 'caseburst') {
    // spherical case shot bursting in the air: a puff of smoke and its balls raining down
    cannonViews.endBall(`c${m.b}`, m.x, m.y, m.z);
    if (regionOf(m.x) === currentRegion) caseBurstFx(new THREE.Vector3(m.x, m.y, m.z));
  } else if (m.k === 'chot') {
    // burning canister: a short, savage cone of fire
    const c = cannonViews.get(m.c);
    if (c) {
      c.state = CSTATE.FOUL; c.canister = false;
      if (!(m.id === me.id && performance.now() - (me.firedT || 0) < 2000)) cannonFireFx({ x: c.x, y: c.y, z: c.z, ry: c.ry, a: c.a, e: c.e, id: c.id }, false);
    }
    if (regionOf(m.x) === currentRegion) hotCanFx(new THREE.Vector3(m.x, m.y, m.z), m.dx, m.dy, m.dz);
  } else if (m.k === 'cast') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) {
      const d = o.char.root.position.distanceTo(camera.position);
      if (m.c === 'ignis') {
        o.char.startIgnite();
        setTimeout(() => SFX.ignite(Math.max(0, 1 - d / 30)), 560);
      } else if (m.c === 'trap') {
        o.char.startAction('trap', 0.9);
        SFX.trapSet(Math.max(0, 1 - d / 30));
      } else if (m.c === 'quickmend') {
        // its sparkles come with the heal
      } else if (CAST_COLORS[m.c]) {
        if (m.c === 'rage') SFX.rage(Math.max(0, 1 - d / 35));
        else if (m.c === 'lightning') SFX.zapCharge(Math.max(0, 1 - d / 25));
        else if (m.c === 'wings') SFX.wingFlap(Math.max(0, 1 - d / 30));
        o.char.startAction('flourish', 0.55, CAST_COLORS[m.c]);
        SFX.charm(m.c, Math.max(0, 1 - d / 25) * 0.7);
      }
    }
  } else if (m.k === 'trap') {
    addTrap(m);
  } else if (m.k === 'trapEnd') {
    removeTrap(m.id);
  } else if (m.k === 'trapFlare') {
    const tr = traps.get(m.id);
    if (tr) tr.flare = 1;
  } else if (m.k === 'burn') {
    if (m.id !== me.id && regionOf(m.x) === currentRegion) SFX.catchFire(vol, m.b === 2);
  } else if (m.k === 'burnEnd') {
    if (m.id === me.id && m.by) {
      const r = G.roster.get(m.by);
      toast(`${r ? r.name : 'A comrade'} stamped out the flames! Back on your feet.`);
      SFX.coins(0.4);
    }
    if (m.by === me.id) {
      const r = G.roster.get(m.id);
      toast(`You stamped out the flames on ${r ? r.name : 'your comrade'}!`);
      me.stamping = null;
      viewModel.action = null;
    }
    if (me.stamping && me.stamping.id === m.id) me.stamping = null;
  } else if (m.k === 'stampStop') {
    if (m.id === me.id) { me.stamping = null; viewModel.action = null; }
  } else if (m.k === 'fizzle') {
    const o = G.others.get(m.id);
    if (o && o.char.root.visible) {
      SFX.fizzle(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25));
      bookFizzle(o.char.root.position);
    }
  } else if (m.k === 'douse') {
    if (m.id === me.id) {
      if (viewModel.flameReady && me.weapon === SPELLBOOK) toast('Your powder burned out before you threw it.');
      viewModel.douse();
      myChar.douse();
    } else G.others.get(m.id)?.char.douse();
  } else if (m.k === 'fireball') {
    if (m.id === me.id) {
      // match the server's fireball to my predicted one
      const b = fireballs.get(`m${m.n}`);
      if (b) {
        fireballs.delete(b.key);
        b.key = `s${m.b}`;
        fireballs.set(b.key, b);
      }
    } else {
      const o = G.others.get(m.id);
      if (o && o.char.root.visible) {
        o.char.throwFlame();
        SFX.fireThrow(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 30));
      }
      if (regionOf(m.x) === currentRegion) spawnFireball(`s${m.b}`, m.x, m.y, m.z, m.vx, m.vy, m.vz, false);
    }
  } else if (m.k === 'bolt') {
    if (m.id === me.id) {
      // match the server's bolt to my own
      const b = bolts.get(`m${m.n}`);
      if (b) { bolts.delete(b.key); b.key = `s${m.b}`; bolts.set(b.key, b); }
    } else {
      const o = G.others.get(m.id);
      if (o && o.char.root.visible) {
        o.char.fire();
        SFX.crossbowShot(1, o.char.root.position.distanceTo(camera.position));
      }
      if (regionOf(m.x) === currentRegion) spawnBolt(`s${m.b}`, m.x, m.y, m.z, m.vx, m.vy, m.vz, false);
    }
  } else if (m.k === 'boltEnd') {
    endBolt(`s${m.b}`, m.x, m.y, m.z, !!m.hit);
    if (m.hit && m.hit !== me.id && G.others.get(m.hit)?.char.root.visible) SFX.boltThud(Math.max(0, 1 - pos.distanceTo(camera.position) / 30) * 0.6);
  } else if (m.k === 'unbolt') {
    const p = soldierPos(m.id);
    if (p) healSparkles(p.x, p.y, p.z, 0xfff4c0, 10);
    if (m.id === me.id) { me.mana = manaNow(); me.manaT = performance.now(); me.bolts = 0; toast(`${nameOf(m.by, 'A Warlock')} drew the crossbow bolts out of you: your mana flows freely again.`); }
    else if (m.by === me.id) toast(`You drew the crossbow bolts out of ${nameOf(m.id, 'your comrade')}.`);
  } else if (m.k === 'overheat') {
    if (regionOf(m.x) === currentRegion) {
      for (let i = 0; i < 8; i++) spawnParticle({ sprite: true, pos: _v.set(m.x, m.y + 1.3, m.z), color: 0x9a9a9a, opacity: 0.45, size: 0.35, life: 1.2, grow: 1.5, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1 + Math.random(), (Math.random() - 0.5) * 0.6) });
      if (m.id !== me.id) SFX.sizzle(Math.max(0, 1 - pos.distanceTo(camera.position) / 30) * 0.7);
    }
  } else if (m.k === 'boom') {
    const b = fireballs.get(`s${m.b}`);
    if (b) endFireball(b, m.x, m.y, m.z, true);
    else if (regionOf(m.x) === currentRegion && m.hit) fireBurst(pos);
  } else if (m.k === 'reload') {
    const o = G.others.get(m.id);
    if (o && m.fl) {
      // a floating reload: the gun goes up over the shoulder (the snapshot flag shows it), the hands stay free
      if (o.char.root.visible) SFX.charm('floatgun', Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25) * 0.6);
    } else if (o) {
      o.char.startReload(m.n, m.d, !!m.tempo);
      if (m.tempo && o.char.root.visible) SFX.whirr(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25) * 0.6, m.d || 2);
    }
  } else if (m.k === 'blood') {
    if (regionOf(m.x) === currentRegion) {
      bloodFx(pos, m.h ? 1.6 : 1);
      SFX.fleshHit(m.id === me.id ? 1 : vol, !!m.h);
    }
  } else if (m.k === 'clink') {
    SFX.clink(vol);
  } else if (m.k === 'bonk') {
    if (m.id === me.id) {
      SFX.bonk(1);
      shake = 0.4;
      toast('BONK!');
    } else {
      SFX.bonk(vol);
      G.others.get(m.id)?.char.bonk();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      spawnParticle({ pos: pos.clone().add(new THREE.Vector3(0, 0.3, 0)), vel: new THREE.Vector3(Math.cos(a) * 1.2, 0.6, Math.sin(a) * 1.2), life: 0.8, gravity: 0, mat: starMat, geo: starGeo, spin: 8 });
    }
  } else if (m.k === 'corpse') {
    addCorpse(m);
  } else if (m.k === 'corpseEnd') {
    removeCorpse(m.id, !!m.r);
  } else if (m.k === 'revive') {
    if (regionOf(m.x) === currentRegion) {
      healSparkles(m.x, m.y, m.z, 0xfff4c0, 26);
      SFX.mendChime(Math.max(0.1, 1 - pos.distanceTo(camera.position) / 40));
      const o = G.others.get(m.id);
      if (m.id !== me.id && o && o.char.root.visible) o.char.startAction('flourish', 0.55, 0xfff4c0);
    }
    if (m.id === me.id) toast(`You raised ${nameOf(m.v, 'your comrade')} where he fell!`);
    else if (m.v !== me.id && G.roster.get(m.v)?.team === me.team) toast(`${nameOf(m.id)} raised ${nameOf(m.v, 'a comrade')} from the dead!`);
  } else if (m.k === 'garden') {
    addGarden(m);
  } else if (m.k === 'gardenEnd') {
    removeGarden(m.id);
  } else if (m.k === 'dagger') {
    if (m.id !== me.id && regionOf(m.x) === currentRegion) {
      spawnDagger(`s${m.b}`, m.x, m.y, m.z, m.dx, m.dy, m.dz, false);
      const o = G.others.get(m.id);
      if (o && o.char.root.visible) { o.char.throwFlame(); SFX.fireThrow(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 30)); }
    }
  } else if (m.k === 'daggerEnd') {
    // my own predicted dagger: whichever of mine is oldest
    const mine = [...daggers.values()].find((d) => d.mine);
    endDagger(daggers.has(`s${m.b}`) ? `s${m.b}` : mine ? mine.key : '', pos, !!m.hit);
  } else if (m.k === 'drain') {
    drainFx(m.v, m.id);
    if (m.v === me.id) toast(`${nameOf(m.id, 'An enemy Warlock')}'s blood dagger drank ${m.hp} of your blood and ${m.mp} of your mana!`);
    else if (m.id === me.id) { toast(`Your dagger drinks: +${m.hp} blood, +${m.mp} mana.`); SFX.mendChime(0.7); }
  } else if (m.k === 'cloud') {
    addCloud(m);
    if (regionOf(m.x) === currentRegion) SFX.leap(Math.max(0, 1 - pos.distanceTo(camera.position) / 40) * 0.6);
  } else if (m.k === 'cloudEnd') {
    removeCloud(m.id);
  } else if (m.k === 'ghostfire') {
    if (m.id !== me.id) {
      ghostFireFx(pos, m.dx, m.dz);
      const o = G.others.get(m.id);
      if (o && o.char.root.visible) o.char.startAction('flourish', 0.55, 0xf0f4ff);
    }
  } else if (m.k === 'gburn') {
    coverBurn(m.g | 0, !!m.f, +m.s || 0);
  } else if (m.k === 'gfall') {
    coverFall(m.g | 0);
  } else if (m.k === 'gburnt') {
    coverBurnt(m.g | 0);
  } else if (m.k === 'gbReset') {
    for (const id of coverBurning.keys()) statics.setChar(id, 0);
    coverBurning.clear();
    coverSmolder.clear();
    for (const id of env.burned) statics.setBurned(id, false);
    env.burned.clear();
    structGhost.clear();
    unbuildBridges();
    applyConvoy(0);
  } else if (m.k === 'supReset') {
    // the Convoy: the supply and powder cars' tables laid out afresh for a new battle
    for (const id of [...dropViews.keys()]) if (id >= 900000) removeDrop(id);
    if (Array.isArray(m.l)) for (const d of m.l) addDrop(d);
  } else if (m.k === 'gdouse') {
    // water thrown on a burning piece: out it goes, in a cloud of steam (charred as far as it had burned)
    const b = coverBurning.get(m.g | 0);
    coverBurning.delete(m.g | 0);
    if (b && currentRegion === 'field') steamFx(b.g.x, b.y + Math.min(1.2, b.h * 0.5), b.g.z, b.g.r);
  } else if (m.k === 'pour') {
    // a bucket's water thrown
    if (regionOf(m.x) === currentRegion) {
      const o = soldierPos(m.id);
      pourFx(o ? new THREE.Vector3(o.x, o.y + 1.4, o.z) : pos.clone().add(new THREE.Vector3(0, 1, 0)), pos);
    }
  } else if (m.k === 'gbuild') {
    // a bridge span hammered into place
    const id = m.g | 0;
    env.burned.delete(id);
    statics.setBurned(id, false);
    statics.setChar(id, 0);
    coverSmolder.delete(id);
    const g = BURN_GROUPS.get(id);
    if (g && currentRegion === 'field') {
      woodChips(new THREE.Vector3(g.x, g.y0 || 0.9, g.z), 10, 1.4);
      SFX.woodHit(Math.max(0, 1 - Math.hypot(g.x - camera.position.x, g.z - camera.position.z) / 50) * 0.8);
    }
    if (m.id === me.id) {
      const site = W.march.bridges.find((q) => q.spans.some((sp) => sp.id === id));
      const left = site ? site.spans.filter((sp) => env.burned.has(sp.id)).length : 0;
      toast(left ? `The span is across! ${left} more to go on this bridge.` : 'The bridge is across the river!');
    }
  } else if (m.k === 'bstrike') {
    // a blow of an engineer's hammer on a bridge span
    bridgeWork.set(m.g | 0, +m.n || 0);
    if (m.id !== me.id) {
      const g = BURN_GROUPS.get(m.g | 0);
      if (g && regionOf(g.x) === currentRegion) SFX.hammerKnock(Math.max(0, 1 - Math.hypot(g.x - camera.position.x, g.z - camera.position.z) / 40));
    }
  } else if (m.k === 'cfire' && m.out) {
    // a gun's carriage doused
    const c = cannonViews.get(m.c);
    if (c) c.fire = 0;
  } else if (m.k === 'cfire') {
    const c = cannonViews.get(m.c);
    if (c) {
      c.fire = +m.s || GHOSTFIRE.cannon;
      c.realFire = !!m.f;
      if (c.team === me.team && Math.hypot(c.x - me.x, c.z - me.z) < 40) toast(`One of our guns is burning${m.f ? '' : ' with ghostly fire'}! It can't be served or fired for ${GHOSTFIRE.cannon} seconds.`);
    }
  } else if (m.k === 'sghost') {
    structGhost.set(m.id, performance.now() + (+m.s || GHOSTFIRE.structSecs) * 1000);
    if (m.f) structFire.add(m.id); else structFire.delete(m.id);
  } else if (m.k === 'reveal') {
    if (m.id === me.id) { me.hideUntil = 0; toast('You gave yourself away!'); }
    else if (regionOf(m.x) === currentRegion) for (let i = 0; i < 10; i++) spawnParticle({ sprite: true, additive: true, pos: _v.set(m.x + (Math.random() - 0.5) * 0.6, m.y + Math.random() * 1.8, m.z + (Math.random() - 0.5) * 0.6), color: 0xb48cff, opacity: 0.7, size: 0.3, life: 0.6, grow: 0.5, vel: new THREE.Vector3(0, 0.6, 0) });
  } else if (m.k === 'gift') {
    // whiskey, premium powder or a flying spell handed over
    const what = m.c === 'whiskey' ? 'a bottle of whiskey' : m.c === 'premium' ? `a pack of premium powder (+${PREMIUM.pack})` : 'the gift of flight';
    if (m.v === me.id) {
      if (m.c === 'whiskey') { me.whiskey = true; me.tonicPredT = 0; SFX.clink(0.8); toast(`${nameOf(m.id)} gave you a bottle of whiskey. Press F to drink it: you feel nothing for ${WHISKEY.dur} seconds, then take 80% of it at once.`); }
      else if (m.c === 'premium') { SFX.bandage(1); toast(`${nameOf(m.id)} gave you ${what}. Blue powder loads faster, hits harder and flies true.`); }
      else { SFX.wingFlap(1); me.wingsUntil = performance.now() + FLIGHT.dur * 1000; me.syncHoldT = performance.now() + 600; toast(`${nameOf(m.id)} gave you wings! Fly for ${FLIGHT.dur} seconds: Space climbs, C dives.`); }
    } else if (m.id === me.id) bookToast(`You gave ${nameOf(m.v, 'your comrade')} ${what}.`);
    const p = soldierPos(m.v);
    if (p && regionOf(p.x) === currentRegion) healSparkles(p.x, p.y, p.z, CAST_COLORS[m.c] || 0x6aff8a, 10);
  } else if (m.k === 'drinkW') {
    if (regionOf(m.x) === currentRegion) {
      const o = G.others.get(m.id);
      if (m.id !== me.id && o && o.char.root.visible) { o.char.drinkKind = 'whiskey'; o.char.drinkItem = ''; o.char.startAction('drink', 1.0); SFX.gulp(Math.max(0, 1 - o.char.root.position.distanceTo(camera.position) / 25)); }
    }
  } else if (m.k === 'numbEnd') {
    if (m.id === me.id) {
      toast(m.n > 0 ? `The whiskey wears off… and ${m.n} of harm lands all at once!` : 'The whiskey wears off.');
      if (m.n > 0) shake = Math.max(shake, 0.4);
    }
  } else if (m.k === 'bloodcast') {
    if (m.id !== me.id && regionOf(m.x) === currentRegion) bloodFx(pos, 0.6);
  }
});
// a comrade offers me bandages, red powder or a tonic: E accepts
net.on('offer', (m) => {
  me.offer = { from: m.from, kind: m.k, until: performance.now() + TEND.offer * 1000 };
  SFX.uiClick();
  const what = { bandage: 'bandage your wounds', redpowder: 'fill your flask with red powder', tonic: 'give you a healing tonic', whiskey: 'give you a bottle of whiskey',
    premium: `give you a pack of premium powder (+${PREMIUM.pack})`, flight: `give you wings for ${FLIGHT.dur} seconds` }[m.k] || 'give you something';
  toast(`${nameOf(m.from)} offers to ${what}. Press E to accept.`);
});
net.on('offered', (m) => {
  const what = { tonic: 'the tonic', bandage: 'your bandages', redpowder: 'the red powder', whiskey: 'the whiskey', premium: 'the premium powder', flight: 'the flying spell' }[m.k] || 'it';
  bookToast(`You offer ${what} to ${nameOf(m.to, 'your comrade')}. Waiting for him to accept…`);
});
// what was in my hand faded before I used it
net.on('charmGone', (m) => {
  me.charm = '';
  toast(m.k === 'lightning' ? 'The lightning in your hand fizzled out.' : m.k === 'tonic' ? 'The tonic\'s magic faded before you gave it away.' : 'The magic in your hand faded before you used it.');
});
// the Naval map: soaked (the powder won't take), a charge torn open into the flask, into a dinghy or out of one
// the March map's fire buckets
net.on('bucket', (m) => {
  if (m.k === 'full') { SFX.splash(0.5); itemToast('The bucket is full. Click to throw the water on the fire.'); }
  else if (m.k === 'empty') itemToast('The bucket is empty: wade into the river with it to fill it.');
});
net.on('soggy', (m) => {
  me.soggyUntil = Math.max(me.soggyUntil || 0, performance.now() + WATER.soggy * 1000);
  if (m.on) toast('Soaked! Your powder is wet: no reloading, no Ignis and no charges until you dry off.');
  else { SFX.dryFlask(); bookToast('Your powder is soaked: it won\'t take till you dry off.'); }
});
net.on('cext', (m) => {
  me.carryShot = 0;
  if (m.pw != null) me.powder = +m.pw;
  me.syncHoldT = performance.now() + 600;
  if (me.weapon === SHOT_W) setWeapon(me.carrySwab ? SWAB_W : myKit().slot1 === 'swab' ? MUSKET : SABRE);
  SFX.tearBag(0.8);
  toast(`You tore open the ${m.w === SHOT_GRAPE ? 'grapeshot\'s charge' : 'charge'} and poured ${m.n} powder into your flask.`);
});
net.on('boat', (m) => {
  if (m.k === 'in') {
    me.boat = m.id | 0; me.boatSeat = m.s | 0;
    me.sit = null; me.dance = false; me.swimT = 0; me.cling = 0; me.leap = null;
    if (me.manning) stopManning();
    const q = boatViews.get(me.boat);
    boatViews.local = q && me.boatSeat === 0 ? { id: q.id, x: q.x, z: q.z, yaw: q.yaw, v: 0 } : null;
    if (m.hauled) toast(`${nameOf(m.hauled)} hauled you into the dinghy!`);
    else toast(me.boatSeat === 0 ? 'At the oars: W pulls, S backs water, A and D turn her. E gets out.' : 'Sitting in the dinghy. You can still shoot. E gets out.');
  } else {
    me.boat = 0; boatViews.local = null;
    if (m.x != null) { me.x = m.x; me.y = m.y; me.z = m.z; me.vy = 0; }
    if (m.hauled) { me.swimT = 0; toast(`${nameOf(m.hauled)} hauled you out of the water!`); }
  }
});
// Float + Ignis found no gun to lift (the mana comes back)
net.on('cfail', (m) => {
  SFX.noMana();
  bookToast(m.why || 'There is no cannon near enough to lift.');
});
// the server wouldn't let a structure go where I tried to lay it out
net.on('noBuild', (m) => {
  SFX.dryClick();
  toast(m.why || 'You can\'t build there.');
});
// my shot or blade struck an enemy structure (and maybe brought it down)
net.on('iplantx', (m) => {
  stopPlanting(false);
  if (m.why) toast(m.why);
});
net.on('iplanted', () => {
  me.planting = null;
  me.itemUses = 0;
  SFX.trapSet(0.8);
  toast('The infernal is in the ground. The first enemy to tread on it is blown apart. Your side can see it; mind your step.');
});
net.on('shit', (m) => {
  if (m.proof) {
    if (performance.now() > (me.proofToastT || 0)) {
      me.proofToastT = performance.now() + 6000;
      toast(m.k === 'sandbags' ? 'Sandbags: balls and fire do nothing to them. Cut them open, blow them up, or bring a cannon.' : 'It is molten: fire does nothing to it. Shoot it, cut it, or blow it up.');
    }
    SFX.ballThud(0.4);
    return;
  }
  hud.hitmarker(false, !!m.gone);
  SFX.woodHit(0.7);
  if (m.gone) toast(`You tore down the enemy's ${STRUCTS[m.k] ? STRUCTS[m.k].name.toLowerCase() : 'works'}!`);
});
net.on('close', () => {
  if (G.state === 'playing') {
    document.exitPointerLock?.();
    $('disconnected').classList.remove('hidden');
    G.state = 'dead';
  }
});

// ============================================================== the cuirassier's golems
// one view per golem in the snapshot: under its rider (drawn GOLEM.seat lower than him), or standing where it was left
const golemViews = new Map();
const _gv = new THREE.Vector3();
function stoneBurst(x, y, z, color, n = 14) {
  for (let i = 0; i < n; i++) {
    spawnParticle({ sprite: true, pos: _gv.set(x + (Math.random() - 0.5) * 1.6, y + Math.random() * 1.2, z + (Math.random() - 0.5) * 1.6), color: 0x8a857c, opacity: 0.55, size: 0.5 + Math.random() * 0.5, life: 1.1, grow: 1.2, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2) });
    if (i % 3 === 0) spawnParticle({ sprite: true, additive: true, pos: _gv.set(x + (Math.random() - 0.5), y + 0.5 + Math.random(), z + (Math.random() - 0.5)), color, opacity: 0.8, size: 0.2, life: 0.9, vel: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3), gravity: 4 });
  }
}
// the golems standing in the stalls (for everyone to see), built once
let stallViews = null;
function updateStallGolems(dt, time) {
  if (!stallViews) {
    stallViews = [];
    let n = 0;
    for (const st of W.stables || []) for (const q of st.stalls || []) {
      const view = new GolemView(9000 + n, (st.team === 0 ? 210 : 0) + (n++ % 2) * 25);
      view.rise = 1;
      view.root.position.set(q.x, q.y, q.z);
      view.root.rotation.y = q.yaw;
      view.root.userData.view = viewRegion(q.x);
      scene.add(view.root);
      stallViews.push(view);
    }
  }
  const here = viewRegion(me.x);
  for (const v of stallViews) {
    const show = v.root.userData.view === here;
    v.root.visible = show;
    if (show) v.update(dt, 0, true, time);
  }
}
function updateGolems(dt, time) {
  updateStallGolems(dt, time);
  const myRegion = regionOf(me.x);
  const seen = new Set();
  for (const g of G.golems) {
    const [id, owner, , hue, rider] = g;
    seen.add(id);
    let v = golemViews.get(id);
    if (!v) {
      v = { view: new GolemView(id, hue), lx: g[5], lz: g[7], speed: 0 };
      scene.add(v.view.root);
      golemViews.set(id, v);
    }
    let x = g[5], y = g[6], z = g[7], yaw = g[8], show = true, ground = true, fly = false, climb = false;
    if (rider === me.id) {
      // under me: where I am now, not where the server last saw me
      x = me.x; y = me.y; z = me.z; yaw = me.bodyYaw; ground = me.ground;
      show = riding();
      fly = riding() && me.gfly > 0;
      climb = fly && me.gfly === 1 && G.locked && keys.has('Space');
    } else if (rider) {
      const o = G.others.get(rider);
      if (o && o.mounted && o.char.root.visible) {
        const p = o.char.root.position;
        x = p.x; y = p.y - GOLEM.seat; z = p.z; yaw = o.char.root.rotation.y; ground = !!(o.f & F_GROUND);
        // (in the air on a bridle: climbing if he rose since the last frame)
        fly = !!o.gfly;
        climb = fly && y > (v.ly ?? y) + 0.01;
        v.ly = y;
      } else show = false;
    }
    v.view.root.visible = show && regionOf(x) === myRegion;
    if (!v.view.root.visible) { v.lx = x; v.lz = z; continue; }
    const sp = dt > 0 ? Math.hypot(x - v.lx, z - v.lz) / dt : 0;
    v.speed += ((sp > 60 ? 0 : sp) - v.speed) * Math.min(1, dt * 8);
    v.lx = x; v.lz = z;
    v.view.root.position.set(x, y, z);
    v.view.root.rotation.y = yaw;
    v.view.update(dt, rider ? v.speed : 0, ground, time, fly, climb);
    // hooves of stone: a heavy footfall, and dust kicked up at the gallop
    if (v.speed > 4 && ground && !fly) {
      v.stepT = (v.stepT || 0) - dt;
      if (v.stepT <= 0) {
        v.stepT = Math.max(0.16, 0.5 - v.speed * 0.02);
        const d = Math.hypot(x - camera.position.x, z - camera.position.z);
        if (d < 30) SFX.thunk?.((1 - d / 30) * 0.35);
        spawnParticle({ sprite: true, pos: _gv.set(x + (Math.random() - 0.5), y + 0.1, z + (Math.random() - 0.5)), color: 0x8a7350, opacity: 0.4, size: 0.5, life: 0.7, grow: 1.5, vel: new THREE.Vector3(0, 0.4, 0) });
      }
    }
    if (owner === me.id && !rider) v.view.glow.material.opacity = 0.3 + Math.sin(time * 3) * 0.08;
  }
  for (const [id, v] of golemViews) {
    if (seen.has(id)) continue;
    scene.remove(v.view.root);
    v.view.dispose();
    golemViews.delete(id);
  }
}
net.on('mounted', (m) => {
  if (m.on) {
    me.mount = m.id | 0;
    me.sit = null; me.dance = false; me.crouch = false; me.ads = false; me.cling = 0; me.clingN = null;
    // up onto its back, where it stands
    if (m.x != null && Math.hypot(m.x - me.x, m.z - me.z) < 6) { me.x = m.x; me.z = m.z; me.y = Math.max(me.y, m.y); }
    me.gfly = 0;
    SFX.land(0.8);
    itemToast(myKit().bridle ? 'Up in the saddle! The bridle is on: press F to take to the air. Riding drains mana; E gets down.'
      : 'Up in the saddle! Sprint to gallop through the enemy. Riding drains mana; E gets down.', 3000);
  } else if (me.mount) {
    me.mount = 0;
    me.gfly = 0;
    SFX.land(0.5);
  }
});
net.on('golem', (m) => {
  const v = golemViews.get(m.id);
  if (m.k === 'rise') {
    stoneBurst(m.x, m.y, m.z, 0xbfe9ff, 18);
    SFX.structCollapse?.(0.5);
    shake = Math.max(shake, m.owner === me.id ? 0.25 : 0);
  } else if (m.k === 'crumble') {
    stoneBurst(m.x, m.y, m.z, v ? v.view.color.getHex() : 0xbfe9ff, 16);
    if (regionOf(m.x) === regionOf(me.x)) SFX.structCollapse?.(0.35);
  } else if (m.k === 'trample') {
    stoneBurst(m.x, m.y, m.z, v ? v.view.color.getHex() : 0xffffff, 6);
    SFX.thunk?.(0.9);
    if (m.v === me.id) shake = Math.max(shake, 0.5);
  } else if (m.k === 'far') toast('Take your saddle to your stables, beside your depot on the field, to call up a golem.');
  else if (m.k === 'nomana') toast('Not enough mana to ride. Let it come back first.');
  else if (m.k === 'spent') toast('Your mana is spent: the golem stops dead and you climb down. Let your mana come back, then E to ride on.');
  else if (m.k === 'land' && me.gfly) { me.gfly = 2; toast('Your mana is spent! The golem glides down to land.'); }
});
// ---- the bridle: F up in a golem's saddle takes it into the air, and F again brings it down to land first
function toggleGolemFly() {
  if (!riding()) return;
  if (me.gfly === 1) {
    me.gfly = 2;
    me.gflyHoldT = performance.now() + 1500;
    net.send({ t: 'fly', s: 2 });
    toast('Coming down to land…');
    return;
  }
  if (me.gfly === 2) return;
  if (me.rider) { toast('Your golem is folded away aboard the train.'); return; }
  if (manaNow() < 3) { toast('Not enough mana to take to the air.'); return; }
  me.gfly = 1;
  me.gflyHoldT = performance.now() + 1500;
  me.vy = 0;
  net.send({ t: 'fly', s: 1 });
  SFX.wingFlap(0.8);
  stoneBurst(me.x, me.y, me.z, 0xbfe9ff, 10);
  toast(`The golem takes to the air! Space climbs, C dives. Flying drains ${GOLEM.fly.drain} mana a second. F lands.`);
}

// ============================================================== the map vote
// During the intermission, in the saloon, every soldier votes for the next battlefield: Gettysburg's open fields or
// the streets of Fredericksburg. The most votes wins (a tie is a coin toss; no votes at all, Gettysburg).
const voteOpen = () => G.state === 'playing' && G.phase === 'intermission' && !G.siege && !!G.votes && regionOf(me.x) === 'bar';
function castVote(map) {
  if (!MAPS[map] || G.myVote === map) return;
  G.myVote = map;
  net.send({ t: 'vote', m: map });
  SFX.uiClick();
  toast(`You voted for ${MAPS[map].name}.`);
  renderVote();
}
let voteShown = '';
function renderVote() {
  const el = $('votePanel');
  if (!el) return;
  if (!voteOpen()) { if (voteShown) { el.classList.add('hidden'); voteShown = ''; } return; }
  const n = G.votes || {};
  const card = (id, key) => {
    const M = MAPS[id], v = n[id] | 0;
    return `<button class="vp-card${G.myVote === id ? ' mine' : ''}" data-map="${id}"><b>${M.name}</b><i>${M.blurb}</i><span><kbd>${key}</kbd> ${v} vote${v === 1 ? '' : 's'}</span></button>`;
  };
  const html = `<div class="vp-title">Where is the next battle?</div>${card('gettysburg', '[')}${card('town', ']')}${card('naval', '\\')}${card('fort', "'")}${card('march', ';')}${card('convoy', ',')}<div class="vp-hint">${G.myVote ? `Your vote: ${MAPS[G.myVote].name}. You can change it.` : "Vote with [ ] \\ ' ; or ,, or Esc to free the mouse and click."}</div>`;
  if (html === voteShown) return;
  voteShown = html;
  el.innerHTML = html;
  el.classList.remove('hidden');
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('#votePanel .vp-card');
  if (c) castVote(c.dataset.map);
});

// ============================================================== duels
// sent off to a duel (or back from one): the page reloads straight into the right room
const duelToken = () => { try { return sessionStorage.getItem('uncivil.duel') || undefined; } catch { return undefined; } };
function switchRooms(token) {
  try {
    if (token) sessionStorage.setItem('uncivil.duel', token); else sessionStorage.removeItem('uncivil.duel');
    sessionStorage.setItem('uncivil.auto', '1');
  } catch {}
  G.switching = true;
  savePurse();
  net.close();
  location.reload();
}
function answerDuel(yes) {
  if (!G.invite) return;
  net.send({ t: 'duelAnswer', party: G.invite.party, yes: yes ? 1 : 0 });
  if (!yes) toast(`You turned down ${G.invite.name}'s challenge.`);
  SFX.uiClick();
  G.invite = null;
  renderDuel();
}
let inviteTimer = 0;
function renderDuel() {
  const inv = $('duelInvite'), panel = $('duelPanel');
  if (!inv || !panel) return;
  if (G.invite && performance.now() < G.invite.until) {
    inv.innerHTML = `<b>${escapeHtml(G.invite.name)}</b> challenges you to a duel!${G.invite.n > 1 ? ` <i>(${G.invite.n} in the party)</i>` : ''}<span><kbd>Y</kbd> Accept · <kbd>N</kbd> Decline</span>`;
    inv.classList.remove('hidden');
  } else {
    G.invite = null;
    inv.classList.add('hidden');
  }
  const q = G.party;
  if (!q || G.duel) { panel.classList.add('hidden'); return; }
  const host = q.host === me.id;
  panel.innerHTML = `<div class="dp-title">⚔ Duel party · ${q.members.length}/${DUEL.max}</div>
    <div class="dp-list">${q.members.map((m, i) => `<span class="${i % 2 ? 'c' : 'u'}">${escapeHtml(m.id === me.id ? 'You' : m.name)}${m.id === q.host ? ' ★' : ''}</span>`).join('')}</div>
    <div class="dp-hint">${q.members.length < 2 ? 'Walk up to another soldier and press E to challenge him.' : host ? 'Sides alternate by joining order. Esc frees the mouse to click.' : 'Waiting for the head of the party to start it.'}</div>
    <div class="dp-btns">${host ? `<button id="duelStartBtn" class="big-btn" ${q.members.length < 2 ? 'disabled' : ''}>START DUEL</button>` : ''}<button id="duelLeaveBtn">Leave</button></div>`;
  panel.classList.remove('hidden');
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#duelStartBtn')) { SFX.uiClick(); net.send({ t: 'duelStart' }); }
  else if (e.target.closest('#duelLeaveBtn')) { SFX.uiClick(); net.send({ t: 'duelLeave' }); }
});
net.on('duelInvite', (m) => {
  G.invite = { party: m.party | 0, from: m.from | 0, name: String(m.name || 'A soldier'), n: m.n | 0, until: performance.now() + DUEL.invite * 1000 };
  SFX.bell?.(0.5);
  renderDuel();
  clearTimeout(inviteTimer);
  inviteTimer = setTimeout(renderDuel, DUEL.invite * 1000 + 50);
});
net.on('duelParty', (m) => {
  G.party = m.party || null;
  renderDuel();
});
net.on('duelNote', (m) => {
  const nm = String(m.name || 'Someone');
  toast(m.k === 'sent' ? `You challenged ${nm} to a duel.` : m.k === 'declined' ? `${nm} turned down your challenge.` : m.k === 'joined' ? `${nm} took up the challenge!`
    : m.k === 'left' ? `${nm} left the duel party.` : m.k === 'full' ? `A duel takes ${DUEL.max} soldiers at most.` : m.k === 'alone' ? 'You need someone to fight!' : '');
});
net.on('duelGo', (m) => {
  toast('To the duel!');
  SFX.bugle?.(0.6);
  setTimeout(() => switchRooms(String(m.token || '')), 600);
});
net.on('duelOver', () => {
  toast('The duel is done. Back to the war!');
  setTimeout(() => switchRooms(null), 400);
});
net.on('clsDeny', (m) => {
  SFX.dryClick();
  if (m.waves) { toast(`Only a soldier who has held the Appomattox courthouse through ${m.waves | 0} waves of the corrupted may take up the Juggernaut's plate.`); return; }
  toast(`The ${CLASSES[m.c | 0]?.name || 'class'}s take only proven soldiers: win ${m.need | 0} battles first (you have won ${m.wins | 0}).`);
});
net.on('unlock', (m) => {
  SFX.coins(1);
  if (m.waves) {
    purse.fz = 1;
    savePurse();
    toast(`${m.waves} waves beaten! The Juggernaut is yours: plate, poleaxe, sword and shield. Sign up with the recruiting officer.`);
    return;
  }
  toast(`${winsFor(m.c | 0)} victories! You may now sign up as a ${CLASSES[m.c | 0]?.name}: talk to the recruiting officer at the station.`);
});

// ============================================================== the Fallen update: the corrupted, their drops, the waves
// The corrupted are drawn from a pool of characters (raised once, then reused), so a wave rising doesn't stall a frame.
const corruptPool = [];
function makeCorrupt() {
  const ch = new Character(1, '', false);
  ch.setCorrupt(true);
  ch.root.visible = false;
  scene.add(ch.root);
  return ch;
}
function takeCorrupt() {
  const ch = corruptPool.pop() || makeCorrupt();
  ch.setDead(false);
  ch.deadT = 0;
  ch.clawT = ch.riseT = 0;
  ch.root.visible = false;
  return ch;
}
function releaseCorrupt(ch) {
  ch.root.visible = false;
  corruptPool.push(ch);
}
const _fv = new THREE.Vector3();
function corruptWisps(x, y, z, n, color = 0xb04aff, rise = 1.2) {
  for (let i = 0; i < n; i++) spawnParticle({ sprite: true, additive: true, pos: _fv.set(x + (Math.random() - 0.5) * 0.9, y + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.9), color, opacity: 0.6, size: 0.35 + Math.random() * 0.3, life: 0.8 + Math.random() * 0.6, grow: 0.8, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, rise * (0.6 + Math.random()), (Math.random() - 0.5) * 0.4) });
}
const metalSparkMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
function shieldSparks(at) {
  for (let i = 0; i < 9; i++) spawnParticle({ pos: at, mat: metalSparkMat, geo: shardGeo, size: 0.5, life: 0.3 + Math.random() * 0.2, gravity: 9, vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4) });
}
// the server's effects for the Fallen update (returns true if it was one of them)
function fallenFx(m) {
  const at = m.x != null ? _fv.set(m.x, m.y ?? 0, m.z) : null;
  const vol = at ? Math.max(0, 1 - at.distanceTo(camera.position) / 35) : 1;
  const here = currentView === 'court';
  switch (m.k) {
    case 'rise': {
      // something claws its way up out of the earth
      G.rising.set(m.id, performance.now());
      const o = G.others.get(m.id);
      if (o) o.char.rise(1.4);
      if (here) {
        dirtBurst(_fv.set(m.x, 0.15, m.z), 0.9);
        corruptWisps(m.x, 0, m.z, 8);
        SFX.rumble(vol * 0.8);
        if (Math.random() < 0.5) SFX.groan(vol * 0.9);
      }
      return true;
    }
    case 'claw': {
      const o = G.others.get(m.id);
      if (o) {
        o.char.claw();
        const d = o.char.root.position.distanceTo(camera.position);
        if (o.char.root.visible && d < 25) { SFX.swish(Math.max(0, 1 - d / 25) * 0.5, true); if (Math.random() < 0.35) SFX.groan(Math.max(0, 1 - d / 25)); }
      }
      return true;
    }
    case 'ash': {
      // a fallen corrupted soldier crumbles to ash and the light goes out of him
      if (here) {
        for (let i = 0; i < 16; i++) spawnParticle({ sprite: true, pos: _fv.set(m.x + (Math.random() - 0.5) * 1.2, m.y + 0.1 + Math.random() * 0.5, m.z + (Math.random() - 0.5) * 1.2), color: 0x2a2624, opacity: 0.55, size: 0.6 + Math.random() * 0.5, life: 1.6, grow: 0.6, vel: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3) });
        corruptWisps(m.x, m.y, m.z, 5, 0x8a30d0, 1.8);
      }
      return true;
    }
    case 'wave': {
      regionTitle(`Wave ${m.w} of ${CORRUPT.waves}`, m.w === 1 ? 'They are rising from the field. Hold the courthouse!' : m.w >= CORRUPT.waves ? 'The last of them. Hold!' : 'More of them, and hungrier');
      SFX.waveHorn(1);
      return true;
    }
    case 'siegeWin': SFX.bugle(1); return true;
    case 'siegeLost': SFX.waveHorn(0.8); SFX.groan(1); return true;
    case 'clang': {
      // a ball glancing off a Juggernaut's shield
      if (at) shieldSparks(at.clone());
      SFX.clang(m.id === me.id ? 1 : vol);
      if (m.id === me.id) shake = Math.max(shake, 0.12);
      return true;
    }
    case 'immune': {
      // a spell breaking on a Juggernaut's plate
      const p = soldierPos(m.id);
      if (p) healSparkles(p.x, p.y + 0.4, p.z, 0xd0d8ff, 12);
      if (m.id === me.id && performance.now() > (me.immuneToastT || 0)) { me.immuneToastT = performance.now() + 4000; toast('The spell breaks harmlessly on your plate.'); }
      SFX.fizzle(m.id === me.id ? 0.8 : 0.4);
      return true;
    }
    case 'sbash': {
      const o = G.others.get(m.id);
      if (o) o.char.shieldBash();
      if (m.hit) { const p = soldierPos(m.hit); if (p) SFX.thunk(Math.max(0.2, 1 - p.distanceTo(camera.position) / 30)); }
      return true;
    }
  }
  return false;
}
// what the corrupted drop: bandages (green light) and powder horns (amber), bobbing where they fell
const dropViews = new Map();
const bandageRollMat = new THREE.MeshLambertMaterial({ color: 0xf2ecdc }), crossMat = new THREE.MeshLambertMaterial({ color: 0xb01a1a });
const hornMat = new THREE.MeshLambertMaterial({ color: 0x7a5434 }), hornCapMat = new THREE.MeshStandardMaterial({ color: 0xc8a046, metalness: 0.8, roughness: 0.35 });
function addDrop(d) {
  if (!d || dropViews.has(d.id)) return;
  const g = new THREE.Group();
  if (d.k === 'bandage') {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 14), bandageRollMat);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    for (const [sx, sz] of [[0.04, 0.17], [0.17, 0.04]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.012, sz), crossMat); c.position.y = 0.125; g.add(c); }
  } else {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 12), hornMat);
    horn.rotation.z = Math.PI / 2 - 0.3;
    g.add(horn);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), hornCapMat);
    cap.position.set(-0.2, 0.06, 0);
    cap.rotation.z = Math.PI / 2 - 0.3;
    g.add(cap);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.08, 8), hornCapMat);
    spout.position.set(0.22, -0.06, 0);
    spout.rotation.z = Math.PI / 2 - 0.3;
    g.add(spout);
  }
  g.traverse((o) => { o.castShadow = true; });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: d.k === 'bandage' ? 0x6aff8a : 0xffb040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
  glow.scale.setScalar(0.9);
  g.add(glow);
  g.position.set(d.x, d.y + 0.3, d.z);
  g.userData = { d, glow, t: Math.random() * 6 };
  scene.add(g);
  dropViews.set(d.id, g);
}
function removeDrop(id) {
  const g = dropViews.get(id);
  if (!g) return;
  scene.remove(g);
  g.userData.glow.material.dispose();
  dropViews.delete(id);
}
function clearDrops() {
  for (const id of [...dropViews.keys()]) removeDrop(id);
}
net.on('drop', (m) => addDrop(m.d));
net.on('dropGone', (m) => {
  const g = dropViews.get(m.id);
  if (g && (currentView === 'court' || currentView === 'convoy')) healSparkles(g.position.x, g.position.y - 0.3, g.position.z, m.k === 'bandage' ? 0x6aff8a : 0xffb040, 10);
  removeDrop(m.id);
  if (m.by === me.id) {
    if (m.k === 'bandage') { SFX.bandage(1); toast(`Bandages! Your wounds are bound: +${CORRUPT.drop.heal} blood.`); }
    else { SFX.powderTrickle(1, 1); toast(`A powder horn: +${CORRUPT.drop.powder_n} powder.`); }
  }
});
net.on('siege', (m) => {
  const prev = G.siege;
  G.siege = m;
  if (m.st === 'over' && (!prev || prev.st !== 'over')) showSiegeResults(m.res);
  if (m.st === 'rest' && prev && prev.st === 'fight') {
    regionTitle(`Wave ${m.w} beaten!`, `Catch your breath: the next wave comes in ${CORRUPT.rest} seconds. Change class at the clerk's office.`);
    SFX.bell(0.8);
  }
  if (m.st === 'wait' && prev && prev.st === 'over') {
    $('results').classList.add('hidden');
    G.resultsUntil = 0;
    toast('A new stand begins. Man the windows!');
  }
});
// the Corrupted mode's bar across the top: the wave, and how many of them are left (or the breather's countdown)
function updateSiegeHud() {
  const S = G.siege, bar = $('siegeBar');
  bar.classList.toggle('hidden', !S || G.state !== 'playing');
  if (!S) return;
  const left = Math.max(0, (S.next - net.serverNow()) / 1000);
  let wave, txt, k;
  if (S.st === 'fight') {
    wave = `WAVE ${S.w} / ${S.n}`;
    txt = `${S.left} corrupted left`;
    k = Math.min(1, S.left / Math.max(1, CORRUPT.count(S.w)));
  } else if (S.st === 'over') {
    wave = S.res && S.res.win ? 'THE COURTHOUSE HOLDS' : 'THE COURTHOUSE HAS FALLEN';
    txt = `A new stand in ${Math.ceil(left)}s`;
    k = 0;
  } else {
    wave = S.st === 'wait' ? 'THE DEAD ARE STIRRING' : `WAVE ${S.w} BEATEN`;
    txt = `Wave ${S.w + 1} in ${Math.ceil(left)}s`;
    k = Math.min(1, left / (S.st === 'wait' ? CORRUPT.first : CORRUPT.rest));
  }
  if ($('siegeWave').textContent !== wave) $('siegeWave').textContent = wave;
  if ($('siegeLeft').textContent !== txt) $('siegeLeft').textContent = txt;
  $('siegeFill').style.width = `${(k * 100).toFixed(1)}%`;
  bar.classList.toggle('rest', S.st !== 'fight');
}
// the courthouse's lights flicker, the fissure pulses, mist creeps out of it, the dead moan; their drops bob
let moanT = 3;
function updateCourtFx(dt, time) {
  for (const g of dropViews.values()) {
    g.visible = currentView === 'court';
    g.userData.t += dt;
    g.position.y = g.userData.d.y + 0.3 + Math.sin(g.userData.t * 2.4) * 0.08;
    g.rotation.y += dt * 1.4;
    g.userData.glow.material.opacity = 0.55 + Math.sin(g.userData.t * 5) * 0.15;
  }
  if (currentView !== 'court') return;
  for (const l of courtLights) {
    const u = l.userData;
    l.intensity = u.fire ? u.base * (0.8 + Math.random() * 0.35) : u.pulse ? u.base * (0.65 + Math.sin(time * 1.7) * 0.25 + Math.sin(time * 4.3) * 0.08) : u.base * (0.94 + Math.random() * 0.06);
  }
  // violet mist out of the fissure, and now and then out of an open grave
  if (Math.random() < dt * 6) {
    const p = W.court.mist[Math.floor(Math.random() * W.court.mist.length)];
    spawnParticle({ sprite: true, additive: true, pos: _fv.set(p.x + (Math.random() - 0.5) * 2, 0.2, p.z + (Math.random() - 0.5)), color: 0x9a3aff, opacity: 0.35, size: 1.4 + Math.random(), life: 3, grow: 0.35, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4) });
  }
  if (Math.random() < dt * 1.2 && W.court.graves.length) {
    const p = W.court.graves[Math.floor(Math.random() * W.court.graves.length)];
    spawnParticle({ sprite: true, pos: _fv.set(p.x, 0.15, p.z), color: 0x3a2a4a, opacity: 0.4, size: 1.0, life: 2.5, grow: 0.5, vel: new THREE.Vector3(0, 0.25, 0) });
  }
  // a ground mist drifting over the dead field
  if (Math.random() < dt * 2.5) {
    spawnParticle({ sprite: true, pos: _fv.set(W.court.x + (Math.random() - 0.5) * 110, 0.4, 38 + Math.random() * 70), color: 0x6a5a70, opacity: 0.16, size: 6 + Math.random() * 5, life: 7, grow: 0.08, vel: new THREE.Vector3(0.6 + Math.random() * 0.4, 0.02, (Math.random() - 0.5) * 0.3) });
  }
  // the dead moan as they come
  moanT -= dt;
  if (moanT <= 0) {
    moanT = 1.2 + Math.random() * 2.5;
    let best = null, bd = 40;
    for (const o of G.others.values()) {
      if (!o.z || o.dead || !o.char.root.visible) continue;
      const d = o.char.root.position.distanceTo(camera.position);
      if (d < bd && Math.random() < 0.6) { bd = d; best = o; }
    }
    if (best) SFX.groan(Math.max(0.1, 1 - bd / 40) * 0.8);
  }
  // have a few of them raised ahead of the next wave
  if (G.siege && corruptPool.length < 6 && Math.random() < dt * 4) corruptPool.push(makeCorrupt());
}

// ============================================================== HUD helpers
function updatePurseHud() {
  $('purse').textContent = `${purse.n}¢`;
}
updatePurseHud();
function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 4500);
  while ($('toasts').children.length > 5) $('toasts').firstChild.remove();
}
let titleTimer = 0;
function regionTitle(title, sub) {
  const el = $('regionTitle');
  el.innerHTML = '';
  el.append(title);
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    el.append(s);
  }
  el.classList.add('show');
  clearTimeout(titleTimer);
  titleTimer = setTimeout(() => el.classList.remove('show'), 3500);
}
const fmt = (s) => {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
function scoreTable(list, title, extra = '') {
  const cols = [0, 1].map((team) => {
    const rows = list.filter((r) => r.team === team).sort((a, b) => b.k - a.k || a.d - b.d);
    const total = rows.reduce((a, r) => a + r.k, 0);
    return `<div class="sb-col ${team === 0 ? 'u' : 'c'}"><h3><span>${team === 0 ? '★ Union' : '☠ Confederacy'}</span><span>${total}</span></h3>
      <div class="sb-row sb-head"><span>Soldier</span><span>K / D</span></div>
      ${rows.map((r) => `<div class="sb-row ${r.id === me.id ? 'me' : ''}"><span class="nm">${escapeHtml(r.name)}${r.bot ? '<span class="bot">BOT</span>' : ''}</span><span>${r.k} / ${r.d}</span></div>`).join('')}</div>`;
  });
  return `<div class="sb-title">${title}</div>${extra}<div class="sb-cols">${cols.join('')}</div>`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
// the garrison of the courthouse, by the corrupted they have put down
function siegeTable(list, title, extra = '') {
  const rows = list.filter((r) => !r.z && r.team === 0).sort((a, b) => b.k - a.k || a.d - b.d);
  return `<div class="sb-title">${title}</div>${extra}<div class="sb-cols"><div class="sb-col u"><h3><span>★ The Garrison</span><span>${rows.reduce((a, r) => a + r.k, 0)}</span></h3>
    <div class="sb-row sb-head"><span>Soldier</span><span>Put down / Fell</span></div>
    ${rows.map((r) => `<div class="sb-row ${r.id === me.id ? 'me' : ''}"><span class="nm">${escapeHtml(r.name)}${r.bot ? '<span class="bot">BOT</span>' : ''}</span><span>${r.k} / ${r.d}</span></div>`).join('')}</div></div>`;
}
function showSiegeResults(res) {
  if (!res) return;
  const el = $('results');
  const win = res.win ? `★ ${res.w} WAVES BEATEN ★` : `☠ OVERRUN IN WAVE ${res.w} ☠`;
  const sub = res.win ? (purse.fz ? 'The courthouse holds. The Juggernaut answers to you now: see the recruiting officer.' : 'The courthouse holds!')
    : 'The dead took the courthouse. A new stand begins shortly.';
  el.innerHTML = siegeTable(res.players || [], res.win ? 'The Courthouse Holds' : 'The Courthouse Has Fallen',
    `<div class="res-win" style="color:${res.win ? '#e0c060' : '#c070ff'}">${win}</div><div class="res-sub">${sub}</div>`);
  el.classList.remove('hidden');
  G.resultsUntil = performance.now() + CORRUPT.after * 1000 - 600;
}
function showScoreboard(on) {
  const el = $('scoreboard');
  if (!on) return el.classList.add('hidden');
  if (G.siege) {
    el.innerHTML = siegeTable([...G.roster.values()], `Appomattox · ${G.siege.w ? `Wave ${G.siege.w} of ${G.siege.n}` : 'Before the storm'}`);
    el.classList.remove('hidden');
    return;
  }
  el.innerHTML = scoreTable([...G.roster.values()], G.phase === 'match' ? 'Battle Report' : 'Saloon Roll Call');
  el.classList.remove('hidden');
}
function showResults(r) {
  const win = r.winner === -1 ? 'A BLOODY STALEMATE' : r.winner === 0 ? '★ THE UNION PREVAILS ★' : '☠ THE CONFEDERACY PREVAILS ☠';
  const mine = r.winner === -1 ? 'Neither side gave ground.' : r.winner === me.team ? 'Victory! Drinks are on the house.' : 'Defeat… regroup at the saloon.';
  const color = r.winner === 0 ? '#7f9cff' : r.winner === 1 ? '#ff7a6a' : '#e0b955';
  const el = $('results');
  el.innerHTML = scoreTable(r.players, r.duel ? 'The Duel Is Over' : 'The Battle Is Over',
    `<div class="res-win" style="color:${color}">${win}</div><div class="res-sub">${r.scores[0]} – ${r.scores[1]} · ${mine}</div>`);
  el.classList.remove('hidden');
  G.resultsUntil = performance.now() + 9000;
}

// ============================================================== menu
function syncOptionInputs() {
  for (const id of ['viewSelect', 'viewSelect2']) $(id).value = settings.view;
  for (const id of ['sensInput', 'sensInput2']) $(id).value = settings.sens;
  for (const id of ['volInput', 'volInput2']) $(id).value = settings.vol;
}
syncOptionInputs();
$('nameInput').value = settings.name;
for (const id of ['viewSelect', 'viewSelect2']) $(id).addEventListener('change', (e) => { setZoom(e.target.value === 'third' ? settings.zoom : 0); saveSettings(); syncOptionInputs(); });
for (const id of ['sensInput', 'sensInput2']) $(id).addEventListener('input', (e) => { settings.sens = Number(e.target.value); saveSettings(); syncOptionInputs(); });
for (const id of ['volInput', 'volInput2']) $(id).addEventListener('input', (e) => { settings.vol = Number(e.target.value); SFX.setMasterVolume(settings.vol); saveSettings(); syncOptionInputs(); });
$('resumeBtn').addEventListener('click', () => { SFX.initAudio(); requestLock(); });
$('leaveBtn').addEventListener('click', () => { net.close(); location.reload(); });

async function refreshStatus() {
  if (G.state !== 'menu') return;
  try {
    const s = await (await fetch(STATUS_URL)).json();
    $('menuStatus').textContent = s.players > 0
      ? `${s.players} soldier${s.players === 1 ? '' : 's'} in ${s.rooms} battle${s.rooms === 1 ? '' : 's'} — you'll join them`
      : 'No one on the field yet — bots will fill the ranks';
    const fz = purse.fz ? ' <i>The Juggernaut is yours.</i>' : '';
    $('corruptNote').innerHTML = `Corrupted mode: you and your comrades hold the Appomattox courthouse against waves of the dead. Beat ${CORRUPT.waves} waves to unlock the <b>Juggernaut</b>.${fz}`
      + (s.corrupted ? ` <span>${s.corrupted} holding it now.</span>` : '');
  } catch {
    $('menuStatus').textContent = 'Server unreachable';
  }
}
refreshStatus();
setInterval(refreshStatus, 4000);

// mode: '' for the public war, 'corrupted' to hold the courthouse (the Fallen update)
async function joinGame(mode) {
  const name = $('nameInput').value.trim().slice(0, 16) || `Pvt. ${['Smith', 'Jones', 'Brown', 'Miller', 'Davis', 'Wilson'][Math.floor(Math.random() * 6)]}`;
  settings.name = name;
  saveSettings();
  SFX.initAudio();
  SFX.setMasterVolume(settings.vol);
  $('playBtn').disabled = $('corruptBtn').disabled = true;
  $('menuStatus').textContent = mode === 'corrupted' ? 'Riding for Appomattox…' : 'Finding a battle…';
  try {
    await net.connect(name, purse, duelToken(), mode);
  } catch (err) {
    $('menuStatus').textContent = err.message;
    $('playBtn').disabled = $('corruptBtn').disabled = false;
    return;
  }
  G.state = 'playing';
  $('menu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  requestLock();
}
$('playBtn').addEventListener('click', () => joinGame(''));
$('corruptBtn').addEventListener('click', () => joinGame('corrupted'));
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('playBtn').click(); });
// back from a duel (or off to one): straight into the game
try {
  if (sessionStorage.getItem('uncivil.auto')) {
    sessionStorage.removeItem('uncivil.auto');
    if (settings.name) $('nameInput').value = settings.name;
    $('menuStatus').textContent = duelToken() ? 'Riding out to the duel…' : 'Rejoining the war…';
    setTimeout(() => $('playBtn').click(), 50);
  }
} catch {}

// ============================================================== flame traps, float glows, and effects on soldiers
// a disc of light laid flat on the ground: the trap's faint orange glow, Float's vivid blue
function groundTexture(inner, outer, cracks) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 6, 128, 128, 126);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  if (cracks) {
    // glowing cracks in the earth
    x.strokeStyle = 'rgba(255, 200, 120, 0.85)';
    x.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, r = 12;
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      while (r < 100) {
        r += 10 + Math.random() * 14;
        a += (Math.random() - 0.5) * 0.5;
        x.lineWidth = Math.max(0.8, 3 - r / 40);
        x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      }
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const trapTex = groundTexture('rgba(255,150,60,0.95)', 'rgba(220,70,10,0.45)', true);
const floatTex = groundTexture('rgba(150,235,255,1)', 'rgba(30,140,255,0.55)', false);
const discGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function groundDisc(tex, size, opacity) {
  const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.scale.set(size, 1, size);
  m.renderOrder = 2;
  scene.add(m);
  return m;
}
const traps = new Map();
function addTrap(t) {
  if (traps.has(t.id)) return;
  const mesh = groundDisc(trapTex, TRAP.radius * 2.1, 0.3);
  mesh.position.set(t.x, t.y + 0.05, t.z);
  traps.set(t.id, { ...t, mesh, flare: 0.8, emberT: 0 });
  if (regionOf(t.x) === currentRegion) for (let i = 0; i < 10; i++) spawnParticle({ sprite: true, additive: true, pos: _v.set(t.x + (Math.random() - 0.5) * 1.6, t.y + 0.2, t.z + (Math.random() - 0.5) * 1.6), color: 0xff8a30, opacity: 0.8, size: 0.4, life: 0.6, grow: 1, vel: new THREE.Vector3(0, 1.5, 0) });
}
function removeTrap(id) {
  const tr = traps.get(id);
  if (!tr) return;
  scene.remove(tr.mesh);
  tr.mesh.material.dispose();
  traps.delete(id);
}
function updateTraps(dt, time) {
  for (const tr of traps.values()) {
    const vis = currentRegion === 'field' && regionOf(tr.x) === 'field';
    tr.mesh.visible = vis;
    if (!vis) continue;
    tr.flare = Math.max(0, tr.flare - dt * 2.2);
    tr.mesh.material.opacity = 0.22 + Math.sin(time * 2.6 + tr.id) * 0.05 + Math.random() * 0.03 + tr.flare * 0.75;
    tr.emberT -= dt;
    if (tr.emberT <= 0) {
      tr.emberT = tr.flare > 0.1 ? 0.03 : 0.35 + Math.random() * 0.4;
      const a = Math.random() * Math.PI * 2, r = Math.random() * TRAP.radius * 0.9;
      _v.set(tr.x + Math.cos(a) * r, tr.y + 0.08, tr.z + Math.sin(a) * r);
      if (tr.flare > 0.1) spawnParticle({ sprite: true, additive: true, pos: _v, color: Math.random() < 0.5 ? 0xffa040 : 0xff5a10, opacity: 0.9, size: 0.5, life: 0.5, grow: 1.2, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 2 + Math.random(), (Math.random() - 0.5) * 0.4) });
      else spawnParticle({ pos: _v, mat: emberMat, geo: starGeo, size: 0.25, life: 0.8, gravity: -1.2, vel: new THREE.Vector3(0, 0.4, 0) });
    }
  }
}
// Float: a vivid blue glow under whoever is aiming a leap, and (for me) the arc and the landing circle
const floatMat = new THREE.MeshBasicMaterial({ color: 0x7fe0ff });
const floatGlows = new Map();
function floatGlow(key, x, y, z, time) {
  let g = floatGlows.get(key);
  if (!g) {
    g = groundDisc(floatTex, 2.4, 0.6);
    floatGlows.set(key, g);
  }
  g.visible = true;
  g.userData.used = true;
  g.position.set(x, env.groundAt(x, z, y + 0.3) + 0.04, z);
  g.material.opacity = 0.55 + Math.sin(time * 6) * 0.12;
  g.rotation.y = time * 0.8;
}
const ARC_N = 28;
const arcDotMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0x6fd8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const arcDots = [];
for (let i = 0; i < ARC_N; i++) {
  const d = new THREE.Sprite(arcDotMat);
  d.scale.setScalar(0.22);
  d.visible = false;
  scene.add(d);
  arcDots.push(d);
}
const arcLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 48 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x4fc8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
arcLine.frustumCulled = false;
arcLine.visible = false;
scene.add(arcLine);
const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
const ringFill = groundDisc(floatTex, 1.5, 0.45);
ringMesh.add(ringFill);
ringFill.position.y = -0.01;
ringFill.scale.set(1.5, 1, 1.5);
ringMesh.visible = false;
scene.add(ringMesh);
const _ft = new THREE.Vector3();
function updateFloatAim(time) {
  for (const g of floatGlows.values()) g.userData.used = false;
  const aiming = me.floatAim && !me.dead && me.weapon === SPELLBOOK && !me.burn;
  if (me.floatAim && (performance.now() > me.floatAim.until || me.weapon !== SPELLBOOK || me.dead || me.burn)) {
    if (performance.now() > me.floatAim.until && !me.dead) toast('The Float spell faded before you leapt.');
    me.floatAim = null;
  }
  if (aiming) {
    floatGlow('me', me.x, me.y, me.z, time);
    const tg = floatTargetNow(_ft);
    me.floatTarget = tg.clone();
    const v = leapVelocity(tg.x, tg.y, tg.z);
    const pos = arcLine.geometry.attributes.position;
    for (let i = 0; i < 48; i++) {
      const t = (i / 47) * v.T;
      pos.setXYZ(i, me.x + v.vx * t, me.y + 0.9 + v.vy * t - 0.5 * PLAYER.G * t * t - (0.9 * i) / 47, me.z + v.vz * t);
    }
    pos.needsUpdate = true;
    arcLine.visible = true;
    // dots flowing along the arc towards the landing
    for (let i = 0; i < ARC_N; i++) {
      const k = ((i + time * 3) % ARC_N) / ARC_N, t = k * v.T;
      arcDots[i].visible = true;
      arcDots[i].position.set(me.x + v.vx * t, me.y + 0.9 + v.vy * t - 0.5 * PLAYER.G * t * t - 0.9 * k, me.z + v.vz * t);
      arcDots[i].scale.setScalar(0.12 + Math.sin(k * Math.PI) * 0.16);
    }
    ringMesh.visible = true;
    ringMesh.position.set(tg.x, tg.y + 0.06, tg.z);
    const pulse = 1 + Math.sin(time * 7) * 0.08;
    ringMesh.scale.set(pulse, 1, pulse);
  } else {
    me.floatTarget = null;
    arcLine.visible = ringMesh.visible = false;
    for (const d of arcDots) d.visible = false;
  }
}
// fire, goo, leaping sparkles and hot-gun embers on any soldier; fx: per-soldier timers
const greenMat = new THREE.MeshLambertMaterial({ color: 0x5fd83a, emissive: 0x1f6a10 });
const _hp = new THREE.Vector3(), _hp2 = new THREE.Vector3();
function soldierFx(fx, char, dt, f, yaw, near) {
  const p = char.root.position;
  const burn = f & CF.ENGULF ? 2 : f & CF.BURN ? 1 : 0;
  fx.fireT = (fx.fireT || 0) - dt;
  if (burn && fx.fireT <= 0) {
    fx.fireT = burn === 2 ? 0.035 : 0.06;
    const n = burn === 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      if (burn === 2) {
        // flames over the whole body lying on its back
        const along = Math.random() * 1.5 - 0.1, side = (Math.random() - 0.5) * 0.6;
        const bx = Math.sin(yaw), bz = Math.cos(yaw);
        _v.set(p.x + bx * along + bz * side, p.y + 0.2 + Math.random() * 0.25, p.z + bz * along - bx * side);
      } else {
        (Math.random() < 0.5 ? char.handR : char.handL).getWorldPosition(_v);
        _v.x += (Math.random() - 0.5) * 0.3; _v.y += Math.random() * 0.2; _v.z += (Math.random() - 0.5) * 0.3;
      }
      spawnParticle({ sprite: true, additive: true, pos: _v, color: Math.random() < 0.4 ? 0xffd070 : 0xff6a1a, opacity: 0.9, size: burn === 2 ? 0.5 : 0.3, life: 0.35 + Math.random() * 0.3, grow: 0.6, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.4 + Math.random(), (Math.random() - 0.5) * 0.4) });
    }
    if (burn === 2 && Math.random() < 0.25) spawnParticle({ sprite: true, pos: _v, color: 0x3a3530, opacity: 0.45, size: 0.6, life: 1.6, grow: 0.9, vel: new THREE.Vector3(0, 1.2, 0) });
    if (near && Math.random() < 0.12) SFX.crackle(Math.max(0, 1 - p.distanceTo(camera.position) / 20) * (burn === 2 ? 1 : 0.5));
  }
  fx.gooT = (fx.gooT || 0) - dt;
  if (f & CF.STICK && fx.gooT <= 0) {
    fx.gooT = 0.25 + Math.random() * 0.3;
    (Math.random() < 0.5 ? char.handR : char.handL).getWorldPosition(_hp);
    spawnParticle({ pos: _hp, mat: greenMat, geo: dropGeo, size: 0.8, life: 0.7, gravity: 9, vel: new THREE.Vector3(0, -0.3, 0) });
  }
  fx.leapT = (fx.leapT || 0) - dt;
  if (f & CF.LEAP && fx.leapT <= 0) {
    fx.leapT = 0.03;
    spawnParticle({ pos: _v.set(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.2 + Math.random() * 1.2, p.z + (Math.random() - 0.5) * 0.5), mat: floatMat, geo: starGeo, size: 0.45, life: 0.6, gravity: 0, spin: 8, vel: new THREE.Vector3(0, 0, 0) });
  }
  fx.floatT = (fx.floatT || 0) - dt;
  if (f & CF.FLOATGUN && fx.floatT <= 0 && char.floatGun.group.visible) {
    fx.floatT = 0.07;
    char.floatGun.muzzleWorld(_hp);
    spawnParticle({ pos: _hp, mat: floatMat, geo: starGeo, size: 0.3, life: 0.6, gravity: -0.5, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.4) });
  }
  // the newer spells: embers off an angry soldier, sparks off a crackling hand, a green shimmer while a tonic holds
  const g2 = fx === me ? (firstPerson() ? 0 : myG2()) : fx.g2 || 0;
  fx.rageT = (fx.rageT || 0) - dt;
  if (g2 & F2.RAGE && fx.rageT <= 0) {
    fx.rageT = 0.09;
    _v.set(p.x + (Math.random() - 0.5) * 0.6, p.y + 0.4 + Math.random() * 1.3, p.z + (Math.random() - 0.5) * 0.6);
    spawnParticle({ pos: _v, mat: emberMat, geo: starGeo, size: 0.25, life: 0.6, gravity: -2, spin: 8, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6, (Math.random() - 0.5) * 0.4) });
  }
  fx.zapT = (fx.zapT || 0) - dt;
  if (g2 & F2.ZAP && fx.zapT <= 0 && char.charms.lightning.visible) {
    fx.zapT = 0.08;
    char.charms.lightning.getWorldPosition(_hp);
    spawnParticle({ pos: _hp, mat: floatMat, geo: starGeo, size: 0.22, life: 0.3, gravity: 0, spin: 12, vel: new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2) });
    if (near && Math.random() < 0.15) SFX.crackle(Math.max(0, 1 - p.distanceTo(camera.position) / 15) * 0.4);
  }
  fx.tonicT = (fx.tonicT || 0) - dt;
  if (g2 & F2.TONICUP && fx.tonicT <= 0) {
    fx.tonicT = 0.3;
    const a = Math.random() * Math.PI * 2;
    spawnParticle({ sprite: true, additive: true, pos: _v.set(p.x + Math.cos(a) * 0.5, p.y + 0.3 + Math.random() * 1.2, p.z + Math.sin(a) * 0.5), color: 0x5affb0, opacity: 0.5, size: 0.18, life: 0.8, vel: new THREE.Vector3(0, 0.5, 0) });
  }
  fx.hotT = (fx.hotT || 0) - dt;
  if (f & CF.HOT && fx.hotT <= 0 && char.musket.visible) {
    fx.hotT = 0.12;
    char.muzzleWorld(_hp);
    spawnParticle({ pos: _hp, mat: emberMat, geo: starGeo, size: 0.2, life: 0.5, gravity: -1.5, vel: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.3, (Math.random() - 0.5) * 0.2) });
  }
  // the fife: notes drifting up from its end; anyone within earshot: now and then a golden note over the head
  fx.noteT = (fx.noteT || 0) - dt;
  if (f & CF.FIFE && fx.noteT <= 0 && char.fife.visible) {
    fx.noteT = 0.3 + Math.random() * 0.15;
    char.fife.userData.end.getWorldPosition(_hp);
    spawnParticle({ sprite: true, map: noteTex, pos: _hp, color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)], opacity: 0.95, size: 0.24, life: 1.5, grow: 0.15, vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5) });
  }
  // a floating instrument: notes drifting up from it too
  fx.fnoteT = (fx.fnoteT || 0) - dt;
  if (char.floatInst.group.visible && fx.fnoteT <= 0) {
    fx.fnoteT = 0.3 + Math.random() * 0.15;
    char.floatInst.endWorld(_hp);
    spawnParticle({ sprite: true, map: noteTex, pos: _hp, color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)], opacity: 0.95, size: 0.24, life: 1.5, grow: 0.15, vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5) });
  }
  fx.inspT = (fx.inspT || 0) - dt;
  if (f & CF.INSPIRED && fx.inspT <= 0) {
    fx.inspT = 0.9 + Math.random() * 0.7;
    spawnParticle({ sprite: true, map: noteTex, pos: _hp.set(p.x + (Math.random() - 0.5) * 0.4, p.y + 2.05, p.z + (Math.random() - 0.5) * 0.4), color: 0xffd25a, opacity: 0.85, size: 0.16, life: 1.0, grow: 0.1, vel: new THREE.Vector3(0, 0.5, 0) });
  }
}

// ============================================================== the newest spells: bodies, gardens, daggers, clouds, ghost fire
// ---- bodies: a fallen soldier lies where he fell for CORPSE.life seconds (a comrade's Revive can raise him)
const corpses = new Map();
// bodies come and go all battle long: their figures are kept and reused, one pile per side
const corpsePool = [[], []];
function addCorpse(m, settled = false) {
  if (corpses.has(m.id)) return;
  const team = m.team === 1 ? 1 : 0;
  const char = corpsePool[team].pop() || new Character(team, '', false);
  char.setDead(false);
  char.setClass(m.cls | 0, WEAPONS[m.g] ? m.g : undefined, m.b, m.s1 ?? -1);
  char.root.position.set(m.x, m.y, m.z);
  char.root.rotation.y = m.yaw;
  char.setDead(true);
  // one that fell before I came already lies still
  char.deadT = settled ? 5 : 0;
  scene.add(char.root);
  corpses.set(m.id, { id: m.id, pid: m.pid, team: m.team, char, x: m.x, y: m.y, z: m.z, until: performance.now() + (+m.left || CORPSE.life) * 1000 });
}
function removeCorpse(id, rose) {
  const c = corpses.get(id);
  if (!c) return;
  corpses.delete(id);
  if (rose && c.char.root.visible) healSparkles(c.x, c.y, c.z, 0xfff4c0, 24);
  scene.remove(c.char.root);
  if (corpsePool[c.team === 1 ? 1 : 0].length < 24) corpsePool[c.team === 1 ? 1 : 0].push(c.char);
  else c.char.dispose();
}
const corpseOf = (pid) => { for (const c of corpses.values()) if (c.pid === pid) return c; return null; };
function updateCorpses(dt, time) {
  const now = performance.now();
  for (const c of corpses.values()) {
    // while the soldier himself still lies there dead, his own body is what shows
    const o = G.others.get(c.pid);
    const stillDown = c.pid === me.id ? me.dead : !!(o && o.dead && o.char.root.visible && o.char.root.position.distanceTo(c.char.root.position) < 1.5);
    c.char.root.visible = currentRegion === 'field' && !stillDown;
    if (!c.char.root.visible) continue;
    // the last two seconds: it sinks into the earth
    const left = (c.until - now) / 1000;
    c.char.root.position.y = c.y - (left < 2 ? (2 - left) * 0.35 : 0);
    c.char.animate(dt, { moving: false, sprint: false, ground: true, sit: false, dance: false, piano: false, pitch: 0 }, time);
  }
}
// the body Revive would raise: a comrade's, close by, the one under the crosshair if there is one
function corpseToRevive() {
  camera.getWorldDirection(_aim);
  let best = null, bd = Infinity;
  for (const c of corpses.values()) {
    if (c.team !== me.team || c.pid === me.id) continue;
    const d = Math.hypot(c.x - me.x, c.z - me.z);
    if (d > REVIVE.reach || Math.abs(c.y - me.y) > 3) continue;
    // a comrade already back in the fight can't be raised
    const o = G.others.get(c.pid);
    if (o && !o.dead && o.char.root.visible && regionOf(o.char.root.position.x) === 'field') continue;
    const tx = c.x - camera.position.x, ty = c.y + 0.3 - camera.position.y, tz = c.z - camera.position.z;
    const L = Math.hypot(tx, ty, tz) || 1;
    const score = d - ((tx * _aim.x + ty * _aim.y + tz * _aim.z) / L) * 3;
    if (score < bd) { bd = score; best = c; }
  }
  return best;
}

// ---- the garden (Mend + Stick + Tempo): green glowing ground, flowers and vines
const gardenTex = groundTexture('rgba(130,255,110,0.9)', 'rgba(40,160,40,0.4)', false);
const gardens = new Map();
const petalCols = [0xff6aa0, 0xffe066, 0xffffff, 0xb08aff, 0xff8a3a];
const stemMat = new THREE.MeshLambertMaterial({ color: 0x2f8a2a });
const vineMat = new THREE.MeshLambertMaterial({ color: 0x3a9a2a });
const flowerGeo = new THREE.SphereGeometry(0.07, 6, 4);
const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4);
function addGarden(m) {
  if (gardens.has(m.id)) return;
  const g = new THREE.Group();
  g.position.set(m.x, m.y, m.z);
  const disc = groundDisc(gardenTex, GARDEN.radius * 2.1, 0.55);
  disc.position.y = 0.04;
  g.add(disc);
  // flowers and vines scattered over it, each following the ground
  const blooms = [];
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * GARDEN.radius * 0.95;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const gy = env.groundAt(m.x + x, m.z + z, m.y + 1) - m.y;
    const f = new THREE.Group();
    f.position.set(x, gy, z);
    const h = 0.15 + Math.random() * 0.3;
    const stem = new THREE.Mesh(stemGeo, i % 3 === 0 ? vineMat : stemMat);
    stem.scale.y = h;
    stem.position.y = h / 2;
    f.add(stem);
    if (i % 3) {
      const head = new THREE.Mesh(flowerGeo, healMats[`p${i % 5}`] || (healMats[`p${i % 5}`] = new THREE.MeshLambertMaterial({ color: petalCols[i % 5], emissive: petalCols[i % 5], emissiveIntensity: 0.25 })));
      head.position.y = h;
      head.scale.set(1, 0.5, 1);
      f.add(head);
    } else {
      // a curling vine: a few leaning segments
      stem.rotation.z = (Math.random() - 0.5) * 1.2;
    }
    f.scale.setScalar(0.01);
    g.add(f);
    blooms.push({ f, at: Math.random() * 1.2 });
  }
  scene.add(g);
  gardens.set(m.id, { g, disc, blooms, t: 0, x: m.x, y: m.y, z: m.z, team: m.team, until: performance.now() + (+m.left || GARDEN.dur) * 1000, motesT: 0 });
}
function removeGarden(id) {
  const g = gardens.get(id);
  if (!g) return;
  gardens.delete(id);
  scene.remove(g.g);
}
function updateGardens(dt, time) {
  const now = performance.now();
  for (const g of gardens.values()) {
    g.g.visible = currentRegion === 'field';
    g.t += dt;
    const left = (g.until - now) / 1000;
    const fade = Math.max(0, Math.min(1, left / 1.5));
    g.disc.material.opacity = (0.4 + Math.sin(time * 2.2) * 0.1) * fade;
    // the flowers spring up, and wilt away at the end
    for (const b of g.blooms) b.f.scale.setScalar(Math.max(0.01, Math.min(1, (g.t - b.at) * 2.5)) * Math.max(0.01, fade));
    g.motesT -= dt;
    if (g.g.visible && g.motesT <= 0 && left > 0.5) {
      g.motesT = 0.08;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * GARDEN.radius;
      spawnParticle({ sprite: true, additive: true, pos: _v.set(g.x + Math.cos(a) * r, g.y + 0.2, g.z + Math.sin(a) * r), color: 0x8aff6a, opacity: 0.6, size: 0.18, life: 1.2, vel: new THREE.Vector3(0, 0.7, 0) });
    }
  }
}

// ---- the blood dagger (Mend + Ignis + Float): a red blade of light flying straight
const daggers = new Map();
const daggerMat = new THREE.MeshBasicMaterial({ color: 0xff2a4a });
const daggerGeo = new THREE.ConeGeometry(0.06, 0.5, 6).rotateX(-Math.PI / 2);
const daggerGlowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a4a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 });
function spawnDagger(key, x, y, z, dx, dy, dz, mine) {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(daggerGeo, daggerMat);
  g.add(blade);
  const gl = new THREE.Sprite(daggerGlowMat);
  gl.scale.setScalar(0.6);
  g.add(gl);
  g.position.set(x, y, z);
  g.lookAt(x + dx, y + dy, z + dz);
  scene.add(g);
  daggers.set(key, { key, g, x, y, z, dx, dy, dz, gone: 0, mine });
  return daggers.get(key);
}
function endDagger(key, at, hit) {
  const d = daggers.get(key);
  if (d) { scene.remove(d.g); daggers.delete(key); }
  if (at && regionOf(at.x) === currentRegion) {
    for (let i = 0; i < 10; i++) spawnParticle({ pos: at, mat: daggerMat, geo: starGeo, size: 0.4, life: 0.5, gravity: 4, spin: 10, vel: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3) });
    if (hit) bloodFx(at, 1.2);
  }
}
function updateDaggers(dt) {
  for (const d of daggers.values()) {
    const step = DAGGER.speed * dt;
    // my own copy stops at the first wall (the server says what it struck)
    const t = d.mine ? raycastWorld(env, d.x, d.y, d.z, d.dx, d.dy, d.dz, step, me.team) : step;
    d.x += d.dx * Math.min(t, step); d.y += d.dy * Math.min(t, step); d.z += d.dz * Math.min(t, step);
    d.gone += step;
    d.g.position.set(d.x, d.y, d.z);
    d.g.visible = regionOf(d.x) === currentRegion;
    if (Math.random() < 0.6) spawnParticle({ sprite: true, additive: true, pos: d.g.position, color: 0xff3a5a, opacity: 0.6, size: 0.25, life: 0.3, grow: 0.3, vel: new THREE.Vector3(0, 0, 0) });
    if (t < step || d.gone > DAGGER.range + 5) { scene.remove(d.g); daggers.delete(d.key); }
  }
}
// a thread of blood and blue mana drawn from the victim back into the Warlock
function drainFx(fromId, toId) {
  const a = soldierPos(fromId), b = soldierPos(toId);
  if (!a || !b) return;
  for (let i = 0; i < 16; i++) {
    const k = i / 16;
    const p = a.clone().lerp(b, k);
    p.y += 1.1 + Math.sin(k * Math.PI) * 0.6;
    spawnParticle({ sprite: true, additive: true, pos: p, color: i % 2 ? 0xff2a4a : 0x5a9aff, opacity: 0.7, size: 0.22, life: 0.35 + k * 0.4, grow: 0.2, vel: new THREE.Vector3((b.x - a.x) * 0.6, 0.2, (b.z - a.z) * 0.6) });
  }
}

// ---- the dark cloud (Float + Hide): a churning mass of black smoke creeping across the field
const clouds = new Map();
const cloudMat = () => new THREE.SpriteMaterial({ map: smokeTex, color: 0x120e18, transparent: true, opacity: 0.85, depthWrite: false, fog: true });
function addCloud(m) {
  if (clouds.has(m.id)) return;
  const g = new THREE.Group();
  const puffs = [];
  for (let i = 0; i < 46; i++) {
    const sp = new THREE.Sprite(cloudMat());
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * CLOUD.radius * 0.9;
    const base = { x: Math.cos(a) * r, y: 0.3 + Math.random() * 3.6, z: Math.sin(a) * r, s: 2.4 + Math.random() * 2.4, ph: Math.random() * 6 };
    sp.scale.setScalar(base.s);
    g.add(sp);
    puffs.push({ sp, ...base });
  }
  g.position.set(m.x, m.y, m.z);
  scene.add(g);
  clouds.set(m.id, { g, puffs, x: m.x, y: m.y, z: m.z, vx: +m.vx || 0, vz: +m.vz || 0, until: performance.now() + (+m.left || CLOUD.dur) * 1000, t: 0 });
}
function removeCloud(id) {
  const c = clouds.get(id);
  if (!c) return;
  clouds.delete(id);
  scene.remove(c.g);
  for (const p of c.puffs) p.sp.material.dispose();
}
function updateClouds(dt, time) {
  const now = performance.now();
  for (const c of clouds.values()) {
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.y += (groundHeight(c.x, c.z) - c.y) * Math.min(1, dt * 2);
    c.g.position.set(c.x, c.y, c.z);
    c.g.visible = currentRegion === 'field';
    c.t += dt;
    const left = (c.until - now) / 1000;
    const k = Math.min(1, c.t / 1.2) * Math.max(0, Math.min(1, left / 2));
    for (const p of c.puffs) {
      p.sp.position.set(p.x + Math.sin(time * 0.5 + p.ph) * 0.5, p.y + Math.sin(time * 0.7 + p.ph * 2) * 0.25, p.z + Math.cos(time * 0.4 + p.ph) * 0.5);
      p.sp.material.opacity = 0.82 * k;
      p.sp.material.rotation = time * 0.1 + p.ph;
    }
  }
}

// ---- Ghost Fire (Ignis + Hide): a cone of white, ghostly flame
function ghostFireFx(o, dx, dz) {
  if (regionOf(o.x) !== currentRegion) return;
  const L = Math.hypot(dx, dz) || 1;
  dx /= L; dz /= L;
  for (let i = 0; i < 70; i++) {
    const a = (Math.random() - 0.5) * 2 * GHOSTFIRE.cone, sp = 9 + Math.random() * 9;
    const ca = Math.cos(a), sa = Math.sin(a);
    const vx = (dx * ca - dz * sa) * sp, vz = (dz * ca + dx * sa) * sp;
    spawnParticle({ sprite: true, additive: true, pos: _v.set(o.x + dx * 0.6, o.y - 0.2 + (Math.random() - 0.5) * 0.4, o.z + dz * 0.6), color: Math.random() < 0.5 ? 0xf4f8ff : 0xb8d0ff,
      opacity: 0.75, size: 0.35 + Math.random() * 0.4, life: 0.7 + Math.random() * 0.4, grow: 1.6, vel: new THREE.Vector3(vx, (Math.random() - 0.3) * 1.5, vz) });
  }
  const d = o.distanceTo(camera.position);
  SFX.fireThrow(Math.max(0, 1 - d / 40));
}
// white flames licking over something (a point and a rough radius)
// real flames (red-hot shot, burning canister): orange and red, with dark smoke above
function realFlames(x, y, z, r, h, n = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
    spawnParticle({ sprite: true, additive: true, pos: _v.set(x + Math.cos(a) * rr, y + Math.random() * h * 0.7, z + Math.sin(a) * rr), color: Math.random() < 0.5 ? 0xffa030 : Math.random() < 0.5 ? 0xff5a10 : 0xffd070,
      opacity: 0.85, size: 0.45 + Math.random() * 0.6, life: 0.4 + Math.random() * 0.35, grow: 0.8, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.8 + Math.random() * 1.4, (Math.random() - 0.5) * 0.4) });
    if (Math.random() < 0.3) spawnParticle({ sprite: true, pos: _v.set(x + Math.cos(a) * rr, y + h, z + Math.sin(a) * rr), color: 0x2a2622, opacity: 0.45, size: 1.1, life: 2.2, grow: 1.2, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.4 + Math.random(), (Math.random() - 0.5) * 0.6) });
  }
}
// spherical case shot bursting overhead: a white puff, and its balls whipping down onto the ground below
function caseBurstFx(at) {
  const d = at.distanceTo(camera.position);
  SFX.grenadeBoom(Math.max(0.05, 0.8 - d / 120), d);
  shake = Math.max(shake, Math.max(0, 0.4 - d / 40));
  for (let i = 0; i < 3; i++) spawnParticle({ sprite: true, additive: true, pos: at, color: 0xfff2c0, opacity: 1, size: 1.2, life: 0.12, grow: 5, vel: new THREE.Vector3() });
  for (let i = 0; i < 10; i++) spawnParticle({ sprite: true, pos: at, color: 0xe8e4dc, opacity: 0.7, size: 1.4, life: 2.6, grow: 1.4, vel: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 3) });
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * AMMOBOX.radius;
    const gx = at.x + Math.cos(a) * r, gz = at.z + Math.sin(a) * r;
    setTimeout(() => impactPuff(new THREE.Vector3(gx, groundHeight(gx, gz), gz), 0.5), 60 + Math.random() * 220);
  }
}
// burning canister: a roaring tongue of fire from the muzzle
function hotCanFx(o, dx, dy, dz) {
  const d = o.distanceTo(camera.position);
  SFX.cannonBoom?.(Math.max(0.05, 1 - d / 150), d);
  SFX.catchFire(Math.max(0, 1 - d / 40), true);
  const R = AMMOBOX.hotcan.range;
  for (let i = 0; i < 60; i++) {
    const t = Math.random(), sp = AMMOBOX.hotcan.cone * t * R;
    const v = new THREE.Vector3(dx * R * 1.6 + (Math.random() - 0.5) * sp * 2.4, dy * R * 1.6 + (Math.random() - 0.3) * sp, dz * R * 1.6 + (Math.random() - 0.5) * sp * 2.4).multiplyScalar(0.6 + Math.random() * 0.5);
    spawnParticle({ sprite: true, additive: true, pos: o, color: i % 3 ? 0xff7a20 : 0xffd070, opacity: 0.9, size: 0.6 + Math.random() * 0.8, life: 0.45 + Math.random() * 0.3, grow: 2.4, vel: v });
  }
  for (let i = 0; i < 14; i++) spawnParticle({ sprite: true, pos: o, color: 0x2e2a26, opacity: 0.6, size: 1.3, life: 2.4, grow: 1, vel: new THREE.Vector3(dx * 6 + (Math.random() - 0.5) * 2, 1 + Math.random() * 2, dz * 6 + (Math.random() - 0.5) * 2) });
}
function ghostFlames(x, y, z, r, h, n = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
    spawnParticle({ sprite: true, additive: true, pos: _v.set(x + Math.cos(a) * rr, y + Math.random() * h, z + Math.sin(a) * rr), color: Math.random() < 0.6 ? 0xf0f4ff : 0xa8c4ff,
      opacity: 0.8, size: 0.35 + Math.random() * 0.45, life: 0.45 + Math.random() * 0.35, grow: 0.7, vel: new THREE.Vector3((Math.random() - 0.5) * 0.3, 1.6 + Math.random() * 1.2, (Math.random() - 0.5) * 0.3) });
  }
}
// burnable cover: burning (white flames) and burned down (gone till the next battle)
const BURN_GROUPS = new Map(W.burn.map((g) => [g.id, g]));
const coverBurning = new Map();
// works burning with real fire rather than ghostly (by structure id)
const structFire = new Set();
// a piece catching: secs, how long it burns for (ghostly fire: GHOSTFIRE.burn), left: how long it has to go
function coverBurn(id, fire = false, secs = 0, left = 0) {
  const g = BURN_GROUPS.get(id);
  if (!g || coverBurning.has(id) || env.burned.has(id)) return;
  const dur = secs > 0 ? secs : fire ? (g.fuel || 6 + g.r * 3) : GHOSTFIRE.burn;
  const t = left > 0 ? Math.max(0, dur - left) : 0;
  coverBurning.set(id, { g, y: g.y0 != null ? g.y0 : groundHeight(g.x, g.z), h: g.fh || (g.crop ? 1.4 : 2.6), t, dur, fire });
  if (t > 0) statics.setChar(id, coverCharK(t / dur, fire));
  const d = Math.hypot(g.x - camera.position.x, g.z - camera.position.z);
  if (currentRegion === 'field' && t === 0) SFX.catchFire(Math.max(0, 1 - d / 50) * 0.7, true);
}
// how black a piece is k of the way through its burning (real fire chars it; ghostly fire only greys it)
const coverCharK = (k, fire) => (fire ? Math.min(1, k * 1.25) : Math.min(0.45, k * 0.6));
// burned down pieces still smoke for a while: id -> {g, y, until (s left)}
const coverSmolder = new Map();
function coverBurnt(id, quiet = false) {
  const b = coverBurning.get(id);
  coverBurning.delete(id);
  env.burned.add(id);
  statics.setBurned(id, true);
  const g = BURN_GROUPS.get(id);
  if (!quiet && g && currentRegion === 'field') {
    const y = g.y0 != null ? g.y0 : groundHeight(g.x, g.z);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * g.r;
      spawnParticle({ sprite: true, pos: _v.set(g.x + Math.cos(a) * r, y + 0.3 + Math.random() * 1.5, g.z + Math.sin(a) * r), color: 0x8a8e9a, opacity: 0.6, size: 0.9, life: 1.8, grow: 1.4, vel: new THREE.Vector3((Math.random() - 0.5), 1 + Math.random(), (Math.random() - 0.5)) });
    }
    // real fire: embers fall, and what's left smoulders
    if (b && b.fire) {
      for (let i = 0; i < 12; i++) spawnParticle({ sprite: true, additive: true, pos: _v.set(g.x + (Math.random() - 0.5) * g.r, y + Math.random() * (b.h || 2), g.z + (Math.random() - 0.5) * g.r), color: 0xff8a30, opacity: 0.9, size: 0.12 + Math.random() * 0.1, life: 1 + Math.random(), gravity: 4, vel: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2) });
      coverSmolder.set(id, { g, y: g.crop ? groundHeight(g.x, g.z) : Math.min(y, groundHeight(g.x, g.z) + 0.2), left: 18 + Math.random() * 10 });
    }
    SFX.woodHit(Math.max(0, 1 - Math.hypot(g.x - camera.position.x, g.z - camera.position.z) / 50) * 0.6);
  }
}
// a roof bay caving in, its walls gone: it drops into the house in a cloud of dust (and sparks, if it was burning)
function coverFall(id) {
  const b = coverBurning.get(id);
  coverBurning.delete(id);
  env.burned.add(id);
  const g = BURN_GROUPS.get(id);
  if (!g || currentRegion !== 'field') return statics.setBurned(id, true);
  const y = g.y0 != null ? g.y0 : groundHeight(g.x, g.z);
  statics.fall(id, g.x, y, g.z, Math.random() < 0.5 ? -1 : 1);
  const d = Math.hypot(g.x - camera.position.x, g.z - camera.position.z);
  setTimeout(() => {
    const gy = groundHeight(g.x, g.z);
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * g.r;
      spawnParticle({ sprite: true, pos: _v.set(g.x + Math.cos(a) * r, gy + 0.4 + Math.random() * 1.2, g.z + Math.sin(a) * r).clone(), color: 0x8a7a64, opacity: 0.6, size: 1.2, life: 2.4, grow: 1.8, vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 0.5 + Math.random(), (Math.random() - 0.5) * 2.5) });
    }
    if (b && b.fire) {
      for (let i = 0; i < 30; i++) spawnParticle({ sprite: true, additive: true, pos: _v.set(g.x + (Math.random() - 0.5) * g.r, gy + 0.6, g.z + (Math.random() - 0.5) * g.r).clone(), color: Math.random() < 0.5 ? 0xffb040 : 0xff6a20, opacity: 1, size: 0.15 + Math.random() * 0.15, life: 1 + Math.random() * 1.2, gravity: 3, vel: new THREE.Vector3((Math.random() - 0.5) * 4, 3 + Math.random() * 5, (Math.random() - 0.5) * 4) });
      coverSmolder.set(id, { g, y: gy + 0.2, left: 24 + Math.random() * 10 });
    }
    SFX.structCollapse(Math.max(0, 1 - d / 60));
    shake = Math.max(shake, Math.max(0, 0.3 - d / 60));
  }, 600);
}
// a round shot through a piece of the field's cover: splinters or stone chips (and the whole of it, smashed)
function coverHitFx(id, at, smashed) {
  const g = BURN_GROUPS.get(id);
  const d = at.distanceTo(camera.position);
  const vol = Math.max(0, 1 - d / 60);
  if (g && g.hard) {
    dirtBurst(at, smashed ? 1.4 : 0.8);
    for (let i = 0; i < (smashed ? 22 : 10); i++) spawnParticle({ sprite: true, pos: at.clone(), color: 0x8a867e, opacity: 0.9, size: 0.25 + Math.random() * 0.3, life: 1.1, gravity: 12, vel: new THREE.Vector3((Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7) });
  } else woodChips(at, smashed ? 14 : 7, 1.6);
  if (smashed && g) {
    const y = groundHeight(g.x, g.z);
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * g.r;
      spawnParticle({ sprite: true, pos: _v.set(g.x + Math.cos(a) * r, y + 0.3 + Math.random() * 1.5, g.z + Math.sin(a) * r).clone(), color: g.hard ? 0x9a9488 : 0x8a7a64, opacity: 0.55, size: 1.1, life: 2.2, grow: 1.6, vel: new THREE.Vector3((Math.random() - 0.5), 0.6 + Math.random(), (Math.random() - 0.5)) });
    }
    SFX.structCollapse(vol);
  } else SFX.woodHit(vol * 0.8);
}
// ---- the engineer's infernals in the ground: my side sees them all, the enemy only from close by
const mines = new Map();
function addMine(m) {
  if (mines.has(m.id)) return;
  const g = makeInfernal(true);
  g.position.set(m.x, m.y, m.z);
  g.scale.setScalar(1.6);
  scene.add(g);
  mines.set(m.id, { ...m, g });
}
function removeMine(id) {
  const q = mines.get(id);
  if (!q) return;
  scene.remove(q.g);
  mines.delete(id);
}
function clearMines() {
  for (const id of [...mines.keys()]) removeMine(id);
}
function updateMines() {
  for (const q of mines.values()) {
    const d = Math.hypot(q.x - camera.position.x, q.z - camera.position.z);
    q.g.visible = currentRegion === 'field' && (q.team === me.team || d < INFERNAL.seen);
  }
}
function stopPlanting(tell) {
  if (!me.planting) return;
  me.planting = null;
  viewModel.action = null;
  if (tell) net.send({ t: 'item', a: 'stop' });
}
// works and cannons alight with ghost fire: until (performance.now ms)
const structGhost = new Map();
let coverT = 0;
function updateGhostFire(dt) {
  statics.updateFalls(dt);
  // burning pieces blacken as they go (even out of sight, so they're right when we come back to the field)
  for (const [id, b] of coverBurning) {
    b.t += dt;
    statics.setChar(id, coverCharK(b.t / b.dur, b.fire));
  }
  if (currentRegion !== 'field') return;
  coverT -= dt;
  const tick = coverT <= 0;
  if (tick) coverT = 0.05;
  if (!tick) return;
  for (const b of coverBurning.values()) {
    if (!b.fire) { ghostFlames(b.g.x, b.y, b.g.z, b.g.r * 0.8, b.h, b.g.crop ? 3 : 2); continue; }
    // real fire takes hold, roars, then dies down to embers as the piece burns through
    const k = Math.min(1, b.t / b.dur);
    const heat = k < 0.2 ? 0.25 + k * 3.75 : k < 0.75 ? 1 : 1 - (k - 0.75) * 2.8;
    const n = b.g.crop ? 3 : 1 + Math.round(2 * heat * Math.min(1.5, b.g.r / 2));
    if (Math.random() < 0.4 + heat * 0.6) realFlames(b.g.x, b.y + b.h * 0.15, b.g.z, b.g.r * 0.75, b.h * (0.5 + heat * 0.7), n);
    // a column of dark smoke over a burning building
    if (b.g.bld && Math.random() < 0.25 * heat) spawnParticle({ sprite: true, pos: _v.set(b.g.x + (Math.random() - 0.5) * b.g.r, b.y + b.h + 1, b.g.z + (Math.random() - 0.5) * b.g.r), color: 0x24211e, opacity: 0.5, size: 2, life: 5, grow: 2.2, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8 + 0.4, 2 + Math.random(), (Math.random() - 0.5) * 0.8) });
  }
  for (const [id, sm] of coverSmolder) {
    sm.left -= 0.05;
    if (sm.left <= 0) { coverSmolder.delete(id); continue; }
    if (Math.random() < 0.12 * Math.min(1, sm.left / 8)) spawnParticle({ sprite: true, pos: _v.set(sm.g.x + (Math.random() - 0.5) * sm.g.r, sm.y + 0.2, sm.g.z + (Math.random() - 0.5) * sm.g.r), color: 0x5a5650, opacity: 0.35, size: 0.9, life: 3.5, grow: 2, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.8 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4) });
    if (Math.random() < 0.06) spawnParticle({ sprite: true, additive: true, pos: _v.set(sm.g.x + (Math.random() - 0.5) * sm.g.r, sm.y + 0.1, sm.g.z + (Math.random() - 0.5) * sm.g.r), color: 0xff6a20, opacity: 0.8, size: 0.14, life: 0.8, vel: new THREE.Vector3(0, 0.6, 0) });
  }
  const now = performance.now();
  for (const [id, until] of structGhost) {
    if (now > until) { structGhost.delete(id); continue; }
    const v = structViews.map.get(id);
    if (v) (structFire.has(id) ? realFlames : ghostFlames)(v.x, v.y, v.z, 1.6, 1.8, 1);
    else structGhost.delete(id);
  }
  for (const c of cannonViews.list) if (c.fire > 0) (c.realFire ? realFlames : ghostFlames)(c.x, c.y, c.z, 0.9, 1.4, 1);
  // red-hot shot in flight trails fire
  for (const o of cannonViews.balls.values()) if (o.kind === 'hot' && !o.b.rest) realFlames(o.mesh.position.x, o.mesh.position.y - 0.2, o.mesh.position.z, 0.15, 0.3, 1);
}

// ---- overlays on my own screen: hidden (a violet edge), inside the dark cloud (near black), numb (an amber haze)
const overlays = {};
function overlay(key, css) {
  let el = overlays[key];
  if (!el) {
    el = overlays[key] = document.createElement('div');
    el.style.cssText = `position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity 0.35s;z-index:4;${css}`;
    document.body.appendChild(el);
  }
  return el;
}
function updateOverlays() {
  const playing = G.state === 'playing' && !me.dead;
  overlay('hide', 'background:radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(120,70,200,0.45) 100%);').style.opacity = playing && performance.now() < me.hideUntil ? 1 : 0;
  overlay('cloud', 'background:radial-gradient(ellipse at center, rgba(10,6,16,0.72) 0%, rgba(6,4,10,0.95) 70%);').style.opacity = playing && me.inCloud ? 1 : 0;
  overlay('numb', 'background:radial-gradient(ellipse at center, rgba(255,190,90,0.06) 40%, rgba(200,120,30,0.35) 100%);').style.opacity = playing && numb() ? 1 : 0;
  // the Other slot: the spyglass's round field of view; marked by an enemy's spyglass (a red edge); high on malt
  overlay('glass', 'background:radial-gradient(circle at center, rgba(0,0,0,0) 0, rgba(0,0,0,0) 34vmin, rgba(40,28,10,0.9) 35vmin, rgba(8,6,2,0.98) 38vmin);transition:opacity 0.15s;').style.opacity = playing && glassNow() && camera.fov < 40 ? 1 : 0;
  overlay('marked', 'background:radial-gradient(ellipse at center, rgba(0,0,0,0) 62%, rgba(255,40,30,0.4) 100%);').style.opacity = playing && performance.now() < me.markUntil ? 0.6 + Math.sin(performance.now() / 160) * 0.25 : 0;
  overlay('malt', 'background:radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(200,140,40,0.28) 100%);').style.opacity = playing && high() ? 1 : 0;
}

// everything the newest spells left about, gone (a new battle, or joining a room)
function clearNewSpells() {
  for (const id of [...corpses.keys()]) removeCorpse(id, false);
  for (const id of [...gardens.keys()]) removeGarden(id);
  for (const id of [...clouds.keys()]) removeCloud(id);
  for (const k of [...daggers.keys()]) endDagger(k, null, false);
  for (const id of coverBurning.keys()) statics.setChar(id, 0);
  coverBurning.clear();
  coverSmolder.clear();
  for (const id of env.burned) statics.setBurned(id, false);
  env.burned.clear();
  structGhost.clear();
  unbuildBridges();
  applyConvoy(0);
}
// The March's bridges: every span starts a battle unbuilt (the hammer blows each has had, by group id, as the
// server last told)
const bridgeWork = new Map();
function unbuildBridges() {
  for (const id of W.march.bridgeIds) { env.burned.add(id); statics.setBurned(id, true); }
  bridgeWork.clear();
}
// the site and span an engineer standing here would hammer: the unbuilt span nearest him, within reach
function bridgeTarget() {
  if (currentView !== 'march') return null;
  let best = null, bd = BRIDGE.reach;
  W.march.bridges.forEach((site, i) => {
    for (const sp of site.spans) {
      if (!env.burned.has(sp.id)) continue;
      const d = Math.hypot(sp.x - me.x, sp.z - me.z);
      if (d < bd) { bd = d; best = { i, sp, k: site.spans.indexOf(sp), n: site.spans.length }; }
    }
  });
  return best;
}
// steam off a fire put out
function steamFx(x, y, z, r) {
  SFX.wipe(Math.max(0, 1 - Math.hypot(x - camera.position.x, z - camera.position.z) / 30));
  for (let i = 0; i < 16; i++) spawnParticle({ sprite: true, pos: _v.set(x + (Math.random() - 0.5) * r, y + Math.random() * 0.8, z + (Math.random() - 0.5) * r), color: 0xe4e6e8, opacity: 0.55, size: 1.1, life: 2.2, grow: 1.6, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.4 + Math.random(), (Math.random() - 0.5) * 0.6) });
}
// a bucket's water flung from `from` to land at `to`
function pourFx(from, to) {
  const d = to.distanceTo(camera.position);
  SFX.splash(Math.max(0, 1 - d / 30) * 0.8);
  for (let i = 0; i < 22; i++) {
    const k = Math.random();
    const p = from.clone().lerp(to, k);
    p.y += Math.sin(k * Math.PI) * 0.6;
    spawnParticle({ pos: p, mat: waterMat, geo: dropGeo, size: 0.8, life: 0.45, gravity: 10, vel: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2) });
  }
  splashFx(to);
}
function updateNewSpells(dt, time) {
  updateCorpses(dt, time);
  updateGardens(dt, time);
  updateDaggers(dt);
  updateClouds(dt, time);
  updateGhostFire(dt);
  updateMines();
  updateOverlays();
}

// ============================================================== remote players
const _v = new THREE.Vector3();
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
function updateOthers(dt, time) {
  const renderT = net.serverNow() - 110;
  const snaps = G.snaps;
  let a = null, b = null;
  for (let i = snaps.length - 1; i >= 0; i--) {
    if (snaps[i].n <= renderT) {
      a = snaps[i];
      b = snaps[i + 1] || snaps[i];
      break;
    }
  }
  if (!a && snaps.length) a = b = snaps[0];
  if (!a) return;
  const span = b.n - a.n;
  const t = span > 0 ? Math.min(1, Math.max(0, (renderT - a.n) / span)) : 1;
  const myRegion = regionOf(me.x);
  // who is working a gun's bore with a swab
  const workers = new Set();
  for (const c of cannonViews.list) if (c.workBy) workers.add(c.workBy);
  for (const [id, o] of G.others) {
    const eb = b.p.get(id);
    const ea = a.p.get(id) || eb;
    if (!eb) {
      o.char.root.visible = false;
      continue;
    }
    let x, y, z, ride = eb[7];
    const sameRide = ea[7] === eb[7];
    const jump = Math.hypot(eb[1] - ea[1], eb[3] - ea[3]) > 8;
    if (sameRide && !jump) {
      x = ea[1] + (eb[1] - ea[1]) * t;
      y = ea[2] + (eb[2] - ea[2]) * t;
      z = ea[3] + (eb[3] - ea[3]) * t;
    } else {
      x = eb[1]; y = eb[2]; z = eb[3];
    }
    if (ride) {
      const tr = env.trains[ride];
      x += tr.wx;
      z += tr.wz;
    }
    const yaw = lerpAngle(ea[4], eb[4], t);
    const pitch = ea[5] + (eb[5] - ea[5]) * t;
    const f = eb[6];
    const char = o.char;
    const region = regionOf(x);
    char.root.visible = region === myRegion;
    // up in a golem's saddle (the golem is drawn under him: see updateGolems)
    o.mounted = !!((eb[9] | 0) & F3.MOUNT) && !(eb[6] & CF.DEAD);
    o.gfly = o.mounted && !!((eb[9] | 0) & F3.GFLY);
    char.root.position.set(x, y + (o.mounted ? GOLEM.seat : 0), z);
    char.root.rotation.y = yaw;
    char.setArmed(region !== 'bar');
    const dead = !!(f & CF.DEAD);
    if (dead !== o.dead || dead !== char.dead) { o.dead = dead; char.setDead(dead); }
    // crossbow bolts stuck in him
    char.setBolts(dead ? 0 : eb[10] | 0);
    const g2w = eb[8] | 0;
    if (!char.slash && char.reloadT < 0) char.setWeapon(f & CF.SABRE ? SABRE : f & CF.BOOK ? SPELLBOOK : f & CF.SWAB ? SWAB_W : f & CF.SHOT ? SHOT_W : g2w & F2.ITEM ? ITEM_W : MUSKET);
    char.syncFlame(!!(f & CF.FLAME) && !dead);
    // a gun floating over the shoulder; a fire grenade in hand (and how long it has been cooking)
    char.floatOn = !!(f & CF.FLOATGUN) && !dead;
    const gr = dead ? 0 : f & CF.COOK ? 2 : f & CF.GRENADE ? 1 : 0;
    if (gr === 2 && char.grenade !== 2) o.cookT = 0;
    if (gr === 2) o.cookT = (o.cookT || 0) + dt;
    char.grenade = gr;
    char.grenadeK = Math.min(1, (o.cookT || 0) / GRENADE.fuse);
    // the newer spells (the second flag word): Anger, wings, what is in the casting hand, tending
    const g2 = dead ? 0 : eb[8] | 0;
    char.rage = !!(g2 & F2.RAGE);
    char.canister = !!(g2 & F2.CANISTER) || !!((eb[9] | 0) & (F3.NCHARGE | F3.NGRAPE));
    char.wingsOn = !!(g2 & F2.WINGS);
    char.charm = g2 & F2.ZAP ? 'lightning' : g2 & F2.TENDING ? null : g2 & F2.BANDAGE ? 'bandage' : g2 & F2.REDPOWDER ? 'redpowder' : g2 & F2.TONIC ? 'tonic'
      : g2 & F2.WHISKEY ? 'whiskey' : g2 & F2.PREMIUM ? 'premium' : g2 & F2.FLIGHT ? 'flight' : null;
    char.dualOn = !!(g2 & F2.DUAL);
    // a bayonet fixed, a doppel plugged
    if (!dead) char.setFixed(!!(g2 & F2.FIX), !!(g2 & F2.PLUG));
    // hidden (Hide, or a dark cloud): an enemy vanishes; a comrade shows as a faint violet shimmer
    const hid = !!(g2 & F2.HIDDEN);
    o.hidden = hid && char.root.visible && o.team !== me.team;
    if (hid && o.team !== me.team) char.root.visible = false;
    else if (hid && char.root.visible) {
      o.hideT = (o.hideT || 0) - dt;
      if (o.hideT <= 0) {
        o.hideT = 0.15;
        spawnParticle({ sprite: true, additive: true, pos: _v.set(x + (Math.random() - 0.5) * 0.6, y + 0.3 + Math.random() * 1.5, z + (Math.random() - 0.5) * 0.6), color: 0xb48cff, opacity: 0.5, size: 0.2, life: 0.6, vel: new THREE.Vector3(0, 0.4, 0) });
      }
    }
    // numb with whiskey: a slow amber shimmer
    if (g2 & F2.NUMB && char.root.visible && Math.random() < dt * 4) spawnParticle({ sprite: true, additive: true, pos: _v.set(x + (Math.random() - 0.5) * 0.5, y + 1.6 + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.5), color: 0xffb050, opacity: 0.6, size: 0.15, life: 0.8, vel: new THREE.Vector3(0, 0.3, 0) });
    char.tendKind = g2 & F2.TENDING ? (g2 & F2.REDPOWDER ? 'redpowder' : 'bandage') : null;
    // the Other slot: the spyglass up at the eye; marked through a spyglass (an enemy shows through walls to my side,
    // even where he couldn't otherwise be seen); bandaging himself; high on malt (a gold shimmer)
    char.glass = !!(f & CF.ADS) && !!(g2 & F2.ITEM);
    const marked = !!(g2 & F2.MARKED) && o.team !== me.team && region === myRegion;
    char.setMarked(marked);
    if (g2 & F2.BANDAGING && !(char.action && char.action.kind === 'bandage') && char.root.visible) char.startAction('bandage', 1);
    if (g2 & F2.MALT && char.root.visible && Math.random() < dt * 5) chargeSparks(x, y, z, 1);
    // the third flag word: the stock, braced, frozen in time, the variants of Charge, a hot or case round in the arms
    const g3 = dead ? 0 : eb[9] | 0;
    char.setStock(!!(g3 & F3.STOCK));
    char.hotShot = !!(g3 & F3.HOTSHOT);
    char.caseShot = !!(g3 & F3.CASESHOT);
    o.frozen = !!(g3 & F3.FROZEN);
    if (g3 & (F3.CFLY | F3.CSTAND | F3.CFIRE) && char.root.visible && Math.random() < dt * 6) chargeSparks(x, y, z, 1);
    if (o.frozen && char.root.visible && Math.random() < dt * 3) spawnParticle({ sprite: true, additive: true, pos: _v.set(x + (Math.random() - 0.5) * 0.7, y + Math.random() * 1.8, z + (Math.random() - 0.5) * 0.7), color: 0xffe0a0, opacity: 0.5, size: 0.18, life: 1.2, vel: new THREE.Vector3() });
    // the Naval map: a soldier drowning sends up bubbles
    if (g3 & F3.DROWN && char.root.visible && Math.random() < dt * 5) spawnParticle({ sprite: true, pos: _v.set(x + (Math.random() - 0.5) * 0.5, WATER.surface + 0.05, z + (Math.random() - 0.5) * 0.5), color: 0xd8eef8, opacity: 0.7, size: 0.18, life: 0.7, vel: new THREE.Vector3(0, 0.5, 0) });
    o.g3 = g3;
    o.g2 = g2;
    o.f = f;
    o.pose = poseOf(f);
    o.engulf = !!(f & CF.ENGULF) && !dead;
    if (char.root.visible && !dead) {
      soldierFx(o, char, dt, f, yaw, true);
      if (f & CF.FLOATAIM) floatGlow(id, x, y, z, time);
    }
    const charged = !!(f & CF.CHARGED) && !dead;
    char.slashRate = (charged ? CHARGE.attack : 1) * (char.rage ? RAGE.rate : 1) * (g2 & F2.DRUMMED ? DRUM.rate : 1);
    // a fife nearby quickens their reload (a drum or horn inspires them too, but not their hands on the rammer);
    // a musician playing one is heard
    char.reloadRate = f & CF.INSPIRED && !(g2 & (F2.DRUMMED | F2.HORNED)) ? FIFE_C.reload : 1;
    // a volley gun on its tripod; a bugle raised to sound the call
    char.tripod = !!(g2 & F2.TRIPOD) && !dead;
    // a Magicpiercer winding up (its barrels turn faster and faster), or running down
    char.gatSpin = o.gatOn && !dead ? Math.min(1, (char.gatSpin || 0) + dt / GATLING.spin) : Math.max(0, (char.gatSpin || 0) - dt / GATLING.spinDown);
    if (dead && o.gatSnd) { o.gatSnd.stop(0.4); o.gatSnd = null; o.gatOn = false; }
    char.bugleT = Math.max(0, (char.bugleT || 0) - dt);
    // a bugle's call ringing: red-gold sparks
    if (g2 & F2.BUGLED && !dead && char.root.visible && Math.random() < dt * 6) chargeSparks(x, y, z, 1);
    char.floatInstOn = !!(g3 & F3.FLOATINST);
    if ((f & CF.FIFE || g3 & F3.FLOATINST) && !dead && char.root.visible) playTune(o, dt, Math.max(0, 1 - char.root.position.distanceTo(camera.position) / 40) * 0.7, char.instId);
    else o.tune = null;
    if (charged && char.root.visible) {
      o.sparkT = (o.sparkT || 0) - dt;
      if (o.sparkT <= 0) {
        o.sparkT = 0.12;
        chargeSparks(x, y, z, 1);
      }
    }
    if (f & CF.BLEED && !dead && char.root.visible) {
      o.dripT -= dt;
      if (o.dripT <= 0) {
        o.dripT = 0.18 + Math.random() * 0.2;
        spawnParticle({ pos: _v.set(x + (Math.random() - 0.5) * 0.4, y + 0.6 + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.4), mat: bloodMat, geo: dropGeo, size: 0.7, life: 0.8, gravity: 9, vel: new THREE.Vector3(0, -0.5, 0) });
      }
    }
    let holding = false;
    for (const p of props.values()) if (p.holder === id) holding = true;
    char.holding = holding;
    if (o.pianoT > 0) o.pianoT -= dt;
    // frozen in time: not a muscle moves
    char.animate(o.frozen ? 0 : dt, {
      moving: !!(f & F_MOVE), sprint: !!(f & F_SPRINT), ground: !!(f & F_GROUND), sit: !!(f & F_SIT) || o.mounted, dance: !!(f & F_DANCE), piano: !!(f & F_PIANO) && o.pianoT > 0, pitch,
      crouch: !!(f & CF.CROUCH) || !!(g3 & F3.BRACE), cling: f & CF.CLING ? (ride ? 'train' : 'wall') : 0, clingL: !!(f & CF.CLING_L), burn: dead ? 0 : f & CF.ENGULF ? 2 : f & CF.BURN ? 1 : 0,
      stamp: !!(f & CF.STAMP), leap: !!(f & CF.LEAP), sticky: !!(f & CF.STICK), ads: !!(f & CF.ADS), fife: !!(f & CF.FIFE) || char.bugleT > 0,
      swabbing: workers.has(id), fly: char.wingsOn && !(f & F_GROUND), climb: char.wingsOn && !(f & F_GROUND) && y > (o.lastY ?? y) + 0.01,
    }, time);
    o.lastY = y;
  }
  for (const [k, g] of floatGlows) if (!g.userData.used) g.visible = false;
}

// my own second flag word, for the effects on me seen in third person
function myG2() {
  if (me.dead) return 0;
  return (raging() ? F2.RAGE : 0) | (winged() ? F2.WINGS : 0) | (me.charm === 'lightning' && me.weapon === SPELLBOOK ? F2.ZAP : 0)
    | (performance.now() < me.tonicUntil ? F2.TONICUP : 0);
}

// ============================================================== recruiting officers (station NPCs)
const officers = [];
// the recruiting officer at the courthouse's clerk's office (Corrupted mode: change class between the waves)
let courtOfficer = null;
function spawnOfficers() {
  if (!courtOfficer && W.court.officer) {
    const o = W.court.officer;
    const ch = new Character(0, 'Capt. Avery · Recruiting', true);
    ch.setClass(2);
    ch.setArmed(false);
    ch.root.position.set(o.x, o.y, o.z);
    ch.root.rotation.y = o.yaw;
    ch.root.userData.region = 'court';
    ch.root.visible = currentView === 'court';
    regionObjects.push(ch.root);
    scene.add(ch.root);
    courtOfficer = { def: o, char: ch, yaw: o.yaw };
  }
  if (officers.length) return;
  for (const o of W.officers) {
    const ch = new Character(o.team, o.team === 0 ? 'Capt. Lowell · Recruiting' : 'Capt. Marchbanks · Recruiting', true);
    ch.setClass(2);
    ch.setArmed(false);
    ch.root.position.set(o.x, o.y, o.z);
    ch.root.rotation.y = o.yaw;
    ch.root.userData.region = o.port ? 'port' : 'station';
    ch.root.visible = currentView === ch.root.userData.region;
    regionObjects.push(ch.root);
    scene.add(ch.root);
    officers.push({ def: o, char: ch, yaw: o.yaw });
  }
}
// the saloon gunsmith, behind his counter, with his wares on show
let vendor = null;
function spawnVendor() {
  if (vendor) return;
  const v = W.vendor;
  const ch = new Character(2, 'Mr. Pettigrew · Gunsmith', true);
  ch.setArmed(false);
  ch.root.position.set(v.x, v.y, v.z);
  ch.root.rotation.y = v.yaw;
  ch.root.userData.region = 'bar';
  ch.root.visible = currentRegion === 'bar';
  regionObjects.push(ch.root);
  scene.add(ch.root);
  vendor = { def: v, char: ch, yaw: v.yaw };
  for (const [g, x, y, z, ry, rz] of v.displays) {
    const m = makeGun(g);
    if (WEAPONS[g].pistol) m.scale.setScalar(1.5);
    else m.scale.z = m.userData.zs || 1;
    m.position.set(x, y, z);
    m.rotation.set(0, ry, rz, 'YXZ');
    m.traverse((o) => { o.castShadow = true; });
    m.userData.region = 'bar';
    m.visible = currentRegion === 'bar';
    regionObjects.push(m);
    scene.add(m);
  }
}
function faceToward(npc, wantNear, dt, time) {
  const dx = me.x - npc.def.x, dz = me.z - npc.def.z;
  let want = npc.def.yaw;
  if (wantNear && Math.hypot(dx, dz) < 7) want = Math.atan2(-dx, -dz);
  let d = want - npc.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  d = Math.max(-1.1, Math.min(1.1, npc.yaw + d * Math.min(1, dt * 4) - npc.def.yaw));
  npc.yaw = npc.def.yaw + d;
  npc.char.root.rotation.y = npc.yaw;
  npc.char.animate(dt, { moving: false, sprint: false, ground: true, sit: false, dance: false, piano: false, pitch: -0.05 }, time);
}
function updateOfficers(dt, time) {
  if (vendor && currentRegion === 'bar') faceToward(vendor, true, dt, time);
  if (courtOfficer && currentView === 'court') faceToward(courtOfficer, true, dt, time);
  if (currentRegion !== 'station') return;
  for (const npc of officers) {
    // turn to face a soldier of his own side who comes close
    const dx = me.x - npc.def.x, dz = me.z - npc.def.z;
    let want = npc.def.yaw;
    if (npc.def.team === me.team && Math.hypot(dx, dz) < 7) want = Math.atan2(-dx, -dz);
    let d = want - npc.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    d = Math.max(-1.1, Math.min(1.1, npc.yaw + d * Math.min(1, dt * 4) - npc.def.yaw));
    npc.yaw = npc.def.yaw + d;
    npc.char.root.rotation.y = npc.yaw;
    npc.char.animate(dt, { moving: false, sprint: false, ground: true, sit: false, dance: false, piano: false, pitch: -0.05 }, time);
  }
}

// ============================================================== camera helpers
function pointBlocked(x, y, z) {
  if (y < groundHeight(x, z) + 0.15) return true;
  const n = env.gather(x, z, 0.5);
  for (let i = 0; i < n; i++) {
    const c = env._cols[i];
    if (c.nr) continue;
    const dx = x - (c.x + env._ox[i]), dz = z - (c.z + env._oz[i]);
    const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
    if (Math.abs(lx) < c.hx + 0.15 && Math.abs(lz) < c.hz + 0.15 && Math.abs(y - c.y) < c.hy + 0.15) return true;
  }
  return false;
}
let shake = 0;

// ============================================================== per-frame update
let stepT = 0;
let lastCt = -1;
let lastRegion = '';
let menuAngle = 0;
let sendAcc = 0;
let boardsT = 0;
const clock = new THREE.Clock();

function updatePlaying(dt, time) {
  const t = matchTime();
  // trains + carrying
  const wrapped = advanceTrains(env, [me], t);
  if (me.sit && me.sit.train) {
    if (me.rider) me.sit.train = me.rider;
  }
  if (wrapped && me.rider) toast('Approaching the front lines…');

  // movement input
  let fwd = 0, strafe = 0;
  if (G.locked) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
  }
  // down in flames, or busy stamping someone else's out: you can't walk
  // frozen in the enemy's Time Stop, or braced with the point out (Stand Firm): rooted to the spot
  const busy = me.dead || me.burn === 2 || !!me.stamping || me.trapDipT > 0 || timeFrozen() || me.braced;
  if (busy) { fwd = 0; strafe = 0; }
  if (me.braced) {
    me.crouch = true;
    if (!standing() || braceW() < 0 || me.burn || !canFight()) setBrace(false);
  }
  // being bandaged (or bandaging): both stand still; a jump ends it
  const frozen = tendLocked();
  if (frozen) {
    fwd = 0; strafe = 0;
    if (me.jumpEdge && G.locked && performance.now() > (me.tendStopT || 0)) {
      me.tendStopT = performance.now() + 500;
      net.send({ t: 'tendStop' });
    }
  }
  const wantsMove = fwd !== 0 || strafe !== 0;
  // a step away from the trail leaves the gun
  if (wantsMove && me.manning) stopManning();
  if (wantsMove && (me.sit || me.dance) && !me.piano) {
    me.sit = null;
    me.dance = false;
  }
  if (me.boat) {
    // in a dinghy: seated where she carries me; at her oars, WASD rows her
    const q = boatViews.get(me.boat);
    if (!q || me.dead) { me.boat = 0; boatViews.local = null; }
    else {
      const L = boatViews.local && boatViews.local.id === q.id && me.boatSeat === 0 ? boatViews.local : null;
      if (L) {
        rowLocal(env, L, busy ? 0 : fwd, busy ? 0 : strafe, dt);
        me.rowStrokeT = (me.rowStrokeT || 0) - dt;
        if (Math.abs(L.v) > 0.5 && me.rowStrokeT <= 0) { me.rowStrokeT = 1.1; SFX.paddle(0.7); }
      }
      const at = boatSeat(boatViews.pose(q), me.boatSeat);
      me.x = at.x; me.y = at.y; me.z = at.z;
      me.vy = 0; me.ground = true; me.moving = false; me.sprint = false; me.mvx = me.mvz = 0;
    }
  } else if (me.sit) {
    const tr = me.sit.train ? env.trains[me.sit.train] : null;
    me.x = tr ? tr.wx + me.sit.lx : me.sit.x;
    me.z = tr ? tr.wz + me.sit.lz : me.sit.z;
    me.y = tr && me.sit.ly != null ? tr.wy + me.sit.ly : me.sit.y;
    me.vy = 0;
    me.ground = true;
    me.moving = false;
  } else {
    // crouch (hold C); you only stand back up where there is head room
    // Wings: flying, C dives instead of crouching
    const flying = winged() && !busy && !frozen;
    if (me.flying && !flying && !busy && !frozen) toast('Your wings fade away!');
    me.flying = flying;
    const wantCrouch = G.locked && keys.has('KeyC') && !busy && !me.cling && !flying && !riding();
    if (wantCrouch) me.crouch = true;
    else if (me.crouch && env.ceilingAt(me.x, me.z, me.y + PLAYER.STEP + 0.01) >= me.y + PLAYER.H) me.crouch = false;
    me.h = riding() ? GOLEM.h : me.crouch ? PLAYER.CROUCH_H : PLAYER.H;
    // riding drains mana (the server keeps the true count; this keeps the crystal honest meanwhile)
    if (riding()) { me.mana = Math.max(0, manaNow() - (me.gfly === 1 ? GOLEM.fly.drain : GOLEM.drain) * dt); me.manaT = performance.now(); }
    // (off the golem, it can't be flying)
    if (!riding() && me.gfly) me.gfly = 0;
    const gflying = riding() && me.gfly > 0 && !frozen;
    // sprint: double-tap W (or hold Shift)
    const burdened = viewModel.reloading || (me.ads && me.weapon === MUSKET);
    const sprint = (me.sprintLatch || keys.has('ShiftLeft') || keys.has('ShiftRight')) && fwd > 0 && !burdened && !busy && !me.crouch;
    // the enemy's caltrops underfoot slow you to a hobble
    const hobbled = !!caltropsAt(structViews.list(), me.team, me.x, me.y, me.z);
    if (hobbled && !me.hobbled && me.ground) { SFX.hurt(0.25); toast('Caltrops! The spikes slow you down.'); }
    me.hobbled = hobbled;
    const speed = gflying ? (sprint ? GOLEM.fly.sprint : GOLEM.fly.speed) * (stunned() ? 0 : slowed() ? AFFLICT.slow : 1)
      : riding() ? (sprint ? GOLEM.sprint : GOLEM.walk) * (stunned() ? 0 : slowed() ? AFFLICT.slow : 1) * (hobbled ? CALTROP.slow : 1) : (sprint ? PLAYER.SPRINT : PLAYER.WALK) * (viewModel.reloading ? 0.55 : me.ads && me.weapon === MUSKET ? 0.6 : 1)
      * (me.crouch ? PLAYER.CROUCH : 1) * (buffed() ? CHARGE.speed : cfly() ? CHARGE.fly.speed : 1) * (hobbled ? CALTROP.slow : 1) * (plated(me.cls) ? PLATE.speed : 1)
      * (me.windAt ? FORGE.slow : 1) * (me.parry ? FORGE.parrySlow : 1) * (me.planting ? 0 : 1)
      * (stunned() || me.tripod ? 0 : slowed() ? AFFLICT.slow : 1) * (numb() ? WHISKEY.speed : 1)
      // the Other slot: a comrade's standard nearby, malt (and the crash after)
      * itemSpeedK(me.rally, high(), crashing());
    let mx = 0, mz = 0;
    if (wantsMove) {
      const L = Math.hypot(fwd, strafe);
      const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw);
      mx = ((-sy * fwd + cy * strafe) / L) * speed;
      mz = ((-cy * fwd - sy * strafe) / L) * speed;
    }
    me.mvx = mx; me.mvz = mz;
    const jumpEdge = me.jumpEdge && G.locked && !busy && !stunned() && !me.tripod;
    me.jumpEdge = false;

    // ---- Stick: grab walls (and the sides of trains) and climb them
    if (me.clingCd > 0) me.clingCd -= dt;
    const stickOn = sticky() && !busy && !flying;
    if (!stickOn && me.cling) {
      if (me.stickUntil && performance.now() >= me.stickUntil) toast('The residue dried up. You lost your grip!');
      me.cling = 0; me.clingN = null;
    }
    let climbing = false;
    if (stickOn) {
      const c = env.contact(me, PLAYER.R + 0.14, 0.3, Math.min(1.5, me.h - 0.2));
      if (me.cling) {
        if (!c) {
          // hauled up over the top
          if (me.climbUp && me.clingN) { me.vy = 4.6; me.mantle = { vx: -me.clingN.nx * 3.2, vz: -me.clingN.nz * 3.2, t: 0.4 }; }
          me.cling = 0; me.clingN = null; me.clingCd = 0.3;
        } else {
          me.clingN = c;
          me.cling = c.train > 0 ? c.train : -1;
        }
      } else if (c && me.clingCd <= 0) {
        const into = speed > 0 ? -(mx * c.nx + mz * c.nz) / speed : 0;
        if ((!me.ground && (into > 0.2 || (me.vy < 1 && !me.leap))) || into > 0.7 || (me.leap && into > -0.2)) {
          me.cling = c.train > 0 ? c.train : -1;
          me.clingN = c;
          me.vy = 0;
          me.leap = null;
          me.crouch = false;
          SFX.squelch(1);
        }
      }
    }
    if (me.cling) {
      const n = me.clingN;
      const mdn = mx * n.nx + mz * n.nz;
      const into = speed > 0 ? -mdn / speed : 0;
      me.climbUp = into > 0.3;
      if (jumpEdge) {
        // push off the wall
        me.cling = 0; me.clingN = null; me.clingCd = 0.45;
        me.vy = 6.5;
        me.leap = { vx: n.nx * 4.5 + mx * 0.3, vz: n.nz * 4.5 + mz * 0.3, t: 0, wall: true };
        SFX.squelch(0.6);
      } else if (into < -0.3 && me.ground) {
        me.cling = 0; me.clingN = null; me.clingCd = 0.4;
      } else {
        // up/down by pushing into/away from the wall, sideways along it; a little pull keeps the hands on
        const tvx = (mx - mdn * n.nx) * 0.55, tvz = (mz - mdn * n.nz) * 0.55;
        const vy = into * 3.4;
        stepClimb(env, me, tvx - n.nx * 0.9, vy, tvz - n.nz * 0.9, dt);
        climbing = Math.abs(vy) > 0.3 || Math.hypot(tvx, tvz) > 0.3;
        if (climbing) {
          me.climbPhase += dt * 9;
          stepT -= dt;
          if (stepT <= 0) { stepT = 0.32; SFX.squelch(0.35); }
        }
      }
    }
    if (!me.cling) {
      // a leap (Float, or pushing off a wall) carries you until you land
      if (me.leap) {
        mx = me.leap.vx; mz = me.leap.vz;
        me.leap.t += dt;
      }
      if (me.mantle) {
        mx += me.mantle.vx; mz += me.mantle.vz;
        me.mantle.t -= dt;
        if (me.mantle.t <= 0) me.mantle = null;
      }
      if (gflying) {
        // a golem in the air (the bridle): WASD across, Space up, C down, no higher than the ceiling over the ground;
        // landing, it comes straight down until it touches the ground
        me.leap = null;
        me.mantle = null;
        const up = G.locked && keys.has('Space') && me.gfly === 1, dn = G.locked && keys.has('KeyC');
        let vy = me.gfly === 2 ? -GOLEM.fly.land : up ? GOLEM.fly.climb : dn ? -GOLEM.fly.climb : Math.sin(time * 1.6) * 0.3;
        const top = env.groundAt(me.x, me.z, me.y + 0.5) + GOLEM.fly.ceiling;
        if (vy > 0 && me.y >= top) vy = 0;
        stepClimb(env, me, mx, vy, mz, dt);
        me.vy = 0;
        me.flapT -= dt;
        if (me.flapT <= 0) { me.flapT = up ? 0.4 : 0.75; SFX.wingFlap(up ? 0.45 : 0.25); }
        if (me.gfly === 2 && me.ground) {
          me.gfly = 0;
          me.gflyHoldT = performance.now() + 1500;
          net.send({ t: 'fly', s: 0 });
          SFX.land(1);
          shake = Math.max(shake, 0.25);
          stoneBurst(me.x, me.y, me.z, 0xbfe9ff, 12);
          toast('Landed.');
        }
      } else if (flying) {
        // flying: WASD across, Space up, C down, a gentle bob when hovering
        me.leap = null;
        me.mantle = null;
        const up = G.locked && keys.has('Space'), dn = G.locked && keys.has('KeyC');
        const fs = speed > 0 && wantsMove ? WINGS.speed / speed : 0;
        const vy = up ? WINGS.climb : dn ? -WINGS.climb : Math.sin(time * 2.2) * 0.25;
        stepClimb(env, me, mx * fs, vy, mz * fs, dt);
        me.vy = 0;
        me.flapT -= dt;
        if (me.flapT <= 0) { me.flapT = up ? 0.32 : 0.6; SFX.wingFlap(up ? 0.55 : 0.3); }
      } else if (timeFrozen()) {
        // time stands still for me: not even falling
        me.vy = 0; me.leap = null; me.mantle = null; me.moving = false;
      } else {
        // Stick: sticky feet too, so standing on something (a train's roof, a gun) he won't walk off the edge
        me.edge = stickOn && !me.leap && !me.mantle;
        stepCharacter(env, me, mx, mz, G.locked && keys.has('Space') && !busy && !me.leap, dt);
        me.edge = false;
      }
      if (me.leap && me.ground && me.leap.t > 0.12) {
        if (!me.leap.wall) {
          SFX.land(1);
          shake = Math.max(shake, 0.2);
          for (let i = 0; i < 12; i++) spawnParticle({ sprite: true, pos: _v.set(me.x, me.y + 0.1, me.z), color: 0x8a7350, opacity: 0.5, size: 0.4, life: 0.9, grow: 1, vel: new THREE.Vector3((Math.random() - 0.5) * 4, 0.5, (Math.random() - 0.5) * 4) });
        }
        me.leap = null;
      }
    }
    me.climbing = climbing;
    me.moving = me.cling ? climbing : wantsMove && !busy && !frozen;
    me.sprint = sprint;
    if (me.y < -30) {
      me.x = W.spawns.bar[0].x; me.y = W.spawns.bar[0].y; me.z = W.spawns.bar[0].z;
      if (G.phase === 'match') Object.assign(me, (steamFor(G.map, me.team) ? W.spawns.port : W.spawns.station)[me.team][0]);
      me.vy = 0;
    }
    // footsteps
    if (me.moving && me.ground) {
      stepT -= dt;
      if (stepT <= 0) {
        stepT = sprint ? 0.3 : 0.42;
        SFX.footstep(0.8, regionOf(me.x) === 'field');
      }
    }
  }
  // laying a field gun: I stand at its trail and the mouse aims it
  updateManning(dt);
  me.rider = env.riderOf(me);
  // which hand is on the wall: hanging off a train you face forward with the train on one side
  if (me.cling > 0) {
    me.clingLeft = me.z - env.trains[me.cling].wz > 0;
  } else if (me.cling < 0 && me.clingN) {
    me.clingLeft = -me.clingN.nx * Math.cos(me.bodyYaw) + me.clingN.nz * Math.sin(me.bodyYaw) < 0;
  }
  // stamping: done when the server says so, or if they're no longer burning
  if (me.stamping) {
    me.stamping.t += dt;
    me.stamping.stepT -= dt;
    if (me.stamping.stepT <= 0) { me.stamping.stepT = 0.27; SFX.stomp(0.8); }
    const o = G.others.get(me.stamping.id);
    if (!o || !o.engulf || me.stamping.t > FIRE.stamp + 1.2) { me.stamping = null; viewModel.action = null; }
  }
  if (me.trapDipT > 0) me.trapDipT -= dt;
  if (me.faceT > 0) me.faceT -= dt;
  syncFromServer();
  updateWater(dt);

  // region change
  const region = regionOf(me.x), view = viewRegion(me.x);
  setRegion(region, view);
  renderVote();
  if (view !== lastRegion) {
    lastRegion = view;
    if (view === 'bar') regionTitle('The Crossroads Saloon', 'Intermission — relax, the next battle starts soon');
    else if (view === 'station') regionTitle(me.team === 0 ? 'Union Station' : 'Confederate Depot', rideOf(G.map, me.team) === 'golem' ? 'Board the golems: they fly you into Fort Sumter!' : 'Board the train to reach the front!');
    else if (view === 'court') regionTitle('Appomattox Court House', `Hold it against the corrupted · beat ${CORRUPT.waves} waves`);
    else if (view === 'town') regionTitle('Fredericksburg, Virginia', 'Street by street · mind the guns at the ends of the alleys · most kills wins');
    else if (view === 'port') regionTitle(me.team === 0 ? 'Union Navy Yard' : 'Gosport Navy Yard', G.map === 'fort' ? 'Board the steamer for the beach at Fort Sumter!' : 'Board the steamer for Hampton Roads!');
    else if (view === 'march') regionTitle('The March to the Sea, Georgia', me.team === 0 ? 'Hold the wagons · bridge the river · burn their barricade · most kills wins' : 'Hold the barricade · burn the Yankee wagons · fight the fires · most kills wins');
    else if (view === 'fort') regionTitle('Fort Sumter, Charleston Harbor', me.team === 0 ? 'Hold the fort · guard its three gates · most kills wins' : 'Storm the beach · break the gates · most kills wins');
    else if (view === 'convoy') regionTitle('The Convoy', me.team === 0 ? 'Hold the Union train · jump the gaps · climb to the roofs · most kills wins' : 'Hold the Confederate train · jump the gaps · climb to the roofs · most kills wins');
    else if (view === 'naval') regionTitle('Hampton Roads, Virginia', 'The Monitor and the Virginia · board her, sink her crew · mind the water · most kills wins');
    else regionTitle('The Fields of Gettysburg', 'Most kills wins');
  }

  // send state @20Hz
  sendAcc += dt;
  if (sendAcc >= 0.05) {
    sendAcc = 0;
    let x = me.x, z = me.z;
    if (me.rider) {
      x -= env.trains[me.rider].wx;
      z -= env.trains[me.rider].wz;
    }
    const f = (me.moving ? F_MOVE : 0) | (me.ground ? F_GROUND : 0) | (me.sit || me.boat ? F_SIT : 0) | (me.dance ? F_DANCE : 0) | (me.sprint && me.moving ? F_SPRINT : 0) | (me.piano && pianoFlash > 0 ? F_PIANO : 0)
      | (me.weapon === SABRE ? CF.SABRE : 0) | (viewModel.reloading ? CF.RELOAD : 0) | ((me.ads && me.weapon === MUSKET) || glassNow() ? CF.ADS : 0)
      | (me.crouch ? CF.CROUCH : 0) | (me.cling ? CF.CLING : 0) | (me.cling && me.clingLeft ? CF.CLING_L : 0) | (me.floatAim ? CF.FLOATAIM : 0)
      | (me.leap && !me.leap.wall ? CF.LEAP : 0) | (me.stamping ? CF.STAMP : 0);
    // at a dinghy's oars: where I have rowed her, too
    const L = me.boat && boatViews.local && boatViews.local.id === me.boat ? boatViews.local : null;
    net.send({ t: 'st', x: +x.toFixed(3), y: +me.y.toFixed(3), z: +z.toFixed(3), yw: +me.bodyYaw.toFixed(3), pt: +me.pitch.toFixed(3), f, r: me.rider,
      bt: L ? { x: +L.x.toFixed(3), z: +L.z.toFixed(3), yw: +L.yaw.toFixed(3), v: +L.v.toFixed(2) } : undefined });
  }
  if (pianoFlash > 0) pianoFlash -= dt;

  // train sounds & events
  trainAudio(t);

  // ---- the camera distance eases towards the scroll wheel's choice; aiming down the sights pulls into first person
  const adsNow = me.ads && me.weapon === MUSKET && !me.dead;
  // looking through the spyglass pulls into first person too
  if (me.glassing && !glassNow()) me.glassing = false;
  const glassing = glassNow();
  const distWant = adsNow || glassing ? 0 : cam.want;
  cam.dist += (distWant - cam.dist) * Math.min(1, dt * 11);
  if (Math.abs(distWant - cam.dist) < 0.01) cam.dist = distWant;
  if (cam.saveT > 0 && (cam.saveT -= dt) <= 0) saveSettings();
  const third = !firstPerson();

  // ---- which way the body faces. First person and shift-lock: the camera's way. Otherwise (Roblox style) the
  // way you walk, turning to the camera's when you attack or aim. Hanging off a train: facing forward.
  const attacking = adsNow || me.drawing || me.faceT > 0 || !!viewModel.spell || !!me.floatAim;
  const faceCam = !third || settings.shiftlock || attacking || me.sit || me.piano || !!me.manning;
  if (me.cling > 0 && !attacking) me.bodyYaw = lerpAngle(me.bodyYaw, -Math.PI / 2, Math.min(1, dt * 10));
  else if (me.cling < 0 && me.climbing && me.clingN && !attacking) me.bodyYaw = lerpAngle(me.bodyYaw, Math.atan2(me.clingN.nx, me.clingN.nz), Math.min(1, dt * 12));
  else if (faceCam) me.bodyYaw = me.yaw;
  else if (me.moving && !me.leap && !busy) me.bodyYaw = lerpAngle(me.bodyYaw, Math.atan2(-me.mvx, -me.mvz), Math.min(1, dt * 12));

  // my character (third person only)
  const armed = region !== 'bar';
  myChar.root.visible = third;
  myChar.dualOn = viewModel.dualOn = dualOn();
  myChar.root.position.set(me.x, me.y + (riding() ? GOLEM.seat : 0), me.z);
  myChar.root.rotation.y = me.bodyYaw;
  myChar.setArmed(armed);
  myChar.weapon = me.weapon;
  if (me.weapon === MUSKET) {
    myChar.loaded = viewModel.loaded;
    myChar.reloadT = viewModel.reloadT;
  }
  // a volley gun's tripod; a bugle raised to sound; a hand mortar's fuse fizzing at the muzzle
  updateTripod(dt);
  updateGatling(dt);
  updateFan(dt);
  myChar.tripod = !!me.tripod && me.tripod.up;
  myChar.gatSpin = gatlingSpin();
  myChar.setBolts(me.dead ? 0 : me.bolts);
  me.bugleUpT = Math.max(0, me.bugleUpT - dt);
  if (me.mortarCook && !me.dead) {
    const mk = Math.min(1, (performance.now() - me.mortarCook) / 1000 / MORTAR.fuse);
    me.fuseT = (me.fuseT || 0) - dt;
    if (me.fuseT <= 0) {
      me.fuseT = 0.4 - mk * 0.3;
      SFX.crackle(0.45 + mk * 0.5);
      if (firstPerson()) viewModel.muzzleWorld(_hp2); else myChar.muzzleWorld(_hp2);
      for (let i = 0; i < 3; i++) spawnParticle({ pos: _hp2, mat: Math.random() < 0.5 ? emberMat : emberMat2, geo: starGeo, size: 0.2 + Math.random() * 0.2, life: 0.25, gravity: -1, vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.6 + Math.random(), (Math.random() - 0.5) * 1.2) });
    }
  }
  if (me.mortarCook && (me.dead || !myHasGun() || !WEAPONS[myGun()].mortar)) me.mortarCook = 0;
  // a fife nearby quickens the hands (and so does malt)
  const rRate = (me.inspired && !me.dead ? FIFE_C.reload : 1) * (high() ? MALT.reload : 1);
  viewModel.reloadRate = myChar.reloadRate = rRate;
  updateFloatReload(dt * rRate);
  myChar.floatOn = !!me.floatReload;
  // the fife: stops when the click is let go (or anything else takes the hands), and is heard while it plays
  if (me.fifeOn && (!me.lmb || slotMode() !== 'fife' || me.dead || me.burn || !armed || !G.locked)) stopFife();
  if (me.fifeOn) playTune(me, dt, 0.7, myInst());
  // a floating instrument plays itself (in the bar, or dead, it falls silent and ends)
  if (me.floatInstUntil && (me.dead || !armed)) me.floatInstUntil = 0;
  if (me.floatInstUntil && performance.now() >= me.floatInstUntil) {
    me.floatInstUntil = 0;
    SFX.charm('floatgun', 0.5);
    toast(`Your ${WEAPONS[myInst()]?.name.toLowerCase() || 'fife'} falls quiet and settles back on your belt.`);
  }
  myChar.floatInstOn = floatInst();
  if (floatInst() && !me.fifeOn) playTune(me, dt, 0.7, myInst());
  // the grenade in hand: its fuse burning down once cooked
  const gk = me.grenade && me.grenade.cookAt ? Math.min(1, (performance.now() - me.grenade.cookAt) / 1000 / GRENADE.fuse) : 0;
  myChar.grenade = me.grenade ? (me.grenade.cookAt ? 2 : 1) : 0;
  myChar.grenadeK = gk;
  if (viewModel.grenade && me.grenade) { viewModel.grenade.lit = me.grenade.cookAt ? 1 : 0; viewModel.grenade.k = gk; }
  if (me.grenade && me.grenade.cookAt) {
    me.fuseT = (me.fuseT || 0) - dt;
    if (me.fuseT <= 0) { me.fuseT = 0.5 - gk * 0.35; SFX.crackle(0.5 + gk * 0.5); }
  }
  const held = heldProp();
  myChar.holding = !!held;
  // working a gun's bore with the swab (the server's word, or my click a moment ago)
  if (me.workPredT > 0) me.workPredT -= dt;
  const swabbing = swabInHand() && !me.dead && (me.workPredT > 0 || cannonViews.list.some((c) => c.workBy === me.id));
  myChar.animate(dt, {
    moving: me.moving, sprint: me.sprint, ground: me.ground, sit: !!me.sit || riding() || !!me.boat, dance: me.dance, piano: me.piano && pianoFlash > 0, pitch: me.pitch,
    crouch: me.crouch, cling: me.cling > 0 ? 'train' : me.cling < 0 ? 'wall' : 0, clingL: me.clingLeft, burn: me.burn, stamp: !!me.stamping,
    leap: !!me.leap, sticky: sticky(), ads: adsNow, fife: me.fifeOn || me.bugleUpT > 0, swabbing,
    fly: me.flying && !me.ground, climb: me.flying && G.locked && keys.has('Space'),
  }, time);
  // fire, goo, sparkles on me (seen in third person)
  const myF = (me.burn === 2 ? CF.ENGULF : me.burn === 1 ? CF.BURN : 0) | (sticky() ? CF.STICK : 0) | (me.leap && !me.leap.wall ? CF.LEAP : 0)
    | (me.hotRounds > 0 && me.weapon === MUSKET ? CF.HOT : 0) | (me.floatReload ? CF.FLOATGUN : 0)
    | (me.fifeOn ? CF.FIFE : 0) | (me.inspired ? CF.INSPIRED : 0);
  if (third && !me.dead) soldierFx(me, myChar, dt, myF, me.bodyYaw, true);
  else if (!me.dead && me.burn) soldierFx(me, myChar, dt, myF & (CF.BURN | CF.ENGULF), me.bodyYaw, true);
  viewModel.group.visible = !third && !me.dance && !me.dead && me.burn !== 2 && !(held && held.type === 'bucket');
  // first person: the floating gun hangs up at the top left of the view
  if (fpFloat.gunId !== myGun()) fpFloat.setGun(myGun());
  fpFloat.update(dt, !!me.floatReload && !third && !me.dead && me.burn !== 2);
  if (third) fpFloat.group.visible = false;
  // and so does a floating instrument
  if (myInst() >= 0 && fpFloatInst.instId !== myInst()) fpFloatInst.setInst(myInst());
  fpFloatInst.update(dt, floatInst() && !third && me.burn !== 2);
  if (third) fpFloatInst.group.visible = false;
  // the first-person hands: green with Stick, one planted on the wall while hanging, an ember at the muzzle with hotshot
  viewModel.sticky += ((sticky() ? 1 : 0) - viewModel.sticky) * Math.min(1, dt * 6);
  let wallSide = 0, wallFront = false;
  if (me.cling && me.clingN) {
    const wx = -me.clingN.nx, wz = -me.clingN.nz;
    wallSide = wx * Math.cos(me.yaw) - wz * Math.sin(me.yaw) < 0 ? -1 : 1;
    wallFront = -(wx * Math.sin(me.yaw) + wz * Math.cos(me.yaw)) > 0.72;
  }
  viewModel.cling = wallSide;
  viewModel.hot = me.hotRounds > 0;
  updateMortarAim(dt);
  updateTimeStopFx(dt);
  // (an ironclad's empty charge and grapeshot are carried like canister, chain and bar shot like a ball)
  viewModel.canister = myChar.canister = isCanLoad(me.carryShot) || me.carryShot === SHOT_CHARGE || me.carryShot === SHOT_GRAPE;
  viewModel.shotKind = me.carryShot === SHOT_HOT || me.carryShot === SHOT_HOTCAN ? 'hot' : me.carryShot === SHOT_CASE ? 'case' : '';
  myChar.hotShot = viewModel.shotKind === 'hot';
  myChar.caseShot = viewModel.shotKind === 'case';
  viewModel.setArmed(armed && !me.dead);
  if (me.weapon !== MUSKET || viewModel.reloading || !armed) me.ads = me.ads && me.weapon === MUSKET && !viewModel.reloading && armed;
  // the forgehammer: wound up, held up to parry (let go if it is put away, or I am stunned or burning)
  const forgeIn = myMelee() >= 0 && !!WEAPONS[myMelee()].forge && !me.dead;
  if (me.windAt && (!forgeIn || stunned() || me.burn || !armed)) cancelWind();
  if (me.parry && (!forgeIn || stunned() || me.burn || !armed)) setParry(false);
  if (me.windAt && windK() >= 1 && !me.windFull) { me.windFull = true; SFX.clink(0.8); shake = Math.max(shake, 0.06); }
  viewModel.wind = myChar.wind = windK();
  viewModel.parry = myChar.parry = me.parry;
  // digging in an infernal: given up if it leaves my hands
  if (me.planting && (me.dead || myItem() !== INFERNAL_I || me.weapon !== ITEM_W)) stopPlanting(true);
  const isBuffed = buffed();
  viewModel.slashRate = myChar.slashRate = (isBuffed ? CHARGE.attack : 1) * (raging() ? RAGE.rate : 1) * (me.drummed ? DRUM.rate : 1) * (high() ? MALT.rate : 1);
  // the Other slot: the item carried, whether any is left this life, my standard's flag, the spyglass up
  const itemKey = myItemW() ? myItemW().key : '';
  viewModel.setItem(itemKey, myItem() === TOME_I);
  myChar.setItem(itemKey);
  viewModel.itemLeft = !myItemW() || !myItemW().uses || me.itemUses > 0;
  viewModel.flagK = myChar.flagK = Math.max(0, me.flagHp / STANDARD.hp);
  myChar.glass = glassing;
  // the newer spells: Anger's burning blade (and red eyes), wings, what is in the casting hand
  viewModel.rage = myChar.rage = raging();
  myChar.wingsOn = winged();
  viewModel.charm = myChar.charm = me.weapon === SPELLBOOK && me.charm ? me.charm : null;
  if (me.drawing && (me.weapon !== SPELLBOOK || me.dead || !armed || !G.locked)) me.drawing = false;
  const manaF = manaNow() / myMana().max;
  viewModel.bookApi.setMana(manaF);
  viewModel.bookApi.setGlyphs(me.glyphs);
  myChar.bookApi.setMana(manaF);
  myChar.bookApi.setGlyphs(me.glyphs);
  const sweep = viewModel.update(dt, {
    moving: me.moving, sprint: me.sprint, holding: !!held, ads: me.ads && me.weapon === MUSKET, drawing: me.drawing, level: me.level && me.weapon === MUSKET,
    climb: me.cling && me.climbing && wallFront && !viewModel.reloading, climbPhase: me.climbPhase,
    building: !!me.plan || me.strikeCd > 0, fife: me.fifeOn || me.bugleUpT > 0 || (myInst() === BUGLE_W && me.charge >= BUGLE.max), swabbing,
    tripodK: tripodK(), glass: glassing, gatSpin: gatlingSpin(),
  });
  if (sweep) sabreSweep(sweep);
  updateBuilding(dt);
  updatePack(dt);
  updateDrag(dt);
  if (me.slashCd > 0) me.slashCd -= dt;
  if (me.shotCd > 0) me.shotCd -= dt;
  if (isBuffed && !me.dead) {
    me.sparkT = (me.sparkT || 0) - dt;
    if (me.sparkT <= 0 && third) {
      me.sparkT = 0.12;
      chargeSparks(me.x, me.y, me.z, 1);
    }
  }
  updateOfficers(dt, time);
  if (shopOpen && (me.dead || region !== 'bar' || Math.hypot(W.vendor.x - me.x, W.vendor.z - me.z) > 4.5)) closeShop();
  if (classMenuOpen) {
    const off = W.officers.find((o) => o.team === me.team && !!o.port === (viewRegion(me.x) === 'port'));
    if (me.dead || region !== 'station' || !off || Math.hypot(off.x - me.x, off.z - me.z) > 4.5) closeClassMenu();
  }
  const decay = Math.exp(-dt * 9);
  me.aimDX *= decay;
  me.aimDY *= decay;
  if (me.autoReloadT > 0) {
    me.autoReloadT -= dt;
    if (me.autoReloadT <= 0) startReload();
  }
  const fovWant = glassing && cam.dist < 0.3 ? SPYGLASS.zoom : adsNow && cam.dist < 0.3 ? WEAPONS[myGun()].zoom || 48 : 72;
  if (Math.abs(camera.fov - fovWant) > 0.05) {
    camera.fov += (fovWant - camera.fov) * Math.min(1, dt * 12);
    camera.updateProjectionMatrix();
  }
  muzzleLight.intensity *= Math.max(0, 1 - dt * 25);

  // ---- camera (Roblox style): first person when zoomed all the way in; otherwise it orbits the head at the
  // scroll distance, pulled in front of walls. Shift-lock slides it over the right shoulder.
  const eyeWant = (me.sit ? 1.32 : me.crouch ? PLAYER.CROUCH_EYE : PLAYER.EYE) + (riding() ? GOLEM.lift : 0);
  me.eyeH += (eyeWant - me.eyeH) * Math.min(1, dt * 12);
  const head = new THREE.Vector3(me.x, me.y + me.eyeH, me.z);
  // laying a trap: down on one knee; stamping: bobbing
  if (me.trapDipT > 0) head.y -= Math.sin(Math.min(1, me.trapDipT / 0.9) * Math.PI) * 0.55;
  if (me.stamping) head.y -= 0.12 + Math.abs(Math.sin(time * 7.5)) * 0.1;
  me.downK += ((me.burn === 2 && !me.dead ? 1 : 0) - me.downK) * Math.min(1, dt * 5);
  camera.rotation.set(me.pitch, me.yaw, 0);
  if (me.dead && !third) {
    // collapsed on the ground, the world tilting away
    const k = Math.min(1, (performance.now() - (me.deadAt || (me.deadAt = performance.now()))) / 700);
    head.y = me.y + PLAYER.EYE - (PLAYER.EYE - 0.3) * k * k;
    camera.rotation.set(me.pitch * (1 - k) + 0.25 * k, me.yaw, 0.9 * k * k);
  } else me.deadAt = 0;
  if (me.downK > 0.01 && !me.dead && !third) {
    // flat on your back in the flames, staring up
    const k = me.downK;
    head.y = me.y + me.eyeH - (me.eyeH - 0.42) * k;
    head.x += Math.sin(me.bodyYaw) * 0.6 * k;
    head.z += Math.cos(me.bodyYaw) * 0.6 * k;
    camera.rotation.set(me.pitch * (1 - k * 0.6) + 0.85 * k + Math.sin(time * 5) * 0.02 * k, me.yaw, Math.sin(time * 3) * 0.05 * k);
  }
  cam.shoulder += ((settings.shiftlock && third ? 0.6 : 0) - cam.shoulder) * Math.min(1, dt * 10);
  if (!third) {
    camera.position.copy(head);
    if (me.moving && me.ground && !me.cling) camera.position.y += Math.abs(Math.sin(time * (me.sprint ? 13 : 9))) * 0.04 * (me.crouch ? 0.6 : 1);
  } else {
    const cp = Math.cos(me.pitch);
    const dir = new THREE.Vector3(-Math.sin(me.yaw) * cp, Math.sin(me.pitch), -Math.cos(me.yaw) * cp);
    const right = new THREE.Vector3(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
    // focus a little above the head so you look over it (less so over the shoulder in shift-lock)
    const lift = 0.55 - (cam.shoulder / 0.6) * 0.3;
    const pivot = head.clone().add(new THREE.Vector3(0, lift - me.downK * 1.1, 0)).addScaledVector(right, cam.shoulder);
    // pull in front of whatever is behind us
    const want = cam.dist;
    let dist = want;
    for (let d = 0.3; d <= want; d += 0.2) {
      _v.copy(pivot).addScaledVector(dir, -d);
      if (pointBlocked(_v.x, _v.y, _v.z)) {
        dist = Math.max(0.2, d - 0.3);
        break;
      }
    }
    camera.position.copy(pivot).addScaledVector(dir, -dist);
    // too close to see past yourself: hide the body, as Roblox fades it
    myChar.root.visible = dist > 0.85;
  }
  // the Convoy: the car rocks and judders under you, and leans into the curves
  if (currentView === 'convoy' && !me.rider && G.phase === 'match') {
    camera.position.y += Math.sin(time * 11.3) * 0.008 + Math.sin(time * 2.1) * 0.012 + (Math.random() - 0.5) * 0.006;
    camera.position.z += Math.sin(time * 1.3) * 0.01;
    camera.rotation.z += convoyView.curve * CONVOY.speed * CONVOY.speed * 0.12 + Math.sin(time * 1.7) * 0.004;
  }
  if (shake > 0) {
    shake -= dt;
    camera.position.x += (Math.random() - 0.5) * shake * 0.3;
    camera.position.y += (Math.random() - 0.5) * shake * 0.3;
  }

  updateFloatAim(time);
  updateOthers(dt, time);
  updateGolems(dt, time);
  updateTraps(dt, time);
  structViews.update(dt, camera.position, currentRegion, me.team);
  // the gun I stand on (before it moves this frame), then carry me along with it as it glides and turns
  const rideGun = me.dead || me.sit || me.cling || me.manning || !me.ground ? null : gunUnderMe();
  cannonViews.update(dt, time, currentRegion);
  if (rideGun) carryOnGun(rideGun);
  updateGunWork(dt);
  updateTracers(dt);
  updateFireballs(dt);
  updateBolts(dt);
  updateGrenades(dt, time);
  updateStalls(dt);
  updateNewSpells(dt, time);
  updateFlameLights(dt, third);
  updateProps(dt);
  updateHud(t, region);
  const kit = myKit();
  hud.update(dt, time, {
    hp: me.hp, bleed: me.bleed, weapon: me.weapon, armed: armed && !me.dead, loaded: viewModel.loaded, reloadT: viewModel.reloadT, reloadTime: viewModel.reloadTime,
    ammo: viewModel.ammo, cap: viewModel.cap, officer: !!CLASSES[me.cls].charge, charge: manaNow(), chargeMax: chargeCost(myMana().max, kit.chargeLess),
    ...slotHud(kit), blade: myMelee() >= 0,
    buffLeft: isBuffed ? (me.buffUntil - performance.now()) / 1000 : 0, buffMax: CHARGE.duration,
    slashDir: slashIntent(), slashLock: me.slashLock, dead: me.dead, respawnIn: (me.respawnAt - net.serverNow()) / 1000, killer: me.killer, yaw: me.yaw,
    deathText: G.siege ? (G.siege.st === 'fight' ? 'You will rise again when this wave is beaten. Your comrades must hold!' : 'Rising…') : '',
    book: {
      mana: manaNow(), manaMax: myMana().max, glyphs: me.glyphs, drawing: me.drawing, cast: me.glyphs.length ? castOf(me.glyphs, kit.chargeSize) : null, chargeSize: kit.chargeSize,
      castCost: me.glyphs.length && castOf(me.glyphs, kit.chargeSize) ? (castOf(me.glyphs, kit.chargeSize).charge ? chargeCost(myMana().max, kit.chargeLess) : castCost(castOf(me.glyphs, kit.chargeSize), me.cls)) : 0,
      flame: viewModel.spell ? viewModel.spell.stage : me.grenade ? (me.grenade.cookAt ? 'cooking' : 'grenade') : me.floatAim ? 'float' : me.charm ? `charm:${me.charm}` : '',
    },
    rage: raging() ? (me.rageUntil - performance.now()) / 1000 : 0,
    tonicLeft: Math.max(0, (me.tonicUntil - performance.now()) / 1000), tonicMax: TONIC.dur,
    carts: prepacked() ? me.carts : null,
    powder: me.powder, premium: me.premium, powderCost: myHasGun() ? Math.max(0, (WEAPONS[myGun()].powder || 0) - me.premium) : POWDER.ignis, hotRounds: me.hotRounds, tempo: viewModel.tempo,
    dry: myHasGun() && !viewModel.loaded && !viewModel.reloading && powderPlan(myGunW(), viewModel.ammo, me.powder + me.premium, prepacked() ? me.carts : null).n === 0,
    buffs: buffList(), burn: me.dead ? 0 : me.burn, stamper: me.stampBy ? G.roster.get(me.stampBy)?.name || 'A comrade' : '',
    shiftlock: settings.shiftlock && third,
  });
  $('crosshair').classList.toggle('hidden', !!me.piano || me.dead || me.burn === 2 || (camera.fov < 60 && me.weapon === MUSKET));
}

// what the three weapon slots show for my class
function slotHud(kit) {
  const o = { kit, gunName: `${WEAPONS[myGun()].name}${myPlug() ? ' · plugged' : ''}`, slot1Name: kit.slot2 === 'hammer' ? (kit.trowel ? 'Trowel' : 'Hammer') : kit.slot2 === 'none' ? '(Sword Bayonet)' : WEAPONS[kit.w2] ? WEAPONS[kit.w2].name : 'Sabre', bookName: kit.grimoire ? 'Master Grimoire' : 'Spellbook' };
  if (kit.slot1 === 'melee' && WEAPONS[kit.w1].fixed != null) {
    // a bayonet fixed to the gun
    const W = WEAPONS[kit.w1];
    o.gunName = `${WEAPONS[myGun()].name} · ${W.name}`;
    o.slot0State = W.key === 'axegunaxe' ? (me.slashCd > 0 && me.weapon === MUSKET ? 'Swinging…' : 'Click to swing the axe · Q back to the gun')
      : me.slashCd > 0 && me.weapon === MUSKET ? 'Stabbing…' : me.sprint && me.moving ? 'Charging! A stab now runs him through'
      : `Click to stab${W.cuts ? ' · drag sideways to cut' : ''} · sprint to charge · Q takes it off`;
    o.slot0Prog = me.weapon === MUSKET && me.slashCd > 0 ? 1 - me.slashCd / bladeStats(kit.w1).cooldown : 1;
  } else if (kit.slot1 === 'melee') {
    // a pike, pickaxe or spade in place of the gun (or felling axe)
    const W = WEAPONS[kit.w1];
    o.gunName = W.name;
    o.slot0State = me.slashCd > 0 && me.weapon === MUSKET ? 'Swinging…' : W.charge ? 'Click to thrust · sprint into him to run him through'
      : W.reinforce ? 'Click to swing · E at your works banks earth against them' : 'Click to swing · the wound bleeds deep';
    o.slot0Prog = me.weapon === MUSKET && me.slashCd > 0 ? 1 - me.slashCd / bladeStats(kit.w1).cooldown : 1;
  } else if (kit.slot1 === 'axe') {
    o.gunName = 'Felling Axe';
    o.slot0State = me.slashCd > 0 && me.weapon === MUSKET ? 'Swinging…' : 'Click to swing · slow but brutal';
    o.slot0Prog = me.weapon === MUSKET && me.slashCd > 0 ? 1 - me.slashCd / WEAPONS[AXE].cooldown : 1;
  } else if (kit.slot1 === 'fife') {
    const I = WEAPONS[kit.inst];
    o.gunName = I.name;
    if (kit.inst === BUGLE_W) {
      o.slot0State = me.charge >= BUGLE.max ? '♪ Charged! Click to sound the call' : `Charging: ${Math.floor(me.charge)} / ${BUGLE.max} damage dealt`;
      o.slot0Prog = Math.min(1, me.charge / BUGLE.max);
    } else {
      const what = kit.inst === DRUM_W ? 'swing faster' : kit.inst === HORN_W ? 'hit harder, mana quicker' : 'are inspired';
      o.slot0State = me.fifeOn ? `♪ Playing! Comrades nearby ${what}` : 'Hold click to play';
      o.slot0Prog = me.fifeOn ? 1 : 0;
    }
  } else if (kit.slot1 === 'gun') {
    const W = WEAPONS[myGun()];
    if (W.mortar && me.mortarCook) {
      const left = Math.max(0, MORTAR.fuse - (performance.now() - me.mortarCook) / 1000);
      o.slot0Over = true;
      o.slot0State = `FUSE LIT · ${left.toFixed(1)}s · click to fire!`;
      o.slot0Prog = left / MORTAR.fuse;
    } else if (W.gatling && me.tripod && (!me.tripod.up || me.tripod.t < setupOf(W))) {
      o.slot0Over = true;
      const k = tripodK();
      o.slot0State = !me.tripod.up ? 'Packing up the Magicpiercer…' : k < GATLING.stages[0] ? 'Unfolding the tripod… · Q stops' : k < GATLING.stages[1] ? 'Seating the barrels… · Q stops' : 'Hooking on the hopper… · Q stops';
      o.slot0Prog = k;
    } else if (W.gatling && viewModel && viewModel.ammo <= 0) {
      o.slot0Over = true;
      o.slot0State = 'Hopper empty · no reload';
      o.slot0Prog = 0;
    } else if (W.gatling && me.gat && me.gat.on && me.gat.held < GATLING.spin) {
      o.slot0Over = true;
      o.slot0State = `${viewModel ? viewModel.ammo : 0} / ${W.cap} · Winding up… ${Math.round((me.gat.held / GATLING.spin) * 100)}%`;
      o.slot0Prog = me.gat.held / GATLING.spin;
    } else if (W.gatling) o.slot0Hint = me.tripod ? 'hold click: wind up · Q packs up' : 'Q: set it up';
    else if (W.tripod && me.tripod && (!me.tripod.up || me.tripod.t < TRIPOD.setup)) {
      o.slot0Over = true;
      o.slot0State = me.tripod.up ? 'Setting up the tripod…' : 'Packing up the tripod…';
      o.slot0Prog = tripodK();
    } else if (W.mortar) o.slot0Hint = 'click lights the fuse';
    else if (myItem() === STOCK_I) o.slot0Hint = myStock() ? 'stock on · Q off' : 'Q: clip on the stock';
    else if (W.stab != null) o.slot0Hint = 'close up: click stabs';
    else if (W.volley && viewModel && viewModel.reloading) o.slot0Hint = 'R stops';
    else if (W.tripod) o.slot0Hint = me.tripod ? 'on the tripod · Q packs up' : 'Q: tripod';
    else if (W.fixBlade != null) o.slot0Hint = 'Q: the axe';
    else if (W.breech) o.slot0Hint = overheated() ? `too hot · ${Math.ceil((me.bhLock - performance.now()) / 1000)}s` : me.fan ? `fanning ${me.fan.n}` : 'hold right click: fan';
    else if (W.bolt) o.slot0Hint = 'bolts stay in the wound';
    else if (W.manaReload) o.slot0Hint = `reload: ${W.manaReload} mana`;
    if (prepacked()) o.dryText = 'Out of cartridges · refill at your station';
  } else if (kit.bridle) {
    // the cuirassier's bridle: nothing in hand, but his golem flies
    o.gunName = 'Bridle';
    o.slot0State = !riding() ? 'Ride a golem, then F to fly' : me.gfly === 1 ? 'Flying! Space climbs · C dives · F lands' : me.gfly === 2 ? 'Coming down to land…' : 'F: take to the air';
    o.slot0Prog = riding() && me.gfly ? 1 : 0;
  }
  const W2 = kit.slot2 === 'melee' ? WEAPONS[kit.w2] : null;
  o.slot1State = kit.slot2 === 'hammer' ? (me.plan ? `Laying out: ${STRUCTS[me.plan.kind].name}` : `Q ${kit.trowel ? 'sandbags' : 'barricade'} · E stakes · R caltrops`)
    : kit.slot2 === 'none' ? 'Fixed to the rifle · Q (rifle in hand) takes it off'
    : W2 && W2.key === 'swordbayo' ? 'Drag to aim a cut · Q with the rifle fixes it'
    : !W2 ? 'Drag the mouse to aim a slash'
    : W2.alt ? `${me.boardAlt ? 'The spike: slow and heavy' : 'The axe head: quick'} · E turns it about`
    : W2.bash ? 'Right click: bash with the hilt to stun'
    : W2.side ? 'Side cuts slow him · sprint in to charge'
    : W2.charge ? 'Click to thrust · sprint in to charge' : 'Drag the mouse to aim a slash';
  // the field guns: the swab (an artilleryman's own in slot 1, a common one in slot 4) and a round shot (slot 5)
  const work = cannonViews.list.find((c) => c.workBy === me.id);
  const swabTxt = work ? `${work.state === CSTATE.LOADED ? 'Ramming' : 'Swabbing'}… ${Math.round(work.prog * 100)}%` : 'Click at a gun\'s muzzle to clean or ram';
  if (kit.slot1 === 'swab') {
    o.gunName = 'Artilleryman\'s Swab';
    o.slot0State = swabTxt;
    o.slot0Prog = work && me.weapon === MUSKET ? work.prog : 0;
  }
  o.carrySwab = me.carrySwab;
  o.carryShot = me.carryShot;
  o.swabState = swabTxt;
  o.swabProg = work && me.weapon === SWAB_W ? work.prog : 0;
  o.shotState = 'Click at a clean gun\'s muzzle to load';
  o.shotName = { [SHOT_CANISTER]: 'Canister', [SHOT_CASE]: 'Case Shot', [SHOT_HOT]: 'Red-Hot Shot', [SHOT_HOTCAN]: 'Burning Canister',
    [SHOT_CHARGE]: 'Empty Charge', [SHOT_CHAIN]: 'Chain Shot', [SHOT_BAR]: 'Bar Shot', [SHOT_GRAPE]: 'Grapeshot' }[me.carryShot] || 'Round Shot';
  const gk = WEAPONS[myGun()].key;
  o.icons = [kit.slot1 === 'gun' ? gk : kit.slot1 === 'melee' ? WEAPONS[kit.w1].key : kit.slot1 === 'swab' ? 'swabF' : kit.bridle ? 'bridle' : kit.slot1 === 'none' ? '' : kit.slot1 === 'fife' ? WEAPONS[kit.inst].key : kit.slot1,
    kit.hatchet ? 'handaxe' : kit.slot2 === 'melee' ? WEAPONS[kit.w2].key : kit.slot2 === 'none' ? '' : kit.trowel ? 'trowel' : kit.slot2, kit.grimoire ? 'grimoire' : 'book', 'swab',
    { [SHOT_CANISTER]: 'canister', [SHOT_CASE]: 'caseshot', [SHOT_HOT]: 'hotshot', [SHOT_HOTCAN]: 'hotcan',
      [SHOT_CHARGE]: 'ncharge', [SHOT_CHAIN]: 'nchain', [SHOT_BAR]: 'nbar', [SHOT_GRAPE]: 'ngrape' }[me.carryShot] || 'shot',
    myItemW() ? myItemW().key : ''];
  Object.assign(o, itemHud());
  return o;
}
// what slot 4 (the Other slot) shows: the item, how many are left this life, and what it is doing
function itemHud() {
  const W = myItemW(), it = myItem(), now = performance.now();
  if (!W) return { itemName: '' };
  const o = { itemName: W.name, itemPassive: !!W.passive, itemProg: W.uses ? me.itemUses / W.uses : 1, itemEmpty: false };
  const left = W.uses ? ` · ${me.itemUses} left` : '';
  if (W.uses && me.itemUses <= 0) { o.itemState = 'None left this life'; o.itemEmpty = true; return o; }
  if (it === TAR_I) o.itemState = `Click to throw${left}`;
  else if (it === CANTEEN_I) o.itemState = me.water ? `Mana flowing · ${Math.max(0, Math.ceil((me.waterUntil - now) / 1000))}s${left}` : `Click to drink · right click douses a comrade${left}`;
  else if (it === BANDAGES_I) {
    if (now < me.bandUntil) { o.itemState = 'Bandaging…'; o.itemProg = 1 - (me.bandUntil - now) / (BANDAGES.dur * 1000); }
    else o.itemState = `Click to bandage yourself${left}`;
  } else if (it === MALT_I) {
    if (high()) { o.itemState = `HIGH · ${Math.ceil((me.maltUntil - now) / 1000)}s`; o.itemProg = (me.maltUntil - now) / (MALT.dur * 1000); }
    else if (crashing()) { o.itemState = `Crashing · ${Math.ceil((me.crashUntil - now) / 1000)}s`; o.itemEmpty = true; o.itemProg = 0; }
    else o.itemState = `Click to drink${left}`;
  } else if (it === SPYGLASS_I) {
    if (now < me.glassAt) { o.itemState = `Readying · ${Math.ceil((me.glassAt - now) / 1000)}s`; o.itemProg = 1 - (me.glassAt - now) / (SPYGLASS.reload * 1000); }
    else o.itemState = me.glassing ? 'Click to mark the enemy in view' : 'Right click to look · click to mark';
  } else if (it === STANDARD_I) {
    const k = Math.max(0, me.flagHp / STANDARD.hp);
    o.itemProg = k;
    o.itemState = k <= 0 ? 'Torn to rags · no effect' : `Held up: comrades near you rallied · flag ${Math.round(k * 100)}%`;
    o.itemEmpty = k <= 0;
  } else if (it === STOCK_I) {
    o.itemState = myStock() ? 'Clipped on · Q (gun in hand) takes it off' : 'Q with your gun in hand clips it on';
    o.itemProg = myStock() ? 1 : 0;
  } else if (it === MAGIC_I) {
    o.itemState = 'Rides in slot 1 · press 1 or 4';
  } else if (it === AMMOBOX_I) {
    const names = ['Round shot', 'Canister', 'Case shot'];
    if (now < me.heatUntil) { o.itemState = 'Heating in the fire pot…'; o.itemProg = 1 - (me.heatUntil - now) / (AMMOBOX.heat * 1000); }
    else o.itemState = `${names[me.boxSel]} (${me.box[me.boxSel]}) · click take · Q heat · R next`;
    o.itemName = `Ammo Box ${me.box[0]}·${me.box[1]}·${me.box[2]}`;
    if (now >= me.heatUntil) o.itemProg = (me.box[0] + me.box[1] + me.box[2]) / (AMMOBOX.round + AMMOBOX.can + AMMOBOX.caseShot);
    o.itemEmpty = me.box[0] + me.box[1] + me.box[2] <= 0;
  } else if (it === PMORTAR_I) {
    const m = me.pmId ? pmViews.get(me.pmId) : null;
    if (m) { o.itemState = `Set down · ${m.shells} shells · E mans · Q beside it packs`; o.itemProg = m.shells / PMORTAR.shells; }
    else if (me.itemUses <= 0) { o.itemState = 'Out on the field'; o.itemEmpty = true; }
    else { o.itemState = `Click to set it down · ${me.pmShells} shells`; o.itemProg = me.pmShells / PMORTAR.shells; }
  } else if (it === INFERNAL_I) {
    if (me.planting) { o.itemState = 'Digging it in… stand still'; o.itemProg = Math.min(1, (now - me.planting.at) / (INFERNAL.plant * 1000)); }
    else o.itemState = 'Click to dig it in (3 s, standing still)';
  } else o.itemState = 'Worn';
  return o;
}
// spells waiting to go off, and other effects on me, for the HUD
const CHARM_NAMES = { bandage: 'Enchanted bandages', redpowder: 'Enchanted red powder', tonic: 'Tonic to give', whiskey: 'Whiskey to give', premium: 'Premium powder to give', flight: 'A flying spell to give' };
function buffList() {
  const out = [];
  if (me.dead) return out;
  if (me.inspired) out.push({ k: 'fife', g: -1, t: 'Inspired by the fife', s: 'faster reloads & building' });
  if (me.drummed) out.push({ k: 'fife', g: -1, t: 'The drum beats', s: 'faster swings' });
  if (me.horned) out.push({ k: 'fife', g: -1, t: 'The French horn plays', s: 'harder blows, quicker mana' });
  if (performance.now() < me.bugleUntil) out.push({ k: 'rage', g: -1, t: `BUGLE CALL · ${Math.ceil((me.bugleUntil - performance.now()) / 1000)}s`, s: 'double damage' });
  if (me.mortarCook) out.push({ k: 'fire', g: -1, t: `SHELL FUSE LIT · ${Math.max(0, MORTAR.fuse - (performance.now() - me.mortarCook) / 1000).toFixed(1)}s`, s: 'click to fire!' });
  if (me.tripod && myHasGun() && WEAPONS[myGun()].gatling) out.push({ k: 'stall', g: -1, t: me.tripod.up ? 'The Magicpiercer set up' : 'Packing up the Magicpiercer', s: me.tripod.up ? 'can\'t move · Q packs' : 'can\'t move yet' });
  else if (me.tripod) out.push({ k: 'stall', g: -1, t: me.tripod.up ? 'On the tripod' : 'Packing up the tripod', s: me.tripod.up ? 'truer, harder · can\'t move · Q packs' : 'can\'t move yet' });
  if (stunned()) out.push({ k: 'stun', g: -1, t: 'Stunned', s: `${((me.stunUntil - performance.now()) / 1000).toFixed(1)}s` });
  if (me.windAt) out.push({ k: 'rage', g: -1, t: `Winding up · ${Math.round(windK() * 100)}%`, s: windK() >= 1 ? 'FULL: a blow to the head kills' : 'let go to swing' });
  if (me.parry) out.push({ k: 'stall', g: -1, t: 'Parrying', s: `a blade from the front stuns its wielder ${FORGE.stun}s` });
  if (me.planting) out.push({ k: 'fire', g: -1, t: `Digging in the infernal · ${Math.max(0, INFERNAL.plant - (performance.now() - me.planting.at) / 1000).toFixed(1)}s`, s: 'stand still' });
  if (slowed()) out.push({ k: 'slow', g: -1, t: 'Hamstrung', s: `slowed · ${Math.ceil((me.slowUntil - performance.now()) / 1000)}s` });
  const now0 = performance.now();
  if (buffed()) out.push({ k: 'rage', g: CHARGE_S, t: `CHARGE! · ${Math.ceil((me.buffUntil - now0) / 1000)}s`, s: 'faster feet & blades, less harm' });
  if (cfly()) out.push({ k: 'stall', g: CHARGE_S, t: `Flying Charge · ${Math.ceil((me.cflyUntil - now0) / 1000)}s`, s: 'wings and quicker feet' });
  if (standing()) out.push({ k: 'stick', g: CHARGE_S, t: `Stand Firm · ${Math.ceil((me.standUntil - now0) / 1000)}s`, s: braceW() >= 0 ? (me.braced ? 'BRACED · whoever runs on it dies · E rises' : 'far less harm · E braces your point') : 'far less harm, quicker building' });
  if (cfire()) out.push({ k: 'hot', g: CHARGE_S, t: `Fire Discipline · ${Math.ceil((me.cfireUntil - now0) / 1000)}s`, s: 'quicker loads, truer, harder · marks whoever you hit' });
  if (ourStop()) out.push({ k: 'tempo', g: TEMPO_S, t: `TIME STOPPED · ${Math.ceil((me.tstopUntil - now0) / 1000)}s`, s: 'your shots hang in the air' });
  if (timeFrozen()) out.push({ k: 'stun', g: -1, t: `FROZEN IN TIME · ${Math.ceil((me.frozenUntil - now0) / 1000)}s`, s: 'you cannot move' });
  if (myStock()) out.push({ k: 'stall', g: -1, t: 'Revolver stock on', s: 'steadier & harder · slow loads, slow mana' });
  if (floatInst()) out.push({ k: 'fife', g: FLOAT_S, t: `Floating ${WEAPONS[myInst()]?.name.toLowerCase() || 'fife'} · ${Math.ceil((me.floatInstUntil - now0) / 1000)}s`, s: 'playing itself: comrades nearby are inspired' });
  if (me.fifeOn) out.push({ k: 'fife', g: -1, t: `Playing the ${WEAPONS[myInst()]?.name.toLowerCase() || 'fife'}`, s: 'comrades nearby are inspired' });
  if (me.tempoNext) out.push({ k: 'tempo', g: TEMPO_S, t: 'Tempo', s: 'next reload: 2 s' });
  if (me.hotNext) out.push({ k: 'hot', g: IGNIS_S, t: 'Hotshot', s: 'on your next reload' });
  if (me.hotRounds > 0) out.push({ k: 'hot', g: IGNIS_S, t: `Hotshot loaded ×${me.hotRounds}` });
  const st = (me.stickUntil - performance.now()) / 1000;
  if (st > 0) out.push({ k: 'stick', g: STICK_S, t: me.cling ? (me.cling > 0 ? 'Hanging off the train' : 'Clinging to the wall') : 'Sticky hands', s: `${Math.ceil(st)}s${me.cling ? ' · Space lets go' : ''}` });
  if (me.floatAim) out.push({ k: 'float', g: FLOAT_S, t: 'Float', s: `click to leap · ${Math.ceil((me.floatAim.until - performance.now()) / 1000)}s` });
  if (me.floatNext) out.push({ k: 'float', g: FLOAT_S, t: 'Floating Reload', s: 'on your next reload' });
  if (me.floatReload) out.push({ k: 'float', g: FLOAT_S, t: `Gun loading itself · ${Math.max(1, Math.ceil(me.floatReload.dur - me.floatReload.t))}s` });
  if (me.ricoNext) out.push({ k: 'stick', g: STICK_S, t: 'Ricochet', s: 'on your next reload' });
  if (me.ricoRounds > 0) out.push({ k: 'stick', g: STICK_S, t: `Ricochet loaded ×${me.ricoRounds}` });
  if (me.stallNext) out.push({ k: 'stall', g: TEMPO_S, t: 'Stall Shot', s: 'on your next reload' });
  if (me.stallRounds > 0) out.push({ k: 'stall', g: TEMPO_S, t: `Stall rounds loaded ×${me.stallRounds}` });
  const hanging = myStalls().length;
  if (hanging) out.push({ k: 'stall', g: TEMPO_S, t: `${hanging} stall round${hanging > 1 ? 's' : ''} in the air`, s: 'E sends them' });
  if (me.grenade) {
    if (me.grenade.cookAt) out.push({ k: 'fire', g: IGNIS_S, t: `GRENADE COOKING · ${Math.max(0, GRENADE.fuse - (performance.now() - me.grenade.cookAt) / 1000).toFixed(1)}s`, s: 'click to throw!' });
    else out.push({ k: 'hot', g: IGNIS_S, t: 'Fire grenade', s: 'click to cook' });
  }
  // the newer spells
  const now = performance.now();
  if (raging()) out.push({ k: 'rage', g: IGNIS_S, t: `ANGER · ${Math.ceil((me.rageUntil - now) / 1000)}s`, s: 'burning blade, faster cuts, tougher hide' });
  if (winged()) out.push({ k: 'wings', g: FLOAT_S, t: `Wings · ${Math.ceil((me.wingsUntil - now) / 1000)}s`, s: 'Space up · C down' });
  if (me.charm === 'lightning') out.push({ k: 'zap', g: FLOAT_S, t: 'Lightning in hand', s: 'click to loose it (book out)' });
  else if (me.charm) out.push({ k: 'mend', g: MEND_S, t: CHARM_NAMES[me.charm] || 'A gift to give', s: 'look at a comrade and click' });
  if (me.tonic) out.push({ k: 'mend', g: MEND_S, t: 'Healing tonic', s: 'press F to drink' });
  // the newest spells
  if (me.whiskey) out.push({ k: 'mend', g: MEND_S, t: 'Whiskey', s: me.tonic ? 'F drinks the tonic first' : 'press F to drink' });
  if (numb()) out.push({ k: 'rage', g: MEND_S, t: `NUMB · ${Math.ceil((me.numbUntil - now) / 1000)}s`, s: 'you feel nothing… yet' });
  if (me.premium > 0.5) out.push({ k: 'float', g: TEMPO_S, t: `Premium powder · ${Math.round(me.premium)}`, s: 'quicker, harder, truer' });
  if (me.premRounds > 0) out.push({ k: 'float', g: TEMPO_S, t: `Premium loaded ×${me.premRounds}` });
  if (performance.now() < me.hideUntil) out.push({ k: 'hide', g: HIDE_S, t: `Hidden · ${Math.ceil((me.hideUntil - now) / 1000)}s`, s: 'firing or cutting shows you' });
  else if (me.inCloud && !me.dead) out.push({ k: 'hide', g: HIDE_S, t: 'In the dark cloud', s: 'nobody can see you' });
  if (bloodMagic()) out.push({ k: 'rage', g: HIDE_S, t: `Blood magic · ${Math.ceil((me.bloodManaUntil - now) / 1000)}s`, s: 'short of mana? blood pays' });
  if (dualOn()) out.push({ k: 'hide', g: HIDE_S, t: `Duplicate · ${Math.ceil((me.dualUntil - now) / 1000)}s`, s: 'two of everything' });
  if (me.hollowNext) out.push({ k: 'hide', g: HIDE_S, t: 'Hollow points', s: 'on your next reload' });
  if (me.hollowRounds > 0) out.push({ k: 'hide', g: HIDE_S, t: `Hollow points loaded ×${me.hollowRounds}` });
  if (me.tend) out.push({ k: 'mend', g: MEND_S, t: `${me.tendKind === 'redpowder' ? 'Pouring powder for' : 'Bandaging'} ${nameOf(me.tend, 'a comrade')}`, s: 'Space stops' });
  if (me.tendBy) out.push({ k: 'mend', g: MEND_S, t: `${nameOf(me.tendBy)} is ${me.tendKind === 'redpowder' ? 'filling your flask' : 'bandaging you'}`, s: 'Space stops' });
  // the Other slot
  if (me.water && now < me.waterUntil) out.push({ k: 'float', g: -1, t: `Water · ${Math.ceil((me.waterUntil - now) / 1000)}s`, s: `mana ×${CANTEEN.mana}` });
  if (now < me.bandUntil) out.push({ k: 'mend', g: -1, t: 'Bandaging', s: 'healing' });
  if (high()) out.push({ k: 'rage', g: -1, t: `MALT · ${Math.ceil((me.maltUntil - now) / 1000)}s`, s: 'fast feet, fast hands, quick mana' });
  else if (crashing()) out.push({ k: 'slow', g: -1, t: `Crashing · ${Math.ceil((me.crashUntil - now) / 1000)}s`, s: 'slow legs, slow mana' });
  if (now < me.markUntil) out.push({ k: 'stun', g: -1, t: `MARKED · ${Math.ceil((me.markUntil - now) / 1000)}s`, s: 'seen through walls, +50% damage taken' });
  if (me.rally > 0) out.push({ k: 'fife', g: -1, t: 'Under the colours', s: `quicker feet and mana · ${Math.round(me.rally * 100)}%` });
  return out;
}

function trainAudio(t) {
  if (t < 0) {
    SFX.setChug(0, 0);
    lastCt = -1;
    return;
  }
  const ct = cycleTime(t);
  // nearest train to the listener
  let best = null, bd = Infinity;
  for (let i = 1; i < 5; i++) {
    const tr = env.trains[i];
    // distance to the train's body, not its centre
    const lx = me.x - tr.wx, lz = me.z - tr.wz;
    const dx = Math.max(TRAIN_EXTENT.x0 - lx, 0, lx - TRAIN_EXTENT.x1);
    const dz = Math.max(Math.abs(lz) - TRAIN_EXTENT.z, 0);
    const d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; best = tr; }
  }
  const riding = me.rider > 0;
  // full volume within NEAR, silent beyond FAR, eased in between
  const NEAR = 4, FAR = 30;
  const k = Math.min(1, Math.max(0, (FAR - bd) / (FAR - NEAR)));
  const vol = riding ? 1 : k * k;
  SFX.setChug(currentView === 'convoy' && !riding ? CONVOY.speed : trainSpeed(t), currentView === 'convoy' && !riding ? 0.85 : vol);
  if (lastCt >= 0) {
    const crossed = (mark) => lastCt < mark && ct >= mark;
    if (crossed(DEPART - 0.8)) SFX.whistle(vol);
    if (crossed(DOORS_CLOSE - 2.2)) SFX.bell(vol * 0.8);
    if (crossed(DOORS_CLOSE)) SFX.thunk(vol);
    if (crossed(2)) SFX.whistle(vol * 0.7);
    if (crossed(DOORS_OPEN)) SFX.thunk(vol * 0.7);
  }
  lastCt = ct;
}

const _hand = new THREE.Vector3();
function updateProps(dt) {
  const now = performance.now();
  for (const p of props.values()) {
    const bucket = p.type === 'bucket';
    p.mesh.visible = !p.broken && (bucket ? currentView === 'march' : currentRegion === 'bar');
    if (bucket && p.mesh.userData.water) p.mesh.userData.water.visible = p.full;
    if (p.broken) continue;
    if (p.holder) {
      if (p.holder === me.id) {
        if (firstPerson() && p.type === 'bucket') {
          // (in first person the bucket is carried before you, low at the right)
          _hand.set(0.32, -0.42, -0.62).applyQuaternion(camera.quaternion).add(camera.position);
          p.mesh.position.copy(_hand);
          p.mesh.rotation.set(0, me.yaw, 0);
          continue;
        } else if (firstPerson()) {
          viewModel.handR.getWorldPosition(_hand);
          p.mesh.position.copy(_hand).add(new THREE.Vector3(0, 0.05, 0));
        } else {
          myChar.handWorld(_hand);
          p.mesh.position.copy(_hand).add(new THREE.Vector3(0, 0.08, 0));
        }
      } else {
        const o = G.others.get(p.holder);
        if (o) {
          o.char.handWorld(_hand);
          p.mesh.position.copy(_hand).add(new THREE.Vector3(0, 0.08, 0));
        }
      }
      p.mesh.rotation.set(0, 0, 0);
      if (bucket) p.mesh.position.y -= 0.32;
      continue;
    }
    // smooth toward latest server position
    const k = Math.min(1, (now - (p.recv || 0)) / 50);
    _v.set(p.px + (p.x - p.px) * k, p.py + (p.y - p.py) * k, p.pz + (p.z - p.pz) * k);
    p.mesh.position.lerp(_v, Math.min(1, dt * 20));
    const moving = !bucket && Math.hypot(p.x - p.px, p.y - p.py, p.z - p.pz) > 0.02;
    if (moving) {
      p.mesh.rotation.x += dt * 9;
      p.mesh.rotation.z += dt * 6;
    } else {
      p.mesh.rotation.x *= 0.8;
      p.mesh.rotation.z *= 0.8;
    }
  }
}

// the fusil's load bar under the crosshair: how hard the charge is packed, and how risky
function updateLoadBar(time) {
  const W = WEAPONS[myGun()];
  const show = !!W.packs && slotMode() === 'gun' && !me.dead && armedNow() && viewModel && viewModel.loaded && !viewModel.reloading;
  const el = $('loadBar');
  el.classList.toggle('hidden', !show);
  if (viewModel && viewModel.musket.userData.setPack) viewModel.musket.userData.setPack(show ? me.pack : 0, time);
  if (!show) return;
  const k = me.pack;
  $('loadFill').style.width = `${(k * 100).toFixed(1)}%`;
  const ch = backfireChance(k);
  $('loadText').textContent = k < 0.02 ? 'Hold R to pack powder' : k >= PACK.full ? 'FULL: firing it will burst the gun!' : `Charge ×${fusilMult(k).toFixed(1)}${ch > 0 ? ` · backfire ${Math.round(ch * 100)}%` : ''}`;
  el.classList.toggle('warn', k >= PACK.risky && k < 0.85);
  el.classList.toggle('danger', k >= 0.85);
  el.classList.toggle('pouring', me.packing);
}
function updateHud(t, region) {
  const now = net.serverNow();
  updateLoadBar(performance.now() / 1000);
  updateHeatBar();
  // the crossbow shows a bolt in the groove while it is loaded
  if (viewModel && viewModel.musket.userData.setLoaded && !viewModel.reloading) {
    viewModel.musket.userData.setLoaded(viewModel.ammo > 0);
    viewModel.musket.userData.setSpan(viewModel.ammo > 0 ? 1 : 0);
    viewModel.musket.userData.setMag(Math.max(0, viewModel.ammo - 1));
  }
  $('scoreU').textContent = G.scores[0];
  $('scoreC').textContent = G.scores[1];
  if (G.siege) {
    // the courthouse: the wave, and the corrupted left (or the breather's countdown)
    const S = G.siege;
    $('phaseLabel').textContent = S.st === 'fight' ? `WAVE ${S.w}` : S.st === 'over' ? (S.res && S.res.win ? 'HELD' : 'FALLEN') : S.st === 'wait' ? 'BEFORE THE STORM' : 'BREATHER';
    $('clockTime').textContent = S.st === 'fight' ? `${S.left} ☠` : fmt((S.next - now) / 1000);
  } else {
    $('phaseLabel').textContent = G.duel ? (G.phase === 'match' ? 'DUEL' : 'DUEL · SALOON') : G.phase === 'match' ? 'BATTLE' : 'INTERMISSION';
    $('clockTime').textContent = fmt((G.phaseEnd - now) / 1000);
  }

  // train info line
  const info = $('trainInfo');
  let txt = '', urgent = false;
  if (G.siege) {
    const S = G.siege, s = Math.ceil(Math.max(0, (S.next - now) / 1000));
    txt = S.st === 'rest' ? `Breather: wave ${S.w + 1} in ${s}s · see the recruiting officer in the clerk's office to change class`
      : S.st === 'wait' ? `The dead are stirring: the first wave in ${s}s · man the windows` : '';
    urgent = S.st !== 'fight' && s <= 5 && S.st !== 'over';
  } else if (G.phase === 'match' && t >= 0) {
    const ct = cycleTime(t);
    const dep = secondsToDeparture(t);
    if (me.rider) {
      const def = TRAINS[me.rider];
      if (def.kind === 'station') {
        txt = ct < DEPART ? (ct < DOORS_OPEN ? 'Arriving at the station…' : `Aboard! Departing in ${Math.ceil(dep)}s`) : 'Departing for the front…';
      } else {
        txt = ct < ARRIVE_END ? 'Arriving at the front…' : ct < DOORS_CLOSE ? 'Disembark! Off the train, soldier!' : 'Train is leaving — you\'ll ride back!';
        urgent = ct >= ARRIVE_END;
      }
    } else if (region === 'station') {
      if (ct < ARRIVE_END) txt = `Train arriving… next departure in ${Math.ceil(dep)}s`;
      else if (ct < DOORS_CLOSE) { txt = `ALL ABOARD! Departs in ${Math.ceil(dep)}s`; urgent = true; }
      else txt = `Missed it! Next train in ${Math.ceil(dep)}s`;
    }
  } else if (G.phase === 'intermission' && region === 'bar') {
    txt = G.duel ? (G.results ? `Back to the war in ${fmt((G.phaseEnd - now) / 1000)}` : `The duel begins in ${fmt((G.phaseEnd - now) / 1000)}`) : `Next battle in ${fmt((G.phaseEnd - now) / 1000)}`;
  }
  info.textContent = txt;
  info.classList.toggle('hidden', !txt);
  info.classList.toggle('urgent', urgent);

  // interaction prompt
  const target = interactTarget();
  const prompt = $('prompt');
  const held = heldProp();
  let ptxt = target ? `[E] ${target.label}` : '';
  if (held) ptxt = held.type === 'bucket' ? (held.full ? '[Click] Throw the water on the fire · [E] Put the bucket down' : 'Empty: wade into the river to fill it · [E] Put the bucket down') : `[Click] Throw · [E] Drop`;
  else if (me.mount && !target && !me.dead) ptxt = me.rider ? 'Your golem rides folded away aboard the train' : `[E] Get down from your golem · riding drains ${GOLEM.drain} mana a second`;
  else if (slotMode() === 'item' && myItem() === SADDLE_I && !target && G.phase === 'match' && !me.dead && (regionOf(me.x) === 'station' || regionOf(me.x) === 'field'))
    ptxt = nearStable() ? '[Click] Call up a golem' : regionOf(me.x) === 'station' ? 'Ride the train to the field: the stables are beside your depot there' : 'Take the saddle to your stables, past the east end of your depot platform';
  // the engineer's hammer: what a click (or Q / E / R) will do
  else if (slotMode() === 'hammer' && canFight() && !(target && target.kind === 'stamp')) {
    if (me.plan) {
      const nm = STRUCTS[me.plan.kind].name, key = { barricade: 'Q', stakes: 'E', caltrops: 'R' }[me.plan.kind];
      ptxt = me.plan.why ? `${nm}: ${me.plan.why} · [Right-click] cancel` : `[Click] Lay out the ${nm.toLowerCase()} here · [${key}] or [Right-click] cancel`;
    } else {
      const tg = structViews.hammerTarget(me.team, me.x, me.y, me.z, me.yaw, BUILD.hammerReach);
      if (tg) {
        const nm = STRUCTS[tg.kind].name.toLowerCase();
        ptxt = tg.done ? `[Hold click] Repair the ${nm} (${Math.round((tg.hp / tg.max) * 100)}%)` : `[Hold click] Hammer the ${nm} together (${Math.round(tg.prog * 100)}%)`;
      } else if (bridgeTarget()) {
        const bt = bridgeTarget(), n = bridgeWork.get(bt.sp.id) || 0;
        ptxt = `[Hold click] Hammer the bridge across: span ${bt.k + 1} of ${bt.n} (${Math.round((n / BRIDGE.strikes) * 100)}%)`;
      } else if (!target) ptxt = '[Q] Barricade · [E] Stakes · [R] Caltrops';
    }
  } else if (slotMode() === 'fife' && !target && armedNow()) {
    const I = myInst(), nm = WEAPONS[I].name.toLowerCase();
    ptxt = I === BUGLE_W ? (me.charge >= BUGLE.max ? '[Click] Sound the call · double damage for everyone near' : `The bugle charges as you deal damage (${Math.floor(me.charge)} / ${BUGLE.max})`)
      : me.fifeOn ? `♪ Playing · comrades nearby ${I === DRUM_W ? 'swing faster' : I === HORN_W ? 'hit harder and regain mana faster' : 'reload and build faster'}` : `[Hold click] Play the ${nm}`;
  }
  // the field guns: laying one, or at a muzzle with the swab or a ball
  if (me.manning) {
    const c = cannonViews.get(me.manning.id);
    if (c) ptxt = c.state === CSTATE.READY ? `[Click] FIRE${c.canister ? ' CANISTER' : ''}! · aim with the mouse · [E] leave the gun` : `Not ready: ${(c.racks ? navalStateName(c) : CSTATE_NAMES[c.state]).toLowerCase()} · [E] leave the gun`;
  } else if (canFight() && !held && !(target && target.kind === 'stamp')) {
    const c = gunAtMuzzle(), mode = slotMode();
    if (c) {
      const busy = c.workBy && c.workBy !== me.id;
      let gtxt = '';
      if (c.workBy === me.id) gtxt = `${c.state === CSTATE.LOADED ? 'Ramming the shot home' : 'Swabbing out the bore'}… ${Math.round(c.prog * 100)}%`;
      else if (busy) gtxt = 'A comrade is working this gun';
      else if (mode === 'shot') gtxt = c.state === CSTATE.CLEAN
        ? (needsCharge(me.carryShot) && !c.charged ? 'Chain and bar shot need an empty charge loaded first' : c.charged && !needsCharge(me.carryShot) ? 'A charge is in the bore: load chain or bar shot on it' : `[Click] Load the ${SHOT_NAMES[me.carryShot] || 'round shot'}`)
        : c.state === CSTATE.FOUL ? 'The bore is fouled: swab it out first' : 'This gun is already loaded';
      else if (mode === 'swab' || mode === 'swabC') gtxt = c.state === CSTATE.FOUL ? '[Click] Swab out the fouled bore' : c.state === CSTATE.LOADED ? '[Click] Ram the shot home' : c.state === CSTATE.CLEAN ? 'Clean: it needs a round shot or canister' : 'Ready: man the trail (E) and fire';
      else gtxt = `Gun: ${(c.racks ? navalStateName(c) : CSTATE_NAMES[c.state]).toLowerCase()}`;
      ptxt = ptxt ? `${ptxt} · ${gtxt}` : gtxt;
    }
  }
  prompt.textContent = ptxt;
  prompt.classList.toggle('hidden', !ptxt || me.piano);
  $('pianoHelp').classList.toggle('hidden', !me.piano);

  if (G.resultsUntil && performance.now() > G.resultsUntil) {
    G.resultsUntil = 0;
    $('results').classList.add('hidden');
  }

  // boards
  boardsT -= 1 / 60;
  if (boardsT <= 0) {
    boardsT = 0.25;
    for (const b of statics.boards) {
      if (b.kind === 'bar') {
        if (G.phase === 'intermission') b.set('NEXT BATTLE IN', fmt((G.phaseEnd - now) / 1000), '#ffd27a');
        else b.set('BATTLE RAGING', fmt((G.phaseEnd - now) / 1000), '#ff7a5a');
      } else if (t >= 0) {
        const ct = cycleTime(t);
        const dep = secondsToDeparture(t);
        if (ct < ARRIVE_END) b.set('TRAIN TO THE FRONT', 'ARRIVING', '#ffd27a');
        else if (ct < DOORS_CLOSE) b.set('BOARDING · DEPARTS IN', fmt(dep), '#8aff8a');
        else if (ct < DEPART) b.set('DOORS CLOSING', 'STAND CLEAR', '#ff7a5a');
        else b.set('NEXT TRAIN IN', fmt(dep), '#ffd27a');
      } else b.set('TRAIN TO THE FRONT', 'NO SERVICE', '#888');
    }
  }
}

// trains, smoke and animated decorations (also runs behind the menu)
const smokeAcc = [0, 0, 0, 0, 0];
const _stack = new THREE.Vector3();
// smoke rising over the town's shelled ruins (the near ones: every puff is a sprite of its own)
let townSmokeAcc = 0;
function updateTownSmoke(dt) {
  if (currentView !== 'town' || !W.town) return;
  townSmokeAcc -= dt;
  if (townSmokeAcc > 0) return;
  townSmokeAcc = 0.12;
  const near = W.town.smoke.filter((q) => Math.abs(q.x - me.x) < 110 && Math.abs(q.z - me.z) < 140);
  if (!near.length) return;
  const q = near[Math.floor(Math.random() * near.length)];
  spawnParticle({
    sprite: true, pos: new THREE.Vector3(q.x + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, q.z + (Math.random() - 0.5) * 3),
    color: Math.random() < 0.5 ? 0x4a4744 : 0x6a6560, opacity: 0.5, size: 2.2,
    vel: new THREE.Vector3(0.6 + (Math.random() - 0.5) * 0.4, 2.2 + Math.random() * 1.2, 0.3 + (Math.random() - 0.5) * 0.4), life: 7, grow: 0.9,
  });
}
// The Naval map's water, as it touches me: a splash going in, soaked powder, the strength running out of a swimmer
function updateWater(dt) {
  const w = waterAt(me.x, me.z);
  const was = me.inWater;
  me.inWater = !me.dead && !me.boat && w > -Infinity && me.y < w - 0.05;
  if (me.inWater && myItem() !== PREPACK_I) me.soggyUntil = performance.now() + WATER.soggy * 1000;
  if (me.inWater && !was) { splashFx(new THREE.Vector3(me.x, w, me.z)); SFX.splash(1); }
  me.swim = me.inWater && swimmingAt(env, me.x, me.y, me.z);
  me.swimT = me.swim ? (me.swimT || 0) + dt : 0;
  if (me.swim) {
    me.strokeT = (me.strokeT || 0) - dt;
    if (me.moving && me.strokeT <= 0) { me.strokeT = 0.8; SFX.paddle(0.5); }
    if (me.swimT > WATER.breath && Math.random() < dt * 3) SFX.bubbles(0.7);
  }
  const soggy = soggyNow() ? (me.soggyUntil - performance.now()) / 1000 : 0;
  const under = (currentView === 'naval' || currentView === 'fort') && w > -Infinity && camera.position.y < w;
  navalHud.update(me.swim && !me.dead ? me.swimT : null, soggy, under);
}
// smoke from the burning frigate far off on the roads
let navalSmokeAcc = 0;
function updateNavalFx(dt, time) {
  if (currentView !== 'naval') return;
  navalWater.userData.update(time);
  navalSmokeAcc -= dt;
  if (navalSmokeAcc > 0 || !W.naval.smoke) return;
  navalSmokeAcc = 0.15;
  const q = W.naval.smoke[Math.floor(Math.random() * W.naval.smoke.length)];
  spawnParticle({
    sprite: true, pos: new THREE.Vector3(q.x + (Math.random() - 0.5) * 8, 3 + Math.random() * 2, q.z + (Math.random() - 0.5) * 4),
    color: Math.random() < 0.5 ? 0x2e2a28 : 0x4a4440, opacity: 0.55, size: 4,
    vel: new THREE.Vector3(1.2 + (Math.random() - 0.5) * 0.5, 2.6 + Math.random() * 1.2, 0.4), life: 9, grow: 1.1,
  });
  if (Math.random() < 0.3) spawnParticle({ sprite: true, additive: true, pos: new THREE.Vector3(q.x + (Math.random() - 0.5) * 10, 1.5, q.z), color: 0xff7a30, opacity: 0.7, size: 1.6, life: 0.6, vel: new THREE.Vector3(0, 2, 0) });
}
// Fort Sumter: the harbour's swell, the gunboat's funnel and the garrison's fires smoking, the far batteries' smoke
let fortSmokeAcc = 0;
function updateFortFx(dt, time) {
  if (currentView !== 'fort') return;
  fortWater.userData.update(time);
  fortSmokeAcc -= dt;
  if (fortSmokeAcc > 0 || !W.fort || !W.fort.smoke.length) return;
  fortSmokeAcc = 0.18;
  const q = W.fort.smoke[Math.floor(Math.random() * W.fort.smoke.length)];
  spawnParticle({
    sprite: true, pos: new THREE.Vector3(q.x + (Math.random() - 0.5) * (q.small ? 0.4 : 3), q.y + Math.random(), q.z + (Math.random() - 0.5) * (q.small ? 0.4 : 3)),
    color: q.small ? 0x8a8580 : Math.random() < 0.5 ? 0x2e2a28 : 0x4a4440, opacity: q.small ? 0.35 : 0.5, size: q.small ? 0.9 : 3,
    vel: new THREE.Vector3(0.8 + (Math.random() - 0.5) * 0.4, (q.small ? 1.2 : 2.2) + Math.random(), 0.5), life: q.small ? 5 : 8, grow: q.small ? 0.6 : 1.0,
  });
}
// the March: the river running, and smoke going up from the camps' fires and the burning country round about
let marchSmokeAcc = 0;
function updateMarchFx(dt, time) {
  if (currentView !== 'march') return;
  marchRiver.userData.update(time);
  marchSmokeAcc -= dt;
  if (marchSmokeAcc > 0 || !W.march.smoke.length) return;
  marchSmokeAcc = 0.14;
  const q = W.march.smoke[Math.floor(Math.random() * W.march.smoke.length)];
  spawnParticle({
    sprite: true, pos: new THREE.Vector3(q.x + (Math.random() - 0.5) * (q.small ? 0.4 : 4), q.y + Math.random(), q.z + (Math.random() - 0.5) * (q.small ? 0.4 : 4)),
    color: q.small ? 0x8a8580 : Math.random() < 0.5 ? 0x2e2a28 : 0x4a4440, opacity: q.small ? 0.35 : 0.5, size: q.small ? 0.9 : 3.4,
    vel: new THREE.Vector3(0.9 + (Math.random() - 0.5) * 0.4, (q.small ? 1.2 : 2.4) + Math.random(), 0.4), life: q.small ? 5 : 9, grow: q.small ? 0.6 : 1.1,
  });
  if (!q.small && Math.random() < 0.3) spawnParticle({ sprite: true, additive: true, pos: new THREE.Vector3(q.x + (Math.random() - 0.5) * 4, q.y - 1, q.z), color: 0xff7a30, opacity: 0.7, size: 1.4, life: 0.6, vel: new THREE.Vector3(0, 2, 0) });
}
// the Convoy: the country going by, the track, the wheels and the magic; the golems shove you out of their way; the
// clack of the rail joints under you
let convoyClack = 0;
function updateConvoyFx(dt, time, t) {
  if (currentView !== 'convoy') return;
  convoyView.update(dt, time, t, camera, spawnParticle);
  if (G.state !== 'playing' || me.dead) return;
  for (const q of convoyView.golemSpots()) {
    const dx = me.x - q.x, dz = me.z - q.z, d = Math.hypot(dx, dz);
    if (d > q.r + PLAYER.R || Math.abs(me.y - q.y) > 1.5 || d < 1e-4) continue;
    const push = q.r + PLAYER.R - d;
    const nx = me.x + (dx / d) * push, nz = me.z + (dz / d) * push;
    if (env.isFree(nx, me.y, nz)) { me.x = nx; me.z = nz; }
  }
  if (t >= 0 && !me.rider) {
    convoyClack -= dt;
    if (convoyClack <= 0) {
      convoyClack = 12 / CONVOY.speed;
      SFX.thunk(0.12);
      setTimeout(() => SFX.thunk(0.09), 2.4 / CONVOY.speed * 1000);
    }
  }
}
function updateWorldFx(dt, time, t) {
  updateTownSmoke(dt);
  updateNavalFx(dt, time);
  updateFortFx(dt, time);
  updateMarchFx(dt, time);
  updateConvoyFx(dt, time, t);
  boatViews.update(dt, time);
  for (let i = 1; i < 5; i++) {
    const tr = env.trains[i];
    const tv = trainViews[i];
    tv.update(tr.wx, tr.wz, tr.open, tr.wy);
    if (!tv.group.visible) continue;
    const sp = trainSpeed(t);
    if (tv.golemTeam) { animateGolemTrain(tv, dt, time, sp); continue; }
    smokeAcc[i] -= dt;
    if (smokeAcc[i] <= 0 && tr.wx - tr.def.ox > -120 && tr.wx - tr.def.ox < 118) {
      smokeAcc[i] = sp > 1 ? 0.07 : 0.35;
      _stack.copy(tv.stack).add(tv.group.position);
      spawnParticle({
        sprite: true, pos: _stack, color: sp > 1 ? 0x77736e : 0x9a9690, opacity: 0.55, size: 1.4,
        vel: new THREE.Vector3(-sp * 0.3 + (Math.random() - 0.5), 2.5 + Math.random(), (Math.random() - 0.5) * 0.8), life: 3, grow: 0.55,
      });
    }
  }
  for (const a of statics.animated) {
    if (a.tag === 'spin') a.mesh.rotation.y += dt * 0.8;
    else if (a.tag === 'float') {
      a.mesh.position.y = a.y + Math.sin(time * 1.5 + a.phase) * 0.25;
      a.mesh.rotation.y += dt * 0.6;
    } else if (a.tag === 'flag') a.mesh.rotation.y = a.base + Math.sin(time * 2 + a.phase) * 0.15;
  }
  // fireplace flicker
  for (const l of barLights) if (l.userData.fire && currentRegion === 'bar') l.intensity = l.userData.base * (0.8 + Math.random() * 0.35);
}

function updateMenu(dt, time) {
  setRegion('field');
  env.setTime(-1);
  menuAngle += dt * 0.04;
  const r = 120;
  camera.position.set(Math.cos(menuAngle) * r, 38 + Math.sin(menuAngle * 2) * 6, Math.sin(menuAngle) * r);
  camera.lookAt(0, 4, 0);
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  const time = clock.elapsedTime;
  if (G.state === 'playing' && me.id) updatePlaying(dt, time);
  else if (G.state === 'menu') updateMenu(dt, time);
  const t = G.state === 'playing' ? matchTime() : -1;
  updateWorldFx(dt, time, t);
  updateCourtFx(dt, time);
  updateSiegeHud();
  updateParticles(dt);
  // keep sky & shadows centred on the viewer
  sky.position.copy(camera.position);
  const sd = sky.material.uniforms.sunDir.value;
  const focus = G.state === 'playing' ? _v.set(me.x, me.y, me.z) : _v.set(0, 0, 0);
  sun.target.position.copy(focus);
  sun.position.copy(focus).addScaledVector(sd, 150);
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

frame();

// debugging handle
window.__uncivil = { G, me, env, W, scene, camera, hud, cam, keys, settings, traps, stalls, grenades, releaseStalls, fpFloat, structViews, togglePlan, get viewModel() { return viewModel; }, get myChar() { return myChar; }, setWeapon, startReload, attack, setZoom, interact, interactTarget, net };
