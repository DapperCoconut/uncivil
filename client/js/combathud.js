// Blood drop, weapon slots, low-blood / critical screen effects, hit markers, damage direction, death screen.
import { MAX_BLOOD, MUSKET, SABRE, SPELLBOOK, SPELLS, MAX_GLYPHS, SWAB_W, SHOT_W, ITEM_W, castCanGrow, bookKeys, PREPACK } from '../shared/combat.js';
import { paintItem } from './inventory.js';
import * as SFX from './audio.js';
import { glyphIcon, paintIcon } from './spells.js';
import { PowderBar } from './powderbar.js';

const $ = (id) => document.getElementById(id);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// drop geometry in SVG units: liquid spans y = 120 (empty) .. 6 (full)
const levelY = (hp) => 120 - clamp01(hp / MAX_BLOOD) * 114;

export class CombatHud {
  constructor(canvas) {
    this.canvas = canvas;
    this.el = {
      blood: $('blood'), num: $('bloodNum'), bleed: $('bleedNum'), wave: $('bloodWave'), wave2: $('bloodWave2'), band: $('bleedBand'),
      low: $('lowBlood'), flash: $('hurtFlash'), grain: $('grain'), crit: $('critVignette'), hit: $('hitmarker'), dirs: $('dmgDirs'),
      slash: $('slashDir'), bar: $('weaponBar'), slot0: $('slot0'), slot1: $('slot1'), mstate: $('musketState'), rbar: $('reloadBar'),
      death: $('deathScreen'), deathBy: $('deathBy'), deathTimer: $('deathTimer'),
      gname: document.querySelector('#slot0 .wname'), charge: $('chargeBar'), chFill: $('chargeFill'), chText: $('chargeText'), glow: $('chargeGlow'),
      sname: document.querySelector('#slot1 .wname'), sstate: $('sabreState'), bname: document.querySelector('#slot2 .wname'),
      slot2: $('slot2'), bookState: $('bookState'), manaBar: $('manaBar'), spell: $('spellHud'), hint: $('spellHint'),
      slotI: $('slotI'), itemName: $('itemName'), itemState: $('itemState'), itemBar: $('itemBar'),
      slot3: $('slot3'), slot4: $('slot4'), swabState: $('swabState'), swabBar: $('swabBar'), shotState: $('shotState'), shotName: $('shotName'),
      powder: $('powder'), carts: $('carts'), buffs: $('buffs'), fire: $('fireOverlay'), burnMsg: $('burnMsg'), lock: $('shiftlock'), cross: $('crosshair'),
      rage: $('rageOverlay'), tonic: $('tonicRing'), tonicArc: $('tonicArc'), tonicTime: $('tonicTime'),
    };
    paintTonic($('tonicIcon'));
    this.tonicLen = 2 * Math.PI * 28;
    this.el.tonicArc.setAttribute('stroke-dasharray', this.tonicLen.toFixed(2));
    this.powder = new PowderBar($('powderCanvas'));
    this.buffKey = '';
    // the picture on each inventory square, repainted only when what is in it changes
    this.icons = [0, 1, 2, 3, 4, 'I'].map((i) => ({ c: $(`slot${i}`).querySelector('.icon'), k: null }));
    this.burnKey = '';
    // the compass of glyphs (shown while inscribing) and the three-slot incantation
    // (the four flicks at the compass points; the glyphs beyond them go on the Q and E keys, painted as the kit changes)
    this.ring = {};
    for (const sp of SPELLS) {
      if (!['up', 'down', 'left', 'right'].includes(sp.dir)) continue;
      const el = this.el.spell.querySelector(`#spellRing .${sp.dir}`);
      el.appendChild(glyphIcon(SPELLS.indexOf(sp), 34));
      el.title = sp.name;
      this.ring[SPELLS.indexOf(sp)] = el;
    }
    this.keys = ['kq', 'ke'].map((k, i) => {
      const el = this.el.spell.querySelector(`#spellRing .${k}`);
      const c = glyphIcon(-1, 34);
      el.appendChild(c);
      const lab = document.createElement('span');
      lab.className = 'key';
      lab.textContent = i ? 'E' : 'Q';
      el.appendChild(lab);
      return { el, c, id: -2 };
    });
    this.queue = [...this.el.spell.querySelectorAll('#spellQueue .q')].map((el) => {
      const c = glyphIcon(-1, 38);
      el.appendChild(c);
      return { el, c, id: -2 };
    });
    this.hintKey = '';
    this.gctx = this.el.grain.getContext('2d');
    this.gimg = this.gctx.createImageData(this.el.grain.width, this.el.grain.height);
    this.shownHp = MAX_BLOOD;
    this.flashT = 0;
    this.hitT = 0;
    this.beatT = 0;
    this.grainT = 0;
    this.critT = 0;
    this.critStart = 0;
    this.filter = '';
    this.indicators = [];
    this.lastKey = '';
  }

  hurt(angle, amt) {
    this.flashT = Math.min(1, 0.35 + amt / 30);
    const el = document.createElement('div');
    el.className = 'dmg-dir';
    this.el.dirs.appendChild(el);
    this.indicators.push({ el, angle, t: 1.6 });
  }
  // a glyph was just inscribed: pulse its place on the compass
  glyphFlash(id) {
    const k = this.keys.find((q) => q.id === id);
    const el = this.ring[id] || (k && k.el);
    if (!el) return;
    el.classList.add('flash');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('flash'), 140);
  }
  hitmarker(head, kill) {
    this.hitT = kill ? 0.5 : 0.3;
    this.el.hit.className = kill ? 'kill' : head ? 'head' : '';
  }

  // s: {hp, bleed, weapon, armed, loaded, reloadT, reloadTime, slashDir, dead, respawnIn, killer, yaw, attackers}
  update(dt, time, s) {
    const E = this.el;
    // ease the displayed level so hits visibly drain
    this.shownHp += (s.hp - this.shownHp) * Math.min(1, dt * 6);
    const hp = this.shownHp;
    const crit = !s.dead && s.bleed > 0 && s.bleed >= s.hp - 0.05;

    // ---- blood drop
    const y = levelY(hp);
    const amp = 2.2 + Math.min(3, (s.bleed || 0) * 0.4);
    let d = `M0 ${y.toFixed(2)}`, d2 = d;
    for (let x = 0; x <= 100; x += 5) {
      d += ` L${x} ${(y + Math.sin(x * 0.11 + time * 3.2) * amp * 0.6 + Math.sin(x * 0.23 - time * 2.1) * amp * 0.4).toFixed(2)}`;
      d2 += ` L${x} ${(y + 1.5 + Math.sin(x * 0.09 - time * 2.6 + 1) * amp * 0.7).toFixed(2)}`;
    }
    d += ' L100 130 L0 130 Z';
    d2 += ` L100 ${(y + 7).toFixed(2)} L0 ${(y + 7).toFixed(2)} Z`;
    E.wave.setAttribute('d', d);
    E.wave2.setAttribute('d', d2);
    const yb = levelY(Math.max(0, s.hp - s.bleed));
    const y0 = levelY(s.hp);
    E.band.setAttribute('y', y0.toFixed(2));
    E.band.setAttribute('height', Math.max(0, yb - y0).toFixed(2));
    E.band.setAttribute('opacity', (0.55 + Math.sin(time * 6) * 0.25).toFixed(2));
    const shown = Math.ceil(Math.max(0, s.hp));
    if (E.num.textContent !== String(shown)) E.num.textContent = shown;
    const bleedTxt = s.bleed > 0.05 ? `▼ ${Math.ceil(s.bleed)} bleeding` : '';
    if (E.bleed.textContent !== bleedTxt) E.bleed.textContent = bleedTxt;
    E.bleed.classList.toggle('on', !!bleedTxt);
    E.blood.classList.toggle('bleeding', s.bleed > 0.05);
    E.blood.classList.toggle('low', !crit && s.hp < 35 && !s.dead);
    E.blood.classList.toggle('crit', crit);

    // ---- weapon slots
    E.bar.classList.toggle('hidden', !s.armed);
    E.slot0.classList.toggle('active', s.weapon === MUSKET);
    E.slot3.classList.toggle('active', s.weapon === SWAB_W);
    E.slot4.classList.toggle('active', s.weapon === SHOT_W);
    // slots 4 and 5: a swab and a round shot (or canister), while you carry them
    E.slot3.classList.toggle('hidden', !s.carrySwab);
    E.slot4.classList.toggle('hidden', !s.carryShot);
    // slot 4: the Other slot's item (worn ones show too, but can't be taken up)
    E.slotI.classList.toggle('hidden', !s.itemName);
    E.slotI.classList.toggle('active', s.weapon === ITEM_W);
    E.slotI.classList.toggle('passive', !!s.itemPassive);
    if (s.itemName && E.itemName.textContent !== s.itemName) E.itemName.textContent = s.itemName;
    if (s.itemState != null && E.itemState.textContent !== s.itemState) E.itemState.textContent = s.itemState;
    E.itemState.classList.toggle('empty', !!s.itemEmpty);
    E.itemBar.style.width = `${((s.itemProg || 0) * 100).toFixed(1)}%`;
    if (s.icons) this.icons.forEach((ic, i) => { if (ic.k !== s.icons[i]) { ic.k = s.icons[i]; paintItem(ic.c, ic.k); } });
    if (s.swabState != null && E.swabState.textContent !== s.swabState) E.swabState.textContent = s.swabState;
    E.swabBar.style.width = `${((s.swabProg || 0) * 100).toFixed(1)}%`;
    if (s.shotState != null && E.shotState.textContent !== s.shotState) E.shotState.textContent = s.shotState;
    if (s.shotName != null && E.shotName.textContent !== s.shotName) E.shotName.textContent = s.shotName;
    E.slot1.classList.toggle('active', s.weapon === SABRE);
    E.slot2.classList.toggle('active', s.weapon === SPELLBOOK);
    // the Juggernaut carries no spellbook
    E.slot2.classList.toggle('hidden', !!s.kit && s.kit.book === false);
    if (E.gname.textContent !== s.gunName) E.gname.textContent = s.gunName;
    const kit = s.kit || { slot1: 'gun', slot2: 'sabre' };
    // slot 1: a gun (ammo and reloads), an axe or a fife, or nothing at all (a Warlock)
    E.slot0.classList.toggle('hidden', kit.slot1 === 'none' && !kit.bridle);
    let ms, empty = false, prog = s.cap > 1 ? s.ammo / s.cap : s.loaded ? 1 : 0;
    const hot = s.hotRounds > 0 ? ' · hotshot!' : '';
    if (kit.slot1 !== 'gun') { ms = s.slot0State || ''; prog = s.slot0Prog ?? 0; }
    // what the gun is busy with (a hand mortar's lit fuse, a volley gun's tripod going up or down)
    else if (s.slot0Over) { ms = s.slot0State || ''; prog = s.slot0Prog ?? prog; }
    else if (s.reloadT >= 0) { ms = `${s.tempo ? 'Tempo! ' : ''}Reloading… ${Math.ceil(s.reloadTime - s.reloadT)}s`; prog = s.reloadT / s.reloadTime; }
    else if (s.loaded) ms = (s.cap > 1 ? `${s.ammo} / ${s.cap} · Click to fire` : 'Loaded · Click to fire') + hot;
    else if (s.dry) { ms = s.dryText || 'Out of powder · refill at your station'; empty = true; }
    else { ms = 'Empty · R to reload'; empty = true; }
    // a hint for the gun's own trick (Q for the tripod, the axe; R stops a barrel-by-barrel reload)
    if (kit.slot1 === 'gun' && !s.slot0Over && s.slot0Hint) ms += ` · ${s.slot0Hint}`;
    if (s.slot1Name && E.sname.textContent !== s.slot1Name) E.sname.textContent = s.slot1Name;
    if (s.slot1State && E.sstate.textContent !== s.slot1State) E.sstate.textContent = s.slot1State;
    if (s.bookName && E.bname.textContent !== s.bookName) E.bname.textContent = s.bookName;
    if (E.mstate.textContent !== ms) E.mstate.textContent = ms;
    E.mstate.classList.toggle('empty', empty);
    E.rbar.style.width = `${(prog * 100).toFixed(1)}%`;
    E.slash.classList.toggle('hidden', !(s.armed && (s.blade ?? s.weapon === SABRE) && !s.dead));

    // ---- spellbook: mana, the incantation being inscribed, and what a click will do
    const b = s.book;
    const bs = b.flame === 'held' ? 'Lit! Click to throw' : b.flame === 'light' ? 'Lighting the powder…' : b.flame === 'float' ? 'Float: click to leap'
      : b.flame === 'grenade' ? 'Grenade: click to cook' : b.flame === 'cooking' ? 'Cooking! Click to throw' : b.flame === 'charm:lightning' ? 'Lightning! Click to loose it'
      : b.flame && b.flame.startsWith('charm:') ? 'Click a comrade to offer' : `Mana ${Math.floor(b.mana)}`;
    if (E.bookState.textContent !== bs) E.bookState.textContent = bs;
    E.manaBar.style.width = `${((b.mana / b.manaMax) * 100).toFixed(1)}%`;
    const showSpell = s.armed && s.weapon === SPELLBOOK && !s.dead;
    E.spell.classList.toggle('hidden', !showSpell);
    // the glyphs this book knows beyond the four flicks: Q holds the class's own (Mend, Charge), E the knife's Hide
    const keyGlyphs = bookKeys(s.kit);
    this.keys.forEach((q, i) => {
      const id = keyGlyphs[i];
      if (q.id === id) return;
      q.id = id;
      paintIcon(q.c, id);
      q.el.classList.toggle('on', id >= 0);
      q.el.title = id >= 0 ? `${SPELLS[id].name} (${i ? 'E' : 'Q'})` : '';
      q.el.style.borderColor = id >= 0 ? SPELLS[id].color : '';
    });
    E.spell.classList.toggle('drawing', showSpell && b.drawing);
    if (showSpell) {
      // Hide is a heavy glyph: it fills two of the page's places
      const placed = b.glyphs.flatMap((g) => (SPELLS[g] && SPELLS[g].size === 2 ? [g, g] : [g]));
      for (let i = 0; i < MAX_GLYPHS; i++) {
        const q = this.queue[i], id = placed[i] ?? -1;
        if (q.id === id) continue;
        q.id = id;
        paintIcon(q.c, id);
        q.el.classList.toggle('filled', id >= 0);
      }
      let hint, cls = '';
      if (b.flame === 'held') { hint = 'The powder is lit! Click to throw it'; cls = 'ready'; }
      else if (b.flame === 'float') { hint = 'Aim the blue arc, then click to leap'; cls = 'ready'; }
      else if (b.flame === 'grenade') { hint = 'Fire grenade in hand: click to cook it (the fuse starts)'; cls = 'ready'; }
      else if (b.flame === 'cooking') { hint = 'The fuse is burning! Click to throw it before it goes off'; cls = 'warn'; }
      else if (b.flame === 'light') hint = 'Lighting the powder…';
      else if (b.flame === 'charm:lightning') { hint = 'Lightning crackles in your hand: click to loose it at the crosshair'; cls = 'ready'; }
      else if (b.flame === 'charm:tonic') { hint = 'A tonic in hand: look at a comrade close by and click to offer it'; cls = 'ready'; }
      else if (b.flame && b.flame.startsWith('charm:')) {
        const what = { bandage: 'Bandages', redpowder: 'Red powder', whiskey: 'Whiskey', premium: 'Premium powder', flight: 'A flying spell' }[b.flame.slice(6)] || 'It';
        hint = `${what} in hand: walk up to a comrade, look at him and click to offer`;
        cls = 'ready';
      }
      else if (!b.glyphs.length) {
        const extra = keyGlyphs.map((g, i) => (g >= 0 ? `${i ? 'E' : 'Q'} ${SPELLS[g].name}` : '')).filter(Boolean).join(' · ');
        hint = (b.drawing ? 'Flick the mouse to inscribe a spell' : 'Hold right-click and flick to inscribe spells') + (extra ? ` · ${extra}` : '');
      }
      else if (b.cast) {
        const cost = b.castCost ?? b.cast.cost;
        const short = b.mana < cost;
        hint = short ? `${b.cast.name}: needs ${cost} mana` : `${b.cast.name}: click to cast (${cost} mana) · R erases`;
        cls = short ? 'warn' : '';
      } else hint = castCanGrow(b.glyphs, b.chargeSize) ? 'Inscribe another glyph… · R erases' : 'An unknown incantation · R erases';
      const hk = hint + cls;
      if (hk !== this.hintKey) {
        this.hintKey = hk;
        E.hint.textContent = hint;
        E.hint.className = cls;
      }
    }
    const k = `${s.slashDir}${s.slashLock ? 'L' : ''}`;
    if (k !== this.lastKey) {
      this.lastKey = k;
      const map = ['left', 'right', 'down', 'up'];
      for (const i of E.slash.children) i.classList.toggle('on', i.classList.contains(map[s.slashDir]));
      E.slash.classList.toggle('locked', !!s.slashLock);
    }

    // ---- the powder flask
    // prepackaged powder: a row of cartridges in place of the flask
    const carts = s.carts != null;
    if (!carts) {
      this.powder.set(s.powder);
      this.powder.setPremium(s.premium || 0);
      this.powder.update(dt);
    }
    E.powder.classList.toggle('hidden', !s.armed || carts);
    E.powder.classList.toggle('low', s.armed && !carts && s.powder < s.powderCost);
    if (E.carts) {
      E.carts.classList.toggle('hidden', !s.armed || !carts);
      if (carts && this.cartsShown !== s.carts) {
        this.cartsShown = s.carts;
        E.carts.innerHTML = Array.from({ length: PREPACK.carts }, (_, i) => `<i class="${i < s.carts ? '' : 'spent'}"></i>`).join('') + `<span>${s.carts}</span>`;
      }
      E.carts.classList.toggle('low', carts && s.carts <= 1);
    }

    // ---- Anger: red creeping in at the edges, flickering like the flames on the blade
    E.rage.style.opacity = s.rage > 0 && !s.dead ? (0.55 + Math.sin(time * 7) * 0.08 + Math.random() * 0.06 - (s.rage < 2 ? (2 - s.rage) * 0.2 : 0)).toFixed(3) : '0';
    // ---- a tonic's resistance: the ring drains as it runs out
    const tl = s.dead ? 0 : s.tonicLeft || 0;
    E.tonic.classList.toggle('hidden', !(tl > 0 && s.armed));
    E.buffs.classList.toggle('raised', tl > 0 && s.armed);
    if (tl > 0) {
      E.tonicArc.setAttribute('stroke-dashoffset', (this.tonicLen * (1 - tl / (s.tonicMax || 30))).toFixed(2));
      const txt = `${Math.ceil(tl)}s`;
      if (E.tonicTime.textContent !== txt) E.tonicTime.textContent = txt;
      E.tonic.style.opacity = tl < 4 ? (0.6 + Math.sin(time * 10) * 0.4).toFixed(2) : '1';
    }

    // ---- spells waiting to go off, and sticky hands
    const bk = s.buffs.map((b) => b.k + b.t).join('|');
    if (bk !== this.buffKey) {
      this.buffKey = bk;
      E.buffs.innerHTML = s.buffs.map((b) => `<div class="buff ${b.k}"><i></i><span>${b.t}</span>${b.s ? `<span class="bt">${b.s}</span>` : ''}</div>`).join('');
      // each chip shows its spell's glyph
      [...E.buffs.children].forEach((el, i) => { if (s.buffs[i].g >= 0) el.firstChild.appendChild(glyphIcon(s.buffs[i].g, 20)); });
    }

    // ---- fire: an orange glow creeping in, and what to do about it
    const fireA = s.burn === 2 ? 0.75 + Math.sin(time * 9) * 0.12 + Math.random() * 0.08 : s.burn === 1 ? 0.35 + Math.sin(time * 14) * 0.1 : 0;
    E.fire.style.opacity = fireA.toFixed(3);
    const bm = s.burn === 2 ? (s.stamper ? `${s.stamper} is stamping out the flames!|Hold on…` : 'YOU\'RE ON FIRE!|You can\'t get up. A comrade can stamp out the flames (E).')
      : s.burn === 1 ? 'Wiping off the flames…|' : '';
    if (bm !== this.burnKey) {
      this.burnKey = bm;
      const [a, b] = bm.split('|');
      E.burnMsg.innerHTML = a ? `${a}${b ? `<small>${b}</small>` : ''}` : '';
      E.burnMsg.classList.toggle('hidden', !a);
    }
    E.lock.classList.toggle('hidden', !s.shiftlock);
    E.cross.classList.toggle('lock', !!s.shiftlock);

    // ---- officer's charge meter (and the countdown while any charge is carrying you)
    const showCharge = (s.officer || s.buffLeft > 0) && s.armed && !s.dead;
    E.charge.classList.toggle('hidden', !showCharge);
    if (showCharge) {
      let txt, fill, ready = false;
      if (s.buffLeft > 0) { txt = `⚔ CHARGE! ${Math.ceil(s.buffLeft)}s`; fill = s.buffLeft / s.buffMax; }
      else {
        fill = s.charge / s.chargeMax;
        ready = fill >= 1;
        // Charge is a spell paid with all the officer's mana: the bar is the mana gathered toward it
        txt = ready ? (s.weapon === SPELLBOOK ? 'CHARGE READY · Q, then click' : 'CHARGE READY · 3, Q, click') : `Charge ${Math.floor(fill * 100)}% (mana)`;
      }
      if (E.chText.textContent !== txt) E.chText.textContent = txt;
      E.chFill.style.width = `${(Math.min(1, fill) * 100).toFixed(1)}%`;
      E.charge.classList.toggle('ready', ready);
      E.charge.classList.toggle('active', s.buffLeft > 0);
    }
    E.glow.style.opacity = s.buffLeft > 0 && !s.dead ? (0.55 + Math.sin(time * 5) * 0.15).toFixed(2) : '0';

    // ---- low blood: red creeping in from the sides, pulsing with the heart
    const low = s.dead ? 0 : smooth(60, 12, s.hp);
    const rate = crit ? 0.42 + clamp01(s.hp / 30) * 0.4 : 1.0 - (1 - clamp01(s.hp / 35)) * 0.3;
    this.beatT -= dt;
    let beat = 0;
    if ((low > 0.3 || crit) && this.beatT <= 0) {
      this.beatT = rate;
      SFX.heartbeat(0.4 + low * 0.5);
    }
    if (low > 0 || crit) {
      const ph = 1 - this.beatT / rate;
      beat = Math.exp(-ph * 6) + Math.exp(-Math.max(0, ph - 0.22) * 6) * 0.6 * (ph > 0.22 ? 1 : 0);
    }
    E.low.style.opacity = (crit ? 0.45 : low * (0.7 + beat * 0.3)).toFixed(3);
    this.flashT = Math.max(0, this.flashT - dt * 2.5);
    E.flash.style.opacity = this.flashT.toFixed(3);

    // ---- critical: drain the colour and let the world go fuzzy
    if (crit) {
      if (this.critT === 0) this.critStart = Math.max(1, s.hp);
      this.critT += dt;
    } else if (!s.dead) this.critT = 0;
    const grey = s.dead ? 1 : crit ? smooth(0, 0.8, this.critT) : 0;
    const fuzz = s.dead ? 0.7 : crit ? 0.25 + 0.75 * (1 - clamp01(s.hp / this.critStart)) : 0;
    const blur = fuzz * 3.2 + (crit ? Math.sin(time * 1.7) * 0.4 * fuzz : 0);
    const filter = grey > 0.001 || blur > 0.05
      ? `grayscale(${grey.toFixed(2)}) blur(${Math.max(0, blur).toFixed(1)}px) contrast(${(1 + fuzz * 0.25).toFixed(2)}) brightness(${(1 - fuzz * 0.25).toFixed(2)})`
      : '';
    if (filter !== this.filter) {
      this.filter = filter;
      this.canvas.style.filter = filter;
    }
    E.crit.style.opacity = (crit ? 0.35 + fuzz * 0.6 : s.dead ? 0.9 : 0).toFixed(3);
    const grainA = crit ? 0.06 + fuzz * 0.3 : s.dead ? 0.1 : 0;
    E.grain.style.opacity = grainA.toFixed(3);
    if (grainA > 0) {
      this.grainT -= dt;
      if (this.grainT <= 0) {
        this.grainT = 1 / 24;
        const data = this.gimg.data;
        for (let i = 0; i < data.length; i += 4) {
          const v = Math.random() * 255;
          data[i] = data[i + 1] = data[i + 2] = v;
          data[i + 3] = 255;
        }
        this.gctx.putImageData(this.gimg, 0, 0);
        // a little screen shudder as consciousness slips
        const j = fuzz * 3;
        E.grain.style.transform = `translate(${(Math.random() - 0.5) * j}px, ${(Math.random() - 0.5) * j}px)`;
      }
    }

    // ---- hit marker & damage direction
    this.hitT = Math.max(0, this.hitT - dt);
    E.hit.style.opacity = Math.min(1, this.hitT * 5).toFixed(2);
    for (let i = this.indicators.length - 1; i >= 0; i--) {
      const ind = this.indicators[i];
      ind.t -= dt;
      if (ind.t <= 0) {
        ind.el.remove();
        this.indicators.splice(i, 1);
        continue;
      }
      ind.el.style.transform = `rotate(${ind.angle(s.yaw)}rad)`;
      ind.el.style.opacity = Math.min(1, ind.t).toFixed(2);
    }

    // ---- death screen
    if (s.dead) {
      E.fire.style.opacity = '0';
      E.burnMsg.classList.add('hidden');
      this.burnKey = '';
    }
    E.death.classList.toggle('hidden', !s.dead);
    if (s.dead) {
      if (E.deathBy.textContent !== s.killer) E.deathBy.textContent = s.killer;
      const tt = s.deathText || (s.respawnIn > 0 ? `Reinforcements arrive at the depot in ${Math.ceil(s.respawnIn)}…` : 'Mustering…');
      if (E.deathTimer.textContent !== tt) E.deathTimer.textContent = tt;
    }
  }
}

// the tonic inside its ring: a squat glass bottle of bright green draught, corked, with a paper label
function paintTonic(c) {
  const x = c.getContext('2d'), w = c.width, h = c.height;
  x.clearRect(0, 0, w, h);
  x.save();
  x.translate(w / 2, h / 2 + 4);
  // the draught
  x.fillStyle = '#2fe08a';
  x.beginPath();
  x.ellipse(0, 10, 22, 20, 0, 0, Math.PI * 2);
  x.fill();
  // the glass
  x.strokeStyle = 'rgba(220, 255, 240, 0.9)';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(-8, -18);
  x.lineTo(-8, -10);
  x.bezierCurveTo(-28, -6, -28, 32, 0, 32);
  x.bezierCurveTo(28, 32, 28, -6, 8, -10);
  x.lineTo(8, -18);
  x.stroke();
  // the cork
  x.fillStyle = '#9a6a3a';
  x.fillRect(-7, -28, 14, 11);
  // the label and a glint
  x.fillStyle = '#efe4c0';
  x.fillRect(-11, 6, 22, 12);
  x.fillStyle = '#7a4a1a';
  x.fillRect(-7, 10, 14, 2);
  x.fillRect(-5, 14, 10, 1.5);
  x.fillStyle = 'rgba(255, 255, 255, 0.7)';
  x.beginPath();
  x.ellipse(-12, 2, 3, 7, 0.3, 0, Math.PI * 2);
  x.fill();
  x.restore();
}
