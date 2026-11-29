// Engineer structures on the battlefield: barricades, stakes and caltrops, the frame of one still being hammered up,
// a bar over each showing its build progress or its damage, and the ghost of one being laid out.
import * as THREE from 'three';
import { STRUCTS, BUILD, REINFORCE, footing } from '../shared/structures.js';
import { groundHeight } from '../shared/terrain.js';
import { viewRegion } from '../shared/constants.js';
import { mulberry32 } from '../shared/util.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const geoCone = new THREE.ConeGeometry(0.5, 1, 6);
const geoTet = new THREE.TetrahedronGeometry(0.5);
const geoSph = new THREE.SphereGeometry(0.5, 10, 6);
const cache = new Map();
const lam = (c) => {
  if (!cache.has(c)) cache.set(c, new THREE.MeshLambertMaterial({ color: c }));
  return cache.get(c);
};
const iron = new THREE.MeshStandardMaterial({ color: 0x4a4b50, metalness: 0.7, roughness: 0.45 });
function part(g, m, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}
const TEAM_CLOTH = [0x2f55b8, 0xb02e24];
// earth banked against both faces of a reinforced work, lumpy, with a few turfs on top
function makeBerm(S, seed) {
  const g = new THREE.Group();
  const rnd = mulberry32(seed * 7919 + 13);
  const soil = [0x5a4228, 0x4e3a22, 0x634a2e];
  for (const side of [-1, 1]) {
    const n = Math.max(3, Math.round(S.w / 0.55));
    for (let i = 0; i < n; i++) {
      const lx = -S.w / 2 + (i + 0.5) * (S.w / n);
      g.add(part(geoSph, lam(soil[i % 3]), S.w / n + 0.3, 0.5 + rnd() * 0.2, 0.75, lx, 0.05, side * (S.d / 2 + 0.22), 0, rnd() * 0.6, 0));
      if (rnd() < 0.5) g.add(part(geoBox, lam(0x4f6a2a), 0.3, 0.06, 0.22, lx, 0.27, side * (S.d / 2 + 0.2), 0, rnd() * 3, 0));
    }
  }
  return g;
}
const PLANKS = [0x7a5634, 0x6c4a2c, 0x845e3a, 0x5e4026];

// ---- Molten works (a Flame Trap cast onto them): the wood charred black with embers glowing through, the light parts
// (sandbag tops, stake points) glowing like coals, iron red-hot, scorched earth at the foot, and flames licking the top.
// The glow pulses together (the emissive materials are shared).
const charMat = new THREE.MeshLambertMaterial({ color: 0x2a1a12, emissive: 0x7a2206, emissiveIntensity: 0.55 });
const charMat2 = new THREE.MeshLambertMaterial({ color: 0x382216, emissive: 0x5a1804, emissiveIntensity: 0.45 });
const coalMat = new THREE.MeshLambertMaterial({ color: 0x4a2008, emissive: 0xff6418, emissiveIntensity: 0.9 });
const hotIron = new THREE.MeshStandardMaterial({ color: 0x3a2620, emissive: 0xff4a12, emissiveIntensity: 0.85, metalness: 0.5, roughness: 0.5 });
const scorchMat = new THREE.MeshLambertMaterial({ color: 0x2c231a });
const moltenPatch = new THREE.MeshLambertMaterial({ color: 0x3a1a0c, emissive: 0x8a2a08, emissiveIntensity: 0.6, transparent: true, opacity: 0.7, depthWrite: false });
const flameMat = new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
const flameCore = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
const PULSED = [[charMat, 0.55], [charMat2, 0.45], [coalMat, 0.9], [hotIron, 0.85], [moltenPatch, 0.6]];
// the light-coloured pieces that glow like coals; everything else wooden chars
const COALS = new Set([0xb9a57a, 0xc9b08a]);
const WOOD = new Set([...PLANKS, 0x4a3420, 0x6e5236, 0x8a6a42, 0x3a2a1a]);
const EARTH = 0x5a4a34;
// a tongue of flame: an outer cone and a bright core, its foot at the origin
function flame(h, r) {
  const g = new THREE.Group();
  const o = new THREE.Mesh(geoCone, flameMat);
  o.scale.set(r * 2, h, r * 2);
  o.position.y = h / 2;
  const c = new THREE.Mesh(geoCone, flameCore);
  c.scale.set(r * 1.1, h * 0.6, r * 1.1);
  c.position.y = h * 0.3;
  g.add(o, c);
  g.renderOrder = 5;
  return g;
}
function meltLook(v) {
  const S = STRUCTS[v.kind];
  const rnd = mulberry32(v.id * 104729 + 7);
  v.root.traverse((o) => {
    if (!o.isMesh || o.userData.flame) return;
    const m = o.material;
    if (m === iron) o.material = hotIron;
    else if (m.transparent && v.kind === 'caltrops') o.material = moltenPatch;
    else if (m.isMeshLambertMaterial && m.color) {
      const hex = m.color.getHex();
      if (hex === EARTH) o.material = scorchMat;
      else if (COALS.has(hex)) o.material = coalMat;
      else if (WOOD.has(hex)) o.material = rnd() < 0.35 ? charMat2 : charMat;
    }
  });
  v.flames = [];
  const add = (parent, x, y, z, h, r) => {
    const f = flame(h, r);
    f.position.set(x, y, z);
    f.traverse((o) => { o.userData.flame = true; });
    parent.add(f);
    v.flames.push({ o: f, h: 1, ph: rnd() * 10, sp: 7 + rnd() * 5 });
  };
  if (v.kind === 'barricade') {
    for (let i = 0; i < 6; i++) add(v.root, -S.w / 2 + 0.25 + (i * (S.w - 0.5)) / 5 + (rnd() - 0.5) * 0.2, S.h - 0.05, -0.02 + (rnd() - 0.5) * 0.15, 0.35 + rnd() * 0.25, 0.1 + rnd() * 0.04);
  } else if (v.kind === 'stakes') {
    // a little flame on every point, and along the log
    for (const st of v.seq) if (st.isGroup) add(st, 0, 1.02, 0, 0.18 + rnd() * 0.1, 0.05);
    for (let i = 0; i < 3; i++) add(v.root, -S.w / 3 + (i * S.w) / 3, 0.55, 0, 0.22, 0.08);
  } else if (v.kind === 'caltrops') {
    for (let i = 0; i < 7; i++) add(v.root, (rnd() - 0.5) * S.w * 0.8, 0.02, (rnd() - 0.5) * S.d * 0.8, 0.18 + rnd() * 0.16, 0.08 + rnd() * 0.05);
  }
}

// A barricade: posts, planks nailed across them, logs piled behind, sandbags along the top, a pennant.
// Returns the group and its pieces in building order (bottom to top).
function makeBarricade(team, sink, S) {
  const g = new THREE.Group(), seq = [];
  const hw = S.w / 2, H = S.h;
  g.add(part(geoBox, lam(0x5a4a34), S.w + 0.3, 0.3 + sink, S.d + 0.35, 0, (0.3 - sink) / 2 - 0.15, 0)); // earth heaped at the foot
  for (const x of [-hw + 0.08, 0, hw - 0.08]) seq.push(part(geoBox, lam(0x4a3420), 0.13, H + sink, 0.13, x, (H - sink) / 2, -0.12));
  const n = 5, ph = (H - 0.22) / n;
  for (let i = 0; i < n; i++) {
    seq.push(part(geoBox, lam(PLANKS[i % 4]), S.w, ph * 0.92, 0.07, 0, 0.05 + ph * (i + 0.5), -0.2, 0, 0, (i % 2 ? 1 : -1) * 0.012));
    if (i < 4) seq.push(part(geoCyl, lam(0x6e5236), 0.24, S.w * 0.96, 0.24, 0, 0.12 + i * 0.27, 0.1, 0, 0, Math.PI / 2));
  }
  for (let i = 0; i < 5; i++) seq.push(part(geoSph, lam(0xb9a57a), 0.62, 0.22, 0.4, -hw + 0.32 + i * ((S.w - 0.64) / 4), H - 0.11, -0.02, 0, (i % 2) * 0.2, 0));
  const pole = part(geoCyl, lam(0x3a2a1a), 0.03, 0.75, 0.03, hw - 0.1, H + 0.3, 0.12);
  const flag = part(geoBox, lam(TEAM_CLOTH[team]), 0.3, 0.18, 0.012, hw - 0.27, H + 0.58, 0.12);
  seq.push(pole, flag);
  for (const o of seq) g.add(o);
  return { g, seq };
}
// Stakes: a log on two trestles, with sharpened stakes driven through it, pointing out at the enemy (and a few back).
function makeStakes(team, sink, S) {
  const g = new THREE.Group(), seq = [];
  const hw = S.w / 2;
  g.add(part(geoBox, lam(0x5a4a34), S.w + 0.2, 0.16 + sink, 0.5, 0, (0.16 - sink) / 2 - 0.08, 0));
  for (const x of [-hw + 0.25, hw - 0.25]) {
    seq.push(part(geoBox, lam(0x4a3420), 0.1, 0.7 + sink, 0.1, x, (0.7 - sink) / 2, -0.12, 0.45, 0, 0));
    seq.push(part(geoBox, lam(0x4a3420), 0.1, 0.7 + sink, 0.1, x, (0.7 - sink) / 2, 0.12, -0.45, 0, 0));
  }
  seq.push(part(geoCyl, lam(0x6e5236), 0.2, S.w, 0.2, 0, 0.48, 0, 0, 0, Math.PI / 2));
  const N = 7;
  for (let i = 0; i < N; i++) {
    const x = -hw + 0.22 + (i * (S.w - 0.44)) / (N - 1);
    const back = i % 3 === 1;
    const st = new THREE.Group();
    st.position.set(x, 0.48, 0);
    st.rotation.x = back ? 0.75 : -0.85;
    st.add(part(geoCyl, lam(0x8a6a42), 0.07, 1.0, 0.07, 0, 0.35, 0), part(geoCone, lam(0xc9b08a), 0.075, 0.22, 0.075, 0, 0.96, 0));
    st.traverse((o) => { o.castShadow = true; });
    seq.push(st);
  }
  seq.push(part(geoBox, lam(TEAM_CLOTH[team]), 0.25, 0.06, 0.012, hw - 0.3, 0.5, -0.11));
  for (const o of seq) g.add(o);
  return { g, seq };
}
// Caltrops: iron spikes strewn over the square (each sits on the ground where it fell), on a darker patch of trampled earth.
function makeCaltrops(team, s, S) {
  const g = new THREE.Group(), seq = [];
  const patch = part(geoBox, new THREE.MeshLambertMaterial({ color: 0x3a3226, transparent: true, opacity: 0.55, depthWrite: false }), S.w, 0.02, S.d, 0, 0.02, 0);
  patch.castShadow = false;
  g.add(patch);
  const rnd = mulberry32(s.id * 7919 + 13);
  const c = Math.cos(s.ry), sn = Math.sin(s.ry);
  for (let i = 0; i < 42; i++) {
    const lx = (rnd() - 0.5) * S.w * 0.92, lz = (rnd() - 0.5) * S.d * 0.92;
    const wx = s.x + c * lx + sn * lz, wz = s.z - sn * lx + c * lz;
    const y = (viewRegion(wx) === 'naval' || viewRegion(wx) === 'fort' ? s.y : groundHeight(wx, wz)) - s.y + 0.05;
    const sp = part(geoTet, iron, 0.13, 0.13, 0.13, lx, y, lz, rnd() * 6, rnd() * 6, rnd() * 6);
    seq.push(sp);
    g.add(sp);
  }
  const flag = part(geoBox, lam(TEAM_CLOTH[team]), 0.16, 0.1, 0.01, -S.w / 2, 0.55, -S.d / 2);
  const pole = part(geoCyl, lam(0x3a2a1a), 0.02, 0.6, 0.02, -S.w / 2 - 0.08, 0.3, -S.d / 2);
  g.add(flag, pole);
  return { g, seq };
}

// Sandbags (the trowel's wall): courses of plump burlap bags laid like bricks, each course a little narrower, a
// pennant at one end. Balls and fire do nothing to it.
const BAGS = [0xb8a274, 0xa8935f, 0xc2ad80, 0x9d8a5c];
function makeSandbags(team, sink, S) {
  const g = new THREE.Group(), seq = [];
  g.add(part(geoBox, lam(0x5a4a34), S.w + 0.2, 0.2 + sink, S.d + 0.25, 0, (0.2 - sink) / 2 - 0.1, 0));
  const rows = 5, bh = S.h / rows;
  for (let r = 0; r < rows; r++) {
    const w = S.w - r * 0.12, n = Math.max(3, Math.round(w / 0.62)), bw = w / n;
    const off = r % 2 ? bw / 2 : 0;
    for (const z of r < 3 ? [-S.d / 4, S.d / 4] : [0]) {
      for (let i = 0; i < n - (off ? 1 : 0); i++) {
        const x = -w / 2 + bw * (i + 0.5) + off;
        const bag = part(geoSph, lam(BAGS[(r * 3 + i) % 4]), bw * 1.02, bh * 1.15, r < 3 ? S.d * 0.55 : S.d * 0.7, x, bh * (r + 0.5) - 0.02, z, 0, ((i * 37 + r * 11) % 7 - 3) * 0.02, 0);
        seq.push(bag);
      }
    }
  }
  const pole = part(geoCyl, lam(0x3a2a1a), 0.03, 0.7, 0.03, S.w / 2 - 0.15, S.h + 0.25, 0);
  const flag = part(geoBox, lam(TEAM_CLOTH[team]), 0.3, 0.18, 0.012, S.w / 2 - 0.32, S.h + 0.5, 0);
  seq.push(pole, flag);
  for (const o of seq) g.add(o);
  return { g, seq };
}

// a little bar drawn on a canvas sprite: build progress (gold) or what is left of it (green to red)
function barSprite() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 20;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set(1.2, 0.19, 1);
  sp.renderOrder = 6;
  sp.userData = { c, tex, key: '' };
  return sp;
}
function drawBar(sp, frac, building) {
  const key = `${building ? 'b' : 'h'}${Math.round(frac * 60)}`;
  if (sp.userData.key === key) return;
  sp.userData.key = key;
  const { c, tex } = sp.userData, x = c.getContext('2d');
  x.clearRect(0, 0, 128, 20);
  x.fillStyle = 'rgba(15,10,6,0.7)';
  x.fillRect(0, 0, 128, 20);
  x.fillStyle = building ? '#e0b955' : frac > 0.5 ? '#6fd06a' : frac > 0.25 ? '#e0b955' : '#e0503a';
  x.fillRect(3, 3, Math.max(0, 122 * frac), 14);
  if (building) {
    // hatched, like scaffolding
    x.strokeStyle = 'rgba(40,25,10,0.5)';
    x.lineWidth = 3;
    for (let i = -20; i < 128; i += 12) { x.beginPath(); x.moveTo(i, 20); x.lineTo(i + 14, 0); x.stroke(); }
  }
  tex.needsUpdate = true;
}

const frameMat = new THREE.LineBasicMaterial({ color: 0xe0d0a0, transparent: true, opacity: 0.5 });

export class StructureViews {
  constructor(scene) {
    this.scene = scene;
    this.map = new Map();
    this.ghosts = {};
    this.t = 0;
  }
  // create or update one from the server's message {id, k, team, owner, x, y, z, ry, p, hp, done}
  upsert(m) {
    let v = this.map.get(m.id);
    if (!v) {
      const S = STRUCTS[m.k];
      if (!S) return null;
      // (the lowest point under it, as the server laid it out: on the Naval map, the deck)
      const gmin = m.gm != null ? m.gm : footing(m.k, m.x, m.z, m.ry).gmin;
      const sink = Math.max(0, m.y - gmin) + 0.2;
      const s = { id: m.id, kind: m.k, x: m.x, y: m.y, z: m.z, ry: m.ry };
      const built = m.k === 'barricade' ? makeBarricade(m.team, sink, S) : m.k === 'sandbags' ? makeSandbags(m.team, sink, S) : m.k === 'stakes' ? makeStakes(m.team, sink, S) : makeCaltrops(m.team, s, S);
      const root = built.g;
      root.position.set(m.x, m.y, m.z);
      root.rotation.y = m.ry;
      // the outline of what it will be, while it is still a frame
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S.w, Math.max(0.15, S.h), S.d)), frameMat);
      frame.position.y = Math.max(0.15, S.h) / 2;
      root.add(frame);
      const bar = barSprite();
      bar.position.y = Math.max(0.5, S.h) + 0.55;
      root.add(bar);
      this.scene.add(root);
      v = { id: m.id, kind: m.k, team: m.team, owner: m.owner, x: m.x, y: m.y, z: m.z, ry: m.ry, root, seq: built.seq, frame, bar, prog: 0, hp: 0, done: false, max: S.hp, shake: 0 };
      this.map.set(m.id, v);
    }
    if (m.hp < v.hp && v.done) v.shake = 0.25;
    // banked with earth by a sapper's spade: stronger, and a mound of earth along its foot
    if (m.rf && !v.rf) {
      v.rf = true;
      v.max = STRUCTS[v.kind].hp * REINFORCE.hp;
      v.root.add(makeBerm(STRUCTS[v.kind], v.id));
    }
    // a Flame Trap cast onto it: molten
    if (m.mo && !v.molten) {
      v.molten = true;
      meltLook(v);
    }
    v.prog = m.p;
    v.hp = m.hp;
    v.done = !!m.done;
    v.owner = m.owner;
    this.refresh(v);
    return v;
  }
  // which pieces are up: as much as has been built, and less as it is battered
  refresh(v) {
    const n = v.seq.length;
    const shown = v.done ? Math.ceil(n * Math.min(1, 0.45 + 0.55 * (v.hp / v.max))) : Math.max(1, Math.ceil(n * v.prog - 1e-6));
    v.seq.forEach((o, i) => { o.visible = i < shown; });
    v.frame.visible = !v.done;
  }
  remove(id) {
    const v = this.map.get(id);
    if (!v) return null;
    this.scene.remove(v.root);
    v.bar.userData.tex.dispose();
    v.bar.material.dispose();
    v.frame.geometry.dispose();
    this.map.delete(id);
    return v;
  }
  clear() {
    for (const id of [...this.map.keys()]) this.remove(id);
  }
  // the structures whose bars show: unfinished ones, and damaged ones, within `near` m of the camera
  update(dt, cam, region, myTeam) {
    this.t += dt;
    const t = this.t;
    // the molten works' glow breathes, and their flames flicker
    const pulse = 0.85 + Math.sin(t * 2.3) * 0.12 + Math.sin(t * 5.1) * 0.05;
    for (const [mat, k] of PULSED) mat.emissiveIntensity = k * pulse;
    for (const v of this.map.values()) {
      if (v.flames && v.root.visible) {
        for (const f of v.flames) {
          const k = 0.75 + 0.3 * Math.sin(t * f.sp + f.ph) + 0.12 * Math.sin(t * f.sp * 2.3 + f.ph * 3);
          f.o.scale.set(1 - (k - 0.9) * 0.4, k, 1 - (k - 0.9) * 0.4);
          f.o.rotation.z = Math.sin(t * 3 + f.ph) * 0.12;
        }
      }
      v.root.visible = region === 'field';
      if (!v.root.visible) continue;
      const d = cam.distanceTo(v.root.position);
      const hurt = v.done && v.hp < v.max - 0.5;
      v.bar.visible = d < 32 && (!v.done || hurt);
      if (v.bar.visible) drawBar(v.bar, v.done ? v.hp / v.max : v.prog, !v.done);
      // a shudder when it is struck
      if (v.shake > 0) {
        v.shake -= dt;
        v.root.position.x = v.x + (Math.random() - 0.5) * v.shake * 0.12;
        v.root.position.z = v.z + (Math.random() - 0.5) * v.shake * 0.12;
      } else v.root.position.set(v.x, v.y, v.z);
    }
  }
  // the translucent ghost of a structure being laid out: green where it can go, red where it can't
  // gy: the height it would stand at (the deck under the engineer's feet, on the Naval map), else the ground's
  ghost(kind, x, z, ry, ok, gy = null) {
    for (const k in this.ghosts) this.ghosts[k].visible = false;
    if (!kind) return;
    let gh = this.ghosts[kind];
    if (!gh) {
      const S = STRUCTS[kind];
      const h = Math.max(0.12, S.h);
      gh = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0x6fe06a, transparent: true, opacity: 0.28, depthWrite: false });
      const boxm = new THREE.Mesh(new THREE.BoxGeometry(S.w, h, S.d), mat);
      boxm.position.y = h / 2;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxm.geometry), new THREE.LineBasicMaterial({ color: 0xc8ffc0, transparent: true, opacity: 0.8 }));
      edges.position.y = h / 2;
      // an arrow on the ground showing which way it faces (towards the enemy)
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 3), mat);
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(0, 0.06, -S.d / 2 - 0.45);
      gh.add(boxm, edges, arrow);
      gh.userData = { mat, edges: edges.material };
      this.ghosts[kind] = gh;
      this.scene.add(gh);
    }
    gh.visible = true;
    gh.position.set(x, gy ?? groundHeight(x, z), z);
    gh.rotation.y = ry;
    gh.userData.mat.color.setHex(ok ? 0x6fe06a : 0xff5a4a);
    gh.userData.edges.color.setHex(ok ? 0xc8ffc0 : 0xffb0a0);
  }
  // the nearest structure of `team` within reach of (x,z) that the hammer can work on (unfinished or damaged),
  // favouring one in front
  hammerTarget(team, x, y, z, yaw, reach) {
    let best = null, bd = Infinity;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (const v of this.map.values()) {
      if (v.team !== team || (v.done && v.hp >= v.max - 0.5)) continue;
      const S = STRUCTS[v.kind];
      const dx = v.x - x, dz = v.z - z;
      const dc = Math.hypot(dx, dz), d = dc - Math.max(S.w, S.d) / 2;
      // within the hammer's reach of its edge, or as far off as a frame can be laid out (so you can always build what you placed)
      if ((d > reach && dc > BUILD.reach + 0.3) || Math.abs(v.y - y) > 3) continue;
      const facing = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1);
      const score = d - facing * 1.5;
      if (facing > -0.2 && score < bd) { bd = score; best = v; }
    }
    return best;
  }
  // the nearest finished barricade or stakes of `team` (not yet banked with earth) a spade can reach, favouring one in front
  reinforceTarget(team, x, y, z, yaw, reach) {
    let best = null, bd = Infinity;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (const v of this.map.values()) {
      if (v.team !== team || !v.done || v.rf || v.kind === 'caltrops') continue;
      const S = STRUCTS[v.kind];
      const dx = v.x - x, dz = v.z - z;
      const dc = Math.hypot(dx, dz), d = dc - Math.max(S.w, S.d) / 2;
      if (d > reach || Math.abs(v.y - y) > 3) continue;
      const facing = (dx * fx + dz * fz) / (dc || 1);
      const score = d - facing * 1.5;
      if (facing > -0.2 && score < bd) { bd = score; best = v; }
    }
    return best;
  }
  list() {
    return [...this.map.values()];
  }
}
