// Spell glyphs: one canvas drawing per spell, shared by the HUD and the spellbook's page.
//   Ignis (up)    - the alchemist's fire triangle with a flame curling up inside it
//   Float (down)  - a bubble borne on two swept-up wings
//   Tempo (right) - an hourglass inside a ring, a tick mark at its rim
//   Stick (left)  - a spiral pinned through by a nail
//   Mend (diagonal, the Warlock's grimoire only) - a wound closed with three stitches, in a ring
//   Hide (diagonal down, the pocket knife only)   - a closed eye inside a broken ring
//   Charge (diagonal, the officer only)            - two crossed sabres under a forward chevron, in a broken ring
import { SPELLS } from '../shared/combat.js';

const TAU = Math.PI * 2;

// Draw spell `id` centred on (cx, cy) within a box `size` across.
export function drawGlyph(x, id, cx, cy, size, color = SPELLS[id].color, width = size * 0.07) {
  const r = size / 2;
  x.save();
  x.translate(cx, cy);
  x.strokeStyle = color;
  x.fillStyle = color;
  x.lineWidth = width;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.beginPath();
  if (id === 0) {
    // Ignis: triangle, flame tongue inside
    x.moveTo(0, -r * 0.86);
    x.lineTo(r * 0.8, r * 0.62);
    x.lineTo(-r * 0.8, r * 0.62);
    x.closePath();
    x.stroke();
    x.beginPath();
    x.moveTo(0, r * 0.45);
    x.bezierCurveTo(-r * 0.38, r * 0.3, -r * 0.2, -r * 0.05, 0, -r * 0.36);
    x.bezierCurveTo(r * 0.04, -r * 0.08, r * 0.3, r * 0.02, r * 0.18, r * 0.28);
    x.quadraticCurveTo(r * 0.12, r * 0.44, 0, r * 0.45);
    x.fill();
  } else if (id === 1) {
    // Float: orb with two wings
    x.arc(0, r * 0.2, r * 0.27, 0, TAU);
    x.stroke();
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(s * r * 0.3, r * 0.12);
      x.quadraticCurveTo(s * r * 0.62, r * 0.05, s * r * 0.86, -r * 0.62);
      x.quadraticCurveTo(s * r * 0.62, -r * 0.3, s * r * 0.5, -r * 0.18);
      x.quadraticCurveTo(s * r * 0.6, -r * 0.05, s * r * 0.36, -r * 0.02);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(-r * 0.34, r * 0.78);
    x.lineTo(r * 0.34, r * 0.78);
    x.stroke();
  } else if (id === 2) {
    // Tempo: ring, hourglass, tick
    x.arc(0, 0, r * 0.82, 0, TAU);
    x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.36, -r * 0.5);
    x.lineTo(r * 0.36, -r * 0.5);
    x.lineTo(-r * 0.36, r * 0.5);
    x.lineTo(r * 0.36, r * 0.5);
    x.closePath();
    x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.15, r * 0.5);
    x.lineTo(0, r * 0.22);
    x.lineTo(r * 0.15, r * 0.5);
    x.fill();
    x.beginPath();
    x.moveTo(r * 0.82, 0);
    x.lineTo(r * 1.0, 0);
    x.stroke();
  } else if (id === 4) {
    // Mend: a wound closed with three stitches, inside a ring
    x.arc(0, 0, r * 0.84, 0, TAU);
    x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.08, -r * 0.6);
    x.lineTo(r * 0.1, -r * 0.3);
    x.lineTo(-r * 0.1, 0);
    x.lineTo(r * 0.1, r * 0.3);
    x.lineTo(-r * 0.06, r * 0.6);
    x.stroke();
    for (const k of [-0.42, 0, 0.42]) {
      x.beginPath();
      x.moveTo(-r * 0.34, r * (k - 0.1));
      x.lineTo(r * 0.34, r * (k + 0.1));
      x.stroke();
    }
  } else if (id === 5) {
    // Hide: a closed eye (the lid and its lashes) inside a broken ring
    x.arc(0, 0, r * 0.84, -Math.PI * 0.85, -Math.PI * 0.15);
    x.stroke();
    x.beginPath();
    x.arc(0, 0, r * 0.84, Math.PI * 0.15, Math.PI * 0.85);
    x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.6, -r * 0.02);
    x.quadraticCurveTo(0, r * 0.42, r * 0.6, -r * 0.02);
    x.stroke();
    for (const k of [-0.36, -0.12, 0.12, 0.36]) {
      const px = r * k, py = r * (0.2 - Math.abs(k) * 0.35);
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px * 1.15, py + r * 0.2);
      x.stroke();
    }
  } else if (id === 6) {
    // Charge: two crossed sabres over a chevron pointing forward, inside a ring broken at the top
    x.arc(0, 0, r * 0.86, -Math.PI * 0.38, Math.PI * 1.38);
    x.stroke();
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(s * r * 0.58, r * 0.5);
      x.quadraticCurveTo(s * r * 0.1, 0, -s * r * 0.4, -r * 0.62);
      x.stroke();
      x.beginPath();
      x.moveTo(s * r * 0.36, r * 0.24);
      x.lineTo(s * r * 0.62, r * 0.32);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(-r * 0.3, -r * 0.62);
    x.lineTo(0, -r * 0.95);
    x.lineTo(r * 0.3, -r * 0.62);
    x.stroke();
  } else {
    // Stick: spiral with a nail through it
    const turns = 2.4;
    for (let i = 0; i <= 60; i++) {
      const k = i / 60, a = k * turns * TAU, rr = r * 0.08 + k * r * 0.62;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.92, -r * 0.92);
    x.lineTo(r * 0.62, r * 0.62);
    x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.92 - width, -r * 0.62);
    x.lineTo(-r * 0.62, -r * 0.92 - width);
    x.stroke();
  }
  x.restore();
}

// A small HUD canvas showing one glyph (or an empty slot when id < 0)
export function glyphIcon(id, px = 40, glow = true) {
  const c = document.createElement('canvas');
  c.width = c.height = px * 2;
  c.style.width = c.style.height = `${px}px`;
  paintIcon(c, id, glow);
  return c;
}
export function paintIcon(c, id, glow = true) {
  const x = c.getContext('2d');
  const s = c.width;
  x.clearRect(0, 0, s, s);
  if (id < 0 || id == null) return;
  if (glow) {
    x.shadowColor = SPELLS[id].color;
    x.shadowBlur = s * 0.12;
  }
  drawGlyph(x, id, s / 2, s / 2, s * 0.7);
}
