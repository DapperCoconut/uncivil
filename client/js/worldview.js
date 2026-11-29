import * as THREE from 'three';
import { MATS, GEOMS } from './materials.js';
import { fieldHeight, FIELD } from '../shared/terrain.js';
import { noise2, smoothstep } from '../shared/util.js';
import { TRAINS } from '../shared/train.js';
import { fortGround, fortOutside, FORT } from '../shared/fortplan.js';
import { MARCH, marchGround, riverZ } from '../shared/marchplan.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const WHITE = new THREE.Color(1, 1, 1), CHAR = new THREE.Color(0.11, 0.09, 0.08);

function partMatrix(p, out) {
  _e.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(p.x, p.y, p.z);
  _s.set(p.sx, p.sy, p.s === 'plane' ? 1 : p.sz);
  return out.compose(_p, _q, _s);
}

// ---------------------------------------------------------------- signs
function drawSign(p) {
  const aspect = p.sx / p.sy;
  const H = 128;
  const W = Math.min(2048, Math.round(H * aspect));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = p.bg;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = p.border;
  x.lineWidth = 6;
  x.strokeRect(5, 5, W - 10, H - 10);
  x.fillStyle = p.fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const fam = p.font === 'serif' ? 'Georgia, serif' : `"${p.font}", Georgia, serif`;
  let size = p.sub ? H * 0.42 : H * 0.62;
  x.font = `${size}px ${fam}`;
  while (x.measureText(p.text).width > W * 0.9 && size > 10) {
    size -= 2;
    x.font = `${size}px ${fam}`;
  }
  x.fillText(p.text, W / 2, p.sub ? H * 0.4 : H * 0.54);
  if (p.sub) {
    let s2 = H * 0.17;
    x.font = `italic ${s2}px Georgia, serif`;
    while (x.measureText(p.sub).width > W * 0.92 && s2 > 8) { s2 -= 1; x.font = `italic ${s2}px Georgia, serif`; }
    x.fillText(p.sub, W / 2, H * 0.77);
  }
  return c;
}

function signMesh(p) {
  // tall posters get their own proportions and word wrapping
  let canvas;
  if (p.sx / p.sy < 1.2) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = Math.round(256 * (p.sy / p.sx));
    const x = c.getContext('2d');
    x.fillStyle = p.bg;
    x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = p.border;
    x.lineWidth = 8;
    x.strokeRect(8, 8, c.width - 16, c.height - 16);
    x.fillStyle = p.fg;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const words = p.text.split(' ');
    const fam = `"${p.font}", Georgia, serif`;
    let size = p.text.length < 4 ? c.width * 0.6 : 52;
    x.font = `${size}px ${fam}`;
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (x.measureText(t).width > c.width * 0.84 && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    lines.push(cur);
    while (lines.some((l) => x.measureText(l).width > c.width * 0.88) && size > 12) { size -= 2; x.font = `${size}px ${fam}`; }
    const top = p.sub ? c.height * 0.38 : c.height * 0.5;
    lines.forEach((l, i) => x.fillText(l, c.width / 2, top + (i - (lines.length - 1) / 2) * size * 1.1));
    if (p.sub) {
      x.font = `italic 22px Georgia, serif`;
      const sw = p.sub.split(' ');
      const sl = [];
      cur = '';
      for (const w of sw) {
        const t = cur ? cur + ' ' + w : w;
        if (x.measureText(t).width > c.width * 0.8 && cur) { sl.push(cur); cur = w; } else cur = t;
      }
      sl.push(cur);
      sl.forEach((l, i) => x.fillText(l, c.width / 2, c.height * 0.78 + i * 26));
    }
    canvas = c;
  } else canvas = drawSign(p);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(GEOMS.plane, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(p.x, p.y, p.z);
  m.rotation.set(0, p.ry || 0, 0);
  m.scale.set(p.sx, p.sy, 1);
  m.receiveShadow = true;
  return m;
}

export class Board {
  constructor(p) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = Math.round(512 * (p.sy / p.sx));
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.kind = p.kind;
    this.team = p.team;
    this.mesh = new THREE.Mesh(GEOMS.plane, new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.rotation.y = p.ry || 0;
    this.mesh.scale.set(p.sx, p.sy, 1);
    this.last = '';
  }
  set(line1, line2, color = '#ffd27a') {
    const key = line1 + '|' + line2 + color;
    if (key === this.last) return;
    this.last = key;
    const { ctx: x, canvas: c } = this;
    x.fillStyle = '#120c08';
    x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#8a6a2a';
    x.lineWidth = 10;
    x.strokeRect(5, 5, c.width - 10, c.height - 10);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#c9b48a';
    x.font = `${c.height * 0.2}px Rye, Georgia, serif`;
    x.fillText(line1, c.width / 2, c.height * 0.3);
    x.fillStyle = color;
    x.font = `bold ${c.height * 0.36}px "Courier New", monospace`;
    x.fillText(line2, c.width / 2, c.height * 0.68);
    this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- instanced static parts
export function buildParts(parts, { shadows = true, groupBy = (p) => p.r } = {}) {
  const root = new THREE.Group();
  const buckets = new Map();
  const signs = [];
  const boards = [];
  const animated = [];
  // burnable cover (Ghost Fire): group id -> [{im, i, p}] instances to hide when it burns down
  const groups = new Map();
  for (const p of parts) {
    if (p.s === 'sign') {
      const m = signMesh(p);
      if (p.tag === 'flag') animated.push({ mesh: m, tag: 'flag', base: m.rotation.y, phase: Math.random() * 6 });
      m.userData.region = p.r;
      signs.push(m);
      root.add(m);
      continue;
    }
    if (p.s === 'board') {
      const b = new Board(p);
      b.mesh.userData.region = p.r;
      boards.push(b);
      root.add(b.mesh);
      continue;
    }
    if (!p.m || p.door) continue;
    if (p.tag === 'spin' || p.tag === 'float') {
      const m = new THREE.Mesh(GEOMS[p.s], MATS[p.m]);
      partMatrix(p, m.matrix);
      m.matrix.decompose(m.position, m.quaternion, m.scale);
      animated.push({ mesh: m, tag: p.tag, y: p.y, phase: Math.random() * 6 });
      m.userData.region = p.r;
      root.add(m);
      continue;
    }
    const key = `${groupBy(p)}|${p.s}|${p.m}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = []));
    b.push(p);
  }
  for (const [key, list] of buckets) {
    const [, shape, matName] = key.split('|');
    const material = MATS[matName];
    if (!material) {
      console.warn('missing material', matName);
      continue;
    }
    const geom = GEOMS[shape];
    const im = new THREE.InstancedMesh(geom, material, list.length);
    // pieces of the field's cover blacken as they burn: their instances carry a colour (white: untouched)
    const charrable = list.some((p) => p.bg);
    list.forEach((p, i) => {
      im.setMatrixAt(i, partMatrix(p, _m));
      if (charrable) im.setColorAt(i, WHITE);
      if (p.bg) {
        let g = groups.get(p.bg);
        if (!g) groups.set(p.bg, (g = []));
        g.push({ im, i, p });
      }
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.computeBoundingBox?.();
    const noShadow = matName === 'glass' || matName === 'tunnelIn' || matName === 'void' || matName === 'lamp' || matName === 'wheat';
    im.castShadow = shadows && !noShadow;
    im.receiveShadow = matName !== 'tunnelIn' && matName !== 'void';
    im.userData.region = list[0].r;
    root.add(im);
  }
  // burnable cover: hide a group (burned down), or bring it back (a new battle)
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const falls = new Map();
  const setBurned = (bg, gone) => {
    const g = groups.get(bg);
    if (!g) return;
    falls.delete(bg);
    for (const e of g) {
      e.im.setMatrixAt(e.i, gone ? zero : partMatrix(e.p, _m));
      e.im.instanceMatrix.needsUpdate = true;
      if (!gone && e.im.instanceColor) { e.im.setColorAt(e.i, WHITE); e.im.instanceColor.needsUpdate = true; }
    }
  };
  // how black a burning piece has turned (k: 0 untouched .. 1 charcoal)
  const setChar = (bg, k) => {
    const g = groups.get(bg);
    if (!g) return;
    _c.copy(WHITE).lerp(CHAR, Math.max(0, Math.min(1, k)));
    for (const e of g) {
      if (!e.im.instanceColor) continue;
      e.im.setColorAt(e.i, _c);
      e.im.instanceColor.needsUpdate = true;
    }
  };
  // a portion of a building caving in: it drops and tips over (about its own middle, away from `away`) and is gone
  const fall = (bg, cx, cy, cz, away = 1) => {
    const g = groups.get(bg);
    if (!g) return;
    falls.set(bg, { g, t: 0, c: new THREE.Vector3(cx, cy, cz), tip: (0.5 + Math.random() * 0.6) * away, tw: (Math.random() - 0.5) * 0.5 });
  };
  const _f = new THREE.Matrix4(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4();
  const updateFalls = (dt) => {
    for (const [bg, f] of falls) {
      f.t += dt;
      if (f.t > 0.85) { setBurned(bg, true); continue; }
      const drop = 0.5 * 14 * f.t * f.t;
      _r.makeRotationFromEuler(_e.set(f.tip * f.t * 1.4, 0, f.tw * f.t * 1.4, 'YXZ'));
      // move to its middle, tip it, move back, then drop it
      _f.makeTranslation(f.c.x, f.c.y - drop, f.c.z).multiply(_r).multiply(_t.makeTranslation(-f.c.x, -f.c.y, -f.c.z));
      for (const e of f.g) {
        e.im.setMatrixAt(e.i, _m.multiplyMatrices(_f, partMatrix(e.p, _m)));
        e.im.instanceMatrix.needsUpdate = true;
      }
    }
  };
  return { root, signs, boards, animated, groups, setBurned, setChar, fall, updateFalls };
}

// ---------------------------------------------------------------- terrain
export function buildTerrain(road, wheat) {
  const W = FIELD.X * 2 + 40, D = FIELD.Z * 2 + 20;
  const seg = 2;
  const geo = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grass = new THREE.Color(0x5f7f3a), grass2 = new THREE.Color(0x7c8d45), dry = new THREE.Color(0x9a9152);
  const dirt = new THREE.Color(0x8a6a44), gravel = new THREE.Color(0x77716a), wheatC = new THREE.Color(0xb59a48), dark = new THREE.Color(0x48632c);
  const c = new THREE.Color();
  const distToRoad = (x, z) => {
    let best = Infinity;
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = fieldHeight(x, z);
    pos.setY(i, h);
    const n = noise2(x * 0.05, z * 0.05) * 0.5 + 0.5;
    const n2 = noise2(x * 0.3 + 11, z * 0.3) * 0.5 + 0.5;
    c.copy(grass).lerp(grass2, n * 0.8).lerp(dry, smoothstep(0.55, 0.9, n2) * 0.35);
    c.lerp(dark, smoothstep(4, 14, h) * 0.35);
    const rd = distToRoad(x, z);
    c.lerp(dirt, 1 - smoothstep(2.2, 3.8, rd));
    if (x > wheat.x0 && x < wheat.x1 && z > wheat.z0 && z < wheat.z1) c.lerp(wheatC, 0.75);
    const az = Math.abs(z);
    c.lerp(gravel, smoothstep(186, 192, az) * 0.8);
    // worn paths from the depots
    if (az > 150 && az < 190 && Math.abs(x - 7) < 22) c.lerp(dirt, 0.35 * (1 - Math.abs(x - 7) / 22));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  // surrounding countryside (beyond the berms)
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: 0x55703a }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.6;
  const g = new THREE.Group();
  g.add(mesh, outer);
  // distant hills ring
  const hillMat = new THREE.MeshLambertMaterial({ color: 0x4f6a3a });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = 320 + (i % 3) * 30;
    const m = new THREE.Mesh(GEOMS.sph, hillMat);
    m.position.set(Math.cos(a) * r, -10, Math.sin(a) * r);
    m.scale.set(160 + (i % 4) * 30, 40 + (i % 5) * 10, 120);
    m.rotation.y = -a;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- the courthouse's grounds (Corrupted mode)
// Flat (the ground there is y = 0 for the rules too), painted: the mown yard, the stage road and the village lanes, and
// the field beyond going from tired grass to blight as it nears the fissure, veined with violet, scarred by craters.
export function buildCourtGround(court) {
  const OX = court.x, W = 420, D = 420, Z0 = 40, seg = 2;
  const geo = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lawn = new THREE.Color(0x4d6a32), lawn2 = new THREE.Color(0x5e7a3a), dirt = new THREE.Color(0x6e5436), rut = new THREE.Color(0x4a3824);
  const tired = new THREE.Color(0x66643c), blight = new THREE.Color(0x4a4030), rot = new THREE.Color(0x2e2230), vein = new THREE.Color(0x5a2a7a);
  const forest = new THREE.Color(0x2e3a24), camp = new THREE.Color(0x5c5a38), grave = new THREE.Color(0x3e3a2a), scorch = new THREE.Color(0x221c18);
  const c = new THREE.Color();
  const F = court.fissure ? court.fissure.z : 96;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i) + Z0;
    pos.setZ(i, z);
    const n = noise2(x * 0.06, z * 0.06) * 0.5 + 0.5, n2 = noise2(x * 0.21 + 5, z * 0.21 - 3) * 0.5 + 0.5;
    c.copy(lawn).lerp(lawn2, n * 0.7);
    // the field beyond the road: worse the nearer the fissure, veined with the corruption
    const fk = smoothstep(33, 92, z);
    if (z > 33) {
      c.lerp(tired, 0.55 + n2 * 0.2).lerp(blight, fk * 0.85);
      const df = Math.hypot(x * 0.8, z - F);
      c.lerp(rot, (1 - smoothstep(4, 38, df)) * 0.85);
      const v = Math.abs(noise2(x * 0.11 + 13, z * 0.11) + noise2(x * 0.3, z * 0.3 + 7) * 0.3);
      if (v < 0.05 * (1 - smoothstep(10, 60, df)) + 0.01) c.lerp(vein, 0.7 * (1 - smoothstep(8, 55, df)));
    }
    // the cemetery's sour earth, and the camp's trampled ground behind the courthouse
    if (x > -45 && x < -23 && z > 43 && z < 63) c.lerp(grave, 0.6);
    if (z < -26 && z > -48 && Math.abs(x) < 26) c.lerp(camp, 0.45 + n2 * 0.2);
    // the stage road with its ruts, the lanes to the houses, a worn path round the yard
    const road = 1 - smoothstep(2.0, 3.0, Math.abs(z - 29));
    c.lerp(dirt, road * 0.9);
    if (road > 0.5 && (Math.abs(Math.abs(z - 29) - 0.8) < 0.18)) c.lerp(rut, 0.6);
    for (const [lx, lz0, lz1] of [[-40, 4, 28], [41, 0, 28], [-44, 21, 28], [45, 19, 28]]) if (z > lz0 && z < lz1) c.lerp(dirt, (1 - smoothstep(1.2, 2.2, Math.abs(x - lx))) * 0.7);
    if (Math.abs(x) < 26 && Math.abs(z) < 24) {
      const edge = Math.min(26 - Math.abs(x), 24 - Math.abs(z));
      c.lerp(dirt, (1 - smoothstep(0.5, 2.4, edge)) * 0.35);
    }
    // the craters, black from the blast
    for (const [cx, cz, r] of court.craters || []) {
      const d = Math.hypot(x - cx, z - cz);
      c.lerp(scorch, (1 - smoothstep(r * 0.4, r * 1.6, d)) * 0.8);
    }
    // the woods beyond the bounds
    const B = court.bounds;
    const out = Math.max(B.x0 - x, x - B.x1, B.z0 - z, z - B.z1);
    c.lerp(forest, smoothstep(-2, 6, out) * 0.85);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.position.set(OX, -0.012, 0);
  mesh.receiveShadow = true;
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: 0x262c1e }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(OX, -0.4, 40);
  const g = new THREE.Group();
  g.add(mesh, outer);
  return g;
}

// The town map's ground (Fredericksburg): trodden mud in the alleys, worn brick and cobbles on Caroline Street, cinders
// over the depot yards, scorched earth round the ruins, and the country beyond the town's edge.
export function buildTownGround(town) {
  const OX = town.x, W = 300, D = 440, seg = 1;
  const geo = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const mud = new THREE.Color(0x4e3e2c), mud2 = new THREE.Color(0x5e4a34), cobble = new THREE.Color(0x6a625a), brick = new THREE.Color(0x7a4636);
  const cinder = new THREE.Color(0x4a4744), scorch = new THREE.Color(0x221c18), grass = new THREE.Color(0x4a5a32), puddle = new THREE.Color(0x2c2a2a);
  const c = new THREE.Color();
  const B = town.bounds;
  const ruins = town.smoke.map((q) => [q.x - OX, q.z]);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = noise2(x * 0.08, z * 0.08) * 0.5 + 0.5, n2 = noise2(x * 0.5 + 3, z * 0.5 - 7) * 0.5 + 0.5;
    c.copy(mud).lerp(mud2, n * 0.8);
    // Caroline Street: cobbles, with brick sidewalks along its kerbs
    const az = Math.abs(z);
    if (az < 3) c.lerp(az > 2 ? brick : cobble, 0.75 + n2 * 0.15);
    // cinders and gravel over the depot yards
    c.lerp(cinder, smoothstep(156, 162, az) * (0.6 + n2 * 0.2));
    // puddles of the December rain
    if (noise2(x * 0.13 + 21, z * 0.13) > 0.55) c.lerp(puddle, 0.45);
    // scorched earth round the burning ruins
    for (const [rx, rz] of ruins) {
      const d = Math.hypot(x - rx, z - rz);
      if (d < 9) c.lerp(scorch, (1 - smoothstep(2, 9, d)) * 0.55);
    }
    // beyond the town's edge, the fields
    const out = Math.max(B.x0 - x, x - B.x1);
    c.lerp(grass, smoothstep(2, 10, out) * 0.9);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.position.set(OX, -0.01, 0);
  mesh.receiveShadow = true;
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: 0x3e4a2c }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(OX, -0.4, 0);
  const g = new THREE.Group();
  g.add(mesh, outer);
  return g;
}

// Fort Sumter's island (about OX): the parade's packed earth inside the walls, a ledge of grey rip-rap round them, the
// beach of pale sand before the sea face (darker where the tide has wet it), and the sand going down into the water.
export function buildFortGround(OX) {
  const W = 260, D = 190, seg = 1, CZ = -5;
  const geo = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xd2bf94), wet = new THREE.Color(0x8e7c5c), earth = new THREE.Color(0x7a6a4e), earth2 = new THREE.Color(0x8c7a58);
  const rock = new THREE.Color(0x6e6c66), under = new THREE.Color(0x4a5a4c), path = new THREE.Color(0x9a8a68);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i) + CZ;
    const h = fortGround(x, z);
    pos.setZ(i, z);
    pos.setY(i, h);
    const n = noise2(x * 0.09, z * 0.09) * 0.5 + 0.5, n2 = noise2(x * 0.6 + 5, z * 0.6 - 3) * 0.5 + 0.5;
    const out = fortOutside(x, z);
    if (out < 0) {
      // the parade: trodden earth, with paths worn to the gates and the stair towers
      c.copy(earth).lerp(earth2, n);
      if (FORT.gates.some((q) => Math.abs(x - q) < 2.5) && z > -12) c.lerp(path, 0.6);
    } else if (z > 6 && Math.abs(x) < 70 && h > -0.3) {
      c.copy(sand).lerp(wet, smoothstep(-0.05, -0.4, h) + n2 * 0.08);
    } else c.copy(rock).lerp(sand, n * 0.25);
    if (h < -0.4) c.lerp(under, smoothstep(-0.4, -2.5, h));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.position.set(OX, 0.012, 0);
  mesh.receiveShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

// The March (about OX): red Georgia clay trodden bare round the camps and the works, dead brown grass between, the
// river's banks of wet mud, and the roads from the bridge sites back through the gaps in the works to the camps.
export function buildMarchGround(OX) {
  const W = 300, D = 150, seg = 1;
  const geo = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grass = new THREE.Color(0x8a7a48), grass2 = new THREE.Color(0x6e6a3a), clay = new THREE.Color(0xa0583a), clay2 = new THREE.Color(0x8a4a30);
  const mud = new THREE.Color(0x5a4630), bed = new THREE.Color(0x3e3a2a), road = new THREE.Color(0x9a6a48), ash = new THREE.Color(0x4a4440);
  const c = new THREE.Color();
  const R = MARCH.river;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = marchGround(x, z);
    pos.setY(i, h);
    const n = noise2(x * 0.08, z * 0.08) * 0.5 + 0.5, n2 = noise2(x * 0.5 + 3, z * 0.5 - 7) * 0.5 + 0.5;
    const d = Math.abs(z - riverZ(x)), az = Math.abs(z);
    c.copy(grass).lerp(grass2, n);
    // trodden clay behind the works and about the camps
    const camp = smoothstep(18, 24, az) * (1 - smoothstep(48, 54, az));
    c.lerp(clay, camp * (0.45 + n2 * 0.35));
    // the works' own footing: bare and churned
    if (Math.abs(z - MARCH.barricade) < 4 || Math.abs(z - MARCH.laager) < 3.5) c.lerp(clay2, 0.6);
    // the roads from each bridge site back through the gaps to the camps, and the Union's road behind its camp
    if (MARCH.bridges.some((q) => Math.abs(x - q) < 2.2) && d > R.bank - 1 && az < 46) c.lerp(road, 0.75);
    if (Math.abs(z + MARCH.road) < 3.4) c.lerp(road, 0.8);
    // the banks: wet mud down to the bed
    if (d < R.bank + 1.5) c.lerp(mud, smoothstep(R.bank + 1.5, R.bank - 1.5, d));
    if (h < R.surface) c.lerp(bed, smoothstep(R.surface, R.bed, h));
    // scorch marks
    if (n2 > 0.86 && az > 14) c.lerp(ash, 0.5);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.position.set(OX, 0.012, 0);
  mesh.receiveShadow = true;
  // the country beyond the field, to the horizon
  const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: 0x6e6438 }));
  far.rotation.x = -Math.PI / 2;
  far.position.set(OX, -0.05, 0);
  const g = new THREE.Group();
  g.add(mesh, far);
  return g;
}
// The March's river (about OX): a strip of brown water following its winding course, with a slow current on it.
export function buildMarchRiver(OX) {
  const L = 280, nx = 140, nz = 10, half = MARCH.river.bank - 1.6;
  const geo = new THREE.PlaneGeometry(L, 2 * half, nx, nz);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + riverZ(pos.getX(i)));
  const base = pos.array.slice();
  const mat = new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.35, metalness: 0.15, transparent: true, opacity: 0.82 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(OX, MARCH.river.surface - 0.02, 0);
  mesh.receiveShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  g.userData.update = (time) => {
    const a = pos.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = base[i], z = base[i + 2];
      a[i + 1] = Math.sin(x * 0.3 - time * 1.6 + z * 0.2) * 0.025 + Math.sin(x * 0.11 - time * 0.7) * 0.02;
    }
    pos.needsUpdate = true;
  };
  return g;
}

// ---------------------------------------------------------------- trains
// kind: 'rail', 'steam' (a steamship: no headlamp; her smoke rises from her twin stacks) or 'golem' (the flying coaches
// of Fort Sumter: no smoke, and their golem team is put in by main.js)
export class TrainView {
  constructor(def, trainData, kind = 'rail') {
    const steam = kind === 'steam' || kind === true;
    this.def = def;
    const built = buildParts(trainData.parts, { groupBy: () => 'train' });
    this.group = new THREE.Group();
    this.group.add(built.root);
    this.animated = built.animated;
    this.doors = [];
    for (const p of trainData.parts) {
      if (!p.door) continue;
      const m = new THREE.Mesh(GEOMS.box, MATS[p.m]);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(p.sx, p.sy, p.sz);
      m.castShadow = true;
      this.doors.push({ mesh: m, x: p.x });
      this.group.add(m);
    }
    // headlamp glow
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.5, depthWrite: false }));
    glow.position.set(steam ? 30.4 : 32.1, steam ? 5.4 : 2.6, 0);
    glow.scale.set(steam ? 0.6 : 1.4, steam ? 0.6 : 1.4, 1);
    this.group.add(glow);
    this.stack = steam ? new THREE.Vector3(17.2, 8.4, 0) : kind === 'golem' ? null : new THREE.Vector3(30.3, 5.2, 0);
    if (kind === 'golem') glow.visible = false;
    this.steam = steam;
    this.kind = kind === true ? 'steam' : kind;
  }
  update(wx, wz, open, wy = 0) {
    this.group.position.set(wx, wy, wz);
    for (const d of this.doors) d.mesh.position.x = d.x + open * 1.55;
  }
}

// ---------------------------------------------------------------- sky
export function makeSky() {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x6f9fd8) },
      mid: { value: new THREE.Color(0xd9d2b8) },
      bottom: { value: new THREE.Color(0xa9a48c) },
      sunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3).normalize() },
      sunColor: { value: new THREE.Color(0xfff2cc) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
      void main(){ float h = vDir.y; vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h*1.6,0.0,1.0), 0.7)) : mix(mid, bottom, clamp(-h*4.0,0.0,1.0));
      float s = max(dot(normalize(vDir), sunDir), 0.0); c += sunColor * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.25);
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

export const ATMOS = {
  // the Convoy: a bright, windy afternoon over open country, the haze far off
  convoy: { top: 0x5f93d6, mid: 0xdcd4b8, bottom: 0xb8ae90, fog: 0xcfc9b0, near: 70, far: 520, sun: 0xfff2d8, sunI: 2.5, hemiSky: 0xd0e2ff, hemiGround: 0x5a5030, hemiI: 1.1, sunDir: [0.35, 0.6, 0.45] },
  field: { top: 0x6f9fd8, mid: 0xe2d6b4, bottom: 0xb3a98a, fog: 0xcfc6a6, near: 40, far: 340, sun: 0xfff0d0, sunI: 2.4, hemiSky: 0xcfe0ff, hemiGround: 0x5a4a30, hemiI: 1.1, sunDir: [0.5, 0.55, 0.35] },
  station: { top: 0x6a7380, mid: 0xa8a9a6, bottom: 0x7d7c78, fog: 0x9a9b98, near: 25, far: 190, sun: 0xd8dde6, sunI: 1.2, hemiSky: 0xc8d0dc, hemiGround: 0x4a4440, hemiI: 1.25, sunDir: [-0.3, 0.8, 0.4] },
  bar: { top: 0x2c2f5a, mid: 0xe08a4a, bottom: 0x4a3020, fog: 0x3a2a24, near: 30, far: 160, sun: 0xff9a5a, sunI: 0.9, hemiSky: 0xffe2c0, hemiGround: 0x4a3020, hemiI: 1.1, sunDir: [-0.6, 0.12, 0.8] },
  // the Appomattox courthouse at dusk: a bruised violet sky, a blood-orange sun going down behind the corrupted field
  // Fredericksburg in December: a low grey sky, brown with the smoke of the burning town, the light thin and cold
  town: { top: 0x55606c, mid: 0xa89880, bottom: 0x5a5048, fog: 0x8c8274, near: 22, far: 230, sun: 0xffd2a8, sunI: 1.55, hemiSky: 0xc0c4cc, hemiGround: 0x4a3e32, hemiI: 1.05, sunDir: [0.45, 0.42, -0.4] },
  court: { top: 0x241a38, mid: 0xb4583a, bottom: 0x2a2028, fog: 0x4a3844, near: 28, far: 210, sun: 0xff9058, sunI: 1.35, hemiSky: 0x9a88c0, hemiGround: 0x2e2620, hemiI: 0.85, sunDir: [-0.35, 0.16, 0.92] },
  // Hampton Roads in March: a raw grey morning over grey-green water, the smoke of burning ships on the wind
  naval: { top: 0x5e6f7c, mid: 0xb4b8b0, bottom: 0x4c5a5c, fog: 0x9aa3a0, near: 30, far: 260, sun: 0xf2ead8, sunI: 1.5, hemiSky: 0xc8d6e0, hemiGround: 0x34403e, hemiI: 1.15, sunDir: [0.35, 0.45, -0.5] },
  // the navy yard the steamers sail from: the station's grey, with a harbour's damp in it
  // Fort Sumter at first light: the sky paling over the harbour, the sun coming up red out of the sea, smoke on the water
  fort: { top: 0x4a6286, mid: 0xe6b48a, bottom: 0x5a6466, fog: 0xc0a890, near: 35, far: 300, sun: 0xffc890, sunI: 1.9, hemiSky: 0xd0d8e8, hemiGround: 0x4a4436, hemiI: 1.15, sunDir: [0.75, 0.22, 0.55] },
  // Georgia in November, 1864: a hazy autumn afternoon gone orange and brown with the smoke of the burning country
  march: { top: 0x6a6f80, mid: 0xd8a070, bottom: 0x6a5a40, fog: 0xb08a68, near: 30, far: 260, sun: 0xffc080, sunI: 1.75, hemiSky: 0xd8c8b0, hemiGround: 0x5a3e28, hemiI: 1.1, sunDir: [-0.55, 0.32, 0.5] },
  port: { top: 0x667482, mid: 0xaab0ae, bottom: 0x6e7a7a, fog: 0x9ca4a4, near: 25, far: 200, sun: 0xdde2e8, sunI: 1.25, hemiSky: 0xc8d2dc, hemiGround: 0x404846, hemiI: 1.25, sunDir: [-0.3, 0.8, 0.4] },
};

export { TRAINS };
