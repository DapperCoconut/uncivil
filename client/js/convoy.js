// The Convoy map, as it is drawn. The two trains stand still in the world (so walking on them, fighting through
// them and jumping between them is as solid as anywhere); everything else is drawn moving past them:
//
//  - the country: a ground that streams by under them, woods, farms, fences, fields, rocks and haystacks along the
//    line, and hills far off; all laid out along the battle's own line (shared/convoyplan.js), so when the line curves
//    the whole country swings slowly round the trains
//  - the track: the sleepers and rails under the trains running back beneath them, and the track behind them curving
//    away as it was laid
//  - the magic engineer on the front of each engine, conjuring the track out of the air ahead of it: a stream of light
//    from his staff to a turning ring of runes, where sleepers drop glowing into place and the rails grow out to meet
//    them
//  - the wheels turning (and the engines' side rods), smoke streaming back from the stacks
//  - the golems penned in the golem cars, wandering about their straw
import * as THREE from 'three';
import { CONVOY_X } from '../shared/constants.js';
import { CONVOY, CONVOY_FRONT, CONVOY_REAR, convoyRoute, routeAt, convoyPose, convoyCurve, routeS, trainZ, SLOT_CARS } from '../shared/convoyplan.js';
import { mulberry32 } from '../shared/util.js';
import { GolemView } from './golems.js';
import { glowTexture } from './weapons.js';

// how far ahead of the engines the track is conjured, how far back the laid track is drawn, and the sleepers' pitch
const AHEAD = 15, BACK = 460, PITCH = 1.0, STEP = 3;
// the four tracks (local z, the rails' top, their half-gauge): the two convoys', and the two the soldiers' trains
// come up on, outside them
const TRACKS = [
  { z: -CONVOY.z, top: 0.3, g: 1.25 }, { z: CONVOY.z, top: 0.3, g: 1.25 },
  { z: -CONVOY.dock.oz, top: 0.5, g: 1.35 }, { z: CONVOY.dock.oz, top: 0.5, g: 1.35 },
];
const CJ = CONVOY_FRONT + AHEAD;
// the country's props are laid out in stretches of the line SEG m long, out to WIN_BACK behind and WIN_AHEAD ahead
const SEG = 30, WIN_BACK = 520, WIN_AHEAD = 950;

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8;
  return t;
}
function speckle(x, w, h, base, cols, n, r0, r1, rnd) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    x.fillStyle = cols[Math.floor(rnd() * cols.length)];
    const r = r0 + rnd() * (r1 - r0);
    x.beginPath(); x.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2); x.fill();
  }
}

export class ConvoyView {
  constructor(scene, W) {
    this.W = W;
    this.root = new THREE.Group();
    this.root.userData.region = 'convoy';
    scene.add(this.root);
    this.seed = 1;
    this.route = convoyRoute(1);
    this.layout = null;
    this.pose = { x: 0, z: 0, th: 0 };
    this.curve = 0;
    this.s = 0;
    const rnd = mulberry32(4242);

    // ---------------------------------------------------------------- the ground (its texture laid out on the line)
    this.groundTex = canvasTex(512, 512, (x, w, h) => {
      speckle(x, w, h, '#617a3a', ['#6f8a40', '#566d33', '#7a8c48', '#4f6330', '#8a8a52'], 2600, 1, 7, rnd);
      // a cart track and a few bare patches
      x.strokeStyle = 'rgba(122,94,60,0.55)'; x.lineWidth = 9;
      x.beginPath(); x.moveTo(0, 140); x.bezierCurveTo(170, 90, 330, 260, 512, 140); x.stroke();
      for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(${110 + rnd() * 30},${90 + rnd() * 20},${55 + rnd() * 15},0.35)`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 12 + rnd() * 30, 6 + rnd() * 14, rnd() * 3, 0, 7); x.fill(); }
    });
    this.groundTex.matrixAutoUpdate = false;
    const gg = new THREE.PlaneGeometry(2600, 2600, 1, 1);
    gg.rotateX(-Math.PI / 2);
    // (uv: the local x, z in metres; the texture's matrix takes them onto the line's plan)
    const pos = gg.attributes.position, uv = gg.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
    this.ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: this.groundTex }));
    this.ground.position.set(CONVOY_X, -0.02, 0);
    this.ground.receiveShadow = true;
    this.root.add(this.ground);

    // ---------------------------------------------------------------- the track
    const gravelTex = canvasTex(128, 128, (x, w, h) => speckle(x, w, h, '#77716a', ['#8d867c', '#5f5a54', '#9a948a', '#6b655d'], 900, 0.6, 2.2, rnd));
    this.bedMat = new THREE.MeshLambertMaterial({ map: gravelTex });
    this.beds = TRACKS.map((t, i) => this.ribbon(this.bedMat, i < 2 ? 5.2 : 4.6, i < 2 ? 0.02 : 0.3, true));
    this.railMat = new THREE.MeshStandardMaterial({ color: 0x6a655e, roughness: 0.35, metalness: 0.85 });
    this.rails = [];
    for (const t of TRACKS) for (const e of [-1, 1]) this.rails.push({ t, e, r: this.ribbon(this.railMat, 0.11, 0, false, 0.15) });
    const nSl = Math.ceil((CJ - CONVOY_REAR + BACK) / PITCH) + 4;
    this.sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), nSl * TRACKS.length);
    this.sleepers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sleepers.frustumCulled = false;
    this.sleepers.receiveShadow = true;
    this.sleepers.setColorAt(0, new THREE.Color(1, 1, 1));
    this.root.add(this.sleepers);

    // ---------------------------------------------------------------- the country along the line
    this.scenery = new THREE.Group();
    this.root.add(this.scenery);
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
    const kinds = {
      trunk: [new THREE.CylinderGeometry(0.18, 0.28, 1, 6), lam(0x4b3621), 900],
      pine: [new THREE.ConeGeometry(1, 1, 7), lam(0x2f5226), 700],
      crown: [new THREE.IcosahedronGeometry(1, 0), lam(0x4a6e2c), 700],
      autumn: [new THREE.IcosahedronGeometry(1, 0), lam(0x9a6a2a), 250],
      house: [new THREE.BoxGeometry(1, 1, 1), lam(0xd8ccb0), 60],
      barn: [new THREE.BoxGeometry(1, 1, 1), lam(0x8a2e22), 60],
      roof: [(() => { const g = new THREE.CylinderGeometry(0.72, 0.72, 1, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); g.scale(1, 0.55, 1); return g; })(), lam(0x4a4440), 120],
      fence: [new THREE.BoxGeometry(1, 1, 1), lam(0x7a5c3a), 1400],
      rock: [new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x86827a, flatShading: true }), 260],
      hay: [new THREE.CylinderGeometry(1, 1.15, 1, 9), lam(0xb59a48), 180],
      field: [new THREE.BoxGeometry(1, 1, 1), lam(0x7a6040), 120],
      wheat: [new THREE.BoxGeometry(1, 1, 1), lam(0xb8a050), 120],
      post: [new THREE.CylinderGeometry(0.1, 0.12, 1, 5), lam(0x4b3621), 160],
    };
    this.kinds = {};
    for (const [k, [geo, mat, max]] of Object.entries(kinds)) {
      const im = new THREE.InstancedMesh(geo, mat, max);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = k !== 'field' && k !== 'wheat';
      im.receiveShadow = true;
      this.scenery.add(im);
      this.kinds[k] = { im, max, n: 0 };
    }
    this.segFrom = Infinity; this.segTo = -Infinity;
    // the hills far off (they only turn as the line does: they never come nearer)
    this.hills = new THREE.Group();
    this.hills.position.set(CONVOY_X, 0, 0);
    const hillMats = [lam(0x4f6a3a), lam(0x5a7044), lam(0x667a4a)];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + rnd() * 0.1, r = 860 + rnd() * 260;
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hillMats[i % 3]);
      m.position.set(Math.cos(a) * r, -18, Math.sin(a) * r);
      m.scale.set(150 + rnd() * 140, 45 + rnd() * 70, 110 + rnd() * 90);
      m.rotation.y = -a;
      this.hills.add(m);
    }
    this.root.add(this.hills);

    // ---------------------------------------------------------------- the wheels, and the engines' side rods
    const spokes = canvasTex(128, 128, (x, w) => {
      x.fillStyle = '#2b2b2e'; x.fillRect(0, 0, w, w);
      x.strokeStyle = '#6a6a70'; x.lineWidth = 7;
      x.beginPath(); x.arc(64, 64, 58, 0, 7); x.stroke();
      x.lineWidth = 6;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); x.stroke(); }
      x.fillStyle = '#8a8a90'; x.beginPath(); x.arc(64, 64, 12, 0, 7); x.fill();
    }, false);
    const wg = new THREE.CylinderGeometry(1, 1, 0.14, 22);
    wg.rotateX(Math.PI / 2);
    const iron = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.5, metalness: 0.6 });
    const face = new THREE.MeshStandardMaterial({ map: spokes, roughness: 0.6, metalness: 0.4 });
    this.wheelList = W.convoy.wheels;
    this.wheels = new THREE.InstancedMesh(wg, [iron, face, face], this.wheelList.length);
    this.wheels.frustumCulled = false;
    this.wheels.castShadow = true;
    this.root.add(this.wheels);
    this.rods = [];
    for (const team of [0, 1]) for (const s of [-1, 1]) {
      const dr = this.wheelList.filter((w) => w.r > 0.9 && Math.sign(w.z - trainZ(team)) === s && Math.abs(w.z - trainZ(team)) < 2);
      if (dr.length < 2) continue;
      const x0 = Math.min(...dr.map((w) => w.x)), x1 = Math.max(...dr.map((w) => w.x));
      const rod = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.3, 0.12, 0.08), new THREE.MeshStandardMaterial({ color: 0x9a9aa0, roughness: 0.3, metalness: 0.9 }));
      rod.castShadow = true;
      this.root.add(rod);
      this.rods.push({ rod, x: (x0 + x1) / 2, y: dr[0].y, z: dr[0].z + s * 0.12, r: dr[0].r, ph: s > 0 ? 0 : Math.PI / 2 });
    }

    // ---------------------------------------------------------------- the engineers, and their magic
    this.glowTex = glowTexture();
    this.engineers = W.convoy.engineers.map((e) => this.makeEngineer(e));
    // a pool of glowing motes (the stream from the staff, and the sparks where the track comes into being)
    this.motes = [];
    for (let i = 0; i < 260; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      sp.visible = false;
      this.root.add(sp);
      this.motes.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 0.3 });
    }
    this.moteI = 0;
    this.moteAcc = 0;
    this.smokeAcc = 0;

    // ---------------------------------------------------------------- the golems in their pens
    this.pens = W.convoy.pens.map((p, i) => ({
      ...p,
      golems: Array.from({ length: CONVOY.golems }, (_, k) => {
        const gv = new GolemView(9100 + i * 10 + k, (p.team === 0 ? 200 : 300) + k * 40 + i * 7);
        gv.rise = 1;
        gv.root.scale.setScalar(CONVOY.golemScale);
        gv.root.visible = false;
        this.root.add(gv.root);
        return { gv, ph: (i * 3.1 + k * 1.7) % 6.28, x: 0, z: 0, px: null, pz: null, speed: 0 };
      }),
    }));
    // the lamps in the cars glow
    this.lamps = W.convoy.lamps.map((l) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffd28a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 }));
      sp.position.set(l.x, l.y, l.z);
      sp.scale.setScalar(0.9);
      this.root.add(sp);
      return sp;
    });
  }

  // a strip along the track (w wide, its middle `y` up; `uvLen`: the texture runs along it), as a mesh whose points
  // are set every frame. A rail (h > 0) is a box section.
  ribbon(mat, w, y, uvLen, h = 0) {
    const n = Math.ceil((CJ - CONVOY_REAR + BACK) / STEP) + 3;
    const per = h > 0 ? 4 : 2;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * per * 3), 3).setUsage(THREE.DynamicDrawUsage));
    if (uvLen) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * per * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    const faces = h > 0 ? [[0, 1], [1, 2], [2, 3]] : [[0, 1]];
    for (let i = 0; i < n - 1; i++) for (const [a, b] of faces) {
      const p = i * per, q = (i + 1) * per;
      idx.push(p + a, q + a, p + b, p + b, q + a, q + b);
    }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.receiveShadow = true;
    if (h > 0) m.castShadow = true;
    this.root.add(m);
    return { m, geo, n, per, w, y, h, uvLen };
  }

  makeEngineer(e) {
    const g = new THREE.Group();
    const union = e.team === 0;
    const robe = new THREE.MeshStandardMaterial({ color: union ? 0xe8e4d8 : 0x1a1020, roughness: 0.8 });
    const trim = new THREE.MeshStandardMaterial({ color: union ? 0xd4a83a : 0x7a2ab0, roughness: 0.4, metalness: 0.6, emissive: union ? 0x3a2a08 : 0x2a0840 });
    const skin = new THREE.MeshLambertMaterial({ color: 0xd8b090 });
    const glowC = union ? 0xffe8a0 : 0xb060ff;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 10), robe);
    body.position.y = 0.75;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.12, 10), trim);
    band.position.y = 0.12;
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.6, 10), robe);
    chest.position.y = 1.55;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin);
    head.position.y = 2.0;
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.4, 8), new THREE.MeshLambertMaterial({ color: union ? 0xeeeeee : 0x2a2a2a }));
    beard.position.set(0.12, 1.8, 0); beard.rotation.z = Math.PI;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 10), union ? trim : robe);
    hat.position.y = 2.42; hat.rotation.z = -0.15;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), union ? trim : robe);
    brim.position.y = 2.1;
    g.add(body, band, chest, head, beard, hat, brim);
    // both arms out ahead, the staff held up in them
    const arms = new THREE.Group();
    arms.position.set(0, 1.7, 0);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.75, 6), robe);
      arm.rotation.z = -Math.PI / 2 + 0.35;
      arm.position.set(0.3, 0.05, s * 0.2);
      arms.add(arm);
    }
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.1, 6), new THREE.MeshLambertMaterial({ color: 0x5a3a20 }));
    staff.position.set(0.62, 0.15, 0); staff.rotation.z = -0.55;
    const orbMat = new THREE.MeshBasicMaterial({ color: glowC });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), orbMat);
    orb.position.set(1.18, 1.0, 0);
    arms.add(staff, orb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: glowC, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    halo.position.copy(orb.position);
    halo.scale.setScalar(1.3);
    arms.add(halo);
    g.add(arms);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.position.set(e.x, e.y, e.z);
    this.root.add(g);
    // the ring of runes on the ground where the track comes into being
    const ringTex = canvasTex(256, 256, (x) => {
      x.clearRect(0, 0, 256, 256);
      x.strokeStyle = 'white'; x.lineWidth = 6;
      for (const r of [118, 96]) { x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); }
      x.font = 'bold 22px serif'; x.fillStyle = 'white'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const glyphs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒ';
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; x.save(); x.translate(128 + Math.cos(a) * 107, 128 + Math.sin(a) * 107); x.rotate(a + Math.PI / 2); x.fillText(glyphs[i], 0, 0); x.restore(); }
      x.lineWidth = 3;
      x.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; x.lineTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); x.lineTo(128 + Math.cos(a + 2.1) * 90, 128 + Math.sin(a + 2.1) * 90); }
      x.stroke();
    }, false);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), new THREE.MeshBasicMaterial({ map: ringTex, color: glowC, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(CONVOY_X + CJ - 3, 0.08, e.z);
    this.root.add(ring);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: glowC, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
    flare.position.set(CONVOY_X + CJ - 1, 0.6, e.z);
    flare.scale.set(7, 3, 1);
    this.root.add(flare);
    const light = new THREE.PointLight(glowC, 6, 22, 1.5);
    light.position.set(CONVOY_X + CJ - 2, 1.5, e.z);
    this.root.add(light);
    return { g, arms, orb, halo, ring, flare, light, glowC, team: e.team, x: e.x, y: e.y, z: e.z };
  }

  // a new battle: its cars, and its line
  setBattle(seed, layout) {
    if (seed !== this.seed) {
      this.seed = seed;
      this.route = convoyRoute(seed);
      this.segFrom = Infinity; this.segTo = -Infinity;
    }
    this.layout = layout;
    for (const p of this.pens) {
      const on = !!layout && layout[p.team][p.slot] === 'golem';
      for (const q of p.golems) q.gv.root.visible = on;
      p.on = on;
    }
  }

  // where the golems are (world coords {x, z, r}), for the soldier's own body to be shoved out of their way
  golemSpots() {
    const out = [];
    for (const p of this.pens) if (p.on) for (const q of p.golems) out.push({ x: q.x, z: q.z, y: p.y, r: CONVOY.golemR, speed: q.speed });
    return out;
  }

  // ---------------------------------------------------------------- every frame
  // t: seconds into the battle (or < 0: none running, the trains as if standing); spawn: the client's smoke
  update(dt, time, t, camera, spawn) {
    const tt = Math.max(0, t);
    convoyPose(this.route, tt, this.pose);
    this.s = routeS(tt);
    this.curve = convoyCurve(this.route, tt);
    const P = this.pose, c = Math.cos(P.th), sn = Math.sin(P.th);
    // the country: the line's plan turned and moved under the trains
    this.scenery.rotation.y = P.th;
    this.scenery.position.set(CONVOY_X - (c * P.x + sn * P.z), 0, -(-sn * P.x + c * P.z));
    this.hills.rotation.y = P.th;
    this.groundTex.matrix.set(c / 40, -sn / 40, P.x / 40, sn / 40, c / 40, P.z / 40, 0, 0, 1);
    this.layScenery();
    this.layTrack(time);
    // the wheels and the rods
    const _m = this._m || (this._m = new THREE.Matrix4()), _q = this._q || (this._q = new THREE.Quaternion()), _v = this._v || (this._v = new THREE.Vector3()), _s = this._s || (this._s = new THREE.Vector3()), _e = this._e || (this._e = new THREE.Euler());
    this.wheelList.forEach((w, i) => {
      _q.setFromEuler(_e.set(0, 0, -this.s / w.r));
      _m.compose(_v.set(w.x, w.y, w.z), _q, _s.set(w.r, w.r, 1));
      this.wheels.setMatrixAt(i, _m);
    });
    this.wheels.instanceMatrix.needsUpdate = true;
    for (const r of this.rods) {
      const a = -this.s / r.r + r.ph;
      r.rod.position.set(r.x + Math.cos(a) * 0.38, r.y + Math.sin(a) * 0.38, r.z);
    }
    this.updateEngineers(dt, time);
    // smoke streams back from the stacks (in the wind of the trains' going)
    this.smokeAcc -= dt;
    if (spawn && this.smokeAcc <= 0) {
      this.smokeAcc = 0.06;
      for (const st of this.W.convoy.stacks) spawn({
        sprite: true, pos: _v.set(st.x, st.y, st.z).clone(), color: Math.random() < 0.5 ? 0x5a5650 : 0x77736e, opacity: 0.6, size: 1.6,
        vel: new THREE.Vector3(-CONVOY.speed * 0.85 + (Math.random() - 0.5) * 2, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5), life: 3.2, grow: 0.7,
      });
    }
    this.updateGolems(dt, time);
    for (const l of this.lamps) l.material.opacity = 0.3 + Math.sin(time * 7 + l.position.x) * 0.03;
  }

  // the country's props, rebuilt as the trains come into new stretches of it
  layScenery() {
    const s = this.s;
    // (only now and then: the props stay where they are on the line's plan, and a few stretches more are laid out
    // ahead than are needed)
    const from = Math.floor((s - WIN_BACK) / SEG), to = Math.ceil((s + WIN_AHEAD) / SEG) + 4;
    if (from >= this.segFrom && from - this.segFrom < 4) return;
    this.segFrom = from; this.segTo = to;
    for (const k of Object.values(this.kinds)) k.n = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const at = { x: 0, z: 0, th: 0 };
    const put = (kind, x, y, z, sx, sy, sz, ry = 0) => {
      const K = this.kinds[kind];
      if (K.n >= K.max) return;
      m.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), sc.set(sx, sy, sz));
      K.im.setMatrixAt(K.n++, m);
    };
    for (let j = from; j <= to; j++) {
      const rnd = mulberry32(((j * 2654435761) ^ (this.seed * 97)) >>> 0);
      // what this stretch is, either side: woods, a farm, open fields, a fence line, rocks
      for (const side of [-1, 1]) {
        const r = rnd();
        const place = (u0, u1, fn, n) => {
          for (let i = 0; i < n; i++) {
            const sig = j * SEG + rnd() * SEG, u = side * (u0 + rnd() * (u1 - u0));
            routeAt(this.route, sig, at);
            fn(at.x - Math.sin(at.th) * u, at.z + Math.cos(at.th) * u, -at.th, rnd);
          }
        };
        const tree = (x, z, ry, rr) => {
          const h = 6 + rr() * 8;
          put('trunk', x, h * 0.25, z, 1, h * 0.5, 1);
          if (rr() < 0.45) put('pine', x, h * 0.62, z, 2 + rr() * 1.5, h * 0.85, 2 + rr() * 1.5, rr() * 6);
          else put(rr() < 0.22 ? 'autumn' : 'crown', x, h * 0.62, z, 2.6 + rr() * 2, 2.2 + rr() * 1.6, 2.6 + rr() * 2, rr() * 6);
        };
        if (r < 0.3) place(26, 160, tree, 9);
        else if (r < 0.42) {
          // a farm: the house and the barn, a field by them, haystacks
          place(45, 120, (x, z, ry, rr) => {
            const w = 7 + rr() * 4, d = 5 + rr() * 3, h = 4 + rr() * 2, barn = rr() < 0.5;
            put(barn ? 'barn' : 'house', x, h / 2, z, w, h, d, ry);
            put('roof', x, h + d * 0.25, z, w + 0.6, d * 0.9, d * 1.05, ry);
            for (let k = 0; k < 3; k++) put('hay', x + (rr() - 0.5) * 30, 1.1, z + (rr() - 0.5) * 30, 1.6, 2.2, 1.6);
          }, 1);
          place(40, 140, (x, z, ry, rr) => put(rr() < 0.5 ? 'field' : 'wheat', x, rr() < 0.5 ? 0.03 : 0.25, z, 40 + rr() * 30, 0.06 + rr() * 0.4, 25 + rr() * 30, ry), 1);
        } else if (r < 0.6) {
          // a rail fence along the line, its posts, and a field beyond it
          const u = 18 + rnd() * 30;
          for (let k = 0; k < 6; k++) {
            const sig = j * SEG + (k + 0.5) * (SEG / 6);
            routeAt(this.route, sig, at);
            const x = at.x - Math.sin(at.th) * side * u, z = at.z + Math.cos(at.th) * side * u;
            put('post', x, 0.7, z, 1, 1.4, 1);
            for (const y of [0.55, 1.05]) put('fence', x, y, z, SEG / 6 + 0.2, 0.1, 0.1, -at.th);
          }
          place(u + 15, u + 60, (x, z, ry, rr) => put(rr() < 0.5 ? 'wheat' : 'field', x, 0.15, z, 30 + rr() * 30, 0.3, 20 + rr() * 20, ry), 1);
        } else if (r < 0.72) place(22, 200, (x, z, ry, rr) => put('rock', x, 0.2, z, 0.8 + rr() * 2.4, 0.6 + rr() * 1.6, 0.8 + rr() * 2.4, rr() * 6), 4);
        else if (r < 0.85) place(30, 300, tree, 3);
        // far off, woods along the horizon
        if (rnd() < 0.5) place(180, 420, tree, 3);
      }
    }
    for (const k of Object.values(this.kinds)) { k.im.count = k.n; k.im.instanceMatrix.needsUpdate = true; }
  }

  // the track: under the trains and ahead to the conjuring, straight; behind them, the line as it was laid
  layTrack(time) {
    const s = this.s, P = this.pose, c = Math.cos(P.th), sn = Math.sin(P.th);
    const at = { x: 0, z: 0, th: 0 };
    // local (x, z) and heading at sigma along the line, offset `off` to its left
    const local = (sig, off, out) => {
      if (sig >= s + CONVOY_REAR) { out[0] = sig - s; out[1] = off; out[2] = 0; return out; }
      routeAt(this.route, sig, at);
      const wx = at.x - Math.sin(at.th) * off - P.x, wz = at.z + Math.cos(at.th) * off - P.z;
      out[0] = c * wx + sn * wz; out[1] = -sn * wx + c * wz; out[2] = at.th - P.th;
      return out;
    };
    const o = [0, 0, 0];
    const sig0 = s + CJ, sigEnd = s + CONVOY_REAR - BACK;
    // the gravel beds and the rails
    const strip = (rb, off, ends) => {
      const pos = rb.geo.attributes.position.array, uv = rb.uvLen ? rb.geo.attributes.uv.array : null;
      for (let i = 0; i < rb.n; i++) {
        const sig = Math.max(sigEnd, sig0 - ends - i * STEP);
        local(sig, off, o);
        const nx = -Math.sin(o[2]), nz = Math.cos(o[2]);
        const hw = rb.w / 2, X = CONVOY_X + o[0];
        if (rb.h > 0) {
          const yb = rb.y - rb.h;
          const pts = [[-hw, yb], [-hw, rb.y], [hw, rb.y], [hw, yb]];
          for (let k = 0; k < 4; k++) {
            const p = (i * 4 + k) * 3;
            pos[p] = X + nx * pts[k][0]; pos[p + 1] = pts[k][1]; pos[p + 2] = o[1] + nz * pts[k][0];
          }
        } else {
          for (let k = 0; k < 2; k++) {
            const e = k ? hw : -hw, p = (i * 2 + k) * 3;
            pos[p] = X + nx * e; pos[p + 1] = rb.y; pos[p + 2] = o[1] + nz * e;
            if (uv) { uv[(i * 2 + k) * 2] = k * 2; uv[(i * 2 + k) * 2 + 1] = sig / 3; }
          }
        }
      }
      rb.geo.attributes.position.needsUpdate = true;
      if (uv) rb.geo.attributes.uv.needsUpdate = true;
      rb.geo.computeVertexNormals();
    };
    TRACKS.forEach((t, i) => strip(this.beds[i], t.z, 6));
    for (const r of this.rails) { r.r.y = r.t.top; strip(r.r, r.t.z + r.e * r.t.g, 4); }
    // the sleepers: fixed on the line (so they run back under the trains), dropping glowing into place at the front
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const wood = new THREE.Color(0x5a3a22), col = new THREE.Color();
    let n = 0;
    const k0 = Math.ceil(sigEnd / PITCH), k1 = Math.floor(sig0 / PITCH);
    TRACKS.forEach((t, ti) => {
      const glow = new THREE.Color(ti % 2 === 0 ? 0xffe8a0 : 0xc080ff);
      for (let k = k1; k >= k0; k--) {
        const sig = k * PITCH;
        local(sig, t.z, o);
        // how far it is from coming into being (0: just conjured, at the front .. 1: laid)
        const f = Math.min(1, (sig0 - sig) / 9);
        const drop = (1 - f) * (1 - f) * 2.5;
        q.setFromEuler(e.set(0, -o[2] + (1 - f) * 1.2, 0));
        m.compose(v.set(CONVOY_X + o[0], t.top - 0.22 + drop + Math.sin(time * 6 + k) * (1 - f) * 0.15, o[1]), q, sc.set(0.26, 0.15, (2 * t.g + 0.9) * (0.3 + 0.7 * f)));
        this.sleepers.setMatrixAt(n, m);
        this.sleepers.setColorAt(n, col.copy(glow).lerp(wood, Math.min(1, f * 1.3)).multiplyScalar(f < 1 ? 1 + (1 - f) * 2 : 1));
        n++;
        if (n >= this.sleepers.instanceMatrix.count) break;
      }
    });
    this.sleepers.count = n;
    this.sleepers.instanceMatrix.needsUpdate = true;
    if (this.sleepers.instanceColor) this.sleepers.instanceColor.needsUpdate = true;
  }

  mote(x, y, z, vx, vy, vz, life, size, color) {
    const m = this.motes[this.moteI];
    this.moteI = (this.moteI + 1) % this.motes.length;
    m.sp.position.set(x, y, z);
    m.vx = vx; m.vy = vy; m.vz = vz;
    m.life = m.max = life;
    m.size = size;
    m.sp.material.color.setHex(color);
    m.sp.visible = true;
  }

  updateEngineers(dt, time) {
    for (const E of this.engineers) {
      // he sways with the effort of it, the staff weaving, the orb pulsing
      E.arms.rotation.z = Math.sin(time * 1.7 + E.team) * 0.12;
      E.arms.rotation.x = Math.sin(time * 1.1 + E.team * 2) * 0.15;
      E.g.rotation.y = Math.sin(time * 0.6 + E.team) * 0.08;
      const pulse = 0.75 + Math.sin(time * 9 + E.team) * 0.25;
      E.halo.scale.setScalar(1.1 + pulse * 0.6);
      E.ring.rotation.z = time * (E.team ? -0.9 : 0.9);
      E.ring.material.opacity = 0.55 + Math.sin(time * 5) * 0.2;
      E.flare.material.opacity = 0.4 + pulse * 0.3;
      E.light.intensity = 4 + pulse * 4;
    }
    // the stream of light from each staff to the ring, and sparks thrown up where the sleepers drop in
    this.moteAcc -= dt;
    while (this.moteAcc <= 0) {
      this.moteAcc += 0.012;
      for (const E of this.engineers) {
        const o = new THREE.Vector3(1.18, 1.0, 0).applyEuler(E.arms.rotation).add(E.arms.position).applyEuler(E.g.rotation).add(E.g.position);
        const tx = CONVOY_X + CJ - 4 + Math.random() * 5, tz = E.z + (Math.random() - 0.5) * 10, ty = 0.4;
        const life = 0.55 + Math.random() * 0.25;
        this.mote(o.x, o.y, o.z, (tx - o.x) / life, (ty - o.y) / life + 1.5, (tz - o.z) / life, life, 0.25 + Math.random() * 0.3, E.glowC);
        if (Math.random() < 0.5) this.mote(tx, 0.3, tz, -CONVOY.speed * 0.3 + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.5 + Math.random() * 0.4, 0.2 + Math.random() * 0.25, Math.random() < 0.5 ? 0xffffff : E.glowC);
      }
    }
    for (const m of this.motes) {
      if (m.life <= 0) continue;
      m.life -= dt;
      if (m.life <= 0) { m.sp.visible = false; continue; }
      m.vy -= 2 * dt;
      m.sp.position.x += m.vx * dt; m.sp.position.y += m.vy * dt; m.sp.position.z += m.vz * dt;
      const k = m.life / m.max;
      m.sp.material.opacity = Math.min(1, k * 2) * 0.9;
      m.sp.scale.setScalar(m.size * (0.6 + k * 0.6));
    }
  }

  // each golem wanders about its pen, now ambling, now trotting, turning to face the way it goes
  updateGolems(dt, time) {
    for (const p of this.pens) {
      if (!p.on) continue;
      const cx = (p.x0 + p.x1) / 2, hx = (p.x1 - p.x0) / 2;
      p.golems.forEach((q, k) => {
        const a = time * (0.11 + k * 0.03) + q.ph, b = time * (0.23 + k * 0.05) + q.ph * 2;
        const x = cx + hx * (Math.sin(a) * 0.75 + Math.sin(a * 2.3 + k) * 0.25) * (k ? -1 : 1), z = p.z + p.hz * Math.sin(b);
        if (q.px != null) {
          const vx = (x - q.px) / Math.max(dt, 1e-3), vz = (z - q.pz) / Math.max(dt, 1e-3);
          q.speed = Math.hypot(vx, vz);
          if (q.speed > 0.05) q.gv.root.rotation.y = Math.atan2(-vx, -vz);
        }
        q.px = x; q.pz = z; q.x = x; q.z = z;
        q.gv.root.position.set(x, p.y, z);
        q.gv.update(dt, q.speed * 2.2, true, time);
      });
    }
  }
}
// (re-exported for the client: which slot cars there are)
export const CONVOY_SLOTS = SLOT_CARS.length;
