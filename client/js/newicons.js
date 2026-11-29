// Inventory icons for the new kit, in the style of inventory.js's painters.
// paintNewKit(x, S, kind): x is a 2D context on an S x S canvas, set up as inventory.js's paintItem sets it up
// (cleared, saved, its drop shadow on); returns true if it painted kind, false if kind is not one of these:
//   'steelrev' 'stock' 'spontoon' 'ornknife' 'magicpistol' 'ammobox' 'pmortar' 'caseshot' 'hotshot' 'hotcan'

const WOOD_D = '#4e2d12', IRON = '#5b5e66', IRON_D = '#2d2f35', STEEL = '#cfd6de', BRASS = '#d8ad4a', BRASS_D = '#8a6420';
const GILT = '#f0cc5e', GILT_D = '#9a7420';
const PI = Math.PI;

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
function diag(x, S, fn, ang = -PI / 4) {
  x.save();
  x.translate(S / 2, S / 2);
  x.rotate(ang);
  x.scale(S / 2.4, S / 2.4);
  fn(x);
  x.restore();
}
function pole(x, from, to, w, c0, c1) {
  x.fillStyle = grad(x, 0, -w, 0, w, [[0, c0], [1, c1]]);
  rr(x, from, -w / 2, to - from, w, w / 2); x.fill();
}
const bladeGrad = (x, y0, y1) => grad(x, 0, y0, 0, y1, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
function star(x, cx, cy, r, inner = 0.42) {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + (i * PI) / 5, k = i % 2 ? r * inner : r;
    i ? x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k) : x.moveTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  x.closePath();
}
function circle(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, PI * 2); }
// paint with no drop shadow (for glows)
function noShadow(x, fn) {
  x.save();
  x.shadowColor = 'rgba(0,0,0,0)';
  fn();
  x.restore();
}

// the steel army revolver: a long octagonal barrel, a fluted cylinder, the bayonet's blade past the muzzle
function steelRev(x) {
  x.save();
  x.translate(-0.04, 0.06);
  x.scale(0.9, 0.9);
  // the bayonet: blade, its fuller, the muzzle ring and guard
  x.fillStyle = bladeGrad(x, -0.12, -0.03);
  x.beginPath(); x.moveTo(0.5, -0.115); x.lineTo(0.98, -0.105); x.lineTo(1.16, -0.075); x.lineTo(0.98, -0.045); x.lineTo(0.5, -0.035); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(70,76,86,0.7)'; x.lineWidth = 0.014;
  x.beginPath(); x.moveTo(0.56, -0.076); x.lineTo(0.95, -0.075); x.stroke();
  // the barrel, its top flat catching the light
  x.fillStyle = grad(x, 0, -0.25, 0, -0.13, [[0, '#f4f7fa'], [0.5, '#b8c0c9'], [1, '#565d67']]);
  x.fillRect(-0.3, -0.25, 1.0, 0.11);
  x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(-0.3, -0.228, 1.0, 0.014);
  x.fillStyle = '#8a929c'; x.fillRect(-0.04, -0.14, 0.62, 0.035);
  x.fillStyle = STEEL; x.fillRect(0.6, -0.265, 0.045, 0.14); x.fillRect(0.48, -0.15, 0.04, 0.14);
  x.fillStyle = BRASS; x.fillRect(0.64, -0.29, 0.03, 0.045);
  // the cylinder and its flutes
  x.fillStyle = grad(x, 0, -0.31, 0, -0.03, [[0, '#e2e7ec'], [1, '#5a616b']]);
  rr(x, -0.42, -0.3, 0.36, 0.26, 0.06); x.fill();
  x.fillStyle = 'rgba(40,44,52,0.45)'; for (const yy of [-0.25, -0.18, -0.11]) x.fillRect(-0.39, yy, 0.3, 0.022);
  // the frame, its top strap, the hammer
  x.fillStyle = grad(x, 0, -0.33, 0, -0.02, [[0, '#dde2e8'], [1, '#6a717b']]);
  x.fillRect(-0.58, -0.17, 0.2, 0.15);
  x.fillRect(-0.46, -0.335, 0.44, 0.045);
  x.fillStyle = IRON_D;
  x.beginPath(); x.moveTo(-0.52, -0.17); x.lineTo(-0.63, -0.33); x.lineTo(-0.55, -0.35); x.lineTo(-0.45, -0.18); x.closePath(); x.fill();
  // the brass trigger guard, the walnut grip and its steel butt cap
  x.strokeStyle = BRASS; x.lineWidth = 0.035; x.beginPath(); x.arc(-0.38, -0.01, 0.08, 0, PI); x.stroke();
  x.fillStyle = grad(x, -0.7, 0, -0.4, 0, [[0, WOOD_D], [1, '#9a6232']]);
  x.beginPath(); x.moveTo(-0.58, -0.04); x.lineTo(-0.42, -0.02); x.lineTo(-0.6, 0.44); x.lineTo(-0.85, 0.4); x.closePath(); x.fill();
  x.fillStyle = STEEL;
  x.beginPath(); x.moveTo(-0.6, 0.44); x.lineTo(-0.85, 0.4); x.lineTo(-0.87, 0.46); x.lineTo(-0.61, 0.5); x.closePath(); x.fill();
  x.fillStyle = BRASS; circle(x, -0.6, 0.2, 0.03); x.fill();
  x.restore();
}
// the shoulder stock: the butt at bottom left, the brass yoke at top right
function stock(x) {
  x.fillStyle = grad(x, 0, -0.2, 0, 0.3, [[0, '#a8703c'], [0.6, '#6a3e1a'], [1, WOOD_D]]);
  x.beginPath();
  x.moveTo(0.76, -0.07); x.lineTo(0.2, -0.1); x.lineTo(-0.96, -0.2); x.lineTo(-1.0, 0.3);
  x.quadraticCurveTo(-0.3, 0.12, 0.3, 0.05); x.lineTo(0.76, 0.05); x.closePath(); x.fill();
  // the grain
  x.strokeStyle = 'rgba(40,20,6,0.35)'; x.lineWidth = 0.014;
  for (const k of [-0.1, 0.0, 0.1]) { x.beginPath(); x.moveTo(0.6, k * 0.4 - 0.02); x.quadraticCurveTo(-0.2, k - 0.02, -0.92, k * 1.6 + 0.02); x.stroke(); }
  // a brass tang along the comb, a side screw, the buttplate, a sling ring
  x.fillStyle = BRASS; x.fillRect(0.3, -0.11, 0.42, 0.03);
  circle(x, -0.1, 0.0, 0.035); x.fill();
  x.beginPath(); x.moveTo(-0.96, -0.2); x.lineTo(-1.04, -0.21); x.lineTo(-1.08, 0.31); x.lineTo(-1.0, 0.3); x.closePath(); x.fill();
  x.strokeStyle = BRASS; x.lineWidth = 0.025; circle(x, -0.35, 0.22, 0.05); x.stroke();
  // the yoke: a collar on the neck, two cheek plates reaching forward, the clamp screw and its wing
  x.fillStyle = grad(x, 0, -0.15, 0, 0.12, [[0, '#ffe08a'], [1, BRASS_D]]);
  x.fillRect(0.7, -0.12, 0.12, 0.22);
  x.beginPath(); x.moveTo(0.82, -0.12); x.lineTo(1.04, -0.16); x.lineTo(1.06, -0.06); x.lineTo(0.82, -0.04); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(0.82, 0.02); x.lineTo(1.04, 0.04); x.lineTo(1.04, 0.12); x.lineTo(0.82, 0.1); x.closePath(); x.fill();
  x.fillStyle = IRON; circle(x, 0.96, -0.01, 0.04); x.fill();
  x.fillRect(0.94, -0.2, 0.04, 0.1);
}
// the spontoon: an ash staff, brass ferrule and bands, a leaf head over a crossbar, a crimson tassel
function spontoon(x) {
  pole(x, -1.1, 0.5, 0.065, '#c49a62', '#7a5634');
  x.fillStyle = BRASS;
  x.beginPath(); x.moveTo(-1.1, -0.04); x.lineTo(-1.2, 0); x.lineTo(-1.1, 0.04); x.closePath(); x.fill();
  x.fillRect(-1.12, -0.045, 0.08, 0.09);
  for (const b of [-0.6, -0.25]) x.fillRect(b, -0.045, 0.035, 0.09);
  // the tassel hanging from below the socket
  x.strokeStyle = '#b01a24'; x.lineWidth = 0.024;
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0.42, 0.03); x.quadraticCurveTo(0.4 - i * 0.02, 0.15, 0.32 - i * 0.03, 0.3); x.stroke(); }
  x.fillStyle = GILT; circle(x, 0.42, 0.04, 0.04); x.fill();
  // langets, socket and knop
  x.fillStyle = IRON; x.fillRect(0.3, -0.04, 0.26, 0.08); x.fillRect(0.5, -0.055, 0.1, 0.11);
  x.fillStyle = BRASS; x.fillRect(0.48, -0.06, 0.03, 0.12); circle(x, 0.64, 0, 0.045); x.fill();
  // the crossbar and its finials
  x.fillStyle = IRON; x.fillRect(0.68, -0.2, 0.035, 0.4);
  x.fillStyle = BRASS; circle(x, 0.697, -0.21, 0.035); x.fill(); circle(x, 0.697, 0.21, 0.035); x.fill();
  // the leaf head and its midrib
  x.fillStyle = grad(x, 0, -0.14, 0, 0.14, [[0, '#ffffff'], [0.5, STEEL], [1, '#7e8792']]);
  x.beginPath(); x.moveTo(0.71, -0.02);
  x.bezierCurveTo(0.78, -0.17, 0.92, -0.16, 1.04, -0.06); x.quadraticCurveTo(1.12, -0.02, 1.19, 0);
  x.quadraticCurveTo(1.12, 0.02, 1.04, 0.06); x.bezierCurveTo(0.92, 0.16, 0.78, 0.17, 0.71, 0.02); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(90,96,108,0.8)'; x.lineWidth = 0.016;
  x.beginPath(); x.moveTo(0.74, 0); x.lineTo(1.14, 0); x.stroke();
}
// the officer's dirk: an ebony grip bound in gilt, a gilt guard and pommel with a ruby, a blued-and-gilt blade
function ornKnife(x) {
  // the blade
  x.fillStyle = bladeGrad(x, -0.1, 0.1);
  x.beginPath(); x.moveTo(0.12, -0.085); x.lineTo(0.7, -0.07); x.quadraticCurveTo(0.88, -0.05, 1.08, 0); x.quadraticCurveTo(0.88, 0.05, 0.7, 0.07); x.lineTo(0.12, 0.085); x.closePath(); x.fill();
  // the etched panel and its gilt vine
  x.fillStyle = '#2a3e86';
  x.beginPath(); x.moveTo(0.2, 0); x.quadraticCurveTo(0.24, -0.05, 0.5, -0.05); x.quadraticCurveTo(0.76, -0.05, 0.84, 0); x.quadraticCurveTo(0.76, 0.05, 0.5, 0.05); x.quadraticCurveTo(0.24, 0.05, 0.2, 0); x.fill();
  x.strokeStyle = GILT; x.lineWidth = 0.014;
  x.beginPath(); for (let i = 0; i <= 24; i++) { const t = 0.24 + i * 0.024; const yy = Math.sin(i * 0.9) * 0.022; i ? x.lineTo(t, yy) : x.moveTo(t, yy); } x.stroke();
  x.lineWidth = 0.01; for (const t of [0.3, 0.45, 0.6, 0.75]) { x.beginPath(); x.arc(t, 0, 0.02, 0, PI * 1.5); x.stroke(); }
  // the guard with its finials and a blue stone
  x.fillStyle = grad(x, 0, -0.25, 0, 0.25, [[0, '#ffe8a0'], [1, GILT_D]]);
  x.fillRect(0.06, -0.24, 0.07, 0.48);
  circle(x, 0.095, -0.26, 0.045); x.fill(); circle(x, 0.095, 0.26, 0.045); x.fill();
  x.fillStyle = '#3a5ae0'; x.beginPath(); x.moveTo(0.095, -0.05); x.lineTo(0.125, 0); x.lineTo(0.095, 0.05); x.lineTo(0.065, 0); x.closePath(); x.fill();
  // the ebony grip and its gilt wire
  x.fillStyle = grad(x, 0, -0.08, 0, 0.08, [[0, '#4a3a34'], [1, '#0c0806']]);
  rr(x, -0.6, -0.08, 0.66, 0.16, 0.06); x.fill();
  x.fillStyle = GILT; for (let i = 0; i < 5; i++) x.fillRect(-0.52 + i * 0.12, -0.08, 0.03, 0.16);
  x.fillRect(0.02, -0.095, 0.05, 0.19);
  // the pommel and its ruby
  x.fillStyle = grad(x, 0, -0.14, 0, 0.14, [[0, '#ffe8a0'], [1, GILT_D]]);
  circle(x, -0.7, 0, 0.13); x.fill();
  const r = x.createRadialGradient(-0.72, -0.03, 0.005, -0.7, 0, 0.07);
  r.addColorStop(0, '#ffb0b8'); r.addColorStop(0.4, '#e01030'); r.addColorStop(1, '#500010');
  x.fillStyle = r; x.beginPath(); x.moveTo(-0.7, -0.07); x.lineTo(-0.64, 0); x.lineTo(-0.7, 0.07); x.lineTo(-0.76, 0); x.closePath(); x.fill();
}
// the magician's pistol: black lacquer, gilt scrolls, a flared brass bell glowing violet, a gold star on the grip
function magicPistol(x) {
  x.save();
  x.translate(0.08, 0);
  // the violet glow about the mouth
  noShadow(x, () => {
    const gl = x.createRadialGradient(0.62, -0.15, 0.01, 0.62, -0.15, 0.32);
    gl.addColorStop(0, 'rgba(230,190,255,0.95)'); gl.addColorStop(0.35, 'rgba(170,90,255,0.55)'); gl.addColorStop(1, 'rgba(120,40,220,0)');
    x.fillStyle = gl; circle(x, 0.62, -0.15, 0.32); x.fill();
  });
  // the lacquered barrel and its gilt bands
  x.fillStyle = grad(x, 0, -0.2, 0, -0.1, [[0, '#4a4256'], [0.4, '#15121a'], [1, '#050407']]);
  x.fillRect(-0.3, -0.2, 0.74, 0.1);
  x.fillStyle = GILT; for (const b of [-0.1, 0.1, 0.3]) x.fillRect(b, -0.21, 0.03, 0.12);
  // the bell, its lip and the violet ring
  x.fillStyle = grad(x, 0, -0.27, 0, -0.03, [[0, '#ffe08a'], [1, BRASS_D]]);
  x.beginPath(); x.moveTo(0.42, -0.2); x.lineTo(0.6, -0.27); x.lineTo(0.6, -0.03); x.lineTo(0.42, -0.1); x.closePath(); x.fill();
  x.strokeStyle = '#d8a0ff'; x.lineWidth = 0.03;
  x.beginPath(); x.ellipse(0.61, -0.15, 0.035, 0.13, 0, 0, PI * 2); x.stroke();
  // the stock and lock, gilt scrolls along them
  x.fillStyle = grad(x, 0, -0.12, 0, 0, [[0, '#2a2430'], [1, '#050407']]);
  x.fillRect(-0.48, -0.12, 0.42, 0.1);
  x.strokeStyle = GILT; x.lineWidth = 0.014;
  for (const cx of [-0.38, -0.2]) { x.beginPath(); x.arc(cx, -0.07, 0.03, 0, PI * 1.6); x.stroke(); x.beginPath(); x.arc(cx + 0.07, -0.07, 0.03, PI, PI * 2.6); x.stroke(); }
  // the gilt hammer and guard
  x.fillStyle = GILT;
  x.beginPath(); x.moveTo(-0.42, -0.12); x.lineTo(-0.5, -0.25); x.lineTo(-0.43, -0.27); x.lineTo(-0.36, -0.13); x.closePath(); x.fill();
  x.strokeStyle = GILT; x.lineWidth = 0.035; x.beginPath(); x.arc(-0.27, 0, 0.08, 0, PI); x.stroke();
  // the black grip, its gilt cap and its star
  x.fillStyle = grad(x, -0.7, 0, -0.3, 0, [[0, '#050407'], [1, '#3a3442']]);
  x.beginPath(); x.moveTo(-0.45, -0.04); x.lineTo(-0.3, -0.02); x.lineTo(-0.48, 0.42); x.lineTo(-0.74, 0.38); x.closePath(); x.fill();
  x.fillStyle = GILT;
  x.beginPath(); x.moveTo(-0.48, 0.42); x.lineTo(-0.74, 0.38); x.lineTo(-0.75, 0.44); x.lineTo(-0.49, 0.48); x.closePath(); x.fill();
  x.fillStyle = grad(x, 0, 0.06, 0, 0.32, [[0, '#fff2b0'], [1, GILT_D]]);
  star(x, -0.53, 0.2, 0.11); x.fill();
  x.restore();
}
// the ammo box: an iron-bound chest with its lid thrown back, rows of shot in it, the fire pot on its end
function ammoBox(x, S) {
  const L = S * 0.24, R = S * 0.86, top = S * 0.52, bot = S * 0.84, back = S * 0.43;
  x.fillStyle = 'rgba(0,0,0,0.3)';
  x.beginPath(); x.ellipse((L + R) / 2 + S * 0.02, bot + S * 0.03, (R - L) * 0.55, S * 0.04, 0, 0, PI * 2); x.fill();
  // the lid, standing open behind
  x.fillStyle = grad(x, 0, S * 0.12, 0, back, [[0, '#7a4a22'], [1, '#4a2a10']]);
  x.beginPath(); x.moveTo(L + S * 0.02, back); x.lineTo(L + S * 0.06, S * 0.12); x.lineTo(R + S * 0.02, S * 0.12); x.lineTo(R - S * 0.02, back); x.closePath(); x.fill();
  x.strokeStyle = IRON_D; x.lineWidth = S * 0.025;
  for (const k of [0.3, 0.7]) { const xx = L + (R - L) * k; x.beginPath(); x.moveTo(xx, back); x.lineTo(xx + S * 0.035, S * 0.12); x.stroke(); }
  // the open top: the dark inside and three rows of shot, far to near
  x.fillStyle = '#24160a';
  x.beginPath(); x.moveTo(L + S * 0.02, back); x.lineTo(R - S * 0.02, back); x.lineTo(R, top); x.lineTo(L, top); x.closePath(); x.fill();
  const n = 5, step = (R - L - S * 0.1) / (n - 1), x0 = L + S * 0.05;
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * step;
    const g = x.createRadialGradient(cx - S * 0.012, back + S * 0.01, 1, cx, back + S * 0.025, S * 0.03);
    g.addColorStop(0, '#9ea2aa'); g.addColorStop(1, '#141518');
    x.fillStyle = g; circle(x, cx, back + S * 0.025, S * 0.028); x.fill();
  }
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * step;
    x.fillStyle = grad(x, cx - S * 0.025, 0, cx + S * 0.025, 0, [[0, '#6e7278'], [0.4, '#d4d8de'], [1, '#55595f']]);
    x.fillRect(cx - S * 0.025, back + S * 0.035, S * 0.05, S * 0.05);
    x.fillStyle = '#aeb3ba'; x.beginPath(); x.ellipse(cx, back + S * 0.035, S * 0.025, S * 0.009, 0, 0, PI * 2); x.fill();
  }
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * step, cy = top - S * 0.005;
    const g = x.createRadialGradient(cx - S * 0.012, cy - S * 0.015, 1, cx, cy, S * 0.032);
    g.addColorStop(0, '#a4a8b0'); g.addColorStop(1, '#202226');
    x.fillStyle = g; circle(x, cx, cy, S * 0.03); x.fill();
    x.fillStyle = BRASS; x.fillRect(cx - S * 0.008, cy - S * 0.038, S * 0.016, S * 0.012);
  }
  // the front of the chest, its iron corners, rim band and hasp
  x.fillStyle = grad(x, 0, top, 0, bot, [[0, '#9a6232'], [1, '#5a3418']]);
  x.fillRect(L, top, R - L, bot - top);
  x.strokeStyle = 'rgba(40,20,6,0.35)'; x.lineWidth = S * 0.008;
  for (const k of [0.35, 0.65]) { x.beginPath(); x.moveTo(L, top + (bot - top) * k); x.lineTo(R, top + (bot - top) * k); x.stroke(); }
  x.fillStyle = IRON;
  x.fillRect(L, top, R - L, S * 0.035);
  x.fillRect(L, top, S * 0.04, bot - top); x.fillRect(R - S * 0.04, top, S * 0.04, bot - top);
  x.fillRect((L + R) / 2 - S * 0.025, top, S * 0.05, S * 0.1);
  x.fillStyle = IRON_D; for (const xx of [L + S * 0.02, R - S * 0.02]) for (const yy of [top + S * 0.08, bot - S * 0.05]) { circle(x, xx, yy, S * 0.01); x.fill(); }
  // the fire pot on the left end: a bracket, the pot, its coals and flame
  const px = S * 0.13, py = S * 0.6;
  x.fillStyle = IRON_D; x.fillRect(px + S * 0.04, py + S * 0.02, L - px - S * 0.03, S * 0.03);
  x.fillStyle = grad(x, px - S * 0.07, 0, px + S * 0.07, 0, [[0, '#2d2f35'], [0.4, '#6a6e76'], [1, '#1e2024']]);
  x.beginPath(); x.moveTo(px - S * 0.075, py - S * 0.04); x.lineTo(px + S * 0.075, py - S * 0.04); x.lineTo(px + S * 0.05, py + S * 0.07); x.lineTo(px - S * 0.05, py + S * 0.07); x.closePath(); x.fill();
  noShadow(x, () => {
    const c = x.createRadialGradient(px, py - S * 0.04, 1, px, py - S * 0.04, S * 0.14);
    c.addColorStop(0, 'rgba(255,200,90,0.9)'); c.addColorStop(0.4, 'rgba(255,110,30,0.45)'); c.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = c; circle(x, px, py - S * 0.06, S * 0.14); x.fill();
    x.fillStyle = '#ff6a1a'; x.beginPath(); x.ellipse(px, py - S * 0.04, S * 0.065, S * 0.018, 0, 0, PI * 2); x.fill();
    const f = x.createRadialGradient(px, py - S * 0.1, 1, px, py - S * 0.09, S * 0.09);
    f.addColorStop(0, '#fff2b0'); f.addColorStop(0.4, '#ff9a2a'); f.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = f; x.beginPath(); x.ellipse(px, py - S * 0.12, S * 0.045, S * 0.09, 0, 0, PI * 2); x.fill();
  });
}
// the coehorn: a squat bronze tube on its trunnions, raised on a block bed with an iron handle
function pMortar(x, S) {
  x.fillStyle = 'rgba(0,0,0,0.3)';
  x.beginPath(); x.ellipse(S * 0.52, S * 0.86, S * 0.4, S * 0.045, 0, 0, PI * 2); x.fill();
  // the bed: the base plank, the cheek, an iron strap and bolts, the handle
  x.fillStyle = grad(x, 0, S * 0.68, 0, S * 0.85, [[0, '#9a7448'], [1, '#5e4428']]);
  x.fillRect(S * 0.1, S * 0.7, S * 0.82, S * 0.14);
  x.fillStyle = grad(x, 0, S * 0.56, 0, S * 0.7, [[0, '#a8805a'], [1, '#6e5032']]);
  x.fillRect(S * 0.26, S * 0.57, S * 0.52, S * 0.14);
  x.fillStyle = IRON_D;
  x.fillRect(S * 0.1, S * 0.7, S * 0.03, S * 0.14); x.fillRect(S * 0.89, S * 0.7, S * 0.03, S * 0.14);
  for (const xx of [0.34, 0.7]) { circle(x, S * xx, S * 0.63, S * 0.016); x.fill(); }
  x.strokeStyle = IRON; x.lineWidth = S * 0.022;
  x.beginPath(); x.arc(S * 0.52, S * 0.8, S * 0.07, 0, PI); x.stroke();
  // the tube, raised to its usual angle
  x.save();
  x.translate(S * 0.46, S * 0.54);
  x.rotate(-0.8);
  const B = grad(x, 0, -S * 0.15, 0, S * 0.15, [[0, '#e0b070'], [0.45, '#a8783e'], [1, '#5a3a18']]);
  x.fillStyle = B;
  x.beginPath(); x.arc(-S * 0.08, 0, S * 0.13, PI / 2, PI * 1.5); x.lineTo(S * 0.24, -S * 0.13); x.lineTo(S * 0.24, S * 0.13); x.closePath(); x.fill();
  x.fillRect(S * 0.22, -S * 0.155, S * 0.07, S * 0.31);
  x.fillRect(-S * 0.1, -S * 0.14, S * 0.04, S * 0.28);
  x.fillRect(S * 0.06, -S * 0.14, S * 0.035, S * 0.28);
  circle(x, -S * 0.22, 0, S * 0.025); x.fill();
  x.fillStyle = '#0a0806'; x.beginPath(); x.ellipse(S * 0.29, 0, S * 0.035, S * 0.12, 0, 0, PI * 2); x.fill();
  x.restore();
  // the trunnion and its capsquare
  x.fillStyle = '#c8985a'; circle(x, S * 0.46, S * 0.54, S * 0.045); x.fill();
  x.strokeStyle = IRON_D; x.lineWidth = S * 0.02; x.beginPath(); x.arc(S * 0.46, S * 0.54, S * 0.055, PI, PI * 2); x.stroke();
}
// a ball with highlights (the round shot's look), r in pixels
function ball(x, S, cx, cy, r, c0, c1, c2) {
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.beginPath(); x.ellipse(cx + S * 0.03, cy + r * 0.92, r * 0.9, r * 0.25, 0, 0, PI * 2); x.fill();
  const g = x.createRadialGradient(cx - r * 0.38, cy - r * 0.4, r * 0.05, cx, cy, r);
  g.addColorStop(0, c0); g.addColorStop(0.35, c1); g.addColorStop(1, c2);
  x.fillStyle = g;
  circle(x, cx, cy, r); x.fill();
}
// spherical case shot: a smaller iron ball, its seam, a brass fuse plug on top
function caseShot(x, S) {
  const cx = S * 0.5, cy = S * 0.55, r = S * 0.23;
  ball(x, S, cx, cy, r, '#a4a8b0', '#50535a', '#16171a');
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = S * 0.012;
  x.beginPath(); x.ellipse(cx, cy, r, r * 0.3, -0.4, 0, PI * 2); x.stroke();
  x.fillStyle = grad(x, cx - S * 0.06, 0, cx + S * 0.06, 0, [[0, BRASS_D], [0.4, '#ffe08a'], [1, BRASS_D]]);
  x.fillRect(cx - S * 0.06, cy - r - S * 0.04, S * 0.12, S * 0.07);
  x.fillStyle = '#ffe08a'; x.beginPath(); x.ellipse(cx, cy - r - S * 0.04, S * 0.06, S * 0.018, 0, 0, PI * 2); x.fill();
  x.fillStyle = '#3a2a10'; circle(x, cx, cy - r - S * 0.04, S * 0.016); x.fill();
}
// red-hot shot: a ball glowing orange through red, a heat halo about it
function hotShot(x, S) {
  const cx = S * 0.5, cy = S * 0.48, r = S * 0.27;
  noShadow(x, () => {
    const h = x.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.75);
    h.addColorStop(0, 'rgba(255,120,30,0.6)'); h.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = h; circle(x, cx, cy, r * 1.75); x.fill();
  });
  ball(x, S, cx, cy, r, '#fff2b0', '#ff8a24', '#7a1404');
  x.fillStyle = 'rgba(90,16,4,0.45)';
  for (const [dx, dy, k] of [[0.3, 0.2, 0.09], [-0.25, 0.45, 0.07], [0.45, -0.25, 0.06], [-0.4, -0.05, 0.05]]) { circle(x, cx + dx * r, cy + dy * r, r * k); x.fill(); }
}
// a canister can heated in the furnace: the tin glowing orange, the sabot charred, a heat halo
function hotCan(x, S) {
  const cx = S * 0.5, w = S * 0.4, top = S * 0.2, bot = S * 0.74, ry = S * 0.07;
  noShadow(x, () => {
    const h = x.createRadialGradient(cx, (top + bot) / 2, S * 0.15, cx, (top + bot) / 2, S * 0.48);
    h.addColorStop(0, 'rgba(255,120,30,0.55)'); h.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = h; circle(x, cx, (top + bot) / 2, S * 0.48); x.fill();
  });
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.beginPath(); x.ellipse(cx + S * 0.03, bot + S * 0.06, w * 0.6, ry, 0, 0, PI * 2); x.fill();
  x.fillStyle = '#2a140a';
  x.fillRect(cx - w / 2, bot - S * 0.1, w, S * 0.1);
  x.beginPath(); x.ellipse(cx, bot, w / 2, ry, 0, 0, PI); x.fill();
  x.fillStyle = grad(x, cx - w / 2, 0, cx + w / 2, 0, [[0, '#8a1a06'], [0.35, '#ffc060'], [1, '#7a1404']]);
  x.fillRect(cx - w / 2, top, w, bot - S * 0.1 - top);
  x.fillStyle = '#ff9a40';
  x.beginPath(); x.ellipse(cx, top, w / 2, ry, 0, 0, PI * 2); x.fill();
  x.strokeStyle = 'rgba(120,20,0,0.5)'; x.lineWidth = S * 0.012;
  x.beginPath(); x.ellipse(cx, top, w / 2, ry, 0, 0, PI * 2); x.stroke();
  x.fillStyle = 'rgba(120,24,4,0.5)';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { circle(x, cx - w * 0.33 + i * w * 0.22, top + S * 0.12 + r * S * 0.12, S * 0.025); x.fill(); }
  // heat shimmer over the lid
  x.strokeStyle = 'rgba(255,200,120,0.5)'; x.lineWidth = S * 0.012;
  for (const dx of [-0.08, 0, 0.08]) {
    x.beginPath(); x.moveTo(cx + S * dx, top - S * 0.08);
    x.bezierCurveTo(cx + S * (dx + 0.03), top - S * 0.12, cx + S * (dx - 0.03), top - S * 0.15, cx + S * dx, top - S * 0.19); x.stroke();
  }
}

// ---- the Naval map: the seaman's prepackaged powder (an oilskin pouch, paper cartridges peeking out), and the
// ironclads' rounds: an empty charge (a canvas powder bag), chain shot, bar shot, grapeshot (a stand of balls)
function prepack(x, S) {
  const cx = S / 2, cy = S * 0.56;
  for (let i = 0; i < 4; i++) {
    x.fillStyle = i % 2 ? '#e8dcb8' : '#d8c8a0';
    x.save(); x.translate(cx - S * 0.15 + i * S * 0.1, cy - S * 0.2); x.rotate(-0.15 + i * 0.1);
    x.fillRect(-S * 0.035, -S * 0.16, S * 0.07, S * 0.24);
    x.fillStyle = '#5a4a30'; x.fillRect(-S * 0.035, -S * 0.17, S * 0.07, S * 0.03);
    x.restore();
  }
  x.fillStyle = '#2e3a2c';
  x.beginPath(); x.moveTo(cx - S * 0.3, cy - S * 0.08); x.lineTo(cx + S * 0.3, cy - S * 0.08); x.lineTo(cx + S * 0.26, cy + S * 0.26); x.lineTo(cx - S * 0.26, cy + S * 0.26); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(cx - S * 0.26, cy - S * 0.04, S * 0.52, S * 0.04);
  x.fillStyle = '#1e281c'; x.beginPath(); x.moveTo(cx - S * 0.3, cy - S * 0.08); x.lineTo(cx + S * 0.3, cy - S * 0.08); x.lineTo(cx, cy + S * 0.08); x.closePath(); x.fill();
  x.fillStyle = BRASS_C; circle(x, cx, cy + S * 0.05, S * 0.03); x.fill();
}
const BRASS_C = '#d8ad4a';
function iball(x, cx, cy, r) {
  const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#8a8e96'); g.addColorStop(1, '#222428');
  x.fillStyle = g; circle(x, cx, cy, r); x.fill();
}
function charge(x, S) {
  const cx = S / 2, cy = S * 0.55;
  x.fillStyle = '#d8ceb0';
  x.beginPath(); x.ellipse(cx, cy, S * 0.17, S * 0.26, 0.5, 0, PI * 2); x.fill();
  x.strokeStyle = '#8a7a58'; x.lineWidth = S * 0.02;
  for (const k of [-0.1, 0, 0.1]) { x.beginPath(); x.ellipse(cx + S * k * 0.8, cy - S * k * 0.6, S * 0.16, S * 0.04, 0.5 + PI / 2, 0, PI * 2); x.stroke(); }
  x.fillStyle = '#5a4a30'; x.fillRect(cx + S * 0.08, cy - S * 0.3, S * 0.06, S * 0.08);
}
function chainShot(x, S) {
  iball(x, S * 0.3, S * 0.62, S * 0.13); iball(x, S * 0.7, S * 0.38, S * 0.13);
  x.strokeStyle = '#4a4c52'; x.lineWidth = S * 0.025;
  for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; x.beginPath(); x.ellipse(S * (0.38 + 0.24 * t), S * (0.57 - 0.14 * t) + Math.sin(t * PI) * S * 0.05, S * 0.035, S * 0.02, i % 2 ? 0 : PI / 2, 0, PI * 2); x.stroke(); }
}
function barShot(x, S) {
  x.save(); x.translate(S / 2, S / 2); x.rotate(-0.6);
  x.fillStyle = '#3a3c42'; x.fillRect(-S * 0.25, -S * 0.04, S * 0.5, S * 0.08);
  for (const e of [-1, 1]) { iball(x, e * S * 0.25, 0, S * 0.15); }
  x.restore();
}
function grapeShot(x, S) {
  x.fillStyle = '#6a4a26'; x.fillRect(S * 0.28, S * 0.74, S * 0.44, S * 0.06);
  x.fillStyle = '#5a3a1e'; x.fillRect(S * 0.48, S * 0.24, S * 0.04, S * 0.52);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) iball(x, S * (0.36 + i * 0.14), S * (0.66 - r * 0.15), S * 0.075);
}

export function paintNewKit(x, S, kind) {
  switch (kind) {
    case 'prepack': prepack(x, S); return true;
    case 'ncharge': charge(x, S); return true;
    case 'nchain': chainShot(x, S); return true;
    case 'nbar': barShot(x, S); return true;
    case 'ngrape': grapeShot(x, S); return true;
    case 'steelrev': diag(x, S, steelRev, -0.25); return true;
    case 'stock': diag(x, S, stock); return true;
    case 'spontoon': diag(x, S, spontoon); return true;
    case 'ornknife': diag(x, S, ornKnife); return true;
    case 'magicpistol': diag(x, S, magicPistol, -0.25); return true;
    case 'ammobox': ammoBox(x, S); return true;
    case 'pmortar': pMortar(x, S); return true;
    case 'caseshot': caseShot(x, S); return true;
    case 'hotshot': hotShot(x, S); return true;
    case 'hotcan': hotCan(x, S); return true;
    default: return false;
  }
}
