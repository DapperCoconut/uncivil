// Tiny synthesized sound kit (no asset files needed).
let ctx = null;
let master = null;
let noiseBuf = null;
let chug = null;
let ambience = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    applyMusic();
    return;
  }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.6;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // continuous train chug: noise through a bandpass, amplitude-modulated
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 180;
  bp.Q.value = 0.7;
  const am = ctx.createGain();
  am.gain.value = 0;
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.value = 3;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.5;
  lfo.connect(lfoGain).connect(am.gain);
  const out = ctx.createGain();
  out.gain.value = 0;
  src.connect(bp).connect(am).connect(out).connect(master);
  src.start();
  lfo.start();
  chug = { out, lfo, am };
  // ambience bed (wind / crowd murmur)
  const asrc = ctx.createBufferSource();
  asrc.buffer = noiseBuf;
  asrc.loop = true;
  const af = ctx.createBiquadFilter();
  af.type = 'lowpass';
  af.frequency.value = 400;
  const ag = ctx.createGain();
  ag.gain.value = 0;
  asrc.connect(af).connect(ag).connect(master);
  asrc.start();
  ambience = { filter: af, gain: ag };
}

export function setMasterVolume(v) {
  if (master) master.gain.value = v;
}

// speed 0..40, vol 0..1 based on proximity
export function setChug(speed, vol) {
  if (!chug) return;
  const t = ctx.currentTime;
  chug.lfo.frequency.setTargetAtTime(1.5 + speed * 0.35, t, 0.1);
  chug.am.gain.setTargetAtTime(0.5, t, 0.1);
  chug.out.gain.setTargetAtTime(speed > 0.5 ? vol * Math.min(1, 0.3 + speed / 30) * 0.5 : vol * 0.05, t, 0.2);
}

// once you've reached the field this battle, the music keeps playing back at the station (after a respawn);
// the saloon (intermission) resets it so the first trip out each battle starts quiet
let reachedField = false;
export function setAmbience(kind) {
  if (kind === 'field' || kind === 'town' || kind === 'naval' || kind === 'fort' || kind === 'march' || kind === 'convoy') reachedField = true;
  else if (kind === 'bar') reachedField = false;
  setMusic(kind === 'field' || kind === 'town' || kind === 'naval' || kind === 'fort' || kind === 'march' || kind === 'convoy' || kind === 'court' || ((kind === 'station' || kind === 'port') && reachedField));
  if (!ambience) return;
  const t = ctx.currentTime;
  if (kind === 'court') {
    // the courthouse at dusk: a low, moaning wind
    ambience.filter.frequency.setTargetAtTime(180, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.065, t, 0.5);
  } else if (kind === 'bar') {
    ambience.filter.frequency.setTargetAtTime(700, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.035, t, 0.5);
  } else if (kind === 'field') {
    ambience.filter.frequency.setTargetAtTime(260, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.05, t, 0.5);
  } else if (kind === 'naval' || kind === 'fort') {
    // the roads: wind over open water, the slap of the swell
    ambience.filter.frequency.setTargetAtTime(340, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.06, t, 0.5);
  } else if (kind === 'march') {
    // the March: wind over the fields, the river running, and fires crackling in the camps
    ambience.filter.frequency.setTargetAtTime(380, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.055, t, 0.5);
  } else if (kind === 'convoy') {
    // the Convoy: the wind of the trains' going roaring past
    ambience.filter.frequency.setTargetAtTime(620, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.09, t, 0.5);
  } else if (kind === 'town') {
    // the town: wind funnelled down the alleys, and the crackle of burning houses under it
    ambience.filter.frequency.setTargetAtTime(420, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.055, t, 0.5);
  } else {
    ambience.filter.frequency.setTargetAtTime(150, t, 0.5);
    ambience.gain.gain.setTargetAtTime(0.03, t, 0.5);
  }
}

function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}

export function whistle(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.15);
  g.gain.setValueAtTime(0.22 * vol, t + 1.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  for (const f of [440, 554, 659]) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * 0.94, t);
    o.frequency.linearRampToValueAtTime(f, t + 0.2);
    const vib = ctx.createOscillator();
    vib.frequency.value = 6;
    const vg = ctx.createGain();
    vg.gain.value = 4;
    vib.connect(vg).connect(o.frequency);
    o.connect(g);
    o.start(t);
    vib.start(t);
    o.stop(t + 1.7);
    vib.stop(t + 1.7);
  }
}

export function bell(vol = 1) {
  if (!ctx || vol < 0.02) return;
  for (let i = 0; i < 3; i++) {
    const t = ctx.currentTime + i * 0.35;
    const g = ctx.createGain();
    g.connect(master);
    env(g, t, 0.005, 0.15 * vol, 0.8);
    for (const f of [880, 1320 * 1.01, 2210]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      o.connect(g);
      o.start(t);
      o.stop(t + 0.9);
    }
  }
}

export function thunk(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 300;
  const g = ctx.createGain();
  env(g, t, 0.005, 0.5 * vol, 0.25);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + 0.4);
}

const NOTE_BASE = 261.63; // C4
export function pianoNote(n, vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const f = NOTE_BASE * Math.pow(2, n / 12);
  const g = ctx.createGain();
  g.connect(master);
  env(g, t, 0.004, 0.18 * vol, 1.4);
  for (const [mult, det, amp] of [[1, 0, 1], [1, 4, 0.7], [2, 0, 0.35], [3, -3, 0.12]]) {
    const o = ctx.createOscillator();
    o.type = mult === 1 ? 'triangle' : 'sine';
    o.frequency.value = f * mult;
    o.detune.value = det;
    const og = ctx.createGain();
    og.gain.value = amp;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + 1.5);
  }
}

export function clink(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  env(g, t, 0.002, 0.12 * vol, 0.25);
  const o = ctx.createOscillator();
  o.frequency.value = 900 + Math.random() * 600;
  o.connect(g);
  o.start(t);
  o.stop(t + 0.3);
  thunk(vol * 0.3);
}

// ---- the Fallen update
// a corrupted soldier's moan: a breathy, falling groan
export function groan(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime, len = 0.9 + Math.random() * 0.8;
  const base = 70 + Math.random() * 50;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(base * 1.4, t);
  o.frequency.exponentialRampToValueAtTime(base, t + len);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(420, t);
  f.frequency.linearRampToValueAtTime(260, t + len);
  f.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12 * vol, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(f).connect(g).connect(master);
  o.start(t);
  o.stop(t + len + 0.05);
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const nf = ctx.createBiquadFilter();
  nf.type = 'lowpass';
  nf.frequency.value = 700;
  const ng = ctx.createGain();
  env(ng, t, 0.2, 0.05 * vol, len);
  s.connect(nf).connect(ng).connect(master);
  s.start(t, Math.random());
  s.stop(t + len + 0.3);
}
// a ball glancing off plate or a shield: a bright, ringing clang
export function clang(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (const [fq, a] of [[1200 + Math.random() * 300, 0.14], [2900 + Math.random() * 500, 0.07], [4700, 0.04]]) {
    const g = ctx.createGain();
    g.connect(master);
    env(g, t, 0.001, a * vol, 0.5);
    const o = ctx.createOscillator();
    o.frequency.value = fq;
    o.connect(g);
    o.start(t);
    o.stop(t + 0.55);
  }
  thunk(vol * 0.4);
}
// the earth heaving as something claws its way up out of it
export function rumble(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 160;
  const g = ctx.createGain();
  env(g, t, 0.15, 0.4 * vol, 1.1);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random());
  s.stop(t + 1.4);
}
// a wave of the corrupted is coming: a long, low horn
export function waveHorn(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (const [fq, d] of [[73.4, 0], [110, 0.02], [146.8, 0.05]]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(fq * 0.97, t + d);
    o.frequency.linearRampToValueAtTime(fq, t + d + 0.6);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.09 * vol, t + d + 0.5);
    g.gain.setValueAtTime(0.09 * vol, t + d + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 2.8);
    o.connect(f).connect(g).connect(master);
    o.start(t + d);
    o.stop(t + d + 2.9);
  }
}

export function smash(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 2500;
  const g = ctx.createGain();
  env(g, t, 0.002, 0.45 * vol, 0.4);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + 0.5);
  for (let i = 0; i < 4; i++) {
    const tt = t + 0.03 + Math.random() * 0.2;
    const gg = ctx.createGain();
    gg.connect(master);
    env(gg, tt, 0.002, 0.07 * vol, 0.15);
    const o = ctx.createOscillator();
    o.frequency.value = 2500 + Math.random() * 3000;
    o.connect(gg);
    o.start(tt);
    o.stop(tt + 0.2);
  }
}

export function bonk(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  env(g, t, 0.003, 0.35 * vol, 0.3);
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.25);
  o.connect(g);
  o.start(t);
  o.stop(t + 0.35);
}

export function uiClick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  env(g, t, 0.002, 0.08, 0.08);
  const o = ctx.createOscillator();
  o.frequency.value = 660;
  o.connect(g);
  o.start(t);
  o.stop(t + 0.1);
}

export function footstep(vol = 1, soft = false) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.6 + Math.random() * 0.3;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = soft ? 500 : 1100;
  const g = ctx.createGain();
  env(g, t, 0.003, 0.06 * vol, 0.09);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random());
  s.stop(t + 0.15);
}

// ============================================================== combat sounds
function noiseBurst(t, { type = 'lowpass', freq = 1000, q = 0.7, peak = 0.3, attack = 0.002, decay = 0.2, rate = 1, sweepTo = 0 }) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + attack + decay);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, attack, peak, decay);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random() * 1.5);
  s.stop(t + attack + decay + 0.05);
}
function tone(t, { type = 'sine', f0 = 200, f1 = 0, peak = 0.2, attack = 0.003, decay = 0.2 }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  const g = ctx.createGain();
  env(g, t, attack, peak, decay);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

// Black-powder report. dist in metres changes the colour (far shots are dull thumps).
export function musketShot(vol = 1, dist = 0) {
  if (!ctx || vol < 0.01) return;
  const t = ctx.currentTime + Math.min(0.6, dist / 343);
  const near = Math.max(0, 1 - dist / 60);
  noiseBurst(t, { freq: 900 + near * 4000, peak: 0.9 * vol, attack: 0.001, decay: 0.18 + (1 - near) * 0.2 });
  noiseBurst(t, { freq: 260, peak: 0.6 * vol, attack: 0.004, decay: 0.9 + (1 - near) * 0.6, rate: 0.5 });
  tone(t, { f0: 110, f1: 38, peak: 0.55 * vol * (0.4 + near), decay: 0.35 });
  if (near > 0.3) tone(t, { type: 'square', f0: 2200, f1: 600, peak: 0.05 * vol, decay: 0.05 });
  // rolling echo off the hills
  noiseBurst(t + 0.35, { freq: 220, peak: 0.12 * vol, attack: 0.05, decay: 1.4, rate: 0.4 });
}
export function dryClick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(t, { type: 'square', f0: 1800, f1: 900, peak: 0.06, decay: 0.03 });
  noiseBurst(t, { type: 'highpass', freq: 3000, peak: 0.08, decay: 0.03 });
}
export function swish(vol = 1, heavy = false) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: heavy ? 500 : 700, sweepTo: heavy ? 2400 : 3200, q: 1.4, peak: 0.28 * vol, attack: 0.05, decay: 0.16 });
}
export function fleshHit(vol = 1, head = false) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 700, peak: 0.45 * vol, decay: 0.12, rate: 0.7 });
  tone(t, { f0: head ? 180 : 120, f1: 60, peak: 0.35 * vol, decay: 0.15 });
  noiseBurst(t + 0.02, { type: 'bandpass', freq: 1400, q: 3, peak: 0.12 * vol, decay: 0.08 });
}
export function hitTick(head = false, kill = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(t, { type: 'triangle', f0: head ? 1650 : 1250, peak: 0.12, decay: 0.07 });
  if (head) tone(t + 0.05, { type: 'triangle', f0: 2200, peak: 0.08, decay: 0.08 });
  if (kill) {
    tone(t + 0.08, { type: 'sine', f0: 523, peak: 0.12, decay: 0.4 });
    tone(t + 0.16, { type: 'sine', f0: 784, peak: 0.1, decay: 0.5 });
  }
}
export function hurt(vol = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(t, { f0: 90, f1: 45, peak: 0.5 * vol, decay: 0.25 });
  noiseBurst(t, { freq: 400, peak: 0.3 * vol, decay: 0.15 });
}
export function heartbeat(vol = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(t, { f0: 62, f1: 40, peak: 0.5 * vol, attack: 0.01, decay: 0.13 });
  tone(t + 0.19, { f0: 55, f1: 36, peak: 0.36 * vol, attack: 0.01, decay: 0.16 });
}
export function bodyFall(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime + 0.35;
  noiseBurst(t, { freq: 300, peak: 0.45 * vol, decay: 0.25, rate: 0.6 });
  tone(t, { f0: 80, f1: 40, peak: 0.3 * vol, decay: 0.2 });
}

// Every step of the nine-count musket drill
export function reloadSfx(name, vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'lower': // butt bumps the hip, sling rattles
      noiseBurst(t, { freq: 400, peak: 0.12 * vol, decay: 0.1 });
      tone(t + 0.05, { type: 'triangle', f0: 1400, peak: 0.03 * vol, decay: 0.06 });
      break;
    // the crossbow: a boot into the stirrup; hands on the cord; the prod groaning as it is hauled back; the nut catching
    // it; a bolt drawn from the quiver; a bolt dropped into the box
    case 'stirrup':
      noiseBurst(t, { freq: 300, peak: 0.16 * vol, decay: 0.09 });
      tone(t, { type: 'triangle', f0: 900, peak: 0.03 * vol, decay: 0.05 });
      break;
    case 'cordTake':
      noiseBurst(t, { type: 'bandpass', freq: 1200, q: 2, peak: 0.06 * vol, decay: 0.05 });
      break;
    case 'span':
      noiseBurst(t, { type: 'bandpass', freq: 650, sweepTo: 420, q: 3, peak: 0.12 * vol, attack: 0.05, decay: 0.35 });
      tone(t, { type: 'sawtooth', f0: 95, f1: 70, peak: 0.035 * vol, attack: 0.05, decay: 0.3 });
      break;
    case 'nut':
      tone(t, { type: 'square', f0: 1400, peak: 0.07 * vol, decay: 0.03 });
      noiseBurst(t, { freq: 500, peak: 0.18 * vol, decay: 0.07 });
      tone(t + 0.01, { type: 'triangle', f0: 240, f1: 160, peak: 0.08 * vol, decay: 0.15 });
      break;
    case 'quiver':
      noiseBurst(t, { type: 'bandpass', freq: 2200, q: 1, peak: 0.06 * vol, attack: 0.02, decay: 0.12 });
      break;
    case 'boltIn':
      tone(t, { type: 'triangle', f0: 700, f1: 500, peak: 0.06 * vol, decay: 0.05 });
      noiseBurst(t, { freq: 900, peak: 0.08 * vol, decay: 0.04 });
      break;
    case 'boxOpen': // leather flap of the cartridge box
      noiseBurst(t, { type: 'bandpass', freq: 900, q: 1, peak: 0.12 * vol, decay: 0.07 });
      noiseBurst(t + 0.09, { freq: 600, peak: 0.08 * vol, decay: 0.05 });
      break;
    case 'cartridge': // paper rustle
      for (let i = 0; i < 3; i++) noiseBurst(t + i * 0.04, { type: 'highpass', freq: 3500, peak: 0.05 * vol, decay: 0.04 });
      break;
    case 'tear': // biting through paper
      for (let i = 0; i < 5; i++) noiseBurst(t + i * 0.022, { type: 'bandpass', freq: 2500 + Math.random() * 1500, q: 2, peak: 0.12 * vol, decay: 0.025 });
      break;
    case 'pour': // powder hissing down the bore
      noiseBurst(t, { type: 'bandpass', freq: 5000, q: 0.8, peak: 0.05 * vol, attack: 0.08, decay: 0.4 });
      break;
    case 'ball': // thumb pressing the ball into the muzzle
      tone(t, { type: 'triangle', f0: 700, f1: 400, peak: 0.05 * vol, decay: 0.05 });
      break;
    case 'rodDraw': // steel on iron pipes
      noiseBurst(t, { type: 'bandpass', freq: 3200, sweepTo: 5200, q: 6, peak: 0.12 * vol, attack: 0.04, decay: 0.32 });
      tone(t, { type: 'sine', f0: 2900, f1: 3400, peak: 0.015 * vol, attack: 0.05, decay: 0.3 });
      break;
    case 'rodFlip':
      noiseBurst(t, { type: 'bandpass', freq: 1800, q: 1, peak: 0.05 * vol, attack: 0.03, decay: 0.1 });
      break;
    case 'rodIn':
      tone(t, { type: 'triangle', f0: 2400, peak: 0.05 * vol, decay: 0.06 });
      break;
    case 'ram': // the ramrod drives the charge home
      noiseBurst(t - 0.15, { type: 'bandpass', freq: 2600, sweepTo: 1600, q: 5, peak: 0.08 * vol, attack: 0.03, decay: 0.14 });
      tone(t, { f0: 170, f1: 90, peak: 0.25 * vol, decay: 0.09 });
      tone(t, { type: 'triangle', f0: 1900, peak: 0.06 * vol, decay: 0.08 });
      break;
    case 'tap':
      tone(t, { f0: 200, f1: 110, peak: 0.12 * vol, decay: 0.06 });
      break;
    case 'rodStow':
      noiseBurst(t - 0.2, { type: 'bandpass', freq: 4800, sweepTo: 3000, q: 6, peak: 0.08 * vol, attack: 0.04, decay: 0.22 });
      tone(t, { type: 'triangle', f0: 1500, peak: 0.07 * vol, decay: 0.07 });
      break;
    case 'halfCock':
      tone(t, { type: 'square', f0: 2600, peak: 0.05 * vol, decay: 0.02 });
      noiseBurst(t, { type: 'highpass', freq: 4000, peak: 0.09 * vol, decay: 0.03 });
      break;
    case 'capPick':
      tone(t, { type: 'triangle', f0: 3800, peak: 0.02 * vol, decay: 0.04 });
      break;
    case 'cap':
      tone(t, { type: 'triangle', f0: 3100, peak: 0.04 * vol, decay: 0.03 });
      noiseBurst(t, { type: 'highpass', freq: 5000, peak: 0.05 * vol, decay: 0.02 });
      break;
    case 'fullCock':
      tone(t, { type: 'square', f0: 2300, peak: 0.06 * vol, decay: 0.02 });
      tone(t + 0.045, { type: 'square', f0: 2900, peak: 0.07 * vol, decay: 0.02 });
      noiseBurst(t, { type: 'highpass', freq: 3500, peak: 0.1 * vol, decay: 0.05 });
      break;
  }
}

// Revolver: a sharper, lighter crack than the musket.
export function revolverShot(vol = 1, dist = 0) {
  if (!ctx || vol < 0.01) return;
  const t = ctx.currentTime + Math.min(0.6, dist / 343);
  const near = Math.max(0, 1 - dist / 50);
  noiseBurst(t, { type: 'highpass', freq: 1400 + near * 2600, peak: 0.6 * vol, attack: 0.001, decay: 0.1 + (1 - near) * 0.12 });
  noiseBurst(t, { freq: 500, peak: 0.35 * vol, attack: 0.003, decay: 0.4, rate: 0.7 });
  tone(t, { f0: 180, f1: 60, peak: 0.3 * vol * (0.4 + near), decay: 0.18 });
  noiseBurst(t + 0.25, { freq: 300, peak: 0.06 * vol, attack: 0.04, decay: 0.8, rate: 0.5 });
}
// Blunderbuss: a huge, low boom with scattered shot.
export function blunderbussShot(vol = 1, dist = 0) {
  if (!ctx || vol < 0.01) return;
  const t = ctx.currentTime + Math.min(0.6, dist / 343);
  const near = Math.max(0, 1 - dist / 70);
  noiseBurst(t, { freq: 700 + near * 2600, peak: 1.0 * vol, attack: 0.001, decay: 0.25 + (1 - near) * 0.2 });
  noiseBurst(t, { freq: 160, peak: 0.85 * vol, attack: 0.005, decay: 1.3, rate: 0.35 });
  tone(t, { f0: 80, f1: 28, peak: 0.75 * vol * (0.4 + near), decay: 0.5 });
  if (near > 0.3) for (let i = 0; i < 4; i++) noiseBurst(t + 0.05 + Math.random() * 0.15, { type: 'bandpass', freq: 2000 + Math.random() * 2500, q: 4, peak: 0.05 * vol, decay: 0.05 });
  noiseBurst(t + 0.4, { freq: 180, peak: 0.16 * vol, attack: 0.05, decay: 1.6, rate: 0.35 });
}
// gun ids follow WEAPONS in shared/combat.js
export function gunShot(gun, vol = 1, dist = 0) {
  if (gun === 3) revolverShot(vol, dist);
  else if (gun === 2) blunderbussShot(vol, dist);
  else if (gun === 4) musketShot(vol * 0.8, dist); // carbine: a lighter charge
  else if (gun === 5) { // navy pistol: a small blunderbuss bark
    blunderbussShot(vol * 0.55, dist);
    revolverShot(vol * 0.4, dist);
  } else if (gun === 6) { // double pistol: a heavy pistol crack
    revolverShot(vol * 1.1, dist);
    if (ctx && vol > 0.01) tone(ctx.currentTime + Math.min(0.6, dist / 343), { f0: 120, f1: 40, peak: 0.35 * vol, decay: 0.25 });
  } else if (gun === 7) { // rifle: a sharp, ringing report
    musketShot(vol * 1.1, dist);
    if (ctx && vol > 0.01) noiseBurst(ctx.currentTime + Math.min(0.6, dist / 343), { type: 'highpass', freq: 3200, peak: 0.45 * vol, attack: 0.001, decay: 0.08 });
  } else if (gun === 22) { // horse artillery pistol: a heavy pistol crack
    revolverShot(vol * 1.15, dist);
    musketShot(vol * 0.35, dist);
  } else if (gun === 23) { // mousqueton: buck and ball, a fat boom
    musketShot(vol * 0.9, dist);
    blunderbussShot(vol * 0.6, dist);
  } else if (gun === 24) musketShot(vol * 0.7, dist); // fusil: a light charge (packed shots are given more vol)
  else if (gun === 44) { // repeating rifle: a sharp crack and the clack of the lever
    musketShot(vol * 0.85, dist);
    if (ctx && vol > 0.01) noiseBurst(ctx.currentTime + Math.min(0.6, dist / 343) + 0.18, { type: 'bandpass', freq: 2600, q: 3, peak: 0.12 * vol, attack: 0.001, decay: 0.05 });
  } else if (gun === 45) blunderbussShot(vol * 0.85, dist); // repeating blunderbuss: a lighter blast
  else if (gun === 46) { // axe gun: a slim blunderbuss
    blunderbussShot(vol * 0.75, dist);
    musketShot(vol * 0.35, dist);
  } else if (gun === 48) { // volley gun: a ragged roar of nine barrels
    musketShot(vol * 1.1, dist);
    blunderbussShot(vol * 0.9, dist);
    if (ctx && vol > 0.01) tone(ctx.currentTime + Math.min(0.6, dist / 343), { f0: 90, f1: 30, peak: 0.45 * vol, decay: 0.5 });
  } else if (gun === 49) { // hand mortar: a deep thump
    blunderbussShot(vol * 0.6, dist);
    if (ctx && vol > 0.01) tone(ctx.currentTime + Math.min(0.6, dist / 343), { f0: 110, f1: 35, peak: 0.55 * vol, decay: 0.35 });
  }
  else if (gun === 94) { // breech revolver: a tight, bright crack
    revolverShot(vol * 1.05, dist);
    if (ctx && vol > 0.01) noiseBurst(ctx.currentTime + Math.min(0.6, dist / 343), { type: 'highpass', freq: 2800, peak: 0.18 * vol, attack: 0.001, decay: 0.05 });
  }
  else if (gun === 93) crossbowShot(vol, dist);
  else if (gun === 96) { // the Prototype: a hard magical crack, a thump of air and a bright shimmer, no powder boom
    if (!ctx || vol < 0.01) return;
    const t = ctx.currentTime + Math.min(0.6, dist / 343), near = Math.max(0, 1 - dist / 90);
    noiseBurst(t, { type: 'highpass', freq: 1500 + near * 2000, peak: 0.55 * vol, attack: 0.001, decay: 0.07 });
    noiseBurst(t, { freq: 260, peak: 0.45 * vol, attack: 0.003, decay: 0.3, rate: 0.5 });
    tone(t, { f0: 140, f1: 45, peak: 0.3 * vol * (0.4 + near), decay: 0.25 });
    tone(t, { type: 'sine', f0: 900, f1: 2600, peak: 0.07 * vol, attack: 0.005, decay: 0.35 });
  }
  else if (gun === 63) { // steel revolver: a heavier crack
    revolverShot(vol * 1.15, dist);
    if (ctx && vol > 0.01) tone(ctx.currentTime + Math.min(0.6, dist / 343), { f0: 140, f1: 50, peak: 0.25 * vol, decay: 0.2 });
  } else if (gun === 68) { // magician pistol: a pop and a shimmer
    revolverShot(vol * 0.9, dist);
    if (ctx && vol > 0.01) tone(ctx.currentTime + Math.min(0.6, dist / 343), { type: 'sine', f0: 1320, f1: 1980, peak: 0.05 * vol, attack: 0.01, decay: 0.4 });
  } else if (gun === 70) { // portable mortar: a deep, hollow thump
    blunderbussShot(vol * 0.7, dist);
    if (ctx && vol > 0.01) tone(ctx.currentTime + Math.min(0.6, dist / 343), { f0: 85, f1: 28, peak: 0.7 * vol, decay: 0.5 });
  }
  else if (gun === 92) { // the Magicpiercer: a sharp, ringing crack with a blue shimmer in it
    if (!ctx || vol < 0.01) return;
    const t = ctx.currentTime + Math.min(0.6, dist / 343), near = Math.max(0, 1 - dist / 60);
    noiseBurst(t, { type: 'highpass', freq: 1800 + near * 1800, peak: 0.32 * vol, attack: 0.001, decay: 0.045 });
    noiseBurst(t, { freq: 420, peak: 0.22 * vol, attack: 0.002, decay: 0.09, rate: 0.6 });
    tone(t, { type: 'triangle', f0: 2400 + Math.random() * 300, f1: 900, peak: 0.035 * vol, decay: 0.06 });
  }
  else if (gun === 25) { // brass pistol: a little bark
    blunderbussShot(vol * 0.4, dist);
    revolverShot(vol * 0.35, dist);
  } else musketShot(vol, dist);
}
// A fusil packed too tight: the breech blows back with a flat crack and a hiss of powder.
export function backfire(vol = 1, dist = 0) {
  if (!ctx || vol < 0.01) return;
  const t = ctx.currentTime + Math.min(0.6, dist / 343);
  noiseBurst(t, { type: 'bandpass', freq: 900, peak: 0.7 * vol, attack: 0.002, decay: 0.2 });
  tone(t, { f0: 160, f1: 50, peak: 0.4 * vol, decay: 0.22 });
  noiseBurst(t + 0.05, { type: 'highpass', freq: 2500, peak: 0.18 * vol, attack: 0.02, decay: 0.5 });
}
// The pour of powder down the fusil's barrel while R is held: a soft trickle (call every so often).
export function powderTrickle(vol = 1, k = 0) {
  if (!ctx || vol < 0.01) return;
  noiseBurst(ctx.currentTime, { type: 'highpass', freq: 3500 + k * 2500, peak: 0.05 * vol, attack: 0.01, decay: 0.08 });
}
// The gunsmith's till: coins changing hands.
export function coins(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) {
    const at = t + i * 0.07 + Math.random() * 0.03;
    tone(at, { type: 'triangle', f0: 3200 + Math.random() * 900, peak: 0.06 * vol, decay: 0.12 });
    tone(at, { type: 'sine', f0: 5200 + Math.random() * 700, peak: 0.025 * vol, decay: 0.2 });
  }
}
// The officer's charge: a bugle sounding the call.
export function bugle(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t0 = ctx.currentTime;
  // G4 C5 E5 G5 ... G5 E5 G5 (natural horn notes)
  const notes = [[392, 0, 0.12], [523, 0.13, 0.12], [659, 0.26, 0.12], [784, 0.39, 0.3], [659, 0.72, 0.12], [784, 0.85, 0.6]];
  for (const [f, at, len] of notes) {
    const t = t0 + at;
    const g = ctx.createGain();
    g.connect(master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.02);
    g.gain.setValueAtTime(0.16 * vol, t + len * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.06);
    for (const [type, mult, amp] of [['sawtooth', 1, 0.5], ['square', 2, 0.15]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f * mult * 0.97, t);
      o.frequency.linearRampToValueAtTime(f * mult, t + 0.03);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(lp).connect(og).connect(g);
      o.start(t);
      o.stop(t + len + 0.1);
    }
  }
}

// ============================================================== magic
// opening the spellbook: a rustle of pages
export function pageFlip(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) noiseBurst(t + i * 0.05, { type: 'bandpass', freq: 2600 + i * 500, q: 0.8, peak: 0.1 * vol, attack: 0.01, decay: 0.07 });
}
// inscribing a glyph: a glassy chime, one pitch per spell
const GLYPH_NOTES = [784, 523, 659, 440, 587, 494, 880];
export function glyph(id, slot = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const f = GLYPH_NOTES[id] * (1 + slot * 0.122);
  tone(t, { type: 'sine', f0: f, peak: 0.1, attack: 0.004, decay: 0.35 });
  tone(t, { type: 'triangle', f0: f * 2, peak: 0.035, attack: 0.002, decay: 0.18 });
}
// the incantation fails to take
export function fizzle(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'highpass', freq: 2500, peak: 0.12 * vol, attack: 0.01, decay: 0.35, sweepTo: 900 });
  tone(t, { type: 'triangle', f0: 420, f1: 140, peak: 0.06 * vol, decay: 0.3 });
}
// not enough mana: a dull, hollow knock
export function noMana() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(t, { type: 'sine', f0: 220, f1: 150, peak: 0.12, decay: 0.18 });
}
// the crystal's spark catching the powder: crackle, then a soft whoomp
export function ignite(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 5; i++) noiseBurst(t + i * 0.03, { type: 'bandpass', freq: 3500, q: 4, peak: 0.07 * vol, decay: 0.025 });
  noiseBurst(t + 0.16, { freq: 500, peak: 0.35 * vol, attack: 0.03, decay: 0.4, sweepTo: 1600 });
  tone(t + 0.16, { f0: 90, f1: 60, peak: 0.2 * vol, attack: 0.02, decay: 0.3 });
}
// flinging the fireball
export function fireThrow(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 400, sweepTo: 1800, q: 1.2, peak: 0.3 * vol, attack: 0.04, decay: 0.3 });
}
// the fireball bursting
export function fireBoom(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 900, peak: 0.45 * vol, attack: 0.004, decay: 0.35, sweepTo: 300 });
  tone(t, { f0: 120, f1: 45, peak: 0.3 * vol, decay: 0.3 });
  for (let i = 0; i < 4; i++) noiseBurst(t + 0.08 + i * 0.05, { type: 'bandpass', freq: 3000, q: 3, peak: 0.05 * vol, decay: 0.03 });
}

// ============================================================== powder, new spells, fire
// a spell readied for the next reload (tempo / hotshot): a rising shimmer
export function charm(kind = 'tempo', vol = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const base = kind === 'hotshot' || kind === 'grenade' ? 330 : kind === 'stick' || kind === 'rico' ? 196 : kind === 'float' || kind === 'floatgun' ? 523 : kind === 'stall' ? 294 : 440;
  for (let i = 0; i < 4; i++) tone(t + i * 0.06, { type: 'sine', f0: base * (1 + i * 0.25), peak: 0.07 * vol, attack: 0.005, decay: 0.3 });
  if (kind === 'hotshot') noiseBurst(t + 0.1, { freq: 600, peak: 0.18 * vol, attack: 0.03, decay: 0.35, sweepTo: 1800 });
  if (kind === 'stick') for (let i = 0; i < 3; i++) noiseBurst(t + 0.05 + i * 0.08, { type: 'bandpass', freq: 380 + i * 90, q: 6, peak: 0.12 * vol, attack: 0.01, decay: 0.09 });
}
// a tempo reload: a whirring blur of hands
export function whirr(vol = 1, len = 2) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < Math.round(len * 9); i++) noiseBurst(t + i / 9, { type: 'bandpass', freq: 900 + (i % 3) * 400, sweepTo: 2600, q: 1.5, peak: 0.09 * vol, attack: 0.02, decay: 0.07 });
}
// sticky hands slapping onto a wall
export function squelch(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 420, q: 5, peak: 0.22 * vol, attack: 0.005, decay: 0.1 });
  tone(t, { type: 'sine', f0: 160, f1: 90, peak: 0.1 * vol, decay: 0.12 });
}
// the float leap: a rush of air
export function leap(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 300, sweepTo: 2200, q: 0.9, peak: 0.35 * vol, attack: 0.05, decay: 0.6 });
  tone(t, { type: 'sine', f0: 330, f1: 880, peak: 0.08 * vol, attack: 0.02, decay: 0.5 });
}
export function land(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 260, peak: 0.4 * vol, decay: 0.2, rate: 0.6 });
  tone(t, { f0: 70, f1: 40, peak: 0.25 * vol, decay: 0.2 });
}
// catching fire, and the crackle of a body burning
export function catchFire(vol = 1, big = false) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: big ? 500 : 900, peak: (big ? 0.5 : 0.3) * vol, attack: 0.02, decay: big ? 0.7 : 0.35, sweepTo: 2000 });
  for (let i = 0; i < 6; i++) noiseBurst(t + 0.05 + i * 0.05, { type: 'bandpass', freq: 3200, q: 4, peak: 0.05 * vol, decay: 0.03 });
}
export function crackle(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) noiseBurst(t + Math.random() * 0.25, { type: 'bandpass', freq: 2200 + Math.random() * 2000, q: 4, peak: 0.06 * vol, decay: 0.03 });
  noiseBurst(t, { freq: 400, peak: 0.05 * vol, attack: 0.1, decay: 0.3 });
}
// hands slapping out a little fire
export function wipe(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) noiseBurst(t + i * 0.32, { type: 'bandpass', freq: 1500, sweepTo: 600, q: 1.2, peak: 0.16 * vol, attack: 0.02, decay: 0.12 });
}
// boots stamping on a burning comrade
export function stomp(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 250, peak: 0.35 * vol, decay: 0.14, rate: 0.7 });
  tone(t, { f0: 90, f1: 45, peak: 0.22 * vol, decay: 0.12 });
}
// palms to the earth: the trap catches with a low roar
export function trapSet(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 300, peak: 0.3 * vol, attack: 0.15, decay: 0.8, sweepTo: 900 });
  tone(t, { f0: 70, f1: 110, peak: 0.15 * vol, attack: 0.1, decay: 0.7 });
}
// the flask is empty
// ============================================================== the Naval map
// something going into the water: a body, a ball (a low gulp, then the spray)
export function splash(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'lowpass', freq: 900, peak: 0.22 * vol, attack: 0.01, decay: 0.45 });
  noiseBurst(t + 0.05, { type: 'bandpass', freq: 2600, peak: 0.08 * vol, attack: 0.02, decay: 0.6 });
  tone(t, { type: 'sine', f0: 260, f1: 90, peak: 0.12 * vol, attack: 0.005, decay: 0.25 });
}
// a stroke of the oars, or a swimmer's stroke
export function paddle(vol = 1) {
  if (!ctx || vol < 0.02) return;
  noiseBurst(ctx.currentTime, { type: 'bandpass', freq: 1200, peak: 0.05 * vol, attack: 0.04, decay: 0.3 });
}
// a drowning man: bubbles
export function bubbles(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) tone(t + i * 0.07, { type: 'sine', f0: 300 + Math.random() * 400, f1: 700 + Math.random() * 500, peak: 0.05 * vol, attack: 0.005, decay: 0.06 });
}
// tearing open a powder bag
export function tearBag(vol = 1) {
  if (!ctx || vol < 0.02) return;
  noiseBurst(ctx.currentTime, { type: 'highpass', freq: 2200, peak: 0.09 * vol, attack: 0.01, decay: 0.2 });
}

export function dryFlask() {
  if (!ctx) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'highpass', freq: 4000, peak: 0.05, attack: 0.01, decay: 0.15 });
  tone(t, { type: 'sine', f0: 180, f1: 120, peak: 0.1, decay: 0.16 });
}

// ============================================================== the newer spells
// a ricochet: the ball whines off the ground
export function ricochet(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const f = 2400 + Math.random() * 1400;
  tone(t, { type: 'sine', f0: f, f1: f * 0.45, peak: 0.07 * vol, attack: 0.003, decay: 0.35 });
  noiseBurst(t, { type: 'highpass', freq: 3000, peak: 0.12 * vol, attack: 0.001, decay: 0.05 });
}
// a stall round stopping dead in the air: a low, held hum
export function stallHang(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  tone(t + 0.03, { type: 'sine', f0: 620, f1: 300, peak: 0.08 * vol, attack: 0.01, decay: 0.5 });
  tone(t + 0.03, { type: 'triangle', f0: 1240, f1: 600, peak: 0.03 * vol, attack: 0.01, decay: 0.4 });
}
// the stall rounds let go: a rising rush, then the crack of their flight
export function stallRelease(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 500, sweepTo: 4000, q: 1, peak: 0.3 * vol, attack: 0.02, decay: 0.25 });
  tone(t, { type: 'sine', f0: 300, f1: 1400, peak: 0.08 * vol, attack: 0.01, decay: 0.2 });
  noiseBurst(t + 0.08, { type: 'highpass', freq: 2200, peak: 0.35 * vol, attack: 0.001, decay: 0.12 });
}
// a grenade's fuse catching and sputtering
export function fuse(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'highpass', freq: 2500, peak: 0.16 * vol, attack: 0.01, decay: 0.5 });
  for (let i = 0; i < 6; i++) noiseBurst(t + 0.05 + i * 0.07, { type: 'bandpass', freq: 3600, q: 4, peak: 0.06 * vol, decay: 0.03 });
}
// the fire grenade going off: a heavy boom with a roar of flame after it
export function grenadeBoom(vol = 1, dist = 0) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const near = Math.max(0, 1 - dist / 60);
  noiseBurst(t, { freq: 600 + near * 2400, peak: 1.0 * vol, attack: 0.002, decay: 0.4 + (1 - near) * 0.3 });
  noiseBurst(t, { freq: 140, peak: 0.9 * vol, attack: 0.005, decay: 1.6, rate: 0.3 });
  tone(t, { f0: 70, f1: 24, peak: 0.85 * vol * (0.4 + near), decay: 0.7 });
  noiseBurst(t + 0.15, { freq: 900, sweepTo: 300, peak: 0.25 * vol, attack: 0.05, decay: 1.1 });
  for (let i = 0; i < 8; i++) noiseBurst(t + 0.2 + i * 0.06, { type: 'bandpass', freq: 2800 + Math.random() * 1500, q: 4, peak: 0.05 * vol, decay: 0.03 });
}

// ============================================================== the newer classes
// one breathy note of the fife: a pure tone with a little overblown edge and a puff of breath
export function fifeNote(freq, vol = 1, len = 0.2) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09 * vol, t + 0.025);
  g.gain.setValueAtTime(0.08 * vol, t + len * 0.75);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.05);
  for (const [type, mult, amp] of [['sine', 1, 1], ['triangle', 2, 0.18], ['sine', 3, 0.06]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq * mult, t);
    // a touch of vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const lg = ctx.createGain();
    lg.gain.value = freq * mult * 0.006;
    lfo.connect(lg).connect(o.frequency);
    const og = ctx.createGain();
    og.gain.value = amp;
    o.connect(og).connect(g);
    o.start(t);
    lfo.start(t);
    o.stop(t + len + 0.1);
    lfo.stop(t + len + 0.1);
  }
  noiseBurst(t, { type: 'bandpass', freq: freq * 2, q: 2, peak: 0.02 * vol, attack: 0.01, decay: 0.06 });
}
// one stroke of a side drum: the crack of the stick on the head and the rattle of the snares (accent: a harder one);
// delay: seconds from now
export function drumHit(vol = 1, accent = false, delay = 0) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime + delay;
  const a = accent ? 1.35 : 1;
  noiseBurst(t, { type: 'bandpass', freq: 1800, q: 0.8, peak: 0.22 * vol * a, attack: 0.001, decay: 0.12 });
  noiseBurst(t, { type: 'highpass', freq: 4500, peak: 0.08 * vol * a, attack: 0.002, decay: 0.16 });
  tone(t, { f0: 210, f1: 140, peak: 0.16 * vol * a, attack: 0.001, decay: 0.1 });
}
// one note of a brass instrument (a French horn's mellow round tone, or with `bright` a bugle's brassy one)
export function hornNote(freq, vol = 1, len = 0.2, bright = false) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime((bright ? 0.12 : 0.13) * vol, t + 0.035);
  g.gain.setValueAtTime(0.11 * vol, t + len * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.08);
  for (const [type, mult, amp] of bright ? [['sawtooth', 1, 0.45], ['square', 2, 0.12]] : [['triangle', 1, 0.9], ['sawtooth', 1, 0.18], ['sine', 2, 0.15]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq * mult * 0.98, t);
    o.frequency.linearRampToValueAtTime(freq * mult, t + 0.04);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = bright ? 2600 : 1100;
    const og = ctx.createGain();
    og.gain.value = amp;
    o.connect(lp).connect(og).connect(g);
    o.start(t);
    o.stop(t + len + 0.12);
  }
}
// the hammer driving a nail: a sharp knock and a ring of iron
export function hammerKnock(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 1400 + Math.random() * 400, q: 3, peak: 0.32 * vol, attack: 0.001, decay: 0.06 });
  tone(t, { type: 'triangle', f0: 260 + Math.random() * 40, f1: 180, peak: 0.16 * vol, decay: 0.09 });
  tone(t, { type: 'sine', f0: 2900 + Math.random() * 300, peak: 0.04 * vol, decay: 0.12 });
}
// a ball, blade or blast biting into timber
export function woodHit(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 700 + Math.random() * 300, q: 2, peak: 0.3 * vol, attack: 0.002, decay: 0.09 });
  tone(t, { type: 'sine', f0: 140, f1: 90, peak: 0.14 * vol, decay: 0.1 });
}
// a structure coming apart: splintering, then the timbers falling
export function structCollapse(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 6; i++) noiseBurst(t + i * 0.06 + Math.random() * 0.03, { type: 'bandpass', freq: 500 + Math.random() * 900, q: 1.5, peak: 0.28 * vol, attack: 0.003, decay: 0.12 });
  tone(t + 0.1, { f0: 90, f1: 50, peak: 0.25 * vol, decay: 0.4 });
}
// the heavy whoosh of an axe
export function axeSwish(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t + 0.12, { type: 'bandpass', freq: 350, sweepTo: 900, q: 1.3, peak: 0.3 * vol, attack: 0.06, decay: 0.22 });
}
// Mend: a warm chord rising, like a breath let out
export function mendChime(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => {
    tone(t + i * 0.07, { type: 'sine', f0: f, peak: 0.07 * vol, attack: 0.02, decay: 0.7 });
    tone(t + i * 0.07, { type: 'triangle', f0: f * 2, peak: 0.015 * vol, attack: 0.02, decay: 0.4 });
  });
  noiseBurst(t, { type: 'highpass', freq: 3000, peak: 0.05 * vol, attack: 0.1, decay: 0.5 });
}

// ============================================================== the field guns
// a cannon going off: a deep, chest-thumping boom that rolls round the hills (it carries a long way)
export function cannonBoom(vol = 1, dist = 0) {
  if (!ctx || vol < 0.01) return;
  const t = ctx.currentTime + Math.min(1.2, dist / 343);
  const near = Math.max(0, 1 - dist / 90);
  noiseBurst(t, { freq: 400 + near * 2600, peak: 1.0 * vol, attack: 0.002, decay: 0.35 + (1 - near) * 0.4 });
  noiseBurst(t, { freq: 110, peak: 1.0 * vol, attack: 0.004, decay: 2.2, rate: 0.25 });
  tone(t, { f0: 62, f1: 22, peak: 0.95 * vol * (0.45 + near), decay: 0.9 });
  tone(t, { f0: 38, f1: 18, peak: 0.6 * vol, attack: 0.01, decay: 1.4 });
  // the echo off the far ridge
  noiseBurst(t + 0.6, { freq: 160, peak: 0.22 * vol, attack: 0.08, decay: 2.0, rate: 0.3 });
  noiseBurst(t + 1.3, { freq: 120, peak: 0.12 * vol, attack: 0.1, decay: 1.8, rate: 0.3 });
}
// the ball tearing past overhead, or skipping off the earth
export function ballWhoosh(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'bandpass', freq: 1400, sweepTo: 300, q: 1.2, peak: 0.4 * vol, attack: 0.04, decay: 0.45 });
}
export function ballThud(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 300, peak: 0.7 * vol, attack: 0.002, decay: 0.35, rate: 0.5 });
  tone(t, { f0: 80, f1: 35, peak: 0.5 * vol, decay: 0.3 });
  for (let i = 0; i < 5; i++) noiseBurst(t + 0.05 + i * 0.05, { type: 'bandpass', freq: 900 + Math.random() * 900, q: 2, peak: 0.07 * vol, decay: 0.05 });
}
// the sponge scouring the bore (one stroke), and the rammer driving the shot home (one blow)
export function swabStroke(vol = 1, ram = false) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  if (ram) {
    tone(t, { f0: 120, f1: 70, peak: 0.3 * vol, decay: 0.12 });
    noiseBurst(t, { type: 'bandpass', freq: 500, q: 2, peak: 0.2 * vol, decay: 0.08 });
  } else noiseBurst(t, { type: 'bandpass', freq: 1800, sweepTo: 900, q: 1.5, peak: 0.16 * vol, attack: 0.05, decay: 0.2 });
}
// a round shot dropped into the muzzle: an iron clunk rolling down the bore
export function ballLoad(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  tone(t, { type: 'triangle', f0: 420, f1: 300, peak: 0.18 * vol, decay: 0.12 });
  noiseBurst(t + 0.05, { type: 'bandpass', freq: 600, sweepTo: 200, q: 3, peak: 0.15 * vol, attack: 0.02, decay: 0.5 });
  tone(t + 0.5, { f0: 140, f1: 90, peak: 0.22 * vol, decay: 0.15 });
}
// Float + Ignis: a deep, rising rumble as the red cloud boils up
export function cannonLift(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 200, sweepTo: 900, peak: 0.35 * vol, attack: 0.2, decay: 1.0, rate: 0.5 });
  tone(t, { f0: 70, f1: 140, peak: 0.25 * vol, attack: 0.15, decay: 1.0 });
}

// ============================================================== the newer spells
// Lightning gathering in the hand: a buzzing crackle
export function zapCharge(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 7; i++) noiseBurst(t + i * 0.045 + Math.random() * 0.02, { type: 'highpass', freq: 2500 + Math.random() * 2500, peak: 0.16 * vol, attack: 0.002, decay: 0.03 });
  tone(t, { type: 'sawtooth', f0: 110, f1: 220, peak: 0.05 * vol, attack: 0.02, decay: 0.35 });
}
// the bolt let loose: a sharp crack and a roll of thunder (heard later the further off it is)
export function zap(vol = 1, dist = 0) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime + Math.min(0.4, dist / 343);
  noiseBurst(t, { type: 'highpass', freq: 1800, peak: 0.55 * vol, attack: 0.001, decay: 0.09 });
  noiseBurst(t + 0.02, { freq: 3000, sweepTo: 400, peak: 0.35 * vol, attack: 0.002, decay: 0.25 });
  tone(t, { type: 'square', f0: 1600, f1: 200, peak: 0.06 * vol, decay: 0.12 });
  noiseBurst(t + 0.12, { freq: 180, peak: 0.3 * vol, attack: 0.08, decay: 1.2, rate: 0.4 });
}
// Anger: a rush of flame and a low growl
export function rage(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 400, sweepTo: 2200, peak: 0.4 * vol, attack: 0.05, decay: 0.55 });
  tone(t, { type: 'sawtooth', f0: 70, f1: 48, peak: 0.14 * vol, attack: 0.06, decay: 0.7 });
  tone(t + 0.05, { type: 'sawtooth', f0: 104, f1: 72, peak: 0.08 * vol, attack: 0.06, decay: 0.6 });
}
// bandages unrolled: a soft rustle of cloth, and a chime of green light
export function bandage(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) noiseBurst(t + i * 0.07, { type: 'bandpass', freq: 1400 + i * 200, q: 1.2, peak: 0.1 * vol, attack: 0.02, decay: 0.08 });
  tone(t + 0.1, { type: 'sine', f0: 784, peak: 0.04 * vol, attack: 0.02, decay: 0.5 });
}
// a beat of the wings
export function wingFlap(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { freq: 500, sweepTo: 180, peak: 0.28 * vol, attack: 0.03, decay: 0.22 });
}
// drinking a tonic: a couple of gulps and a bright shimmer
export function gulp(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) tone(t + 0.15 + i * 0.22, { type: 'sine', f0: 260, f1: 150, peak: 0.14 * vol, attack: 0.01, decay: 0.12 });
  [659, 880, 1175].forEach((f, i) => tone(t + 0.85 + i * 0.06, { type: 'sine', f0: f, peak: 0.05 * vol, attack: 0.02, decay: 0.5 }));
}

// ---- battlefield music: a random track from the list while on the field, faded out elsewhere.
// To add songs, drop the .mp3 in client/music/ and add its file name here.
const MUSIC_TRACKS = [
  'hall-of-the-mountain-king.mp3',
  'new-world-allegro-con-fuoco.mp3',
  '1812-overture.mp3',
  'egmont-overture.mp3',
  'vivaldi-winter.mp3',
  'vivaldi-summer.mp3',
  'night-on-bald-mountain.mp3',
  'ride-of-the-valkyries.mp3',
];
const MUSIC_VOL = 0.35;
let music = null;      // the <audio> element
let musicWanted = false;
let musicFade = null;
let lastTrack = -1;

function pickTrack() {
  let i = Math.floor(Math.random() * MUSIC_TRACKS.length);
  if (MUSIC_TRACKS.length > 1 && i === lastTrack) i = (i + 1) % MUSIC_TRACKS.length;
  lastTrack = i;
  return 'music/' + MUSIC_TRACKS[i];
}

function fadeMusic(to, done) {
  clearInterval(musicFade);
  musicFade = setInterval(() => {
    const v = music.volume + Math.sign(to - music.volume) * 0.02;
    if (Math.abs(to - music.volume) <= 0.02) {
      music.volume = to;
      clearInterval(musicFade);
      if (done) done();
    } else music.volume = Math.max(0, Math.min(1, v));
  }, 50);
}

function applyMusic() {
  if (!ctx || !MUSIC_TRACKS.length) return; // wait for the first click (browsers block autoplay)
  if (musicWanted) {
    if (!music) {
      music = new Audio(pickTrack());
      music.volume = 0;
      // when a song ends, pick another at random
      music.addEventListener('ended', () => { music.src = pickTrack(); if (musicWanted) music.play().catch(() => {}); });
    }
    if (music.paused) music.play().catch(() => {});
    fadeMusic(MUSIC_VOL);
  } else if (music && !music.paused) {
    fadeMusic(0, () => { if (!musicWanted) music.pause(); });
  }
}

export function setMusic(on) {
  if (on === musicWanted) return;
  musicWanted = on;
  applyMusic();
}

// The Magicpiercer's barrels winding up: a whine (and a rattle of the cluster) that climbs over `spin` s from `from`
// (0..1, the speed they already had) and then holds at the top until stopped; stop(dur) lets them run down over `dur`
// s. Gives up by itself after `max` s (a gunner who vanished mid-burst).
export function gatlingSpin(vol = 1, from = 0, spin = 2.7, max = 25) {
  if (!ctx || vol < 0.02) return { stop() {} };
  const t = ctx.currentTime, up = Math.max(0.2, spin * (1 - from));
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.linearRampToValueAtTime(0.12 * vol, t + 0.25);
  out.gain.linearRampToValueAtTime(0.2 * vol, t + up);
  out.connect(master);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.exponentialRampToValueAtTime(5200, t + up);
  lp.connect(out);
  const oscs = [];
  for (const [type, f0, f1, g0] of [['sawtooth', 55, 620, 0.5], ['sine', 110, 1240, 0.35], ['square', 18, 64, 0.18]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0 + (f1 - f0) * from, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + up);
    const g = ctx.createGain();
    g.gain.value = g0;
    o.connect(g).connect(lp);
    o.start(t);
    oscs.push(o);
  }
  // the hum of the runes, rising with the barrels
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 6;
  bp.frequency.setValueAtTime(300, t);
  bp.frequency.exponentialRampToValueAtTime(2600, t + up);
  const ng = ctx.createGain();
  ng.gain.value = 0.25;
  s.connect(bp).connect(ng).connect(lp);
  s.start(t, Math.random());
  let done = false;
  const stop = (dur = 1.6) => {
    if (done || !ctx) return;
    done = true;
    const n = ctx.currentTime, d = Math.max(0.05, dur);
    out.gain.cancelScheduledValues(n);
    out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), n);
    out.gain.exponentialRampToValueAtTime(0.0001, n + d);
    for (const o of oscs) {
      o.frequency.cancelScheduledValues(n);
      o.frequency.setValueAtTime(Math.max(1, o.frequency.value), n);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, o.frequency.value * 0.12), n + d);
      o.stop(n + d + 0.05);
    }
    bp.frequency.cancelScheduledValues(n);
    bp.frequency.setValueAtTime(Math.max(50, bp.frequency.value), n);
    bp.frequency.exponentialRampToValueAtTime(200, n + d);
    s.stop(n + d + 0.05);
  };
  setTimeout(() => stop(1), max * 1000);
  return { stop };
}

// the crossbow: the steel prod's twang and the thump of the string against the stop
export function crossbowShot(vol = 1, dist = 0) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime + Math.min(0.6, dist / 343);
  const v = vol * Math.max(0.05, 1 - dist / 120);
  tone(t, { type: 'triangle', f0: 210, f1: 120, peak: 0.22 * v, attack: 0.001, decay: 0.22 });
  tone(t, { type: 'sawtooth', f0: 420, f1: 260, peak: 0.05 * v, attack: 0.001, decay: 0.12 });
  noiseBurst(t, { type: 'bandpass', freq: 1400, q: 1.2, peak: 0.22 * v, attack: 0.001, decay: 0.06 });
  noiseBurst(t + 0.01, { type: 'lowpass', freq: 380, peak: 0.25 * v, attack: 0.002, decay: 0.09 });
}
// a bolt striking home in wood or earth
export function boltThud(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'lowpass', freq: 700, peak: 0.3 * vol, attack: 0.001, decay: 0.07 });
  tone(t, { type: 'triangle', f0: 320, f1: 180, peak: 0.08 * vol, attack: 0.001, decay: 0.1 });
}
// the breech revolver overheating: a hiss and a sizzle
export function sizzle(vol = 1) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  noiseBurst(t, { type: 'highpass', freq: 4200, peak: 0.25 * vol, attack: 0.02, decay: 0.9 });
  noiseBurst(t + 0.05, { type: 'bandpass', freq: 1800, q: 2, peak: 0.1 * vol, attack: 0.05, decay: 0.6 });
}
