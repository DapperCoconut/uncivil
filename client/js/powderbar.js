// The powder flask on the HUD: a glass-fronted box holding a pile of real black-powder grains.
// Reloading scoops powder out (a dip that slumps back level, with grains flung up), and refilling pours it in
// (grains fall from the lid and pile up). The pile is a column heightmap that relaxes to its angle of repose.
import { POWDER } from '../shared/combat.js';

const COLS = 96;
const REPOSE = 0.9; // the steepest slope (px per column) the pile holds

export class PowderBar {
  constructor(canvas) {
    this.c = canvas;
    this.x = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    // the inside of the box
    this.ix = 12; this.iy = 24; this.iw = this.W - 24; this.ih = this.H - 34;
    this.h = new Float32Array(COLS).fill(this.ih);
    this.target = 1;
    this.shownN = POWDER.max;
    this.grains = []; // loose grains in flight: {x, y, vx, vy, land}
    this.scoopX = 0.5;
    this.scoopT = 0;
    this.pourX = 0.5;
    this.pattern = this.makePattern();
    this.lastText = '';
    this.t = 0;
    // premium powder (blue), shown as a layer heaped on top of the black: amount, and its shown thickness (0..1)
    this.premium = 0;
    this.premK = 0;
    this.bluePattern = this.makePattern(true);
  }
  setPremium(n) {
    this.premium = Math.max(0, n || 0);
  }
  // a tile of dark, glinting grains
  makePattern(blue = false) {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = blue ? '#173a8f' : '#17130f';
    x.fillRect(0, 0, 48, 48);
    for (let i = 0; i < 520; i++) {
      const v = Math.random();
      if (blue) x.fillStyle = v < 0.1 ? '#a8d0ff' : v < 0.4 ? '#2a5ad8' : v < 0.7 ? '#0e2a6a' : '#3a7aff';
      else x.fillStyle = v < 0.08 ? '#6b6258' : v < 0.35 ? '#2c2620' : v < 0.7 ? '#0c0a08' : '#3a332b';
      const s = Math.random() < 0.8 ? 1.5 : 2.5;
      x.fillRect(Math.random() * 48, Math.random() * 48, s, s);
    }
    return this.x.createPattern(c, 'repeat');
  }
  volume() {
    let v = 0;
    for (let i = 0; i < COLS; i++) v += this.h[i];
    return v / (COLS * this.ih);
  }
  // amount 0..POWDER.max
  set(amount) {
    const t = Math.max(0, Math.min(1, amount / POWDER.max));
    if (t < this.target - 0.004) {
      // a scoop: dig at a fresh spot
      this.scoopX = 0.2 + Math.random() * 0.6;
      this.scoopT = 0.5;
    } else if (t > this.target + 0.004) this.pourX = 0.15 + Math.random() * 0.7;
    this.target = t;
    this.amount = amount;
  }
  update(dt) {
    this.t += dt;
    const h = this.h, ih = this.ih;
    const cur = this.volume();
    const diff = this.target - cur;
    const colW = this.iw / COLS;
    if (diff < -0.002) {
      // scoop out of the dip, flinging a few grains up
      const take = Math.min(-diff, dt * 1.6) * COLS * ih;
      const c0 = this.scoopX * COLS, spread = 7;
      let wsum = 0;
      const w = new Float32Array(COLS);
      for (let i = 0; i < COLS; i++) { w[i] = Math.exp(-((i - c0) ** 2) / (2 * spread * spread)) * (h[i] > 0.5 ? 1 : 0); wsum += w[i]; }
      if (wsum < 1e-3) for (let i = 0; i < COLS; i++) { w[i] = h[i] > 0.5 ? 1 : 0; wsum += w[i]; }
      if (wsum > 0) for (let i = 0; i < COLS; i++) h[i] = Math.max(0, h[i] - (take * w[i]) / wsum);
      if (Math.random() < 0.9) {
        const i = Math.max(0, Math.min(COLS - 1, Math.round(c0 + (Math.random() - 0.5) * spread * 2)));
        this.grains.push({ x: this.ix + i * colW, y: this.iy + ih - h[i], vx: (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 90, land: false });
      }
    } else if (diff > 0.002) {
      // pour: the volume drops in as grains that land on the pile
      const add = Math.min(diff, dt * 0.7) * COLS * ih;
      const c0 = this.pourX * COLS, spread = 10;
      let wsum = 0;
      const w = new Float32Array(COLS);
      for (let i = 0; i < COLS; i++) { w[i] = Math.exp(-((i - c0) ** 2) / (2 * spread * spread)); wsum += w[i]; }
      for (let i = 0; i < COLS; i++) h[i] = Math.min(ih, h[i] + (add * w[i]) / wsum);
      for (let k = 0; k < 3; k++) {
        const i = Math.round(c0 + (Math.random() - 0.5) * spread * 2.2);
        this.grains.push({ x: this.ix + Math.max(0, Math.min(COLS - 1, i)) * colW, y: this.iy - 4, vx: (Math.random() - 0.5) * 8, vy: 40 + Math.random() * 30, land: true });
      }
    }
    // the pile slumps back towards level
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < COLS - 1; i++) {
        const d = h[i] - h[i + 1];
        if (Math.abs(d) > REPOSE) {
          const m = (Math.abs(d) - REPOSE) * 0.25 * Math.sign(d);
          h[i] -= m;
          h[i + 1] += m;
        }
      }
    }
    // loose grains
    for (let i = this.grains.length - 1; i >= 0; i--) {
      const g = this.grains[i];
      g.vy += 520 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      const col = Math.max(0, Math.min(COLS - 1, Math.round((g.x - this.ix) / colW)));
      const surf = this.iy + ih - h[col];
      if ((g.vy > 0 && g.y >= surf) || g.y > this.iy + ih || g.x < this.ix || g.x > this.ix + this.iw) this.grains.splice(i, 1);
    }
    if (this.grains.length > 90) this.grains.splice(0, this.grains.length - 90);
    this.premK += (Math.min(1, this.premium / POWDER.max) - this.premK) * Math.min(1, dt * 3);
    this.draw();
  }
  draw() {
    const x = this.x, W = this.W, H = this.H, { ix, iy, iw, ih } = this;
    x.clearRect(0, 0, W, H);
    // brass-bound box
    const frame = x.createLinearGradient(0, 0, 0, H);
    frame.addColorStop(0, '#6b4a22');
    frame.addColorStop(0.5, '#3e2812');
    frame.addColorStop(1, '#24160a');
    x.fillStyle = frame;
    roundRect(x, 2, 2, W - 4, H - 4, 10);
    x.fill();
    x.strokeStyle = '#c9a14a';
    x.lineWidth = 2.5;
    x.stroke();
    // the glass, dark inside
    const glass = x.createLinearGradient(0, iy, 0, iy + ih);
    glass.addColorStop(0, 'rgba(214, 186, 130, 0.92)');
    glass.addColorStop(1, 'rgba(150, 118, 70, 0.92)');
    x.fillStyle = glass;
    x.fillRect(ix, iy, iw, ih);
    // the powder pile
    const colW = iw / (COLS - 1);
    x.save();
    x.beginPath();
    x.rect(ix, iy, iw, ih);
    x.clip();
    x.beginPath();
    x.moveTo(ix, iy + ih);
    for (let i = 0; i < COLS; i++) {
      const n = Math.sin(i * 1.7 + this.t * 0.3) * 0.35 + Math.sin(i * 4.1) * 0.3; // a grainy, uneven top
      x.lineTo(ix + i * colW, iy + ih - Math.max(0, this.h[i] + (this.h[i] > 0.5 ? n : 0)));
    }
    x.lineTo(ix + iw, iy + ih);
    x.closePath();
    x.fillStyle = this.pattern;
    x.fill();
    // premium powder: a blue layer heaped on top of the black
    if (this.premK > 0.004) {
      const th = this.premK * ih;
      x.beginPath();
      for (let i = 0; i < COLS; i++) {
        const y = iy + ih - this.h[i];
        if (i === 0) x.moveTo(ix, y);
        else x.lineTo(ix + i * colW, y);
      }
      for (let i = COLS - 1; i >= 0; i--) {
        const n = Math.sin(i * 2.3 + this.t * 0.5) * 0.5;
        x.lineTo(ix + i * colW, iy + ih - this.h[i] - th - n);
      }
      x.closePath();
      x.fillStyle = this.bluePattern;
      x.fill();
    }
    // a faint sheen along the surface
    x.strokeStyle = 'rgba(90, 80, 70, 0.9)';
    x.lineWidth = 1.6;
    x.beginPath();
    for (let i = 0; i < COLS; i++) {
      const y = iy + ih - this.h[i];
      if (i === 0) x.moveTo(ix, y);
      else x.lineTo(ix + i * colW, y);
    }
    x.stroke();
    // loose grains
    x.fillStyle = '#2a241e';
    for (const g of this.grains) x.fillRect(g.x - 1, g.y - 1, 2.2, 2.2);
    x.fillStyle = 'rgba(150, 140, 125, 0.8)';
    for (let i = 0; i < this.grains.length; i += 4) x.fillRect(this.grains[i].x - 0.6, this.grains[i].y - 0.6, 1.2, 1.2);
    x.restore();
    // glass glint and gauge ticks
    const shine = x.createLinearGradient(0, iy, 0, iy + ih * 0.5);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    x.fillStyle = shine;
    x.fillRect(ix, iy, iw, ih * 0.5);
    x.strokeStyle = 'rgba(90, 60, 20, 0.6)';
    x.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) {
      const tx = ix + (iw * k) / 4;
      x.beginPath();
      x.moveTo(tx, iy + ih);
      x.lineTo(tx, iy + ih - 6);
      x.stroke();
    }
    x.strokeStyle = '#1a0f06';
    x.lineWidth = 2;
    x.strokeRect(ix, iy, iw, ih);
    // label
    const n = Math.max(0, Math.round(this.amount ?? POWDER.max));
    x.font = '17px Rye, serif';
    x.textBaseline = 'middle';
    x.fillStyle = '#e0b955';
    x.textAlign = 'left';
    x.fillText('POWDER', ix + 2, 13);
    x.textAlign = 'right';
    x.fillStyle = n < 15 ? '#ff8a6a' : '#f0e0c0';
    const pn = Math.round(this.premium);
    if (pn > 0) {
      x.fillStyle = '#7ab4ff';
      x.fillText(`+${pn}`, ix + iw - 2, 13);
      const w = x.measureText(`+${pn}`).width;
      x.fillStyle = n < 15 ? '#ff8a6a' : '#f0e0c0';
      x.fillText(`${n} `, ix + iw - 2 - w, 13);
    } else x.fillText(`${n}`, ix + iw - 2, 13);
  }
}

function roundRect(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}
