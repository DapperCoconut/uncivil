// Icons for the inventory squares at the bottom of the screen: each item painted on a little canvas.
// paintItem(canvas, kind): kind is a gun's key ('musket', 'rifle', 'revolver'...), or 'sabre', 'axe', 'hammer',
// 'fife', 'book', 'grimoire', 'swab' (a common swab), 'swabF' (an artilleryman's), 'shot' (a round shot), 'canister', or ''.

import { paintNewKit } from './newicons.js';

const WOOD = '#7a4a22', WOOD_D = '#4e2d12', IRON = '#5b5e66', IRON_D = '#2d2f35', STEEL = '#cfd6de', BRASS = '#d8ad4a', BRASS_D = '#8a6420';

function grad(x, x0, y0, x1, y1, stops) {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function rr(x, l, t, w, h, r) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}
// draw along a diagonal: from bottom-left (x = -1) to top-right (x = +1) in a 2-unit space
function diag(x, S, fn, ang = -Math.PI / 4) {
  x.save();
  x.translate(S / 2, S / 2);
  x.rotate(ang);
  x.scale(S / 2.4, S / 2.4);
  fn(x);
  x.restore();
}
function longGun(x, k) {
  const short = k === 'carbine', bell = k === 'blunderbuss', rifle = k === 'rifle', mq = k === 'mousqueton', fusil = k === 'fusil', dop = k === 'doppel';
  // the doppel's shorter bottom barrel, under the top one
  if (dop) { x.fillStyle = IRON_D; x.fillRect(-0.4, -0.035, 1.15, 0.035); x.fillStyle = BRASS; x.fillRect(-0.45, -0.08, 0.08, 0.08); }
  const L = short ? 0.75 : bell ? 0.7 : mq ? 0.8 : 1;
  // stock
  x.fillStyle = grad(x, 0, -0.1, 0, 0.12, [[0, '#9a6232'], [1, WOOD_D]]);
  x.beginPath();
  x.moveTo(-1.05, -0.02); x.lineTo(-0.55, -0.06); x.lineTo(-0.35, -0.035); x.lineTo(0.55 * L, -0.035); x.lineTo(0.55 * L, 0.04);
  x.lineTo(-0.38, 0.05); x.lineTo(-0.62, 0.17); x.lineTo(-1.05, 0.2); x.closePath(); x.fill();
  // barrel
  x.fillStyle = grad(x, 0, -0.08, 0, 0, [[0, rifle ? '#4a4f5a' : fusil ? '#8a6a50' : '#9aa0a8'], [1, fusil ? '#3a2a1e' : IRON_D]]);
  x.fillRect(-0.4, fusil ? -0.07 : mq ? -0.082 : -0.075, (bell ? 0.95 : 1.4) * L, fusil ? 0.035 : mq ? 0.055 : 0.045);
  if (mq) {
    // the musketoon's flared muzzle
    const e = -0.4 + 1.4 * L;
    x.beginPath(); x.moveTo(e - 0.08, -0.082); x.lineTo(e + 0.02, -0.11); x.lineTo(e + 0.02, -0.0); x.lineTo(e - 0.08, -0.027); x.closePath();
    x.fillStyle = IRON; x.fill();
  }
  if (bell) {
    x.beginPath(); x.moveTo(0.27, -0.075); x.lineTo(0.42, -0.13); x.lineTo(0.42, 0.03); x.lineTo(0.27, -0.03); x.closePath();
    x.fillStyle = BRASS; x.fill();
  }
  // bands and lock
  x.fillStyle = BRASS;
  if (fusil) for (const b of [-0.05, 0.3, 0.65]) x.fillRect(b, -0.08, 0.03, 0.12);
  else if (!bell) for (const b of [0.05, 0.45 * L]) x.fillRect(b, -0.085, 0.04, 0.13);
  x.fillStyle = IRON;
  x.fillRect(-0.42, -0.06, 0.14, 0.08);
  if (rifle) { x.fillStyle = '#222'; x.fillRect(-0.3, -0.13, 0.5, 0.04); }
}
// a long gun with its bayonet fixed: the gun drawn a little smaller, the blade past the muzzle
function fixedGun(x, k) {
  const base = k === 'riflebayo' ? 'rifle' : k === 'plugbayo' ? 'doppel' : 'musket';
  x.save();
  x.translate(-0.22, 0.02);
  x.scale(0.8, 0.8);
  longGun(x, base);
  x.fillStyle = grad(x, 0, -0.1, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
  x.beginPath();
  if (k === 'riflebayo') {
    // the sword bayonet's yataghan blade, its brass hilt along the barrel
    x.fillStyle = BRASS; x.fillRect(0.8, -0.11, 0.2, 0.07);
    x.fillStyle = grad(x, 0, -0.1, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
    x.beginPath();
    x.moveTo(1.0, -0.1); x.quadraticCurveTo(1.35, -0.13, 1.62, -0.05); x.quadraticCurveTo(1.35, -0.05, 1.0, -0.04);
  } else if (k === 'plugbayo') {
    // the plug bayonet's dagger in the bottom barrel
    x.fillStyle = '#3e2410'; x.fillRect(0.75, -0.035, 0.12, 0.04);
    x.fillStyle = BRASS; x.fillRect(0.86, -0.07, 0.03, 0.1);
    x.fillStyle = grad(x, 0, -0.1, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
    x.beginPath();
    x.moveTo(0.89, -0.045); x.lineTo(1.3, -0.03); x.lineTo(1.4, -0.015); x.lineTo(1.3, 0.0); x.lineTo(0.89, 0.01);
  } else {
    // the socket bayonet's spike
    x.fillStyle = IRON; x.fillRect(0.95, -0.09, 0.08, 0.06);
    x.fillStyle = grad(x, 0, -0.1, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
    x.beginPath();
    x.moveTo(1.02, -0.1); x.lineTo(1.55, -0.07); x.lineTo(1.02, -0.05);
  }
  x.closePath(); x.fill();
  x.restore();
}
// the sword bayonet on its own: a brass hilt with a muzzle ring, a recurved blade
function swordBayonet(x) {
  x.fillStyle = grad(x, 0, -0.1, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
  x.beginPath();
  x.moveTo(-0.3, -0.06); x.quadraticCurveTo(0.4, -0.1, 0.95, 0.02); x.quadraticCurveTo(0.4, 0.0, -0.3, 0.05); x.closePath(); x.fill();
  x.fillStyle = BRASS;
  x.fillRect(-0.36, -0.16, 0.06, 0.32);
  x.strokeStyle = '#5b5e66'; x.lineWidth = 0.035; x.beginPath(); x.arc(-0.33, -0.2, 0.06, 0, Math.PI * 2); x.stroke();
  x.fillStyle = BRASS; x.fillRect(-0.82, -0.055, 0.46, 0.11);
  x.fillStyle = BRASS_D; for (let i = 0; i < 5; i++) x.fillRect(-0.78 + i * 0.08, -0.055, 0.02, 0.11);
  x.fillStyle = BRASS; x.beginPath(); x.arc(-0.84, 0, 0.065, 0, Math.PI * 2); x.fill();
}
function pistol(x, k) {
  x.save();
  x.translate(0.15, 0);
  // barrel(s)
  x.fillStyle = grad(x, 0, -0.2, 0, 0, [[0, '#a4aab3'], [1, IRON_D]]);
  if (k === 'double') { x.fillRect(-0.3, -0.24, 0.95, 0.09); x.fillRect(-0.3, -0.14, 0.95, 0.09); }
  else if (k === 'horsepistol') {
    x.fillRect(-0.3, -0.25, 1.25, 0.085); x.fillRect(-0.3, -0.155, 1.25, 0.085);
    x.fillStyle = BRASS; x.fillRect(0.85, -0.26, 0.07, 0.2); x.fillRect(0.35, -0.26, 0.05, 0.2);
  } else if (k === 'brass') {
    x.fillStyle = grad(x, 0, -0.2, 0, 0, [[0, '#ffe08a'], [1, BRASS_D]]);
    x.fillRect(-0.3, -0.19, 0.6, 0.09);
    x.beginPath(); x.moveTo(0.28, -0.19); x.lineTo(0.4, -0.24); x.lineTo(0.4, -0.05); x.lineTo(0.28, -0.1); x.closePath(); x.fill();
  } else x.fillRect(-0.3, -0.2, k === 'navy' ? 0.75 : 0.9, 0.1);
  if (k === 'navy') { x.fillStyle = BRASS; x.beginPath(); x.moveTo(0.42, -0.2); x.lineTo(0.55, -0.26); x.lineTo(0.55, -0.04); x.lineTo(0.42, -0.1); x.closePath(); x.fill(); }
  if (k === 'revolver' || k === 'breechrev') { x.fillStyle = IRON; rr(x, -0.35, -0.24, 0.32, 0.2, 0.06); x.fill(); x.fillStyle = IRON_D; for (const yy of [-0.2, -0.13]) x.fillRect(-0.33, yy, 0.28, 0.02); }
  // the breech revolver: a top strap and a brass latch, the shroud glowing with heat
  if (k === 'breechrev') {
    x.fillStyle = IRON_D; x.fillRect(-0.36, -0.27, 0.42, 0.04);
    x.fillStyle = BRASS; x.fillRect(-0.06, -0.29, 0.07, 0.06);
    x.fillStyle = grad(x, 0.1, 0, 0.6, 0, [[0, 'rgba(255,90,30,0)'], [1, 'rgba(255,90,30,0.85)']]); x.fillRect(0.1, -0.2, 0.5, 0.1);
  }
  // frame, trigger guard and grip
  x.fillStyle = BRASS; x.fillRect(-0.45, -0.12, 0.3, 0.1);
  x.strokeStyle = BRASS; x.lineWidth = 0.035; x.beginPath(); x.arc(-0.27, 0, 0.08, 0, Math.PI); x.stroke();
  x.fillStyle = grad(x, -0.6, 0, -0.3, 0, [[0, WOOD_D], [1, '#9a6232']]);
  x.beginPath(); x.moveTo(-0.45, -0.04); x.lineTo(-0.32, -0.02); x.lineTo(-0.48, 0.42); x.lineTo(-0.72, 0.38); x.closePath(); x.fill();
  x.restore();
}
function sabre(x) {
  // the curved blade
  x.fillStyle = grad(x, 0, -0.1, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
  x.beginPath();
  x.moveTo(-0.45, -0.03); x.quadraticCurveTo(0.35, -0.04, 1.05, -0.32); x.quadraticCurveTo(0.4, 0.04, -0.45, 0.05); x.closePath(); x.fill();
  // guard, grip and pommel
  x.fillStyle = BRASS;
  x.fillRect(-0.52, -0.14, 0.07, 0.28);
  x.strokeStyle = BRASS; x.lineWidth = 0.04; x.beginPath(); x.moveTo(-0.5, 0.12); x.quadraticCurveTo(-0.8, 0.22, -0.98, 0.06); x.stroke();
  x.fillStyle = '#2a1a10'; x.fillRect(-0.95, -0.05, 0.43, 0.1);
  x.strokeStyle = BRASS_D; x.lineWidth = 0.015;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(-0.92 + i * 0.065, -0.05); x.lineTo(-0.89 + i * 0.065, 0.05); x.stroke(); }
  x.fillStyle = BRASS; x.beginPath(); x.arc(-0.98, 0, 0.06, 0, Math.PI * 2); x.fill();
}
function axe(x) {
  x.fillStyle = grad(x, 0, -0.05, 0, 0.05, [[0, '#c49a62'], [1, '#7a5634']]);
  rr(x, -1.0, -0.05, 1.75, 0.1, 0.04); x.fill();
  x.fillStyle = grad(x, 0.45, -0.4, 0.8, 0, [[0, '#7a7e88'], [1, IRON_D]]);
  x.beginPath(); x.moveTo(0.5, -0.09); x.lineTo(0.75, -0.09); x.quadraticCurveTo(0.95, -0.25, 0.92, -0.5); x.lineTo(0.62, -0.4); x.lineTo(0.55, -0.09); x.closePath(); x.fill();
  x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.92, -0.5); x.quadraticCurveTo(0.95, -0.25, 0.75, -0.09); x.lineTo(0.8, -0.1); x.quadraticCurveTo(1.0, -0.27, 0.97, -0.52); x.closePath(); x.fill();
  x.fillStyle = IRON; x.fillRect(0.5, -0.1, 0.25, 0.2);
}
function handAxe(x) {
  x.fillStyle = grad(x, 0, -0.05, 0, 0.05, [[0, '#b07a48'], [1, '#6a4422']]);
  rr(x, -0.85, -0.045, 1.35, 0.09, 0.04); x.fill();
  x.fillStyle = '#3a2414'; x.fillRect(-0.85, -0.05, 0.35, 0.1);
  x.fillStyle = grad(x, 0.3, -0.4, 0.6, 0, [[0, '#7a7e88'], [1, IRON_D]]);
  x.beginPath(); x.moveTo(0.3, -0.07); x.lineTo(0.48, -0.07); x.quadraticCurveTo(0.62, -0.2, 0.6, -0.4); x.lineTo(0.4, -0.32); x.lineTo(0.34, -0.07); x.closePath(); x.fill();
  x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.6, -0.4); x.quadraticCurveTo(0.62, -0.2, 0.48, -0.07); x.lineTo(0.52, -0.08); x.quadraticCurveTo(0.67, -0.22, 0.64, -0.42); x.closePath(); x.fill();
  x.fillStyle = IRON; x.fillRect(0.3, -0.08, 0.2, 0.16);
}
// ---- the newer blades
function pole(x, from, to, w, c0, c1) {
  x.fillStyle = grad(x, 0, -w, 0, w, [[0, c0], [1, c1]]);
  rr(x, from, -w / 2, to - from, w, w / 2); x.fill();
}
function pike(x, boarding) {
  pole(x, -1.12, boarding ? 0.62 : 0.72, 0.07, boarding ? '#8a5e36' : '#c49a62', boarding ? '#4a2e16' : '#7a5634');
  if (boarding) {
    x.fillStyle = BRASS; x.fillRect(-1.12, -0.045, 0.07, 0.09);
    x.fillStyle = IRON; x.fillRect(0.55, -0.05, 0.14, 0.1);
    // the hook and the spike
    x.beginPath(); x.moveTo(0.62, 0.04); x.quadraticCurveTo(0.7, 0.2, 0.58, 0.24); x.lineTo(0.6, 0.17); x.quadraticCurveTo(0.64, 0.12, 0.6, 0.05); x.closePath(); x.fill();
    x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.69, -0.025); x.lineTo(1.12, 0); x.lineTo(0.69, 0.025); x.closePath(); x.fill();
  } else {
    x.fillStyle = IRON; x.fillRect(0.5, -0.045, 0.26, 0.09); x.fillRect(-1.14, -0.05, 0.08, 0.1);
    x.fillStyle = grad(x, 0, -0.1, 0, 0.1, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
    x.beginPath(); x.moveTo(0.74, 0); x.quadraticCurveTo(0.86, -0.12, 1.14, 0); x.quadraticCurveTo(0.86, 0.12, 0.74, 0); x.closePath(); x.fill();
  }
}
function pickaxe(x) {
  pole(x, -1.0, 0.62, 0.1, '#c49a62', '#7a5634');
  x.fillStyle = grad(x, 0, -0.6, 0, 0.5, [[0, '#8a8e98'], [1, IRON_D]]);
  // the pick curving up to its point, the chisel end down
  x.beginPath(); x.moveTo(0.5, -0.08); x.quadraticCurveTo(0.7, -0.4, 0.62, -0.72); x.lineTo(0.7, -0.4); x.lineTo(0.68, -0.08); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(0.5, 0.08); x.lineTo(0.48, 0.52); x.lineTo(0.68, 0.52); x.lineTo(0.68, 0.08); x.closePath(); x.fill();
  x.fillStyle = IRON; x.fillRect(0.48, -0.1, 0.22, 0.2);
  x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.62, -0.72); x.lineTo(0.66, -0.55); x.lineTo(0.6, -0.56); x.closePath(); x.fill();
}
function spade(x) {
  pole(x, -0.95, 0.4, 0.09, '#d0aa72', '#8a6a40');
  x.strokeStyle = '#8a6a40'; x.lineWidth = 0.06;
  x.beginPath(); x.moveTo(-0.95, -0.16); x.lineTo(-1.1, -0.16); x.lineTo(-1.1, 0.16); x.lineTo(-0.95, 0.16); x.stroke();
  x.fillStyle = IRON; x.fillRect(0.34, -0.07, 0.14, 0.14);
  x.fillStyle = grad(x, 0.4, -0.3, 1.0, 0.3, [[0, '#9aa0a8'], [1, IRON_D]]);
  x.beginPath(); x.moveTo(0.46, -0.24); x.lineTo(0.98, -0.24); x.quadraticCurveTo(1.14, 0, 0.98, 0.24); x.lineTo(0.46, 0.24); x.closePath(); x.fill();
  x.strokeStyle = STEEL; x.lineWidth = 0.03;
  x.beginPath(); x.moveTo(0.98, -0.24); x.quadraticCurveTo(1.14, 0, 0.98, 0.24); x.stroke();
}
function heavySabre(x) {
  x.fillStyle = grad(x, 0, -0.12, 0, 0.06, [[0, '#ffffff'], [0.5, STEEL], [1, '#6e7782']]);
  x.beginPath();
  x.moveTo(-0.45, -0.05); x.quadraticCurveTo(0.4, -0.06, 1.12, -0.2); x.quadraticCurveTo(0.45, 0.07, -0.45, 0.07); x.closePath(); x.fill();
  x.fillStyle = '#8a8e96';
  x.fillRect(-0.53, -0.16, 0.08, 0.32);
  x.strokeStyle = '#8a8e96'; x.lineWidth = 0.035;
  for (const k of [0.16, 0.24, 0.3]) { x.beginPath(); x.moveTo(-0.5, k); x.quadraticCurveTo(-0.8, k + 0.1, -0.98, 0.06); x.stroke(); }
  x.fillStyle = '#2a1a10'; x.fillRect(-0.95, -0.055, 0.42, 0.11);
  x.fillStyle = '#8a8e96'; x.beginPath(); x.arc(-0.98, 0, 0.07, 0, Math.PI * 2); x.fill();
}
function boardAxe(x) {
  pole(x, -0.9, 0.5, 0.09, '#9a6a40', '#5a3a1c');
  x.fillStyle = '#1a1410'; x.fillRect(-0.9, -0.055, 0.32, 0.11);
  x.fillStyle = grad(x, 0.3, -0.5, 0.6, 0, [[0, '#7a7e88'], [1, IRON_D]]);
  // the bearded axe head (up) and the spike (down)
  x.beginPath(); x.moveTo(0.34, -0.08); x.lineTo(0.5, -0.08); x.lineTo(0.66, -0.42); x.quadraticCurveTo(0.52, -0.46, 0.34, -0.36); x.lineTo(0.38, -0.08); x.closePath(); x.fill();
  x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.34, -0.36); x.quadraticCurveTo(0.52, -0.46, 0.66, -0.42); x.lineTo(0.68, -0.47); x.quadraticCurveTo(0.5, -0.52, 0.32, -0.4); x.closePath(); x.fill();
  x.fillStyle = IRON; x.beginPath(); x.moveTo(0.38, 0.08); x.lineTo(0.46, 0.62); x.lineTo(0.52, 0.08); x.closePath(); x.fill();
  x.fillRect(0.32, -0.1, 0.22, 0.2);
}
function knife(x) {
  x.fillStyle = grad(x, 0, -0.1, 0, 0.1, [[0, '#7a5232'], [1, '#3a2212']]);
  rr(x, -0.62, -0.1, 0.7, 0.2, 0.09); x.fill();
  x.fillStyle = BRASS; x.fillRect(-0.66, -0.1, 0.08, 0.2); x.fillRect(0.02, -0.1, 0.08, 0.2);
  x.fillStyle = grad(x, 0, -0.1, 0, 0.08, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
  x.beginPath(); x.moveTo(0.1, -0.07); x.lineTo(0.62, -0.07); x.quadraticCurveTo(0.72, -0.04, 0.78, -0.12); x.quadraticCurveTo(0.68, 0.08, 0.1, 0.08); x.closePath(); x.fill();
}
// ---- the newest pieces
// the repeating rifle: a dark barrel, a magazine tube under it, a brass receiver and a lever
function repeater(x) {
  longGun(x, 'rifle');
  x.fillStyle = IRON_D; x.fillRect(-0.3, -0.035, 1.25, 0.03);
  x.fillStyle = grad(x, 0, -0.1, 0, 0.06, [[0, '#ffe08a'], [1, BRASS_D]]);
  rr(x, -0.5, -0.1, 0.26, 0.14, 0.03); x.fill();
  x.strokeStyle = IRON; x.lineWidth = 0.03; x.beginPath(); x.arc(-0.42, 0.1, 0.08, 0, Math.PI); x.stroke();
}
// the Prototype: a dark rifle wound with copper coils, a blue crystal at the breech and runes along the barrel
function prototype(x) {
  longGun(x, 'rifle');
  x.fillStyle = '#b8683a'; for (const b of [0.05, 0.28, 0.51, 0.74]) x.fillRect(b, -0.09, 0.035, 0.07);
  x.fillStyle = '#7fd0ff'; for (const b of [0.17, 0.4, 0.63]) x.fillRect(b, -0.07, 0.05, 0.015);
  x.fillStyle = grad(x, 0, -0.24, 0, -0.06, [[0, '#e8f6ff'], [1, '#2a7fd0']]);
  x.beginPath(); x.moveTo(-0.38, -0.24); x.lineTo(-0.3, -0.15); x.lineTo(-0.38, -0.07); x.lineTo(-0.46, -0.15); x.closePath(); x.fill();
}
// two short brass barrels side by side, two little bells
function dblBuss(x) {
  longGun(x, 'blunderbuss');
  x.fillStyle = grad(x, 0, -0.16, 0, -0.08, [[0, '#ffe08a'], [1, BRASS_D]]);
  x.fillRect(-0.4, -0.13, 0.67, 0.045);
  x.beginPath(); x.moveTo(0.27, -0.13); x.lineTo(0.4, -0.18); x.lineTo(0.4, -0.08); x.lineTo(0.27, -0.085); x.closePath(); x.fill();
}
// a slim blunderbuss with an axe head under the muzzle
function axeGun(x) {
  longGun(x, 'musket');
  x.fillStyle = BRASS; x.fillRect(0.62, -0.09, 0.08, 0.06);
  x.fillStyle = grad(x, 0.55, 0, 0.8, 0.4, [[0, '#7a7e88'], [1, IRON_D]]);
  x.beginPath(); x.moveTo(0.6, -0.04); x.lineTo(0.72, -0.04); x.quadraticCurveTo(0.86, 0.12, 0.84, 0.32); x.lineTo(0.52, 0.32); x.quadraticCurveTo(0.56, 0.12, 0.6, -0.04); x.closePath(); x.fill();
  x.fillStyle = STEEL; x.fillRect(0.5, 0.3, 0.36, 0.035);
}
// nine barrels in a block, brass bands round them
function volley(x) {
  longGun(x, 'carbine');
  x.fillStyle = grad(x, 0, -0.2, 0, 0, [[0, '#9aa0a8'], [1, IRON_D]]);
  for (let i = 0; i < 3; i++) x.fillRect(-0.4, -0.2 + i * 0.05, 1.3, 0.04);
  x.fillStyle = BRASS; for (const b of [-0.3, 0.2, 0.8]) x.fillRect(b, -0.22, 0.05, 0.18);
}
// a stubby stock and a fat iron cup at the front, a shell peeping out
function mortar(x) {
  longGun(x, 'carbine');
  x.fillStyle = grad(x, 0, -0.3, 0, 0.1, [[0, '#6a6e76'], [1, IRON_D]]);
  x.beginPath(); x.moveTo(0.05, -0.16); x.lineTo(0.5, -0.24); x.lineTo(0.5, 0.1); x.lineTo(0.05, 0.02); x.closePath(); x.fill();
  x.fillStyle = BRASS; x.fillRect(0.48, -0.25, 0.05, 0.36);
  x.fillStyle = '#1a1b1e'; x.beginPath(); x.arc(0.5, -0.07, 0.11, -Math.PI / 2, Math.PI / 2); x.fill();
}
// the surgical knife: an ebony handle and a long, straight, thin blade
function scalpel(x) {
  x.fillStyle = grad(x, 0, -0.07, 0, 0.07, [[0, '#4a3a30'], [1, '#120c08']]);
  rr(x, -0.78, -0.07, 0.62, 0.14, 0.05); x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 0.012;
  for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(-0.74 + i * 0.08, -0.07); x.lineTo(-0.7 + i * 0.08, 0.07); x.stroke(); }
  x.fillStyle = '#b8bec6'; x.fillRect(-0.18, -0.08, 0.06, 0.16);
  x.fillStyle = grad(x, 0, -0.06, 0, 0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
  x.beginPath(); x.moveTo(-0.12, -0.05); x.lineTo(0.8, -0.04); x.lineTo(0.95, 0.0); x.lineTo(-0.12, 0.04); x.closePath(); x.fill();
}
// a side drum and its sticks crossed over it
function drum(x, S) {
  const cx = S * 0.5, cy = S * 0.55, w = S * 0.32, h = S * 0.22, ry = S * 0.08;
  x.fillStyle = '#2a3f86'; x.fillRect(cx - w, cy - h / 2, w * 2, h);
  x.beginPath(); x.ellipse(cx, cy + h / 2, w, ry, 0, 0, Math.PI); x.fill();
  x.strokeStyle = '#e8dcc0'; x.lineWidth = S * 0.015;
  for (let i = 0; i < 6; i++) { const xx = cx - w + (i + 0.5) * (w * 2 / 6); x.beginPath(); x.moveTo(xx - S * 0.03, cy - h / 2); x.lineTo(xx + S * 0.03, cy + h / 2); x.stroke(); }
  x.fillStyle = '#a0221c'; x.fillRect(cx - w, cy - h / 2 - S * 0.02, w * 2, S * 0.04); x.fillRect(cx - w, cy + h / 2 - S * 0.02, w * 2, S * 0.04);
  x.fillStyle = '#f2ead8'; x.beginPath(); x.ellipse(cx, cy - h / 2, w, ry, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#d8b888'; x.lineWidth = S * 0.03;
  x.beginPath(); x.moveTo(cx - w * 0.9, cy - h - S * 0.18); x.lineTo(cx + w * 0.3, cy - h / 2 - S * 0.02); x.stroke();
  x.beginPath(); x.moveTo(cx + w * 0.9, cy - h - S * 0.18); x.lineTo(cx - w * 0.3, cy - h / 2 - S * 0.02); x.stroke();
}
// a bugle: a loop of brass and a flared bell
function bugle(x, S) {
  const g = grad(x, 0, S * 0.3, 0, S * 0.7, [[0, '#ffe08a'], [1, BRASS_D]]);
  x.strokeStyle = g; x.lineWidth = S * 0.05;
  x.beginPath(); x.ellipse(S * 0.45, S * 0.5, S * 0.22, S * 0.12, 0, 0, Math.PI * 2); x.stroke();
  x.fillStyle = g;
  x.beginPath(); x.moveTo(S * 0.6, S * 0.6); x.lineTo(S * 0.86, S * 0.5); x.lineTo(S * 0.86, S * 0.8); x.closePath(); x.fill();
  x.fillRect(S * 0.12, S * 0.37, S * 0.12, S * 0.04);
  x.fillStyle = '#b0201c'; x.fillRect(S * 0.42, S * 0.62, S * 0.03, S * 0.2);
}
// a French horn: brass coils and a great bell
function horn(x, S) {
  const g = grad(x, 0, S * 0.2, 0, S * 0.8, [[0, '#ffe08a'], [1, BRASS_D]]);
  x.strokeStyle = g;
  for (const [r, w] of [[0.28, 0.045], [0.2, 0.035], [0.12, 0.03]]) { x.lineWidth = S * w; x.beginPath(); x.arc(S * 0.44, S * 0.5, S * r, 0, Math.PI * 2); x.stroke(); }
  x.fillStyle = g;
  x.beginPath(); x.moveTo(S * 0.62, S * 0.62); x.lineTo(S * 0.95, S * 0.5); x.lineTo(S * 0.95, S * 0.95); x.closePath(); x.fill();
  x.fillStyle = '#c8c8c0'; for (let i = 0; i < 3; i++) x.fillRect(S * (0.38 + i * 0.06), S * 0.14, S * 0.04, S * 0.1);
}
// the forgehammer: a long leather-bound haft, a great square iron head with a rune glowing in its cheek
function forgehammer(x) {
  pole(x, -1.0, 0.55, 0.1, '#9a7448', '#5a3e22');
  x.fillStyle = '#2a1a10'; x.fillRect(-0.95, -0.06, 0.3, 0.12); x.fillRect(-0.1, -0.06, 0.22, 0.12);
  x.fillStyle = grad(x, 0, -0.55, 0, 0.45, [[0, '#7a7e88'], [1, IRON_D]]);
  rr(x, 0.42, -0.5, 0.42, 0.95, 0.04); x.fill();
  x.fillStyle = '#9aa0a8'; x.fillRect(0.4, -0.56, 0.46, 0.1);
  x.fillStyle = '#26272b'; x.fillRect(0.4, -0.2, 0.46, 0.06); x.fillRect(0.4, 0.2, 0.46, 0.06);
  x.fillStyle = '#ff7a2a'; x.fillRect(0.6, -0.12, 0.05, 0.28); x.fillRect(0.52, -0.01, 0.22, 0.05);
}
// the trowel: a turned handle, a cranked shank, a flat pointed steel blade
function trowel(x) {
  x.fillStyle = grad(x, 0, -0.08, 0, 0.08, [[0, '#c48a52'], [1, '#7a4e26']]);
  rr(x, -1.0, -0.08, 0.6, 0.16, 0.08); x.fill();
  x.fillStyle = BRASS; x.fillRect(-0.42, -0.085, 0.07, 0.17);
  x.strokeStyle = '#8a8e96'; x.lineWidth = 0.05;
  x.beginPath(); x.moveTo(-0.35, 0); x.lineTo(-0.15, 0); x.lineTo(-0.05, 0.12); x.stroke();
  x.fillStyle = grad(x, 0, -0.4, 0, 0.4, [[0, '#e6eaee'], [1, '#7e8690']]);
  x.beginPath(); x.moveTo(-0.08, -0.36); x.lineTo(0.5, -0.3); x.lineTo(1.05, 0); x.lineTo(0.5, 0.3); x.lineTo(-0.08, 0.36); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 0.02;
  x.beginPath(); x.moveTo(-0.05, 0); x.lineTo(0.95, 0); x.stroke();
}
// the infernal: an iron shell banded in brass, a pressure plate and its pin on top
function infernal(x, S) {
  x.save();
  x.translate(S / 2, S / 2);
  x.scale(S / 2.4, S / 2.4);
  x.fillStyle = 'rgba(60,40,20,0.55)';
  x.beginPath(); x.ellipse(0, 0.62, 0.95, 0.2, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = grad(x, -0.4, -0.5, 0.5, 0.6, [[0, '#6a6c72'], [1, '#141518']]);
  x.beginPath(); x.ellipse(0, 0.12, 0.82, 0.58, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = BRASS; x.fillRect(-0.84, 0.06, 1.68, 0.1);
  x.fillStyle = '#7a6a48'; x.beginPath(); x.ellipse(0, -0.42, 0.38, 0.12, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#c8281e'; x.beginPath(); x.ellipse(0, -0.44, 0.14, 0.05, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = BRASS; x.fillRect(-0.05, -0.68, 0.1, 0.22);
  x.restore();
}
function hammer(x) {
  x.fillStyle = grad(x, 0, -0.05, 0, 0.05, [[0, '#d0aa72'], [1, '#8a6a40']]);
  rr(x, -0.85, -0.055, 1.35, 0.11, 0.04); x.fill();
  x.fillStyle = grad(x, 0, -0.5, 0, 0.3, [[0, '#8a8e98'], [1, IRON_D]]);
  rr(x, 0.42, -0.42, 0.22, 0.66, 0.04); x.fill();
  x.fillStyle = IRON; x.fillRect(0.38, -0.46, 0.3, 0.12);
}
function fife(x) {
  x.fillStyle = grad(x, 0, -0.06, 0, 0.06, [[0, '#6a4428'], [1, '#2a170a']]);
  rr(x, -1.0, -0.06, 2.0, 0.12, 0.06); x.fill();
  x.fillStyle = BRASS; x.fillRect(-1.0, -0.07, 0.09, 0.14); x.fillRect(0.91, -0.07, 0.09, 0.14);
  x.fillStyle = '#0a0604';
  x.beginPath(); x.arc(-0.7, 0, 0.03, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(-0.05 + i * 0.15 + (i > 2 ? 0.08 : 0), 0, 0.022, 0, Math.PI * 2); x.fill(); }
}
function swab(x, fancy) {
  // the staff
  x.fillStyle = fancy ? grad(x, 0, -0.05, 0, 0.05, [[0, '#9a5a2a'], [1, '#4a2410']]) : grad(x, 0, -0.05, 0, 0.05, [[0, '#d8b888'], [1, '#8a6a40']]);
  x.fillRect(-0.85, -0.04, 1.45, 0.08);
  // the rammer head (bottom left) and the fleece sponge (top right)
  x.fillStyle = fancy ? grad(x, 0, -0.14, 0, 0.14, [[0, '#ffe08a'], [1, BRASS_D]]) : grad(x, 0, -0.14, 0, 0.14, [[0, '#9a7448'], [1, '#4e3418']]);
  rr(x, -1.05, -0.13, 0.22, 0.26, 0.05); x.fill();
  x.fillStyle = fancy ? '#fbf6ea' : '#e2d6ba';
  rr(x, 0.55, -0.18, 0.48, 0.36, 0.16); x.fill();
  x.strokeStyle = fancy ? '#d8ccb0' : '#b9a982'; x.lineWidth = 0.022;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(0.62 + i * 0.07, (i % 2 ? 0.06 : -0.06), 0.06, 0, Math.PI * 2); x.stroke(); }
  if (fancy) {
    x.fillStyle = BRASS;
    for (const b of [-0.62, -0.3, 0.02, 0.34]) x.fillRect(b, -0.06, 0.05, 0.12);
    // the tassel, hanging straight down from the grip (drawn unrotated, after)
  }
}
function tassel(x, S) {
  const cx = S * 0.42, cy = S * 0.6;
  ['#c02a24', '#f2eee4', '#2a4aa8'].forEach((c, i) => {
    x.strokeStyle = c; x.lineWidth = S * 0.035;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - S * 0.03 + i * S * 0.03, cy + S * 0.2); x.stroke();
  });
  x.fillStyle = BRASS; x.beginPath(); x.arc(cx, cy, S * 0.035, 0, Math.PI * 2); x.fill();
}
function book(x, S, master) {
  const l = S * 0.2, t = S * 0.18, w = S * 0.6, h = S * 0.66;
  x.fillStyle = master ? '#6a0e18' : '#5a3418';
  rr(x, l, t, w, h, S * 0.05); x.fill();
  x.fillStyle = master ? '#3a050c' : '#3a1e0a';
  x.fillRect(l, t, S * 0.07, h);
  x.fillStyle = '#efe3c2';
  x.fillRect(l + w - S * 0.04, t + S * 0.04, S * 0.04, h - S * 0.08);
  x.strokeStyle = master ? '#d8ad4a' : '#b08a50'; x.lineWidth = S * 0.018;
  rr(x, l + S * 0.11, t + S * 0.06, w - S * 0.2, h - S * 0.12, S * 0.03); x.stroke();
  // the crystal set into the cover
  const cx = l + w * 0.55, cy = t + h * 0.45, r = S * 0.1;
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r * 1.4);
  g.addColorStop(0, master ? '#ffb0c0' : '#d8f4ff'); g.addColorStop(0.5, master ? '#ff3050' : '#4fb8ff'); g.addColorStop(1, master ? '#600010' : '#0a3a8a');
  x.fillStyle = g;
  x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r * 0.8, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r * 0.8, cy); x.closePath(); x.fill();
}
function roundShot(x, S) {
  const cx = S * 0.5, cy = S * 0.48, r = S * 0.27;
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.beginPath(); x.ellipse(cx + S * 0.03, cy + r * 0.92, r * 0.9, r * 0.25, 0, 0, Math.PI * 2); x.fill();
  const g = x.createRadialGradient(cx - r * 0.38, cy - r * 0.4, r * 0.05, cx, cy, r);
  g.addColorStop(0, '#9ea2aa'); g.addColorStop(0.35, '#4a4d54'); g.addColorStop(1, '#141518');
  x.fillStyle = g;
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  // a casting seam and a few pits
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = S * 0.012;
  x.beginPath(); x.ellipse(cx, cy, r, r * 0.3, -0.4, 0, Math.PI * 2); x.stroke();
  x.fillStyle = 'rgba(0,0,0,0.3)';
  for (const [dx, dy] of [[0.3, 0.2], [-0.2, 0.45], [0.45, -0.25]]) { x.beginPath(); x.arc(cx + dx * r, cy + dy * r, S * 0.012, 0, Math.PI * 2); x.fill(); }
}

// canister: a tin can of musket balls on a wooden sabot
function canister(x, S) {
  const cx = S * 0.5, w = S * 0.4, top = S * 0.2, bot = S * 0.74, ry = S * 0.07;
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.beginPath(); x.ellipse(cx + S * 0.03, bot + S * 0.06, w * 0.6, ry, 0, 0, Math.PI * 2); x.fill();
  // the wooden sabot at the base
  x.fillStyle = '#7a5530';
  x.fillRect(cx - w / 2, bot - S * 0.1, w, S * 0.1);
  x.beginPath(); x.ellipse(cx, bot, w / 2, ry, 0, 0, Math.PI); x.fill();
  // the tin body
  const g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, '#6e7278'); g.addColorStop(0.35, '#d4d8de'); g.addColorStop(1, '#55595f');
  x.fillStyle = g;
  x.fillRect(cx - w / 2, top, w, bot - S * 0.1 - top);
  // the lid, and the rows of balls showing through the seams
  x.fillStyle = '#aeb3ba';
  x.beginPath(); x.ellipse(cx, top, w / 2, ry, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = S * 0.012;
  x.beginPath(); x.ellipse(cx, top, w / 2, ry, 0, 0, Math.PI * 2); x.stroke();
  x.fillStyle = 'rgba(30,32,36,0.55)';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
    x.beginPath(); x.arc(cx - w * 0.33 + i * w * 0.22, top + S * 0.12 + r * S * 0.12, S * 0.025, 0, Math.PI * 2); x.fill();
  }
}

// ---- the Other slot's items
function bottle(x, S, body, neck, h = 0.5) {
  const cx = S * 0.5, bot = S * 0.86, top = bot - S * h, w = S * 0.26;
  x.fillStyle = 'rgba(0,0,0,0.3)';
  x.beginPath(); x.ellipse(cx + S * 0.03, bot + S * 0.03, w * 0.75, S * 0.04, 0, 0, Math.PI * 2); x.fill();
  const g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, body[1]); g.addColorStop(0.35, body[0]); g.addColorStop(1, body[1]);
  x.fillStyle = g;
  rr(x, cx - w / 2, top, w, bot - top, S * 0.05); x.fill();
  x.beginPath(); x.moveTo(cx - w / 2, top + S * 0.04); x.quadraticCurveTo(cx - w / 2, top - S * 0.08, cx - S * 0.04, top - S * 0.1);
  x.lineTo(cx + S * 0.04, top - S * 0.1); x.quadraticCurveTo(cx + w / 2, top - S * 0.08, cx + w / 2, top + S * 0.04); x.fill();
  x.fillStyle = neck;
  x.fillRect(cx - S * 0.04, top - S * 0.22, S * 0.08, S * 0.13);
  return { cx, top, bot, w };
}
function tar(x, S) {
  const b = bottle(x, S, ['#4a3426', '#140c08'], '#2a1a10', 0.44);
  x.fillStyle = '#0a0604'; x.fillRect(b.cx - b.w / 2 + S * 0.02, b.top + S * 0.12, b.w - S * 0.04, b.bot - b.top - S * 0.15);
  // the rag, and its flame
  x.fillStyle = '#d8c8a0'; x.beginPath(); x.moveTo(b.cx - S * 0.04, b.top - S * 0.2); x.lineTo(b.cx + S * 0.08, b.top - S * 0.3); x.lineTo(b.cx + S * 0.03, b.top - S * 0.17); x.fill();
  const f = x.createRadialGradient(b.cx + S * 0.06, b.top - S * 0.34, 1, b.cx + S * 0.06, b.top - S * 0.32, S * 0.12);
  f.addColorStop(0, '#fff2b0'); f.addColorStop(0.4, '#ff9a2a'); f.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = f; x.beginPath(); x.ellipse(b.cx + S * 0.06, b.top - S * 0.34, S * 0.08, S * 0.13, 0.2, 0, Math.PI * 2); x.fill();
}
// the cuirassier's saddle
function saddle(x, S) {
  x.fillStyle = '#7a4622'; x.strokeStyle = '#2a160a'; x.lineWidth = S * 0.025;
  x.beginPath();
  x.moveTo(S * 0.16, S * 0.34); x.quadraticCurveTo(S * 0.22, S * 0.5, S * 0.5, S * 0.52); x.quadraticCurveTo(S * 0.76, S * 0.5, S * 0.86, S * 0.3);
  x.lineTo(S * 0.82, S * 0.46); x.quadraticCurveTo(S * 0.7, S * 0.66, S * 0.5, S * 0.66); x.quadraticCurveTo(S * 0.28, S * 0.66, S * 0.18, S * 0.5); x.closePath();
  x.fill(); x.stroke();
  // the skirt, the stirrup leather and its iron
  x.fillStyle = '#5a3218'; x.fillRect(S * 0.38, S * 0.6, S * 0.24, S * 0.12);
  x.strokeStyle = '#3a2010'; x.lineWidth = S * 0.03; x.beginPath(); x.moveTo(S * 0.5, S * 0.66); x.lineTo(S * 0.5, S * 0.82); x.stroke();
  x.strokeStyle = '#9aa0a8'; x.lineWidth = S * 0.035; x.beginPath(); x.moveTo(S * 0.42, S * 0.9); x.lineTo(S * 0.58, S * 0.9); x.lineTo(S * 0.54, S * 0.82); x.lineTo(S * 0.46, S * 0.82); x.closePath(); x.stroke();
  // a brass pommel
  x.fillStyle = '#d8b050'; x.beginPath(); x.arc(S * 0.84, S * 0.3, S * 0.04, 0, Math.PI * 2); x.fill();
}
function malt(x, S) {
  const b = bottle(x, S, ['#8a5a20', '#3a2008'], '#4a2a0c', 0.52);
  x.fillStyle = '#d8b050'; x.fillRect(b.cx - S * 0.045, b.top - S * 0.24, S * 0.09, S * 0.04);
  x.fillStyle = '#e8dcb0'; x.fillRect(b.cx - b.w / 2 + S * 0.02, b.top + S * 0.16, b.w - S * 0.04, S * 0.16);
  x.fillStyle = '#2a1a10'; x.font = `bold ${Math.round(S * 0.09)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('XXX', b.cx, b.top + S * 0.245);
}
function canteen(x, S) {
  const cx = S * 0.5, cy = S * 0.56, r = S * 0.3;
  x.strokeStyle = '#3a2a1a'; x.lineWidth = S * 0.04;
  x.beginPath(); x.moveTo(cx - r * 0.9, cy - r * 0.3); x.quadraticCurveTo(cx, cy - r * 2.2, cx + r * 0.9, cy - r * 0.3); x.stroke();
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
  g.addColorStop(0, '#8a9aaa'); g.addColorStop(1, '#3a4654');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#b8bec6'; x.lineWidth = S * 0.025; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.15)'; x.lineWidth = S * 0.012;
  for (let i = 1; i < 4; i++) { x.beginPath(); x.arc(cx, cy, r * i * 0.24, 0, Math.PI * 2); x.stroke(); }
  x.fillStyle = '#b8bec6'; x.fillRect(cx - S * 0.04, cy - r - S * 0.08, S * 0.08, S * 0.09);
  x.fillStyle = '#8a5a30'; x.fillRect(cx - S * 0.035, cy - r - S * 0.13, S * 0.07, S * 0.06);
}
function bandages(x, S) {
  const cx = S * 0.46, cy = S * 0.52, r = S * 0.24;
  x.fillStyle = '#efe9da';
  x.beginPath(); x.moveTo(cx + r * 0.2, cy + r); x.quadraticCurveTo(cx + r * 1.4, cy + r * 1.1, cx + r * 1.7, cy + r * 0.5); x.lineTo(cx + r * 1.75, cy + r * 0.85);
  x.quadraticCurveTo(cx + r * 1.4, cy + r * 1.4, cx + r * 0.1, cy + r * 1.25); x.fill();
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfc6b0');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(120,100,70,0.35)'; x.lineWidth = S * 0.01;
  for (let i = 1; i < 4; i++) { x.beginPath(); x.arc(cx, cy, r * i * 0.25, 0, Math.PI * 2); x.stroke(); }
  x.fillStyle = '#b8a888'; x.beginPath(); x.arc(cx, cy, r * 0.2, 0, Math.PI * 2); x.fill();
  // a red cross
  x.fillStyle = '#c02a24'; x.fillRect(S * 0.7, S * 0.16, S * 0.16, S * 0.05); x.fillRect(S * 0.755, S * 0.105, S * 0.05, S * 0.16);
}
function spyglass(x) {
  x.fillStyle = grad(x, 0, -0.1, 0, 0.1, [[0, '#ffe08a'], [1, BRASS_D]]);
  rr(x, -0.95, -0.07, 0.5, 0.14, 0.03); x.fill();
  rr(x, -0.5, -0.09, 0.55, 0.18, 0.03); x.fill();
  rr(x, 0.0, -0.12, 0.85, 0.24, 0.04); x.fill();
  x.fillStyle = '#5a3418'; x.fillRect(0.2, -0.125, 0.34, 0.25);
  x.fillStyle = BRASS_D; for (const b of [-0.5, 0.0, 0.83]) x.fillRect(b, -0.13, 0.04, 0.26);
  x.fillStyle = '#9fd0ff'; x.fillRect(0.86, -0.1, 0.03, 0.2);
}
function standard(x, S) {
  x.fillStyle = '#6a4a2a'; x.fillRect(S * 0.2, S * 0.08, S * 0.04, S * 0.86);
  x.fillStyle = '#e8c15a'; x.beginPath(); x.moveTo(S * 0.22, S * 0.02); x.lineTo(S * 0.25, S * 0.09); x.lineTo(S * 0.19, S * 0.09); x.fill();
  const fx = S * 0.24, fy = S * 0.12, fw = S * 0.62, fh = S * 0.4;
  x.save();
  x.beginPath(); x.moveTo(fx, fy);
  x.bezierCurveTo(fx + fw * 0.35, fy - S * 0.04, fx + fw * 0.65, fy + S * 0.05, fx + fw, fy);
  x.lineTo(fx + fw, fy + fh);
  x.bezierCurveTo(fx + fw * 0.65, fy + fh + S * 0.05, fx + fw * 0.35, fy + fh - S * 0.04, fx, fy + fh);
  x.closePath(); x.clip();
  // half and half: the stars and stripes, and the battle flag
  for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#f4efe4' : '#b8202a'; x.fillRect(fx, fy + (i * fh) / 7, fw, fh / 7 + 1); }
  x.fillStyle = '#26346e'; x.fillRect(fx, fy, fw * 0.42, fh * 0.55);
  x.fillStyle = '#f4efe4'; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(fx + S * 0.035 + k * S * 0.06, fy + S * 0.04 + r * S * 0.07, S * 0.012, 0, Math.PI * 2); x.fill(); }
  x.restore();
  x.fillStyle = '#d8ad4a'; x.fillRect(fx + fw - S * 0.01, fy, S * 0.02, fh);
}
function siegeArmor(x, S) {
  const cx = S * 0.5;
  const g = x.createLinearGradient(S * 0.2, 0, S * 0.8, 0);
  g.addColorStop(0, '#5a6068'); g.addColorStop(0.45, '#d4dae2'); g.addColorStop(1, '#4a4e56');
  x.fillStyle = g;
  // the breastplate
  x.beginPath(); x.moveTo(S * 0.22, S * 0.36); x.lineTo(S * 0.36, S * 0.28); x.quadraticCurveTo(cx, S * 0.4, S * 0.64, S * 0.28); x.lineTo(S * 0.78, S * 0.36);
  x.lineTo(S * 0.72, S * 0.86); x.quadraticCurveTo(cx, S * 0.94, S * 0.28, S * 0.86); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = S * 0.015;
  x.beginPath(); x.moveTo(cx, S * 0.4); x.lineTo(cx, S * 0.88); x.stroke();
  x.fillStyle = '#c8a046'; for (const [a, b] of [[0.32, 0.45], [0.68, 0.45], [0.32, 0.78], [0.68, 0.78]]) { x.beginPath(); x.arc(S * a, S * b, S * 0.02, 0, Math.PI * 2); x.fill(); }
  // the pot helmet over it
  x.fillStyle = g; x.beginPath(); x.ellipse(cx, S * 0.22, S * 0.17, S * 0.14, 0, Math.PI, 0); x.fill();
  x.fillRect(S * 0.28, S * 0.21, S * 0.44, S * 0.035);
}
function tome(x, S) {
  book(x, S, true);
  // a gold ring of light and a gold title band
  x.strokeStyle = 'rgba(255,210,90,0.9)'; x.lineWidth = S * 0.025;
  x.beginPath(); x.ellipse(S * 0.5, S * 0.12, S * 0.3, S * 0.07, 0, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#e8c15a'; x.fillRect(S * 0.3, S * 0.72, S * 0.42, S * 0.05);
  x.fillStyle = 'rgba(255,240,180,0.9)';
  for (const [a, b] of [[0.18, 0.2], [0.84, 0.3], [0.86, 0.7], [0.14, 0.62]]) { x.beginPath(); x.arc(S * a, S * b, S * 0.02, 0, Math.PI * 2); x.fill(); }
}

// ---- the Fallen update: the Juggernaut's sword, poleaxe and shield
function knightSword(x) {
  x.fillStyle = grad(x, 0, -0.07, 0, 0.07, [[0, '#ffffff'], [0.5, STEEL], [1, '#6e7782']]);
  x.beginPath(); x.moveTo(-0.38, -0.065); x.lineTo(1.0, -0.05); x.lineTo(1.14, 0); x.lineTo(1.0, 0.05); x.lineTo(-0.38, 0.065); x.closePath(); x.fill();
  x.fillStyle = '#5a5e66'; x.fillRect(-0.36, -0.014, 1.15, 0.028);
  x.fillStyle = '#6a6e76'; x.fillRect(-0.46, -0.28, 0.08, 0.56);
  x.beginPath(); x.arc(-0.42, -0.28, 0.05, 0, Math.PI * 2); x.arc(-0.42, 0.28, 0.05, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#2a1a10'; x.fillRect(-0.98, -0.05, 0.52, 0.1);
  x.fillStyle = BRASS; for (const k of [-0.88, -0.74, -0.6]) x.fillRect(k, -0.055, 0.025, 0.11);
  x.fillStyle = '#6a6e76'; x.beginPath(); x.arc(-1.03, 0, 0.085, 0, Math.PI * 2); x.fill();
}
function poleaxe(x) {
  pole(x, -1.16, 0.86, 0.075, '#b08a5a', '#6a4a2a');
  x.fillStyle = '#2a1a10'; x.fillRect(-0.9, -0.045, 0.16, 0.09); x.fillRect(-0.25, -0.045, 0.15, 0.09);
  x.fillStyle = IRON; x.fillRect(0.5, -0.05, 0.4, 0.1); x.fillRect(-1.2, -0.05, 0.07, 0.1);
  // the axe blade (up), the hammer (down) and the top spike
  x.fillStyle = grad(x, 0.6, -0.6, 0.6, -0.05, [[0, '#ffffff'], [0.5, STEEL], [1, '#6e7782']]);
  x.beginPath(); x.moveTo(0.62, -0.06); x.quadraticCurveTo(0.5, -0.36, 0.56, -0.56); x.quadraticCurveTo(0.74, -0.5, 0.92, -0.56); x.quadraticCurveTo(0.96, -0.36, 0.86, -0.06); x.closePath(); x.fill();
  x.fillStyle = IRON; x.fillRect(0.66, 0.05, 0.16, 0.22); x.fillRect(0.62, 0.24, 0.24, 0.07);
  x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.88, -0.035); x.lineTo(1.16, 0); x.lineTo(0.88, 0.035); x.closePath(); x.fill();
}
// the mace: a short haft, a leather grip and a flanged iron head
function mace(x) {
  pole(x, -0.95, 0.5, 0.06, '#8a6a44', '#4e3420');
  x.fillStyle = '#2a1a10'; x.fillRect(-0.98, -0.05, 0.34, 0.1);
  x.fillStyle = IRON; x.beginPath(); x.arc(-1.02, 0, 0.07, 0, Math.PI * 2); x.fill();
  x.fillStyle = IRON_D; x.fillRect(0.38, -0.06, 0.12, 0.12);
  // the flanges, fanned about the head
  x.fillStyle = grad(x, 0.5, -0.3, 0.5, 0.3, [[0, '#d8dde4'], [0.5, '#7a7e88'], [1, IRON_D]]);
  for (const dy of [-0.21, -0.1, 0.1, 0.21]) {
    x.beginPath(); x.moveTo(0.52, dy * 0.4); x.lineTo(0.62, dy * 1.25); x.lineTo(0.92, dy * 1.25); x.lineTo(0.98, dy * 0.4); x.closePath(); x.fill();
  }
  x.fillStyle = grad(x, 0.5, -0.1, 0.5, 0.1, [[0, '#a8aeb8'], [1, IRON_D]]);
  x.fillRect(0.5, -0.1, 0.5, 0.2);
  x.fillStyle = STEEL; x.fillRect(0.52, -0.025, 0.46, 0.05);
  x.fillStyle = IRON; x.beginPath(); x.arc(1.06, 0, 0.07, 0, Math.PI * 2); x.fill();
}
// the crossbow: a walnut tiller, a steel prod across the front, the cord drawn back, a bolt in the groove
function crossbow(x) {
  x.fillStyle = grad(x, 0, -0.1, 0, 0.1, [[0, '#9a6232'], [1, WOOD_D]]);
  x.beginPath(); x.moveTo(-1.05, -0.04); x.lineTo(0.85, -0.05); x.lineTo(0.85, 0.05); x.lineTo(-0.45, 0.06); x.lineTo(-1.05, 0.16); x.closePath(); x.fill();
  x.fillStyle = IRON_D; x.fillRect(-0.2, 0.04, 0.05, 0.16); x.fillRect(-0.06, -0.07, 0.1, 0.06);
  // the cord, from the prod's tips back to the nut
  x.strokeStyle = '#e8dcbc'; x.lineWidth = 0.02;
  x.beginPath(); x.moveTo(0.7, -0.62); x.lineTo(-0.02, -0.04); x.lineTo(0.7, 0.62); x.stroke();
  // the prod
  x.strokeStyle = grad(x, 0.6, -0.6, 0.9, 0.6, [[0, '#ffffff'], [0.5, STEEL], [1, '#6e7782']]); x.lineWidth = 0.075;
  x.beginPath(); x.moveTo(0.7, -0.64); x.quadraticCurveTo(0.98, 0, 0.7, 0.64); x.stroke();
  x.strokeStyle = IRON_D; x.lineWidth = 0.035; x.beginPath(); x.arc(0.98, 0, 0.09, -1.2, 1.2); x.stroke();
  // the bolt
  x.fillStyle = '#c8a070'; x.fillRect(-0.05, -0.085, 0.95, 0.03);
  x.fillStyle = STEEL; x.beginPath(); x.moveTo(0.9, -0.105); x.lineTo(1.02, -0.07); x.lineTo(0.9, -0.035); x.closePath(); x.fill();
  x.fillStyle = '#f0e8d8'; x.beginPath(); x.moveTo(-0.05, -0.07); x.lineTo(0.12, -0.07); x.lineTo(0.0, -0.17); x.closePath(); x.fill();
}
// the bridle: a leather headstall, the bit and its rings, the reins, and runes glowing along the browband
function bridle(x, S) {
  x.save(); x.translate(S / 2, S / 2); x.scale(S / 2.4, S / 2.4);
  x.strokeStyle = '#6a3e1c'; x.lineWidth = 0.09; x.lineCap = 'round';
  x.beginPath(); x.ellipse(0, -0.12, 0.42, 0.56, 0, Math.PI * 0.95, Math.PI * 2.05); x.stroke();
  x.beginPath(); x.moveTo(-0.42, -0.08); x.lineTo(0.42, -0.08); x.stroke();
  x.strokeStyle = '#8a5428'; x.lineWidth = 0.05;
  x.beginPath(); x.moveTo(-0.42, 0.28); x.quadraticCurveTo(0, 0.95, 0.42, 0.28); x.stroke();
  x.strokeStyle = '#5a3416'; x.lineWidth = 0.08;
  x.beginPath(); x.moveTo(-0.38, -0.6); x.lineTo(0.38, -0.6); x.stroke();
  // the bit and its rings
  x.strokeStyle = grad(x, -0.5, 0.2, 0.5, 0.4, [[0, '#ffffff'], [0.5, STEEL], [1, '#6e7782']]); x.lineWidth = 0.045;
  x.beginPath(); x.moveTo(-0.42, 0.28); x.lineTo(0.42, 0.28); x.stroke();
  for (const sx of [-1, 1]) { x.beginPath(); x.arc(sx * 0.46, 0.28, 0.11, 0, Math.PI * 2); x.stroke(); }
  // the runes on the browband
  x.save(); x.shadowColor = '#7fe6ff'; x.shadowBlur = 8; x.fillStyle = '#bff4ff';
  for (const a of [-0.24, -0.06, 0.12, 0.28]) x.fillRect(a - 0.03, -0.635, 0.06, 0.07);
  x.restore();
  x.restore();
}
// the Magicpiercer: a cluster of barrels with glowing runes, the breech housing, the brass hopper and a tripod leg
function magicpiercer(x) {
  // a tripod leg folded under it
  x.strokeStyle = IRON_D; x.lineWidth = 0.05;
  x.beginPath(); x.moveTo(-0.3, 0.1); x.lineTo(-0.75, 0.55); x.moveTo(-0.3, 0.1); x.lineTo(0.0, 0.6); x.stroke();
  // the breech housing and the spade grips
  x.fillStyle = grad(x, 0, -0.2, 0, 0.2, [[0, '#6a6e78'], [1, IRON_D]]);
  rr(x, -0.62, -0.2, 0.42, 0.36, 0.04); x.fill();
  x.fillStyle = WOOD_D; x.fillRect(-0.9, -0.16, 0.3, 0.07); x.fillRect(-0.9, 0.06, 0.3, 0.07);
  x.fillStyle = BRASS; x.fillRect(-0.62, -0.22, 0.42, 0.04);
  // the barrels, bound with brass clamps
  x.fillStyle = grad(x, 0, -0.16, 0, 0.12, [[0, '#a4aab4'], [1, IRON_D]]);
  for (let i = 0; i < 4; i++) x.fillRect(-0.2, -0.15 + i * 0.07, 1.2, 0.05);
  x.fillStyle = BRASS; for (const b of [-0.15, 0.35, 0.88]) x.fillRect(b, -0.18, 0.06, 0.32);
  // the runes, glowing blue
  x.save(); x.shadowColor = '#5fd8ff'; x.shadowBlur = 6;
  x.fillStyle = '#9ff0ff';
  for (const [a, b] of [[0.0, -0.09], [0.15, -0.02], [0.55, -0.09], [0.7, 0.05], [0.25, 0.12]]) x.fillRect(a, b, 0.08, 0.025);
  x.restore();
  // the hopper, on top
  x.fillStyle = grad(x, 0, -0.55, 0, -0.2, [[0, '#f0c860'], [1, BRASS_D]]);
  rr(x, -0.55, -0.56, 0.3, 0.34, 0.04); x.fill();
  x.fillStyle = '#7fe6ff'; x.fillRect(-0.47, -0.48, 0.14, 0.18);
}
function kiteShield(x, S) {
  const k = (w, h, t) => { x.beginPath(); x.moveTo(S * (0.5 - w), S * (0.5 - h)); x.quadraticCurveTo(S * 0.5, S * (0.5 - h - 0.07), S * (0.5 + w), S * (0.5 - h));
    x.lineTo(S * (0.5 + w), S * 0.48); x.quadraticCurveTo(S * (0.5 + w * 0.85), S * 0.7, S * 0.5, S * (0.5 + t)); x.quadraticCurveTo(S * (0.5 - w * 0.85), S * 0.7, S * (0.5 - w), S * 0.48); x.closePath(); };
  k(0.27, 0.33, 0.43); x.fillStyle = grad(x, 0, 0, S, S, [[0, '#e8ecf0'], [1, '#7e8792']]); x.fill();
  k(0.23, 0.29, 0.38); x.fillStyle = grad(x, 0, 0, 0, S, [[0, '#2f52b0'], [1, '#162a66']]); x.fill();
  // a gold star and the boss
  x.fillStyle = '#e8c15a'; x.beginPath();
  for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.055 : 0.13) * S, a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(S * 0.5 + Math.cos(a) * r, S * 0.36 + Math.sin(a) * r); }
  x.closePath(); x.fill();
  x.fillStyle = grad(x, S * 0.45, S * 0.56, S * 0.55, S * 0.66, [[0, '#fff2b0'], [1, '#a07a2a']]);
  x.beginPath(); x.arc(S * 0.5, S * 0.6, S * 0.06, 0, Math.PI * 2); x.fill();
}

const GUN_KEYS = new Set(['musket', 'carbine', 'rifle', 'blunderbuss', 'mousqueton', 'fusil', 'doppel']);
const PISTOL_KEYS = new Set(['revolver', 'navy', 'double', 'horsepistol', 'brass', 'breechrev']);
export function paintItem(canvas, kind) {
  const x = canvas.getContext('2d');
  const S = canvas.width;
  x.clearRect(0, 0, S, S);
  if (!kind) return;
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.55)';
  x.shadowBlur = S * 0.05;
  x.shadowOffsetY = S * 0.02;
  if (paintNewKit(x, S, kind)) { /* the officer's update, the Warlock's pistol, the artilleryman's kit */ }
  else if (GUN_KEYS.has(kind)) diag(x, S, (c) => longGun(c, kind));
  else if (kind === 'repeater') diag(x, S, repeater);
  else if (kind === 'prototype') diag(x, S, prototype);
  else if (kind === 'dblbuss') diag(x, S, dblBuss);
  else if (kind === 'axegun' || kind === 'axegunaxe') diag(x, S, axeGun);
  else if (kind === 'volley') diag(x, S, volley);
  else if (kind === 'mortar') diag(x, S, mortar);
  else if (kind === 'scalpel') diag(x, S, scalpel);
  else if (kind === 'drum') drum(x, S);
  else if (kind === 'bugle') bugle(x, S);
  else if (kind === 'horn') horn(x, S);
  else if (PISTOL_KEYS.has(kind)) diag(x, S, (c) => pistol(c, kind), -0.25);
  else if (kind === 'bayonet' || kind === 'riflebayo' || kind === 'plugbayo') diag(x, S, (c) => fixedGun(c, kind));
  else if (kind === 'swordbayo') diag(x, S, swordBayonet);
  else if (kind === 'sabre') diag(x, S, sabre);
  else if (kind === 'axe') diag(x, S, axe);
  else if (kind === 'handaxe') diag(x, S, handAxe);
  else if (kind === 'pike' || kind === 'boardpike') diag(x, S, (c) => pike(c, kind === 'boardpike'));
  else if (kind === 'pickaxe') diag(x, S, pickaxe);
  else if (kind === 'spade') diag(x, S, spade);
  else if (kind === 'heavysabre') diag(x, S, heavySabre);
  else if (kind === 'knightsword') diag(x, S, knightSword);
  else if (kind === 'poleaxe') diag(x, S, poleaxe);
  else if (kind === 'mace') diag(x, S, mace);
  else if (kind === 'magicpiercer') diag(x, S, magicpiercer);
  else if (kind === 'crossbow') diag(x, S, crossbow);
  else if (kind === 'bridle') bridle(x, S);
  else if (kind === 'shield') kiteShield(x, S);
  else if (kind === 'boardaxe') diag(x, S, boardAxe);
  else if (kind === 'knife') diag(x, S, knife);
  else if (kind === 'hammer') diag(x, S, hammer);
  else if (kind === 'forgehammer') diag(x, S, forgehammer);
  else if (kind === 'trowel') diag(x, S, trowel);
  else if (kind === 'infernal') infernal(x, S);
  else if (kind === 'fife') diag(x, S, fife);
  else if (kind === 'swab' || kind === 'swabF') {
    diag(x, S, (c) => swab(c, kind === 'swabF'));
    if (kind === 'swabF') tassel(x, S);
  } else if (kind === 'book' || kind === 'grimoire') book(x, S, kind === 'grimoire');
  else if (kind === 'shot') roundShot(x, S);
  else if (kind === 'canister') canister(x, S);
  else if (kind === 'tar') tar(x, S);
  else if (kind === 'canteen') canteen(x, S);
  else if (kind === 'bandages') bandages(x, S);
  else if (kind === 'malt') malt(x, S);
  else if (kind === 'saddle') saddle(x, S);
  else if (kind === 'spyglass') diag(x, S, spyglass);
  else if (kind === 'standard') standard(x, S);
  else if (kind === 'siegearmor') siegeArmor(x, S);
  else if (kind === 'tome') tome(x, S);
  x.restore();
}
