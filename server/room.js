import { buildWorld } from '../shared/world.js';
import { StaticWorld, PhysEnv, advanceTrains, swimmingAt } from '../shared/physics.js';
import {
  TEAM_SIZE, MATCH_SECONDS, INTERMISSION_SECONDS, FIRST_INTERMISSION_SECONDS, TICK_RATE, TEAMS, regionOf, PLAYER, DUEL,
  COURT_X, TOWN_X, CORRUPT, MAPS, NAVAL_X, FORT_X, MARCH_X, CONVOY_X, WATER, waterAt, BOAT, viewRegion,
} from '../shared/constants.js';
import { steamFor } from '../shared/train.js';
import { MARCH } from '../shared/marchplan.js';
import { CONVOY, convoyLayout, absentGroups, RAILS_W } from '../shared/convoyplan.js';
import { Siege } from './corrupted.js';
import { updateBot, resetBotAI, BOT_NAMES } from './bots.js';
import { initNav, warmNav } from './nav.js';
import {
  WEAPONS, MUSKET, SABRE, MAX_BLOOD, RESPAWN_SECONDS, F, CLASSES, CHARGE, gunOf, pelletFalloff, SHOT_REACH,
  SHOP, NICKELS, defaultLoadout, roundTime, SPELLBOOK, IGNIS, SPELLS, MAX_GLYPHS, MANA, manaAt, castOf,
  FIREBALL, stepFireball, rayCharacter, raycastWorld, POWDER, powderPlan, TEMPO_RELOAD, HOTSHOT, STICK_SECONDS, TRAP, FIRE,
  FLAMES, SERVER_FLAGS, poseOf, RICO, STALL, GRENADE, GRENADE_W, stepGrenade,
  AXE, STAKES_W, MEND_W, FIFE, kitOf, hasGun, meleeIn, manaRegen, castCost, rayStructure,
  SWAB_W, SHOT_W, CANNON_W, LIGHTNING_W, CANISTER_W, ZAP, RAGE, TEND, QUICKMEND, WINGS, TONIC, F2, HELD_F2, HELD_CASTS,
  HAND_AXE, PACK, FUSIL_BURST, fusilMult, backfireChance, defaultBlades, bladeOf, bladeFits, BLADES,
  PICKS, PIKE, KNIFE, BOARD_AXE, HEAVY_SABRE, BOARD_PIKE, PICKAXE, SPADE, slot1Fits, pickOf, bladeStats,
  OFFER_CASTS, WHISKEY, PREMIUM, FLIGHT, GARDEN, DAGGER, REVIVE, CORPSE, HIDE, BLOODMANA, GHOSTFIRE, COVERFIRE, TINDER, BUCKET, BRIDGE, BLEED, coverFuel, CLOUD, DUAL, HOLLOW,
  DAGGER_W, NUMB_W, knowsGlyph, bayonetFor, barrelOf, gunStats, DOPPEL,
  manaFor, DRUM, HORN, BUGLE, FLOAT_INST, TRIPOD, MORTAR, MORTAR_W, FIFE_W, DRUM_W, BUGLE_W, HORN_W,
  ITEM_W, TAR_I, CANTEEN_I, BANDAGES_I, MALT_I, SPYGLASS_I, STANDARD_I, SIEGE_I, TOME_I, ITEMS, itemFits, itemOf, defaultItems,
  isBullet, isBladeW, hpMaxOf, TAR, CANTEEN, BANDAGES, MALT, SPYGLASS, STANDARD, SIEGE, TOME,
  STEEL_REV, PISTOL_BAYONET, STOCK_I, SPONTOON, ORN_KNIFE, MAGIC_I, AMMOBOX_I, PMORTAR_I, HOTSHOT_W, CASESHOT_W, PMSHELL_W, HOTCAN_W,
  STOCK, AMMOBOX, PMORTAR, chargeCost, bracesW, F3, CHARGE_S,
  SADDLE_I, GOLEM_W, GOLEM, CUIRASS, powderMax, gunFits, winsFor,
  SHIELD_I, SHIELD_BASH_W, SHIELD, PLATE, FIRE_WEAPONS, MAGIC_WEAPONS, plated, noMagic, hasBook, wavesFor,
  FORGEHAMMER, FORGE, INFERNAL_I, INFERNAL, rayBox,
  DROWN_W, GRAPE_W, CHAIN_W, BAR_W, BLANK_W, PREPACK_I, powderPer,
  MACE, SHATTER, GATLING, setupOf,
  CROSSBOW, BREECH_REV, BRIDLE, BOLT, BREECH, breechHeat, PREPACK,
} from '../shared/combat.js';
import {
  CANNON, CSTATE, clampAim, clampElev, muzzlePos, workSpot, breechPos, barrelDir, cannonCollider, cannonBlocked, CANNON_TOP,
  stepRoundShot, SHOT_STEP, CANISTER, SHOT_ROUND, SHOT_CANISTER, SHOT_CASE, SHOT_HOT, SHOT_HOTCAN, isCanLoad,
  SHOT_CHARGE, SHOT_CHAIN, SHOT_BAR, SHOT_GRAPE, NAVAL_SHOT, isNavalLoad, needsCharge, SHIP_SHOT, GRAPE, BLANK, EXTRACT,
} from '../shared/cannon.js';
import { groundHeight, floorHeight } from '../shared/terrain.js';
import { STRUCTS, BUILD, STAKE, CALTROP, REINFORCE, MOLTEN, canMelt, moltenCover, canReinforce, structMax, placeProblem, structColliders, footing, onFootprint, wallKind } from '../shared/structures.js';

const WORLD = buildWorld();
const STATIC = new StaticWorld(WORLD.parts);
// the bots' walkability grids, built once from the static world and shared by every room
initNav(STATIC, [...WORLD.spawns.bar, ...WORLD.spawns.station[0], ...WORLD.spawns.station[1], ...WORLD.town.seeds,
  ...WORLD.spawns.port[0], ...WORLD.spawns.port[1], ...WORLD.naval.seeds, ...WORLD.fort.seeds, ...WORLD.march.seeds,
  ...WORLD.court.spawns, ...WORLD.court.defend, ...WORLD.court.zspawns.map((s) => ({ x: s.x, y: 0, z: s.z }))], WORLD.trains,
{ navalStairs: WORLD.naval.stairs, fortStairs: WORLD.fort.stairs, fortGates: WORLD.fort.gates.map((g) => g.id), bridges: WORLD.march.bridgeIds });
warmNav();
const DT = 1 / TICK_RATE;

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
// the spells that ready a reload: no use to a class without a gun
const RELOAD_CASTS = new Set(['tempo', 'hotshot', 'floatgun', 'rico', 'stall', 'hollow']);
// burnable cover on the field (Ghost Fire), by group id
const BURN = new Map(WORLD.burn.map((g) => [g.id, g]));
// the March map's bridge spans (cover that each battle begins without: see hammerBridge), by group id
const BRIDGE_IDS = new Set(WORLD.march.bridgeIds);
// the portions of each building, by building id
const BLD = new Map();
for (const g of WORLD.burn) if (g.bld) { if (!BLD.has(g.bld)) BLD.set(g.bld, []); BLD.get(g.bld).push(g); }
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Room {
  // opts.duel: a private duel room ({expect: how many duelists are coming}); opts.startDuel(room, players): the
  // matchmaker's hook that opens a duel room for a party and hands back a token per duelist
  constructor(id, onEmpty, opts = {}) {
    this.id = id;
    this.onEmpty = onEmpty;
    this.duel = opts.duel ? { expect: opts.duel.expect | 0, arrived: 0, over: false, sent: false, created: Date.now() } : null;
    this.startDuelHook = opts.startDuel || null;
    // a Corrupted mode room (the Fallen update): the Union garrison holds the Appomattox courthouse against waves of
    // the corrupted (server/corrupted.js). There are no intermissions: the room is one long stand.
    this.siege = null;
    // the battlefield of the coming (or current) battle: 'gettysburg' or 'town' (Fredericksburg), chosen by the
    // soldiers' votes in the saloon during the intermission (player id -> map id)
    this.map = 'gettysburg';
    this.votes = new Map();
    // duel parties forming in the saloon: id -> {id, host, members: [player ids], invites: Map(player id -> until ms)}
    this.parties = new Map();
    this.nextParty = 1;
    // the cuirassiers' stone golems: {id, owner, team, hue, x, y, z, yaw, rider (0: standing where it was left)}
    this.golems = [];
    this.nextGolem = 1;
    this.world = WORLD;
    this.env = new PhysEnv(STATIC, WORLD.trains.map((t) => t.parts), WORLD.steamers.map((t) => t.parts), WORLD.golems.map((t) => t.parts));
    // the Naval map's dinghies: {id, home, x, z, yaw, v (speed along her heading), seats: [player id | 0] (0: the oars)}
    this.boats = WORLD.naval.boats.map((h, i) => ({ id: i + 1, home: h, x: h.x, z: h.z, yaw: h.yaw, v: 0, seats: new Array(BOAT.seats).fill(0) }));
    this.players = new Map();
    this.nextId = 1;
    this.phase = 'intermission';
    this.phaseEnd = Date.now() + (this.duel ? DUEL.gather : FIRST_INTERMISSION_SECONDS) * 1000;
    this.matchStart = 0;
    this.scores = [0, 0];
    this.results = null;
    this.seatTaken = new Set();
    this.spawnIdx = 0;
    this.props = WORLD.propSpawns.map((s, i) => ({ id: i, type: s.type, home: s, holder: 0, broken: false, respawnAt: 0, thrower: 0, throwAt: 0, rest: true, x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, full: s.type === 'bucket' }));
    this.usedBotNames = new Set();
    // flung Ignis fireballs, simulated here and mirrored by every client
    this.fireballs = [];
    this.nextBall = 1;
    // flame traps smouldering on the battlefield
    this.traps = [];
    this.nextTrap = 1;
    // thrown fire grenades, and the ids of stall rounds hanging in the air
    this.grenades = [];
    this.nextGren = 1;
    this.nextStall = 1;
    // engineer structures (barricades, stakes, caltrops), finished or still being hammered up
    this.structs = [];
    this.nextStruct = 1;
    // the field guns (shared/cannon.js), and round shot in flight
    this.cannons = WORLD.cannons.map((d) => this.newCannon(d));
    this.parkCannons();
    this.shots = [];
    this.nextShot = 1;
    // the newest spells: bodies lying where they fell, healing gardens, flying blood daggers, dark clouds drifting,
    // and cover burning in ghostly fire (group id -> {until, gen, spreadAt}; what burned down is in env.burned)
    this.corpses = [];
    this.nextCorpse = 1;
    this.gardens = [];
    this.nextGarden = 1;
    this.daggers = [];
    this.nextDagger = 1;
    // crossbow bolts in flight
    this.bolts = [];
    this.nextBolt = 1;
    this.clouds = [];
    this.nextCloud = 1;
    this.burns = new Map();
    // the March map's bridges: no span is built when a battle begins; the hammer blows each unbuilt span has taken
    this.bridgeWork = new Map();
    // the Convoy map: the battle's seed (which cars each train draws, and the line the trains run along), the cars
    // drawn ([team][slot] -> kind), and the supplies laid out in the supply and powder cars
    this.convoySeed = 1;
    this.convoy = convoyLayout(1);
    this.supplies = WORLD.convoy.supplies.map((q, i) => ({ id: 900000 + i, ...q, back: 0 }));
    this.unbuildBridges();
    // the officer's Time Stop: null, or {team (whose time runs on), by, until (ms)}
    this.tstop = null;
    // portable mortars set down on the field
    this.pmortars = [];
    // the engineer's infernals lying in the ground, and the blows the field's cover has taken from cannon shot (group id -> n)
    this.mines = [];
    this.nextMine = 1;
    this.coverHits = new Map();
    this.nextPm = 1;
    if (opts.siege) {
      this.siege = new Siege(this);
      this.phase = 'match';
      this.matchStart = Date.now();
      this.phaseEnd = this.matchStart + 864e5;
    }
    this.fillBots();
    this.timer = setInterval(() => this.tick(), 1000 / TICK_RATE);
  }

  humanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.bot) n++;
    return n;
  }
  teamCount(team, humansOnly = false) {
    let n = 0;
    for (const p of this.players.values()) if (p.team === team && (!humansOnly || !p.bot)) n++;
    return n;
  }
  matchTime(now = Date.now()) {
    return this.phase === 'match' ? (now - this.matchStart) / 1000 : -1;
  }

  // ---------------------------------------------------------------- players
  newPlayer(team, name, bot) {
    const p = {
      id: this.nextId++, name, team, bot, ws: null,
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, f: 0, ride: 0, lx: 0, ly: 0, lz: 0,
      vy: 0, ground: true, rider: 0, kills: 0, deaths: 0, ai: null, notes: 0, notesAt: 0,
      // combat
      hp: MAX_BLOOD, bleeds: [], dead: false, respawnAt: 0, weapon: MUSKET, ammo: 1, reloadDone: 0, lastShot: 0,
      lastSlash: 0, lastHitBy: 0, vitals: '',
      // the newer blades: hamstrung or stunned until (ms), the pocket knife's last bash, the spade's last dig
      slowUntil: 0, stunUntil: 0, lastBash: 0, lastDig: 0,
      // the forgehammer: winding up since (ms, or 0); the parry held up, and when it was last lowered; an infernal being dug in
      windAt: 0, parry: false, parryDown: 0, plant: null,
      // class: 0 infantry, 1 seaman, 2 officer
      cls: 0, charge: 0, buffUntil: 0,
      // the gunsmith: nickels, guns bought, and the gun each class carries
      nickels: 0, owned: new Set(), loadout: defaultLoadout(), blades: defaultBlades(), reloadStart: 0, reloadFrom: 0,
      // a fusil's packed charge (0..1): R held pours more in from `packAt` (ms), starting from `packFrom`
      pack: 0, packOn: false, packAt: 0, packFrom: 0,
      // magic: mana regenerates from `mana` as of `manaAt` (ms); `flame` is a lit Ignis packet in hand
      mana: MANA.max, manaAt: 0, flame: null,
      // black powder, and what the spells have readied: a 2-second reload (tempo), hotshot rounds, sticky hands
      powder: POWDER.max, tempoNext: false, hotNext: false, hotRounds: 0, reloadHot: false, reloadTempo: false, reloadTo: 1, reloadCost: 0,
      stickUntil: 0,
      // the newer reload spells: a floating reload, ricochet and stall rounds (readied, in the reload, and loaded);
      // stall rounds hanging in the air; a fire grenade in hand: null or {until, cookAt}
      floatNext: false, ricoNext: false, stallNext: false, reloadFloat: false, reloadRico: false, reloadStall: false,
      ricoRounds: 0, stallRounds: 0, stalls: [], grenade: null,
      // fire: null, or {kind: 'minor'|'major', by, until, stampBy, stampDone}; trapT = seconds spent in a flame trap
      burn: null, trapT: 0, trapSeen: 0,
      // the newer classes: the fife being played (and whether a fife nearby inspires this soldier), the hammer's
      // last blow, and when stakes last bit this soldier
      fifeOn: false, inspired: false, lastStrike: 0, stakeAt: 0,
      // the field guns: the swab carried (the id of the gun it came from, or 0) and a round shot in the arms
      carrySwab: 0, carryShot: 0,
      // the newer spells: something held in the casting hand ({kind, until}: a crackling hand, bandages, red powder,
      // a tonic to give away), Anger, wings, a tonic of one's own to drink (and its resistance running), an offer
      // of bandages / powder / a tonic from a comrade ({from, kind, until}), and a tending session: `tend` on the one
      // doing it ({pid, kind}), `tendBy` on the one being tended
      charm: null, rageUntil: 0, wingsUntil: 0, tonic: false, tonicUntil: 0, offer: null, tend: null, tendBy: 0,
      // the newest spells: whiskey to drink and Numb (harm stored up in `numbDebt`), premium powder in the flask (on top
      // of the black) and premium rounds loaded, unseen (Hide), blood magic, weapons doubled, hollow points
      whiskey: false, numbUntil: 0, numbDebt: 0, premium: 0, reloadPrem: false, premRounds: 0, reloadCostP: 0,
      hideUntil: 0, bloodManaUntil: 0, dualUntil: 0, hollowNext: false, reloadHollow: false, hollowRounds: 0,
      // bayonets: one fixed to the gun (Q), and a doppel's bottom barrel plugged with its plug bayonet (E)
      fix: false, plug: false, lastFix: 0,
      // the newest pieces: within earshot of a drum or a French horn, a bugle's call ringing until (ms), a volley gun's
      // tripod set up (deployed from `tripodAt`, ms; 0: packed away), a hand mortar's lit fuse (ms; 0: not lit)
      // a musician's instrument floating over his shoulder and playing itself (Floating Reload) until (ms)
      floatInstUntil: 0,
      drummed: false, horned: false, bugleUntil: 0, tripodAt: 0, mortarCook: 0,
      // the Other slot: the item each class carries, and this life's share of it (uses left); a canteen's swig working
      // (`water`, until `waterUntil`, ms) and its next swig; bandaging myself until (ms); malt's high and its crash
      // (until, ms); the spyglass ready again at (ms), and marked by an enemy's until (ms); the standard's flag (hp)
      // and a standard's strength nearby (0..1)
      items: defaultItems(), itemUses: 0, water: false, waterUntil: 0, canteenAt: 0, bandUntil: 0, maltUntil: 0, crashUntil: 0,
      glassAt: 0, markUntil: 0, markBy: 0, flagHp: STANDARD.hp, rally: 0,
      // the officer's update: the revolver stock fixed to the gun, the variants of Charge running (until, ms: flying,
      // standing firm, fire discipline), braced with the point out, and the steel revolver's last stab
      stock: false, flyUntil: 0, standUntil: 0, cfireUntil: 0, braced: false, lastStab: 0,
      // the artilleryman's ammo box (what is left in it this life) and a round in its fire pot ({kind, until}); the
      // portable mortar's shells, and the one he set down (its id, or 0)
      box: { round: AMMOBOX.round, can: AMMOBOX.can, caseShot: AMMOBOX.caseShot }, heat: null, pmShells: PMORTAR.shells, pmId: 0, manPm: 0,
      // battles won (kept in the client's purse: 5 sign you up as a cuirassier); the golem ridden (its id, or 0) and the
      // one called up (left standing when he gets down); the duel party he is in (its id, or 0)
      wins: 0, mount: 0, golemId: 0, party: 0,
      // the Fallen update: beaten ten waves of the corrupted (the Juggernaut is his), the shield's last bash; one of the
      // corrupted (and when his body crumbles), and the nickels earned this wave (paid when it is beaten)
      fallen: false, lastShield: 0, zombie: false, removeAt: 0, siegeN: 0,
      // the Juggernaut's armoury: mace blows taken on his armour this life (and the armour shattered by them); the
      // Magicpiercer's barrels winding up since (ms; 0: still) and the rounds fired since they came up to speed
      maceHits: 0, armorBroken: false, spinAt: 0, gatN: 0,
      // prepackaged cartridges left this life; crossbow bolts stuck in him; the breech revolver's heat (as of
      // `bheatAt`, ms), the lock it is cooling under (until, ms) and its reloads this life; his golem in the air
      // (0: on the ground, 1: flying, 2: coming down to land) and how long it may still come down with no mana (ms)
      carts: PREPACK.carts, bolts: 0, bheat: 0, bheatAt: 0, bhLock: 0, breechN: 0, fly: 0, flyGrace: 0,
    };
    this.players.set(p.id, p);
    return p;
  }

  addHuman(ws, name, purse, forceTeam = -1) {
    const h0 = this.teamCount(0, true), h1 = this.teamCount(1, true);
    let team = h0 === h1 ? (Math.random() < 0.5 ? 0 : 1) : h0 < h1 ? 0 : 1;
    if (this.teamCount(team, true) >= TEAM_SIZE) team = 1 - team;
    if (forceTeam === 0 || forceTeam === 1) team = forceTeam;
    // the courthouse is held by the Union
    if (this.siege) team = 0;
    // make room by retiring a bot on that team
    if (this.teamCount(team) >= TEAM_SIZE) {
      for (const p of this.players.values())
        if (p.bot && p.team === team) {
          this.removePlayer(p);
          break;
        }
    }
    const p = this.newPlayer(team, name || `Recruit ${Math.floor(Math.random() * 900 + 100)}`, false);
    p.ws = ws;
    this.restorePurse(p, purse);
    console.log(`[room ${this.id}] ${p.name} joined ${TEAMS[team].name} (${this.humanCount()} humans)`);
    // a duel room: the countdown starts once everyone has arrived
    if (this.duel) {
      this.duel.arrived++;
      if (this.duel.arrived >= this.duel.expect && this.phase === 'intermission' && !this.duel.over) {
        this.phaseEnd = Math.min(this.phaseEnd, Date.now() + DUEL.start * 1000);
        this.broadcast({ t: 'phase', phase: this.phase, phaseEnd: this.phaseEnd, matchStart: this.matchStart });
      }
    }
    this.send(p, {
      t: 'welcome', id: p.id, team, room: this.id, now: Date.now(), duel: this.duel ? 1 : 0, map: this.map, cv: this.convoySeed, votes: this.siege ? undefined : this.voteTally(),
      phase: this.phase, phaseEnd: this.phaseEnd, matchStart: this.matchStart, results: this.results,
      traps: this.traps.map((t) => this.trapMsg(t)),
      structs: this.structs.map((s) => this.structMsg(s)),
      corpses: this.corpses.map((c) => this.corpseMsg(c)),
      gardens: this.gardens.map((g) => this.gardenMsg(g)),
      clouds: this.clouds.map((c) => this.cloudMsg(c)),
      burned: [...this.env.burned], burning: [...this.burns.keys()], fires: [...this.burns].filter(([, b]) => b.fire).map(([id]) => id),
      // how far along each burning piece is: [id, seconds it burns for, seconds left]
      burnT: [...this.burns].map(([id, b]) => [id, Math.round(b.secs * 10) / 10, Math.max(0, Math.round((b.until - Date.now()) / 100) / 10)]),
      pmortars: this.pmortars.map((q) => this.pmMsg(q)),
      mines: this.mines.map((q) => this.mineMsg(q)),
      siege: this.siege ? this.siege.msg() : undefined, drops: this.siege ? this.siege.drops.map((d) => this.siege.dropMsg(d)) : this.supplyMsgs(),
    });
    this.placeForPhase(p);
    this.sendPurse(p);
    // a garrison bot stands down for every soldier who comes to hold the courthouse (after his welcome, so the roster
    // he is sent knows who he is)
    if (this.siege) this.fillGarrison();
    this.broadcastRoster();
    return p;
  }

  // ---------------------------------------------------------------- nickels & the gunsmith
  // There are no accounts: the client keeps its purse in local storage and hands it over on joining.
  restorePurse(p, purse) {
    if (!purse || typeof purse !== 'object') return;
    p.nickels = Math.max(0, Math.min(99999, num(purse.n) | 0));
    p.wins = Math.max(0, Math.min(99999, num(purse.w) | 0));
    p.fallen = !!purse.fz;
    if (Array.isArray(purse.owned)) for (const g of purse.owned.slice(0, 64)) if (SHOP.includes(g)) p.owned.add(g);
    if (Array.isArray(purse.loadout)) {
      CLASSES.forEach((c, i) => {
        const g = purse.loadout[i];
        if (this.mayCarry(p, g, i)) p.loadout[i] = g;
      });
    }
    if (Array.isArray(purse.blades)) {
      CLASSES.forEach((c, i) => {
        const b = purse.blades[i];
        if (this.mayCarry(p, b, i)) p.blades[i] = b;
      });
    }
    if (Array.isArray(purse.items)) {
      CLASSES.forEach((c, i) => {
        const g = purse.items[i];
        if (this.mayCarry(p, g, i)) p.items[i] = g;
      });
    }
  }
  // may this soldier put g (a gun, a slot-2 blade, or an item for the Other slot) in class cls's kit?
  mayCarry(p, g, cls) {
    const W = WEAPONS[g];
    if (!W) return false;
    if (g === SABRE) return true;
    const C = CLASSES[cls];
    // a class's own blade (the cuirassier's heavy sabre) comes with it; a cuirassier may also carry no gun at all
    if (C && C.blade === g) return true;
    if (C && C.optGuns && g === C.gun) return true;
    const fits = W.item ? itemFits(g, cls) : W.melee ? bladeFits(g, cls) : W.slot1 ? slot1Fits(g, cls) : gunFits(g, cls);
    return fits && (!W.price || p.owned.has(g));
  }
  sendPurse(p, extra = {}) {
    this.send(p, { t: 'purse', n: p.nickels, w: p.wins, fz: p.fallen ? 1 : 0, owned: [...p.owned], loadout: p.loadout, blades: p.blades, items: p.items, ...extra });
  }
  // the item in this soldier's Other slot (or -1), and the most blood he can hold
  itemId(p) {
    return itemOf(p.cls, p.items);
  }
  hpMax(p) {
    return hpMaxOf(p.cls, p.items);
  }
  // the flask's size: the cuirassier's breastplate leaves room for less
  powderMax(p) {
    return powderMax(p.cls, p.items);
  }
  // prepackaged powder: cartridges in place of the flask
  prepacked(p) {
    return this.itemId(p) === PREPACK_I;
  }
  // the hitbox pose: a golem's rider sits up in the saddle (not while the golem rides a train folded away)
  pose(v) {
    return poseOf(v.f, v.mount && !v.ride ? F3.MOUNT : 0);
  }
  // a fresh life's share of the item: three tar bottles, four swigs, two rolls of bandages, one bottle of malt
  refillItem(p) {
    const W = WEAPONS[this.itemId(p)];
    p.itemUses = W && W.uses ? W.uses : 0;
    // the portable mortar: one to set down, with its full count of shells (unless his is still out on the field)
    if (this.itemId(p) === PMORTAR_I) {
      p.itemUses = p.pmId ? 0 : 1;
      if (!p.pmId) p.pmShells = PMORTAR.shells;
    }
  }
  // the slot-2 blade this soldier carries now
  bladeId(p) {
    return bladeOf(p.cls, p.blades);
  }
  // the slot-1 blade carried in place of the gun (or felling axe), or -1
  pickId(p) {
    return pickOf(p.cls, p.loadout);
  }
  // the bayonet fixed to the gun now (see bayonetFor), or -1
  fixId(p) {
    return p.fix ? bayonetFor(this.gunId(p), this.bladeId(p), this.plugged(p)) : -1;
  }
  // a doppel with its bottom barrel plugged?
  plugged(p) {
    return p.plug && !!this.gun0(p).plug;
  }
  kit(p) {
    return kitOf(p.cls, this.bladeId(p), this.pickId(p), this.fixId(p), p.items);
  }
  // a firearm in slot 1 (not a pike in its place)?
  carriesGun(p) {
    return this.kit(p).slot1 === 'gun';
  }
  // a musician whose instrument can float and play itself (the fife, drum or horn; the bugle is sounded, not played)
  floatsInst(p) {
    const k = this.kit(p);
    return k.slot1 === 'fife' && k.inst >= 0 && k.inst !== BUGLE_W;
  }
  melee(p, slot = p.weapon) {
    return meleeIn(p.cls, slot, this.bladeId(p), this.pickId(p), this.fixId(p));
  }
  // Q with the gun in hand: fix the bayonet (slot 1 becomes a blade), or take it off again
  setFix(p, on, now) {
    if (on === p.fix || p.dead || p.weapon !== MUSKET || now - p.lastFix < 250) return false;
    if (on && bayonetFor(this.gunId(p), this.bladeId(p), this.plugged(p)) < 0) return false;
    if (p.packOn) this.stopPack(p, now);
    this.cancelReload(p, now);
    p.fix = on;
    p.lastFix = now;
    // the blade comes up ready, but not quicker than a swing
    p.lastSlash = Math.max(p.lastSlash, now - 400);
    return true;
  }
  // E with a doppel in hand: push the plug bayonet into the bottom barrel (it can't fire then), or pull it out
  setPlug(p, on, now) {
    if (on === p.plug || p.dead || p.weapon !== MUSKET || !this.gun0(p).plug || now - p.lastFix < 250) return false;
    if (p.packOn) this.stopPack(p, now);
    this.cancelReload(p, now);
    // pulling the plug takes the bayonet off with it
    if (!on) p.fix = false;
    p.plug = on;
    p.lastFix = now;
    // a plugged doppel loads only its top barrel
    const cap = this.gun(p).cap;
    p.ammo = Math.min(p.ammo, cap);
    p.hotRounds = Math.min(p.hotRounds, p.ammo); p.ricoRounds = Math.min(p.ricoRounds, p.ammo); p.stallRounds = Math.min(p.stallRounds, p.ammo);
    p.premRounds = Math.min(p.premRounds, p.ammo); p.hollowRounds = Math.min(p.hollowRounds, p.ammo);
    return true;
  }
  award(p, n, why) {
    if (!p || p.bot || n <= 0) return;
    p.nickels = Math.min(99999, p.nickels + n);
    this.sendPurse(p, { gain: n, why });
  }
  nearVendor(p) {
    const v = this.world.vendor;
    return !p.dead && regionOf(p.x) === 'bar' && Math.hypot(p.x - v.x, p.z - v.z) < 4.5;
  }
  // set the gun (or slot-2 blade) a class carries; re-arms at once if that is the player's class.
  // cls: the class, for a blade (a gun names its own). Returns '' if done, else why not.
  equip(p, g, cls) {
    const W = WEAPONS[g];
    if (!W) return 'bad';
    // the Other slot: an item (or ITEM_W itself: nothing in it)
    if (W.item || g === ITEM_W) {
      const c = cls;
      if (!CLASSES[c] || (g !== ITEM_W && !this.mayCarry(p, g, c))) return 'bad';
      if (c === p.cls && this.kitLocked(p)) return 'field';
      if (c === p.cls) { p.mana = this.mana(p); p.manaAt = Date.now(); }
      const wasGun = this.gunId(p);
      p.items[c] = g === ITEM_W ? -1 : g;
      if (c === p.cls) {
        if (this.gunId(p) !== wasGun) { p.ammo = this.gun(p).cap; p.reloadDone = 0; p.hotRounds = 0; }
        if (p.weapon === MUSKET && this.kit(p).slot1 === 'none') this.switchWeapon(p, SABRE);
        p.stock = false;
        if (p.heat) p.heat = null;
        this.refillItem(p);
        p.flagHp = STANDARD.hp;
        p.hp = Math.min(p.hp, this.hpMax(p));
        // siege armour halves the mana: what is in hand stays only as far as the new supply holds it
        p.mana = Math.min(p.mana, this.manaMax(p));
        if (p.weapon === ITEM_W && !this.itemInHand(p)) this.switchWeapon(p, SABRE);
        this.broadcastRoster();
      }
      return '';
    }
    const blade = g === SABRE || !!W.melee;
    // a slot-1 blade (a pike, a pickaxe...) takes the gun's place in the loadout, for the class named
    const C = CLASSES[cls];
    const opt = !!(C && C.optGuns && (C.optGuns.includes(g) || g === C.gun));
    const c = blade || W.slot1 || opt ? cls : W.cls;
    if (!CLASSES[c] || !this.mayCarry(p, g, c)) return 'bad';
    // no changing the kit in your hands in the middle of a battle
    if (c === p.cls && this.kitLocked(p)) return 'field';
    // the mana in hand stays (as far as the new supply holds it); only the rate and the cap change
    if (c === p.cls) { p.mana = this.mana(p); p.manaAt = Date.now(); }
    if (blade) {
      p.blades[c] = g;
      // (a bayonet that no longer fits, the sword bayonet put away, comes off)
      if (c === p.cls) { if (this.fixId(p) < 0) p.fix = false; this.broadcastRoster(); }
      return '';
    }
    const was = this.gunId(p);
    p.loadout[c] = g;
    if (c === p.cls) {
      if (this.gunId(p) !== was) { p.fix = p.plug = false; p.tripodAt = 0; p.mortarCook = 0; }
      p.ammo = this.gun(p).cap;
      p.reloadDone = 0;
      p.hotRounds = 0;
      this.stopPack(p, Date.now(), true);
      if (p.weapon === MUSKET && this.kit(p).slot1 === 'none') this.switchWeapon(p, SABRE);
      this.broadcastRoster();
    }
    return '';
  }

  // the kit in his hands can't be changed: on the battlefield in the middle of a battle (or of a wave of the corrupted)
  kitLocked(p) {
    if (p.dead || regionOf(p.x) !== 'field' || this.phase !== 'match') return false;
    return !this.siege || this.siege.state === 'fight';
  }

  removeHuman(p) {
    if (!this.players.has(p.id)) return;
    console.log(`[room ${this.id}] ${p.name} left`);
    this.removePlayer(p);
    if (this.humanCount() === 0) {
      this.close();
      return;
    }
    this.fillBots();
    this.broadcastRoster();
    // a duel with one side gone is over
    if (this.duel && this.phase === 'match' && (this.teamCount(0) === 0 || this.teamCount(1) === 0)) this.endMatch(Date.now());
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    this.onEmpty();
    console.log(`[room ${this.id}] closed`);
  }

  removePlayer(p) {
    this.leaveParty(p);
    for (const q of this.parties.values()) q.invites.delete(p.id);
    this.removeGolem(p);
    this.leaveBoat(p);
    for (const pr of this.props) if (pr.holder === p.id) this.dropProp(pr, 0, 0, 0);
    this.endSpells(p);
    this.dropKit(p);
    if (p.ai && p.ai.seatKey) this.seatTaken.delete(p.ai.seatKey);
    if (p.bot) this.usedBotNames.delete(p.name);
    this.players.delete(p.id);
    if (this.votes.delete(p.id)) this.broadcastVotes();
    for (const c of this.corpses.filter((q) => q.pid === p.id)) this.endCorpse(c, false);
    // an engineer's works go with him
    for (const s of this.structs.filter((q) => q.owner === p.id)) this.endStruct(s, false);
  }

  fillBots() {
    // a duel is fought by the duelists alone
    if (this.duel) return;
    if (this.siege) return this.fillGarrison();
    for (const team of [0, 1]) {
      while (this.teamCount(team) < TEAM_SIZE) {
        const free = BOT_NAMES[team].filter((n) => !this.usedBotNames.has(n));
        const name = free.length ? free[Math.floor(Math.random() * free.length)] : `Pvt. Bot ${this.nextId}`;
        this.usedBotNames.add(name);
        const b = this.newPlayer(team, name, true);
        b.speed = 4.6 + Math.random() * 0.9;
        // infantry, seamen, officers, engineers, warlocks, musicians, artillerymen (one or two a side, to serve the guns)
        const r = Math.random();
        b.cls = r < 0.31 ? 0 : r < 0.46 ? 1 : r < 0.58 ? 2 : r < 0.71 ? 3 : r < 0.83 ? 4 : r < 0.91 ? 5 : 6;
        // every side's guns get a crew: the fifth bot or so is an artilleryman if none is yet
        if (this.teamCount(team) >= 4 && ![...this.players.values()].some((q) => q.bot && q !== b && q.team === team && q.cls === 6)) b.cls = 6;
        // veterans: some bots carry a gun from the gunsmith
        b.loadout = CLASSES.map((c, i) => {
          const picks = SHOP.filter((g) => WEAPONS[g].cls === i && !WEAPONS[g].noBot);
          return picks.length && Math.random() < 0.4 ? picks[Math.floor(Math.random() * picks.length)] : c.gun;
        });
        b.blades = CLASSES.map((c, i) => {
          const fit = BLADES.filter((g) => bladeFits(g, i));
          return fit.length && Math.random() < 0.4 ? fit[Math.floor(Math.random() * fit.length)] : SABRE;
        });
        // the Other slot: some carry bandages; some engineers wear siege armour, some Warlocks read the advanced technique
        b.items = CLASSES.map((c, i) => (i === 3 && Math.random() < 0.3 ? SIEGE_I : i === 4 && Math.random() < 0.3 ? TOME_I : Math.random() < 0.3 ? BANDAGES_I : -1));
        // a few take up a slot-1 blade (a pike, a pickaxe, a spade) in place of the gun or felling axe
        CLASSES.forEach((c, i) => {
          const fit = PICKS.filter((g) => g !== AXE && slot1Fits(g, i) && !WEAPONS[g].noBot);
          if (fit.length && Math.random() < (i === 3 ? 0.4 : 0.15)) b.loadout[i] = fit[Math.floor(Math.random() * fit.length)];
        });
        resetBotAI(b);
        this.placeForPhase(b);
      }
    }
  }

  // the courthouse's garrison: bots make it up to CORRUPT.garrison with the soldiers who came (gunmen only: they hold
  // the windows)
  fillGarrison() {
    const want = Math.max(0, CORRUPT.garrison - this.humanCount());
    const bots = [...this.players.values()].filter((p) => p.bot && !p.zombie);
    for (let i = want; i < bots.length; i++) this.removePlayer(bots[i]);
    for (let n = bots.length; n < want; n++) {
      const free = BOT_NAMES[0].filter((q) => !this.usedBotNames.has(q));
      const name = free.length ? free[Math.floor(Math.random() * free.length)] : `Pvt. Bot ${this.nextId}`;
      this.usedBotNames.add(name);
      const b = this.newPlayer(0, name, true);
      b.speed = 4.6 + Math.random() * 0.9;
      const r = Math.random();
      b.cls = r < 0.55 ? 0 : r < 0.8 ? 1 : 2;
      b.loadout = CLASSES.map((c, i) => {
        const picks = SHOP.filter((g) => WEAPONS[g].cls === i && !WEAPONS[g].noBot);
        return picks.length && Math.random() < 0.4 ? picks[Math.floor(Math.random() * picks.length)] : c.gun;
      });
      b.items = CLASSES.map(() => (Math.random() < 0.5 ? BANDAGES_I : -1));
      resetBotAI(b);
      this.placeForPhase(b);
    }
    if (bots.length !== want) this.broadcastRoster();
  }

  spawnPoint(where, team) {
    const list = where === 'bar' ? this.world.spawns.bar : where === 'court' ? this.world.court.spawns
      : steamFor(this.map, team) ? this.world.spawns.port[team] : this.world.spawns.station[team];
    this.spawnIdx++;
    const base = list[(this.spawnIdx * 7) % list.length];
    return { x: base.x + (Math.random() - 0.5) * 1.2, y: base.y + 0.05, z: base.z + (Math.random() - 0.5) * 1.2, yaw: base.yaw };
  }

  placeForPhase(p) {
    const where = this.siege ? 'court' : this.phase === 'match' ? 'station' : 'bar';
    const sp = this.spawnPoint(where, p.team);
    p.x = sp.x; p.y = sp.y; p.z = sp.z; p.yaw = sp.yaw; p.vy = 0; p.ride = 0; p.rider = 0; p.f = 0;
    // every (re)spawn is a fresh soldier
    p.fix = p.plug = false;
    p.bleeds = []; p.dead = false; p.ammo = this.gun(p).cap; p.reloadDone = 0; p.lastHitBy = 0; p.buffUntil = 0;
    p.flyUntil = p.standUntil = p.cfireUntil = 0; p.braced = false; p.stock = false;
    this.refillBox(p);
    if (p.manPm) { const pm = this.pmortars.find((q) => q.id === p.manPm); if (pm && pm.manBy === p.id) pm.manBy = 0; p.manPm = 0; }
    p.slowUntil = p.stunUntil = 0;
    p.mana = this.manaMax(p); p.manaAt = Date.now(); p.flame = null;
    p.drummed = p.horned = false; p.bugleUntil = 0; p.tripodAt = 0; p.mortarCook = 0;
    p.maceHits = 0; p.armorBroken = false; p.spinAt = 0;
    p.carts = PREPACK.carts; p.bolts = 0; p.bheat = p.bheatAt = p.bhLock = 0; p.breechN = 0; p.fly = 0; p.flyGrace = 0;
    p.powder = this.powderMax(p); p.tempoNext = false; p.hotNext = false; p.hotRounds = 0; p.reloadHot = false; p.reloadTempo = false;
    this.dismount(p);
    p.stickUntil = 0; p.burn = null; p.trapT = 0;
    p.premium = 0; p.premRounds = 0; p.reloadPrem = false;
    // the Naval map: dry, out of the water, out of any dinghy
    this.leaveBoat(p);
    p.soggyUntil = 0; p.swimT = 0; p.swim = false;
    this.resetMagic(p);
    this.endSpells(p);
    p.grenade = null;
    p.fifeOn = false; p.inspired = false; p.floatInstUntil = 0;
    this.dropKit(p);
    // the Other slot: a fresh life's share of the item, a whole flag, no drink or bandage working
    this.refillItem(p);
    this.resetItemFx(p);
    p.hp = this.hpMax(p);
    // a Warlock has nothing in slot 1 (unless he carries the magician pistol)
    if (p.weapon === MUSKET && this.kit(p).slot1 === 'none') p.weapon = SABRE;
    if (p.weapon === ITEM_W && !this.itemInHand(p)) p.weapon = SABRE;
    if (p.bot) {
      if (p.ai && p.ai.seatKey) this.seatTaken.delete(p.ai.seatKey);
      resetBotAI(p);
    } else this.send(p, { t: 'tp', where, ...sp });
  }

  broadcastRoster() {
    const list = [...this.players.values()].map((p) => (p.zombie ? { id: p.id, name: p.name, team: 1, bot: true, z: 1, k: 0, d: 0, c: 0 }
      : { id: p.id, name: p.name, team: p.team, bot: p.bot, k: p.kills, d: p.deaths, c: p.cls, g: this.gunId(p), b: this.bladeId(p), s1: this.pickId(p), it: this.itemId(p) }));
    this.broadcast({ t: 'roster', list });
  }

  // ---------------------------------------------------------------- phases
  // ---- the map vote: during the intermission every soldier (not the bots) may vote for the next battlefield. The
  // most votes wins; a tie is settled by a coin toss, and with no votes at all the battle is fought at Gettysburg.
  voteTally() {
    const n = Object.fromEntries(Object.keys(MAPS).map((k) => [k, 0]));
    for (const [id, m] of this.votes) if (this.players.has(id) && n[m] != null) n[m]++;
    return n;
  }
  broadcastVotes() {
    this.broadcast({ t: 'votes', n: this.voteTally() });
  }
  vote(p, map) {
    if (p.bot || this.siege || this.phase !== 'intermission' || !MAPS[map]) return;
    if (this.votes.get(p.id) === map) return;
    this.votes.set(p.id, map);
    this.broadcastVotes();
  }
  pickMap() {
    const n = this.voteTally();
    const best = Math.max(...Object.values(n));
    if (best === 0) return 'gettysburg';
    const top = Object.keys(n).filter((k) => n[k] === best);
    return top[Math.floor(Math.random() * top.length)];
  }

  startMatch(now) {
    if (!this.siege) {
      this.map = this.pickMap();
      this.env.setMap(this.map);
      // the Convoy: a fresh draw of cars, and a fresh line for the trains to run
      this.convoySeed = 1 + Math.floor(Math.random() * 1e9);
      this.convoy = convoyLayout(this.convoySeed);
      this.votes.clear();
    }
    this.phase = 'match';
    this.matchStart = now;
    this.phaseEnd = now + MATCH_SECONDS * 1000;
    this.scores = [0, 0];
    this.results = null;
    this.seatTaken.clear();
    for (const p of this.players.values()) { p.kills = 0; p.deaths = 0; }
    this.resetProps();
    this.clearTraps();
    this.clearStructs();
    this.grenades = [];
    this.resetCannons();
    this.clearNewSpells();
    this.clearGolems();
    this.resetBoats();
    this.resetSupplies();
    this.broadcast({ t: 'phase', phase: this.phase, phaseEnd: this.phaseEnd, matchStart: this.matchStart, map: this.map, cv: this.convoySeed });
    for (const p of this.players.values()) this.placeForPhase(p);
    this.broadcastRoster();
    console.log(`[room ${this.id}] match started at ${MAPS[this.map].name}`);
  }

  endMatch(now) {
    const winner = this.scores[0] === this.scores[1] ? -1 : this.scores[0] > this.scores[1] ? 0 : 1;
    this.results = {
      scores: [...this.scores], winner,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, k: p.kills, d: p.deaths })),
    };
    if (this.duel) this.results.duel = 1;
    for (const p of this.players.values()) {
      if (winner === -1) this.award(p, NICKELS.draw, 'a hard-fought draw');
      else if (winner === p.team) {
        // a win counts toward the cuirassier (duels too)
        if (!p.bot) {
          p.wins = Math.min(99999, p.wins + 1);
          if (p.wins === winsFor(7)) this.send(p, { t: 'unlock', c: 7 });
        }
        // (the purse that comes with the nickels carries the new count of wins)
        this.award(p, NICKELS.win, 'victory');
      }
    }
    this.phase = 'intermission';
    this.phaseEnd = now + (this.duel ? DUEL.after : INTERMISSION_SECONDS) * 1000;
    if (this.duel) this.duel.over = true;
    this.clearGolems();
    this.seatTaken.clear();
    this.env.setTime(-1);
    this.clearTraps();
    this.clearStructs();
    this.grenades = [];
    this.resetCannons();
    this.clearNewSpells();
    this.resetBoats();
    // a fresh vote for the next battle
    this.votes.clear();
    this.broadcast({ t: 'phase', phase: this.phase, phaseEnd: this.phaseEnd, matchStart: this.matchStart, results: this.results, map: this.map, n: this.voteTally(), cv: this.convoySeed });
    for (const p of this.players.values()) this.placeForPhase(p);
    console.log(`[room ${this.id}] match ended`, this.scores);
  }

  // ---------------------------------------------------------------- messages
  onMessage(p, m) {
    switch (m.t) {
      case 'st': {
        // frozen by a Time Stop: he stays exactly where it caught him
        if (this.frozen(p)) break;
        p.ride = [1, 2, 3, 4].includes(m.r) ? m.r : 0;
        // keep reported positions inside the world: a client claiming y = 1e9 used to freeze the whole server
        // (every bot's line-of-sight ray to that player marched a billion metres)
        const x = clamp(num(m.x, p.x), -2600, Math.max(COURT_X, TOWN_X, NAVAL_X, FORT_X, MARCH_X, CONVOY_X) + 300), y = clamp(num(m.y, p.y), -50, 200), z = clamp(num(m.z, p.z), -600, 600);
        // in a dinghy: the one at the oars rows her (where she is, and her heading, come with his state); the others
        // sit where she carries them
        const bt = p.boat ? this.boats.find((q) => q.id === p.boat) : null;
        if (bt) {
          p.ride = 0;
          if (bt.seats[0] === p.id && m.bt && typeof m.bt === 'object') this.rowBoat(bt, num(m.bt.x, bt.x), num(m.bt.z, bt.z), num(m.bt.yw, bt.yaw), num(m.bt.v, 0));
          this.seatPos(p, bt);
        } else if (p.ride) {
          p.lx = x; p.ly = y; p.lz = z;
          const tr = this.env.trains[p.ride];
          p.x = tr.wx + x; p.y = y; p.z = tr.wz + z;
        } else {
          p.x = x; p.y = y; p.z = z;
        }
        p.yaw = num(m.yw); p.pitch = num(m.pt); p.f = (num(m.f) | 0) & ~SERVER_FLAGS;
        break;
      }
      case 'stamp': {
        this.startStamp(p, this.players.get(num(m.id) | 0), Date.now());
        break;
      }
      case 'pour':
        this.pourBucket(p, m, Date.now());
        break;
      case 'bridge':
        this.hammerBridge(p, num(m.b) | 0, Date.now());
        break;
      case 'ping':
        this.send(p, { t: 'pong', c: m.c, s: Date.now() });
        break;
      case 'pick': {
        const pr = this.props[m.id | 0];
        if (!pr || pr.holder || pr.broken || this.holding(p.id)) return;
        // (a fire bucket on the March map; the saloon's mugs and bottles)
        if (pr.type === 'bucket' ? !this.canTakeBucket(p) : regionOf(p.x) !== 'bar') return;
        if ((pr.x - p.x) ** 2 + (pr.z - p.z) ** 2 + (pr.y - (p.y + 1)) ** 2 > 3.5 ** 2) return;
        pr.holder = p.id;
        pr.rest = false;
        break;
      }
      case 'throw': {
        const pr = this.props[m.id | 0];
        if (!pr || pr.holder !== p.id) return;
        // a bucket is only set down (its water is thrown with 'pour')
        if (pr.type === 'bucket') m.drop = 1;
        let dx = num(m.dx), dy = num(m.dy), dz = num(m.dz);
        const L = Math.hypot(dx, dy, dz) || 1;
        const sp = m.drop ? 2 : 15;
        this.dropProp(pr, (dx / L) * sp, (dy / L) * sp + (m.drop ? 0 : 1.5), (dz / L) * sp);
        pr.thrower = p.id;
        pr.throwAt = Date.now();
        break;
      }
      case 'item': {
        // the Other slot's item: a: 'use' (click), 'alt' (right click: the canteen thrown over a comrade), 'mark'
        // (the spyglass on an enemy); id: whom; o, d: where from and which way (a tar bottle)
        let aim = null;
        if (Array.isArray(m.d) && Array.isArray(m.o)) {
          const dx = num(m.d[0]), dy = num(m.d[1]), dz = num(m.d[2]), L = Math.hypot(dx, dy, dz);
          if (L > 1e-6) aim = { o: [num(m.o[0], p.x), num(m.o[1], p.y + 1.5), num(m.o[2], p.z)], d: [dx / L, dy / L, dz / L] };
        }
        const a = m.a === 'alt' || m.a === 'mark' ? m.a : 'use';
        this.useItem(p, a, this.players.get(num(m.id) | 0), aim, num(m.n) | 0, Date.now());
        break;
      }
      case 'wep': {
        // slot 4 holds the Other slot's item (one that is used, not worn); 5 and 6 a swab and a round shot, only
        // while you carry them
        if (m.w === ITEM_W) {
          // the magician pistol rides in the Warlock's slot 1
          if (WEAPONS[this.itemId(p)] && WEAPONS[this.itemId(p)].gun) this.switchWeapon(p, MUSKET);
          else if (this.itemInHand(p)) this.switchWeapon(p, ITEM_W);
          return;
        }
        // the Juggernaut carries no spellbook
        if (m.w === SPELLBOOK && !hasBook(p.cls)) return;
        let w = m.w === SABRE || m.w === SPELLBOOK ? m.w : m.w === SWAB_W && p.carrySwab ? SWAB_W : m.w === SHOT_W && p.carryShot ? SHOT_W : MUSKET;
        if (w === MUSKET && this.kit(p).slot1 === 'none') w = SABRE;
        // the sword bayonet fixed to the rifle leaves slot 2 empty
        if (w === SABRE && this.kit(p).slot2 === 'none') return;
        this.switchWeapon(p, w);
        break;
      }
      case 'fix': {
        this.setFix(p, !!m.on, Date.now());
        break;
      }
      case 'plug': {
        this.setPlug(p, !!m.on, Date.now());
        break;
      }
      case 'ctake': {
        this.takeKit(p, this.cannonById(m.id), m.k === 'shot' || m.k === 'canister' || NAVAL_SHOT[m.k] ? m.k : 'swab');
        break;
      }
      case 'cext': {
        // Q with a charge or grapeshot in the arms: break it open and pour its powder into the flask
        this.extractPowder(p);
        break;
      }
      case 'boat': {
        // a dinghy: sit down in one (E beside her), stand up out of one
        if (m.k === 'sit') this.boardBoat(p, this.boats.find((q) => q.id === (num(m.id) | 0)), Date.now());
        else if (m.k === 'stand') this.leaveBoat(p, true);
        break;
      }
      case 'haul': {
        // E on a comrade struggling in the water: haul him out (from a dinghy or a deck)
        this.haul(p, this.players.get(num(m.id) | 0), Date.now());
        break;
      }
      case 'cwork': {
        this.workCannon(p, this.cannonById(m.id));
        break;
      }
      case 'cdrag': {
        // dragging a floating gun with the mouse: where it is pulled to (or let go)
        this.dragCannon(p, this.cannonById(m.id), m, Date.now());
        break;
      }
      case 'caim': {
        this.aimCannon(p, this.cannonById(m.id), m);
        break;
      }
      case 'cfire': {
        this.fireCannon(p, this.cannonById(m.id), m, Date.now());
        break;
      }
      case 'cast': {
        if (!Array.isArray(m.s)) return;
        const seq = m.s.slice(0, MAX_GLYPHS).map((v) => v | 0);
        if (!seq.length || seq.some((v) => !SPELLS[v])) return;
        // the aim (a blood dagger, ghost fire, a dark cloud): where from, and which way
        let aim = null;
        if (Array.isArray(m.d) && Array.isArray(m.o)) {
          const dx = num(m.d[0]), dy = num(m.d[1]), dz = num(m.d[2]), L = Math.hypot(dx, dy, dz);
          if (L > 1e-6) aim = { o: [num(m.o[0], p.x), num(m.o[1], p.y + 1.5), num(m.o[2], p.z)], d: [dx / L, dy / L, dz / L] };
        }
        this.castSpell(p, seq, Date.now(), num(m.tg) | 0, aim);
        break;
      }
      case 'zap': {
        const o = [num(m.ox, p.x), num(m.oy, p.y + 1.5), num(m.oz, p.z)];
        let dx = num(m.dx), dy = num(m.dy), dz = num(m.dz);
        const L = Math.hypot(dx, dy, dz);
        if (L < 1e-6) return;
        this.zap(p, o, [dx / L, dy / L, dz / L], num(m.hit) | 0, !!m.head, Date.now());
        break;
      }
      case 'offer': {
        this.offerCharm(p, this.players.get(num(m.id) | 0), Date.now());
        break;
      }
      case 'accept': {
        this.acceptOffer(p, this.players.get(num(m.id) | 0), Date.now());
        break;
      }
      case 'tendStop': {
        if (p.tend) this.endTend(p, 'stop');
        else if (p.tendBy) { const med = this.players.get(p.tendBy); if (med && med.tend) this.endTend(med, 'stop'); else p.tendBy = 0; }
        break;
      }
      case 'drink': {
        // k: 'whiskey' drinks the whiskey; otherwise the tonic (or the whiskey, if that is all there is)
        if (m.k === 'whiskey' || !p.tonic) this.drinkWhiskey(p, Date.now());
        else this.drinkTonic(p, Date.now());
        break;
      }
      case 'place': {
        const kind = typeof m.k === 'string' && STRUCTS[m.k] ? m.k : null;
        if (!kind) return;
        this.placeStruct(p, kind, num(m.x, p.x), num(m.z, p.z), num(m.ry), Date.now());
        break;
      }
      case 'hammer': {
        this.hammerStruct(p, this.structs.find((s) => s.id === (num(m.id) | 0)), Date.now());
        break;
      }
      case 'fife': {
        // the fife, the drum and the horn are played while the click is held (the bugle is sounded once: 'bugle')
        p.fifeOn = !!m.on && !p.dead && p.weapon === MUSKET && this.kit(p).slot1 === 'fife' && this.kit(p).inst !== BUGLE_W;
        break;
      }
      case 'bugle': {
        this.soundBugle(p, Date.now());
        break;
      }
      case 'tripod': {
        this.setTripod(p, !!m.on, Date.now());
        break;
      }
      case 'spin': {
        // the Magicpiercer's trigger held (its barrels winding up) or let go
        this.setSpin(p, !!m.on, Date.now());
        break;
      }
      case 'reloadStop': {
        // R again mid-reload: a gun loading a barrel at a time keeps the barrels already loaded
        if (this.gun(p).perRound) this.cancelReload(p, Date.now());
        break;
      }
      case 'mcook': {
        this.cookMortar(p, Date.now());
        break;
      }
      case 'mortar': {
        const o = [num(m.ox, p.x), num(m.oy, p.y + 1.5), num(m.oz, p.z)];
        const dx = num(m.dx), dy = num(m.dy), dz = num(m.dz);
        const L = Math.hypot(dx, dy, dz);
        if (L < 1e-6) return;
        this.fireMortar(p, o, [dx / L, dy / L, dz / L], num(m.n) | 0, Date.now());
        break;
      }
      case 'launch': {
        const o = [num(m.ox, p.x), num(m.oy, p.y + 1.5), num(m.oz, p.z)];
        let dx = num(m.dx), dy = num(m.dy), dz = num(m.dz);
        const L = Math.hypot(dx, dy, dz);
        if (L < 1e-6) return;
        dx /= L; dy /= L; dz /= L;
        this.launchFireball(p, o, [dx, dy, dz], num(m.n) | 0, Date.now());
        break;
      }
      case 'reload': {
        this.startReload(p, Date.now());
        break;
      }
      case 'cook': {
        this.cookGrenade(p, Date.now());
        break;
      }
      case 'lob': {
        const o = [num(m.ox, p.x), num(m.oy, p.y + 1.5), num(m.oz, p.z)];
        let dx = num(m.dx), dy = num(m.dy), dz = num(m.dz);
        const L = Math.hypot(dx, dy, dz);
        if (L < 1e-6) return;
        this.throwGrenade(p, o, [dx / L, dy / L, dz / L], num(m.n) | 0, Date.now());
        break;
      }
      case 'release': {
        if (!Array.isArray(m.shots)) return;
        this.releaseStalls(p, m.shots.slice(0, STALL.max), Date.now());
        break;
      }
      case 'bolt': {
        // the crossbow: a bolt loosed from o along d (it flies; see stepBolts)
        const o = [num(m.ox, p.x), num(m.oy, p.y + 1.5), num(m.oz, p.z)];
        const dx = num(m.dx), dy = num(m.dy), dz = num(m.dz);
        const L = Math.hypot(dx, dy, dz);
        if (L < 1e-6) return;
        this.fireBolt(p, o, [dx / L, dy / L, dz / L], num(m.n) | 0, Date.now());
        break;
      }
      case 'fly': {
        // the bridle: s 1 takes the golem into the air, 2 brings it down to land, 0 it has landed
        this.setFly(p, num(m.s) | 0, Date.now());
        break;
      }
      case 'fire': {
        if (p.weapon !== MUSKET) return;
        const o = [num(m.ox, p.x), num(m.oy, p.y + 1.5), num(m.oz, p.z)];
        if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
        const e = [num(m.ex, o[0]), num(m.ey, o[1]), num(m.ez, o[2])];
        this.fireGun(p, o, e, this.readHits(m), this.readPts(m.pts), num(m.n) | 0, this.readStructHits(m), !!m.bf, !!m.boom, num(m.fan) | 0);
        break;
      }
      case 'cls': {
        const c = num(m.c, -1) | 0;
        // (at the courthouse, at the clerk's desk between the waves)
        if (!CLASSES[c] || p.dead || (regionOf(p.x) === 'field' && !(this.siege && this.siege.state !== 'fight'))) return;
        // the cuirassier is earned: five battles won; the Juggernaut: ten waves of the corrupted beaten
        if (!p.bot && p.wins < winsFor(c)) { this.send(p, { t: 'clsDeny', c, need: winsFor(c), wins: p.wins }); return; }
        if (!p.bot && wavesFor(c) && !p.fallen) { this.send(p, { t: 'clsDeny', c, waves: wavesFor(c) }); return; }
        if (c !== p.cls) {
          this.dismount(p);
          if (p.golemId) this.removeGolem(p);
          p.cls = c;
          p.charge = 0;
          if (p.weapon === SPELLBOOK && !hasBook(c)) p.weapon = SABRE;
          p.fifeOn = false;
          p.fix = p.plug = false;
          p.stock = false;
          p.braced = false;
          if (p.heat) p.heat = null;
          if (p.weapon === MUSKET && this.kit(p).slot1 === 'none') p.weapon = SABRE;
          // the mana a soldier has stays the same; only the rate it comes back at changes
          p.mana = this.mana(p);
          p.manaAt = Date.now();
          p.hotRounds = p.ricoRounds = p.stallRounds = 0;
          p.reloadFloat = p.reloadRico = p.reloadStall = p.reloadHot = p.reloadTempo = false;
          p.reloadDone = 0;
          p.ammo = this.gun(p).cap;
          p.reloadDone = 0;
          p.pack = p.packFrom = 0;
          p.packOn = false;
          p.tripodAt = 0;
          p.bheat = p.bheatAt = p.bhLock = 0;
          if (p.mortarCook) this.loseMortar(p, Date.now());
          // the new class's item, and its share for this life
          this.refillItem(p);
          p.flagHp = STANDARD.hp;
          p.hp = Math.min(p.hp, this.hpMax(p));
          p.mana = Math.min(p.mana, this.manaMax(p));
          p.powder = Math.min(p.powder, this.powderMax(p));
          if (p.weapon === ITEM_W && !this.itemInHand(p)) p.weapon = SABRE;
          this.broadcastRoster();
        }
        this.send(p, { t: 'cls', c });
        this.sendMana(p);
        break;
      }
      case 'buy': {
        // c: the class to equip it for (a blade fits several). From the gunsmith or the loadout page, anywhere.
        const g = num(m.g, -1) | 0, W = WEAPONS[g], c = num(m.c, p.cls) | 0;
        if (!SHOP.includes(g)) return;
        // (a class's own blade, the cuirassier's heavy sabre, is never charged for)
        if (p.owned.has(g) || (CLASSES[c] && CLASSES[c].blade === g)) {
          const why = this.equip(p, g, c);
          this.sendPurse(p, why ? { deny: g, why, c } : { equipped: g, c });
          this.sendMana(p);
          return;
        }
        if (p.nickels < W.price) { this.sendPurse(p, { short: g }); return; }
        p.nickels -= W.price;
        p.owned.add(g);
        const why = this.equip(p, g, c);
        this.sendPurse(p, { bought: g, c, held: !why });
        this.sendMana(p);
        break;
      }
      case 'equip': {
        // from the gunsmith, or the loadout page of the pause menu (anywhere, but not the kit in hand mid-battle)
        const g = num(m.g, -1) | 0, c = num(m.c, p.cls) | 0;
        const why = this.equip(p, g, c);
        this.sendPurse(p, why ? { deny: g, why, c } : { equipped: g, c });
        this.sendMana(p);
        break;
      }
      case 'pack': {
        // a fusil: R held pours more powder into the charge, R let go stops
        if (m.on) this.startPack(p, Date.now());
        else this.stopPack(p, Date.now());
        break;
      }
      case 'stock': {
        // Q with the gun in hand: clip the revolver stock on, or take it off
        this.setStock(p, !!m.on, Date.now());
        break;
      }
      case 'stab': {
        // the steel revolver's pistol bayonet: m.hit is who it struck (or nobody)
        this.stab(p, m.hit ? this.players.get(m.hit | 0) : null, !!m.head, Date.now());
        break;
      }
      case 'brace': {
        // E under Charge + Stick, a pike or bayonet in hand: crouch with the point out, or rise again
        this.setBrace(p, !!m.on, Date.now());
        break;
      }
      case 'box': {
        // the ammo box: a: 'take' (into the arms) or 'heat' (into the fire pot first); k: 'round' | 'can' | 'case'
        this.boxTake(p, m.k === 'can' || m.k === 'case' ? m.k : 'round', m.a === 'heat', Date.now());
        break;
      }
      case 'pm': {
        // the portable mortar: a: 'man' | 'leave' | 'aim' | 'fire' | 'pack'
        this.pmAct(p, this.pmortars.find((q) => q.id === (num(m.id) | 0)) || null, m, Date.now());
        break;
      }
      case 'slash': {
        this.startSlash(p, [0, 1, 2, 3].includes(m.d) ? m.d : 0, !!m.a, num(m.c));
        break;
      }
      case 'wind': {
        // the forgehammer: the click held down winds it up (m.on), or the wind-up is let go without a blow
        this.setWind(p, !!m.on, Date.now());
        break;
      }
      case 'parry': {
        // the forgehammer held up across the body (right click held), or lowered
        this.setParry(p, !!m.on, Date.now());
        break;
      }
      case 'bash': {
        // the pocket knife's hilt in the face: m.hit is who it struck (or nobody)
        this.bash(p, m.hit ? this.players.get(m.hit | 0) : null, Date.now());
        break;
      }
      case 'reinforce': {
        // a sapper's spade banks earth against one of his side's works
        this.reinforce(p, this.structs.find((st) => st.id === (num(m.s) | 0)), Date.now());
        break;
      }
      case 'slashHit': {
        // one hit per swing, shortly after the swing began (a heavy axe takes longer to come round)
        const so = p.slashOpen;
        if (!so || so.hit || Date.now() - so.at > 900 / (bladeStats(so.w, so.alt).rate || 1)) return;
        so.hit = true;
        if (m.s) {
          this.slashStruct(p, this.structs.find((s) => s.id === (num(m.s) | 0)), Date.now());
          return;
        }
        const target = this.players.get(m.hit | 0);
        const at = m.hx != null ? [num(m.hx), num(m.hy), num(m.hz)] : null;
        this.slashDamage(p, target, !!m.head, at);
        break;
      }
      case 'mount': {
        // E: up into the saddle of my golem (standing near), or down from it
        // (or E on a golem in my side's stable, saddle in my kit: wake one and ride it)
        if (m.on) { if (!this.mount(p, Date.now()) && m.stall && !p.mount) this.callGolem(p, Date.now()); }
        else this.dismount(p, true);
        break;
      }
      case 'duelAsk': {
        this.challenge(p, this.players.get(num(m.id) | 0), Date.now());
        break;
      }
      case 'duelAnswer': {
        this.answerDuel(p, num(m.party) | 0, !!m.yes, Date.now());
        break;
      }
      case 'duelLeave': {
        this.leaveParty(p);
        break;
      }
      case 'duelStart': {
        this.startDuel(p, Date.now());
        break;
      }
      case 'vote': {
        this.vote(p, String(m.m || ''));
        break;
      }
      case 'note': {
        const now = Date.now();
        if (now - p.notesAt > 1000) { p.notesAt = now; p.notes = 0; }
        if (++p.notes > 25) return;
        this.broadcast({ t: 'note', id: p.id, n: num(m.n) | 0 }, p);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- combat
  canFight(p) {
    return this.phase === 'match' && !p.dead && regionOf(p.x) === 'field';
  }
  // on fire, you are busy with that instead (and while you wrap yourself in bandages, your hands are full)
  canAttack(p) {
    const now = Date.now();
    return !p.burn && !(p.stunUntil > now) && !(p.bandUntil > now) && !this.frozen(p, now) && !this.bucketOf(p);
  }
  // frozen by the enemy officer's Time Stop: he can't move or act, and he can't be harmed either
  frozen(p, now = Date.now()) {
    const ts = this.tstop;
    return !!ts && now < ts.until && p.team !== ts.team && !p.dead && regionOf(p.x) === 'field' && !noMagic(p.cls);
  }
  validTarget(a, v) {
    return v && v !== a && v.team !== a.team && this.canFight(v) && !this.frozen(v);
  }
  // A wound's bleeding (`amt` over its own `bt` s) poured into the pool of it (p.bleeds holds the one pool, if any). An
  // ordinary wound makes the bleeding last longer, at the rate it already runs, until it would run BLEED.cap s; past
  // that it runs faster. A strong one lengthens it by its own time and quickens it too.
  addBleed(p, amt, bt, strong, from) {
    const cap = BLEED.cap, w = p.bleeds[0];
    if (!w || w.left <= 1e-6 || w.rate <= 1e-6) {
      const T = Math.min(cap, Math.max(0.5, bt));
      p.bleeds = [{ rate: amt / T, left: amt, from }];
      return;
    }
    const T = w.left / w.rate, left = w.left + amt;
    let T2 = strong ? Math.min(cap, T + bt) : Math.min(cap, left / w.rate);
    // (it never runs slower for being added to)
    if (left / T2 < w.rate) T2 = left / w.rate;
    w.left = left;
    w.rate = left / Math.max(0.5, T2);
    w.from = from;
  }
  bleedLeft(p) {
    let s = 0;
    for (const b of p.bleeds) s += b.left;
    return s;
  }

  gunId(p) {
    return gunOf(p.cls, p.loadout, p.items);
  }
  // the gun's numbers as carried (a plugged doppel loads one barrel)
  gun(p) {
    return gunStats(this.gunId(p), p.plug);
  }
  // the gun's own numbers, plugged or not
  gun0(p) {
    return WEAPONS[this.gunId(p)];
  }
  buffed(p, now = Date.now()) {
    return p.buffUntil > now;
  }
  // a finished reload loads the rounds its powder paid for (all of them hotshot, if the reload was)
  settleReload(p, now) {
    if (p.reloadDone && now >= p.reloadDone) {
      p.ammo = Math.min(this.gun(p).cap, p.reloadTo);
      p.reloadDone = 0;
      if (p.reloadHot) p.hotRounds = p.ammo;
      if (p.reloadRico) p.ricoRounds = p.ammo;
      if (p.reloadStall) p.stallRounds = p.ammo;
      if (p.reloadHollow) p.hollowRounds = p.ammo;
      if (p.reloadPrem) p.premRounds = p.ammo;
      p.reloadHot = p.reloadTempo = p.reloadFloat = p.reloadRico = p.reloadStall = p.reloadHollow = p.reloadPrem = false;
    }
  }
  // the newer spells' effects, all gone (a dead soldier): what was in hand, Anger, wings, a tonic, any tending
  endSpells(p) {
    p.charm = null;
    p.rageUntil = p.wingsUntil = p.tonicUntil = 0;
    p.tonic = false;
    p.offer = null;
    p.whiskey = false;
    p.numbUntil = 0; p.numbDebt = 0;
    p.hideUntil = p.bloodManaUntil = p.dualUntil = 0;
    if (p.tend) this.endTend(p, 'gone');
    if (p.tendBy) { const med = this.players.get(p.tendBy); if (med && med.tend) this.endTend(med, 'gone'); p.tendBy = 0; }
  }
  // everything the reload spells have readied or loaded, gone (a fresh soldier, or a dead one)
  resetMagic(p) {
    p.floatNext = p.ricoNext = p.stallNext = p.hollowNext = false;
    p.reloadFloat = p.reloadRico = p.reloadStall = p.reloadHollow = false;
    p.ricoRounds = p.stallRounds = p.hollowRounds = 0;
    this.clearStalls(p);
  }
  // how much longer (or shorter) a reload takes: the revolver stock slows it, fire discipline (Charge + Ignis) hurries it
  reloadK(p, now = Date.now()) {
    return (this.stocked(p) ? STOCK.reload : 1) * (p.cfireUntil > now ? CHARGE.fire.reload : 1);
  }
  // the revolver stock fixed to the gun in slot 1
  stocked(p) {
    return p.stock && this.itemId(p) === STOCK_I && this.carriesGun(p);
  }
  startReload(p, now) {
    if (!this.carriesGun(p) || this.frozen(p, now)) return false;
    const G = this.gun(p);
    // the Magicpiercer's hopper is filled once a life
    if (G.noReload) return false;
    this.settleReload(p, now);
    // a floating reload needs no hands: it can start with the sabre or the book drawn
    if (p.dead || p.ammo >= G.cap || p.reloadDone) return false;
    if (!p.floatNext && ((p.burn && p.burn.kind === 'major') || p.weapon !== MUSKET)) return false;
    // each round takes powder from the flask; a short flask loads only what it can pay for
    // premium powder (blue) is poured first; a reload paid for at least half in premium is a premium reload
    // soaked (the Naval map's water): the powder won't take
    // (the Prototype has no powder to soak: it is loaded with mana)
    if (!G.manaReload && this.soggy(p)) { if (!p.bot) this.send(p, { t: 'soggy' }); return false; }
    // prepackaged powder (the seaman's): a cartridge loads the gun, whatever it is
    const pre = this.prepacked(p);
    const plan = powderPlan(G, p.ammo, p.powder + p.premium, pre ? p.carts : null);
    if (plan.n <= 0) {
      this.send(p, { t: 'dry' });
      return false;
    }
    // the Prototype: every reload is paid in mana (spent as the reload begins)
    if (G.manaReload) {
      const have = this.mana(p, now);
      if (have < G.manaReload) {
        if (!p.bot) { this.send(p, { t: 'noManaReload', need: G.manaReload }); this.sendMana(p, now); }
        return false;
      }
      p.mana = have - G.manaReload;
      p.manaAt = now;
      if (!p.bot) this.sendMana(p, now);
    }
    const tempo = p.tempoNext;
    // a volley gun: Tempo hurries only so many barrels
    if (tempo && G.tempoMax && plan.n > G.tempoMax) { plan.n = G.tempoMax; if (!pre) plan.cost = plan.n * powderPer(G); }
    const n = plan.n;
    const fromP = Math.min(p.premium, plan.cost);
    const prem = plan.cost > 0 && fromP >= plan.cost * 0.5;
    // a perRound gun only loads the rounds it is missing; Tempo does any reload in 2 seconds; premium powder is quicker
    let base = tempo ? TEMPO_RELOAD : G.perRound ? roundTime(G) * n : G.reload;
    // the breech revolver: its first reloads a life swap the cylinder whole, the rest go chamber by chamber
    if (G.breech) { const q = p.breechN < BREECH.quick ? BREECH.fast : G.reload; base = tempo ? Math.min(TEMPO_RELOAD, q) : q; p.breechN++; }
    // a prepackaged cartridge goes in quicker
    const dur = base * (prem ? PREMIUM.reload : 1) * (pre ? PREPACK.reload : 1) * this.reloadK(p, now);
    p.reloadCart = !!plan.cart;
    if (plan.cart) p.carts = Math.max(0, p.carts - 1);
    p.premium = Math.max(0, p.premium - fromP);
    p.powder = Math.max(0, p.powder - (plan.cost - fromP));
    p.reloadCost = plan.cost - fromP;
    p.reloadCostP = fromP;
    p.reloadPrem = prem;
    p.reloadHollow = p.hollowNext;
    p.hollowNext = false;
    p.reloadTempo = tempo;
    p.reloadHot = p.hotNext;
    p.reloadFloat = p.floatNext;
    p.reloadRico = p.ricoNext;
    p.reloadStall = p.stallNext;
    p.tempoNext = p.hotNext = p.floatNext = p.ricoNext = p.stallNext = false;
    // bots use the full time; humans get a little latency slack (their own timeline gates the shot)
    p.reloadStart = now;
    p.reloadFrom = p.ammo;
    p.reloadTo = p.ammo + n;
    p.reloadDur = dur;
    p.reloadDone = now + dur * 1000 - (p.bot ? 0 : Math.min(700, dur * 120));
    this.broadcast({ t: 'fx', k: 'reload', id: p.id, n, d: dur, tempo: tempo ? 1 : 0, hot: p.reloadHot ? 1 : 0, fl: p.reloadFloat ? 1 : 0 }, p.bot ? null : p);
    return true;
  }
  // putting the gun away mid-reload: a perRound gun keeps the rounds already loaded. Powder for rounds that
  // never went in goes back in the flask, and an unfinished spell is still waiting for the next reload.
  cancelReload(p, now) {
    this.settleReload(p, now);
    // a floating reload needs no hands, so nothing you do interrupts it
    if (!p.reloadDone || p.reloadFloat) return;
    const G = this.gun(p);
    let done = 0;
    if (G.perRound) {
      const T = (p.reloadDur / Math.max(1, p.reloadTo - p.reloadFrom)) * 1000;
      done = Math.min(p.reloadTo - p.reloadFrom, Math.max(0, Math.floor((now - p.reloadStart + (p.bot ? 0 : 350)) / T)));
      p.ammo = Math.min(G.cap, p.reloadFrom + done);
    }
    const n = p.reloadTo - p.reloadFrom;
    // nothing went in: the cartridge goes back in the pouch, and the breech revolver's quick reload is not used up
    if (done <= 0) {
      if (p.reloadCart) p.carts = Math.min(PREPACK.carts, p.carts + 1);
      if (G.breech) p.breechN = Math.max(0, p.breechN - 1);
    }
    p.reloadCart = false;
    if (n > done) {
      p.powder = Math.min(this.powderMax(p), p.powder + (p.reloadCost * (n - done)) / n);
      p.premium = Math.min(PREMIUM.max, p.premium + (p.reloadCostP * (n - done)) / n);
    }
    if (done > 0) {
      if (p.reloadHot) p.hotRounds = p.ammo;
      if (p.reloadRico) p.ricoRounds = p.ammo;
      if (p.reloadStall) p.stallRounds = p.ammo;
      if (p.reloadHollow) p.hollowRounds = p.ammo;
      if (p.reloadPrem) p.premRounds = p.ammo;
    } else {
      p.hollowNext = p.hollowNext || p.reloadHollow;
      p.tempoNext = p.tempoNext || p.reloadTempo;
      p.hotNext = p.hotNext || p.reloadHot;
      p.ricoNext = p.ricoNext || p.reloadRico;
      p.stallNext = p.stallNext || p.reloadStall;
    }
    p.reloadHot = p.reloadTempo = p.reloadRico = p.reloadStall = p.reloadHollow = p.reloadPrem = false;
    p.reloadCostP = 0;
    p.reloadDone = 0;
  }

  // a shot's hits from the wire: [[id, pellets, headPellets, bounces], ...] (a single ball counts as one pellet)
  readHits(m) {
    const hits = [];
    if (Array.isArray(m.hits)) {
      for (const h of m.hits.slice(0, 12)) {
        if (!Array.isArray(h)) continue;
        const target = this.players.get(num(h[0]) | 0);
        const n = Math.max(0, Math.min(64, num(h[1]) | 0)), nh = Math.min(n, Math.max(0, num(h[2]) | 0));
        const b = Math.max(0, Math.min(RICO.bounces, num(h[3]) | 0));
        const sl = Math.max(0, Math.min(2, num(h[4]) | 0));
        if (target && n) hits.push({ target, n, nh, b, s: sl });
      }
    } else if (m.hit) {
      const target = this.players.get(m.hit | 0);
      if (target) hits.push({ target, n: 1, nh: m.head ? 1 : 0, b: 0 });
    }
    return hits;
  }
  // shots that struck an enemy barricade: [[structure id, pellets], ...]
  readStructHits(m) {
    const out = [];
    if (!Array.isArray(m.sh)) return out;
    for (const h of m.sh.slice(0, 12)) {
      if (!Array.isArray(h)) continue;
      const s = this.structs.find((q) => q.id === (num(h[0]) | 0));
      const n = Math.max(0, Math.min(12, num(h[1]) | 0));
      if (s && n) out.push({ s, n });
    }
    return out;
  }
  // a ricochet's bounce points, for everyone else's tracer
  readPts(pts) {
    if (!Array.isArray(pts)) return null;
    const out = [];
    for (const q of pts.slice(0, RICO.bounces)) if (Array.isArray(q) && q.length === 3) out.push([r2(num(q[0])), r2(num(q[1])), r2(num(q[2]))]);
    return out.length ? out : null;
  }

  // o = muzzle, e = where the (first) ball stopped; hits = [{target, n, nh, b}] pellets that struck each victim
  // (b: how many times they had bounced off the ground first); n = the client's id for a stall round it fired
  // fan: the breech revolver's chambers charged (right click held) and fired all at once
  fireGun(p, o, e, hits, pts, n, shits = [], bf = false, boom = false, fan = 0) {
    const now = Date.now();
    if (!this.carriesGun(p) || !this.canFight(p) || !this.canAttack(p)) return false;
    const w = this.gunId(p), G = WEAPONS[w];
    // a hand mortar fires a shell ('mortar'), and a crossbow a bolt ('bolt'), not a ball
    if (G.mortar || G.bolt) return false;
    // the breech revolver, overheated: it must cool before it fires again
    if (G.breech && p.bhLock > now) return false;
    this.settleReload(p, now);
    if (p.reloadDone || p.ammo <= 0) return false;
    // the Magicpiercer fires only set up, with its barrels wound up to speed, and no faster than they turn
    if (G.gatling) {
      if (!p.tripodAt || now < p.tripodAt || !p.spinAt) return false;
      const ready = p.spinAt + GATLING.spin * 1000 - (p.bot ? 0 : 250);
      if (now < ready || p.gatN >= (now - ready) / (G.rof * 1000) + GATLING.slack) return false;
      p.gatN++;
    }
    if (G.rof && now - p.lastShot < (G.rof * 1000) / (p.maltUntil > now ? MALT.rate : 1) - 80) return false;
    // a doppel: which barrel this is (top first); its numbers deal the damage
    const bw = barrelOf(w, p.ammo, this.plugged(p));
    // a volley gun fires every loaded barrel at once
    // (and the breech revolver its charged chambers)
    const volley = G.volley ? p.ammo : G.breech && fan > 1 ? Math.min(fan, p.ammo, G.cap) : 1;
    p.ammo -= volley;
    p.lastShot = now;
    if (G.breech) this.heatBreech(p, volley, now);
    // firing gives a hidden soldier away
    this.reveal(p);
    // a fusil: the packed charge hits harder, and may blow back in the shooter's face instead
    let mult = 1;
    if (G.packs) {
      this.settlePack(p, now);
      const load = p.pack;
      p.pack = p.packFrom = 0;
      p.packOn = false;
      // a full charge: pulling the trigger bursts the gun (the client's word counts a little early, for lag)
      if (load >= PACK.full || (boom && load >= 0.9)) {
        this.fusilBoom(p, now);
        return true;
      }
      if (bf && load > PACK.risky - 0.05) {
        this.backfire(p, load, now);
        return true;
      }
      mult = fusilMult(load);
    }
    // each spell-loaded round is used up as it is fired: hotshot (harder-hitting, cauterizing, sets a little fire),
    // ricochet (skips off the ground) and stall (hangs in the air until released)
    // (a comrade shooting from behind a molten barricade fires hotshot, and keeps his own hotshot rounds)
    let fx = e[0] - o[0], fz = e[2] - o[2];
    if (Math.hypot(fx, fz) < 0.05) { fx = -Math.sin(p.yaw); fz = -Math.cos(p.yaw); }
    const molten = !!moltenCover(this.structs, p.team, p.x, p.y, p.z, fx, fz);
    const hot = p.hotRounds > 0 || molten, rico = p.ricoRounds > 0, stall = p.stallRounds > 0;
    if (p.hotRounds > 0 && !molten) p.hotRounds--;
    if (rico) p.ricoRounds--;
    if (stall) p.stallRounds--;
    // premium powder hits harder; hollow points a little lighter; a doubled gun fires two balls at once
    if (p.premRounds > 0) { p.premRounds--; mult *= PREMIUM.damage; }
    if (p.hollowRounds > 0) { p.hollowRounds--; mult *= HOLLOW.damage; }
    // a volley gun's barrels are all spent together; set on its tripod it hits harder
    if (volley > 1) p.hotRounds = p.ricoRounds = p.stallRounds = p.premRounds = p.hollowRounds = 0;
    if (G.tripod && !G.gatling && p.tripodAt && now >= p.tripodAt) mult *= TRIPOD.damage;
    const dual = (p.dualUntil > now ? 2 : 1) * volley;
    // a Time Stop of our side's: the ball hangs in the air (like a stall round) and flies on when time starts again
    const ts = this.tstop && now < this.tstop.until && this.tstop.team === p.team;
    if (ts) {
      if ((e[0] - p.x) ** 2 + (e[2] - p.z) ** 2 > 16 || Math.abs(e[1] - p.y - 1.4) > 3) { e[0] = o[0]; e[1] = o[1]; e[2] = o[2]; }
      const st = { id: this.nextStall++, x: e[0], y: e[1], z: e[2], w: bw, g: w, hot, rico, at: now, ts: true, mult: mult * this.shotK(p, w, now), balls: dual,
        hits: p.bot ? hits : null };
      p.stalls.push(st);
      this.broadcast({ t: 'fx', k: 'shot', id: p.id, g: w, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), ex: r2(e[0]), ey: r2(e[1]), ez: r2(e[2]), hit: 0, hot: hot ? 1 : 0, st: st.id, ts: 1 }, p.bot ? null : p);
      this.send(p, { t: 'fx', k: 'stallId', n, s: st.id, x: r2(e[0]), y: r2(e[1]), z: r2(e[2]), g: w, ts: 1 });
      return true;
    }
    if (stall) {
      // the ball stops just past the muzzle and hangs there
      if ((e[0] - p.x) ** 2 + (e[2] - p.z) ** 2 > 16 || Math.abs(e[1] - p.y - 1.4) > 3) { e[0] = o[0]; e[1] = o[1]; e[2] = o[2]; }
      const st = { id: this.nextStall++, x: e[0], y: e[1], z: e[2], w: bw, g: w, hot, rico, at: now };
      p.stalls.push(st);
      if (p.stalls.length > STALL.max) this.endStall(p, p.stalls[0]);
      this.broadcast({ t: 'fx', k: 'shot', id: p.id, g: w, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), ex: r2(e[0]), ey: r2(e[1]), ez: r2(e[2]), hit: 0, hot: hot ? 1 : 0, st: st.id }, p.bot ? null : p);
      this.send(p, { t: 'fx', k: 'stallId', n, s: st.id, x: r2(e[0]), y: r2(e[1]), z: r2(e[2]), g: w });
      return true;
    }
    this.broadcast({
      t: 'fx', k: 'shot', id: p.id, g: w, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), ex: r2(e[0]), ey: r2(e[1]), ez: r2(e[2]),
      hit: hits.length ? 1 : 0, hot: hot ? 1 : 0, rico: rico ? 1 : 0, pts: rico ? pts : undefined, pk: G.packs && mult > 1.01 ? r2(mult) : undefined,
      du: p.dualUntil > now ? 1 : undefined, vo: volley > 1 ? volley : undefined,
    }, p.bot ? null : p);
    // a bot's doubled gun: the second ball strikes whoever the first did
    if (p.dualUntil > now && p.bot) for (const h of hits) { h.n *= 2; h.nh *= 2; }
    this.shotDamage(p, bw, hits, hot, rico, p, e, now, shits, mult * this.shotK(p, w, now), dual);
    return true;
  }
  // the breech revolver heats with every round (a fan of shots most of all); too hot, it burns his hand and must cool
  heatBreech(p, rounds, now) {
    const h = breechHeat(p.bheat, p.bheatAt, p.bhLock, now) + (rounds > 1 ? BREECH.fan * rounds : BREECH.heat);
    p.bheatAt = now;
    if (h < BREECH.max) { p.bheat = h; return; }
    p.bheat = 0;
    p.bhLock = now + BREECH.lock * 1000;
    this.ignite(p, null, 'minor', now);
    this.broadcast({ t: 'fx', k: 'overheat', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
  }
  // ---------------------------------------------------------------- the crossbow's bolts
  fireBolt(p, o, d, n, now) {
    if (p.weapon !== MUSKET || !this.carriesGun(p) || !this.canFight(p) || !this.canAttack(p)) return false;
    const G = WEAPONS[this.gunId(p)];
    if (!G.bolt) return false;
    this.settleReload(p, now);
    if (p.reloadDone || p.ammo <= 0 || now - p.lastShot < G.rof * 1000 - 80) return false;
    if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
    p.ammo--;
    p.lastShot = now;
    this.reveal(p);
    const S = BOLT.speed;
    const b = { id: this.nextBolt++, owner: p.id, x: o[0], y: o[1], z: o[2], vx: d[0] * S, vy: d[1] * S, vz: d[2] * S, born: now };
    this.bolts.push(b);
    this.broadcast({ t: 'fx', k: 'bolt', id: p.id, b: b.id, n, x: r2(b.x), y: r2(b.y), z: r2(b.z), vx: r2(b.vx), vy: r2(b.vy), vz: r2(b.vz) });
    return true;
  }
  stepBolts(now) {
    if (!this.bolts.length) return;
    const SUB = 3, dt = DT / SUB;
    this.bolts = this.bolts.filter((b) => {
      const owner = this.players.get(b.owner);
      if (!owner || now - b.born > BOLT.life * 1000) return this.boltEnd(b, 0), false;
      for (let s = 0; s < SUB; s++) {
        const x0 = b.x, y0 = b.y, z0 = b.z;
        b.vy -= BOLT.grav * dt;
        let dx = b.vx * dt, dy = b.vy * dt, dz = b.vz * dt;
        const len = Math.hypot(dx, dy, dz) || 1e-6;
        dx /= len; dy /= len; dz /= len;
        let tHit = raycastWorld(this.env, x0, y0, z0, dx, dy, dz, len, owner.team);
        const sh = rayStructure(this.env, x0, y0, z0, dx, dy, dz, tHit + 0.01, owner.team);
        if (sh && sh.t < tHit) tHit = sh.t;
        let victim = null, head = false;
        for (const v of this.players.values()) {
          if (!this.validTarget(owner, v)) continue;
          const h = rayCharacter(x0, y0, z0, dx, dy, dz, v.x, v.y, v.z, tHit, this.pose(v));
          if (h && h.t <= tHit) { tHit = h.t; victim = v; head = h.head; }
        }
        if (victim || tHit < len) {
          b.x = x0 + dx * tHit; b.y = y0 + dy * tHit; b.z = z0 + dz * tHit;
          if (victim && this.canFight(owner)) {
            // a Juggernaut's shield held up toward it turns it; otherwise it bites, and stays in the wound
            if (this.shieldBlocks(victim, owner.x, owner.z)) { this.shieldFx(victim, [b.x, b.y, b.z]); this.boltEnd(b, 0); return false; }
            this.damage(victim, owner, CROSSBOW, head, [b.x, b.y, b.z]);
            if (!victim.dead) this.stickBolt(victim, now);
          }
          this.boltEnd(b, victim ? victim.id : 0);
          return false;
        }
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      }
      return true;
    });
  }
  boltEnd(b, hit) {
    this.broadcast({ t: 'fx', k: 'boltEnd', b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), hit });
  }
  // a bolt left in the wound: his mana is sapped until a Warlock heals him
  stickBolt(v, now) {
    if (v.bolts >= BOLT.max) return;
    this.bankMana(v, now);
    v.bolts++;
    v.mana = Math.min(v.mana, this.manaMax(v));
    if (!v.bot) this.sendMana(v, now);
  }
  // a Warlock's healing draws every bolt out (by: the Warlock)
  pullBolts(v, by) {
    if (!v || !v.bolts) return;
    const now = Date.now();
    this.bankMana(v, now);
    v.bolts = 0;
    this.broadcast({ t: 'fx', k: 'unbolt', id: v.id, by: by ? by.id : 0 });
    if (!v.bot) this.sendMana(v, now);
  }
  // what a shooter's kit and spirit add to his ball: the revolver stock, fire discipline (Charge + Ignis)
  shotK(p, w, now = Date.now()) {
    return (this.stocked(p) && w === this.gunId(p) ? STOCK.damage : 1) * (p.cfireUntil > now ? CHARGE.fire.damage : 1);
  }
  // pellets that struck: `from` is where the ball set off (the shooter, or a stall round in the air).
  // mult: a packed fusil's extra punch. A mousqueton's slug (h.s: 1 body, 2 head) is one of its pellets, but heavy.
  shotDamage(p, w, hits, hot, rico, from, e, now, shits = [], mult = 1, balls = 1) {
    const G = WEAPONS[w];
    let budget = (G.pellets || 1) * balls;
    let slugLeft = G.slug ? 1 : 0;
    // balls that buried themselves in an enemy barricade
    for (const h of shits) {
      if (budget <= 0) break;
      const s = h.s, n = Math.min(h.n, budget);
      if (!s.done || !STRUCTS[s.kind].shots || s.team === p.team) continue;
      budget -= n;
      const d = Math.hypot(s.x - from.x, s.z - from.z);
      this.damageStruct(s, G.damage * n * pelletFalloff(G, d) * (hot ? HOTSHOT.damage : 1) * mult, p, e, 'ball');
    }
    const seen = new Set();
    for (const h of hits) {
      const v = h.target;
      if (seen.has(v) || !this.validTarget(p, v) || budget <= 0) continue;
      seen.add(v);
      const n = Math.min(h.n, budget), nh = Math.min(h.nh, n);
      budget -= n;
      const d = Math.hypot(v.x - from.x, v.y - from.y, v.z - from.z);
      if (d > SHOT_REACH + 8) continue;
      // a Juggernaut's shield held up toward the shot: the balls glance off it
      if (this.shieldBlocks(v, from.x, from.z)) { this.shieldFx(v, e); continue; }
      const fall = pelletFalloff(G, d) * (rico ? RICO.keep ** (h.b || 0) : 1);
      const rk = rico ? RICO.keep ** (h.b || 0) : 1;
      // the slug: no falloff (it is a full ball), counted out of this victim's pellets
      let slug = 0, slugHead = false, pn = n, pnh = nh;
      if (h.s && slugLeft && n > 0) {
        slugLeft = 0;
        slugHead = h.s === 2;
        slug = G.slug * (slugHead ? G.headMult : 1) * rk;
        pn = n - 1;
        if (slugHead) pnh = Math.max(0, nh - 1);
        pnh = Math.min(pnh, pn);
      }
      const amt = (G.damage * fall * (pn - pnh + pnh * G.headMult) + slug) * (hot ? HOTSHOT.damage : 1) * mult;
      const bleed = G.bleed * pn * fall + (slug ? G.slugBleed || 0 : 0);
      const at = seen.size === 1 ? e : null;
      this.damage(v, p, w, nh > 0 || slugHead, at, amt, hot ? 0 : bleed * mult);
      if (hot && !v.dead) this.ignite(v, p, 'minor', now);
      // fire discipline: every enemy struck is marked for the whole side to see
      if (p.cfireUntil > now && !v.dead) this.markEnemy(v, p, CHARGE.fire.mark, now);
    }
  }

  // ---------------------------------------------------------------- the fusil's packed charge
  canPack(p) {
    const G = this.gun(p);
    return !!G.packs && this.carriesGun(p) && p.weapon === MUSKET && p.ammo > 0 && !p.reloadDone && this.canFight(p) && this.canAttack(p);
  }
  startPack(p, now) {
    if (p.packOn || !this.canPack(p) || p.powder <= 0.05) return;
    if (this.soggy(p)) { if (!p.bot) this.send(p, { t: 'soggy' }); return; }
    p.packOn = true;
    p.packAt = now;
    p.packFrom = p.pack;
  }
  // bring the charge up to now, paying for it from the flask (an empty flask stops the pouring)
  settlePack(p, now) {
    if (!p.packOn) return;
    const want = Math.min(1, p.packFrom + (now - p.packAt) / 1000 / PACK.fill);
    let dl = Math.max(0, want - p.pack);
    const cost = dl * PACK.powder;
    if (cost > p.powder) {
      dl = p.powder / PACK.powder;
      p.packOn = false;
    }
    p.pack = Math.min(1, p.pack + dl);
    p.powder = Math.max(0, p.powder - dl * PACK.powder);
    p.packAt = now;
    p.packFrom = p.pack;
  }
  // R let go (or the gun put away): the charge stays in the gun; `drop` empties it (a new gun)
  stopPack(p, now, drop = false) {
    this.settlePack(p, now);
    p.packOn = false;
    if (drop) p.pack = p.packFrom = 0;
    if (!p.bot) this.send(p, { t: 'pack', l: r2(p.pack) });
  }
  stepPacks(now) {
    for (const p of this.players.values()) {
      if (!p.packOn) continue;
      if (!this.canPack(p)) { this.stopPack(p, now); continue; }
      this.settlePack(p, now);
      // full: the pouring stops and the charge waits in the gun for the trigger
      if (p.pack >= 1) this.stopPack(p, now);
    }
  }
  // an overcharged shot: the breech blows back into the shooter's face. The round is spent, nobody else is hurt.
  backfire(p, load, now) {
    this.broadcast({ t: 'fx', k: 'backfire', id: p.id, x: r2(p.x), y: r2(p.y + 1.5), z: r2(p.z) });
    const last = p.lastHitBy;
    this.damage(p, p, FUSIL_BURST, false, [p.x, p.y + 1.5, p.z], PACK.backfire[0] + PACK.backfire[1] * load, 0);
    if (!p.dead) p.lastHitBy = last;
  }
  // a full charge: the gun bursts. It hurts the soldier holding it and everyone near him, comrades included.
  fusilBoom(p, now) {
    p.packOn = false;
    p.pack = p.packFrom = 0;
    p.ammo = 0;
    const x = p.x, y = p.y + 1.3, z = p.z, B = PACK.boom;
    this.broadcast({ t: 'fx', k: 'fboom', id: p.id, x: r2(x), y: r2(y), z: r2(z) });
    for (const s of [...this.structs]) {
      if (s.team === p.team) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      const reach = B.radius + Math.max(STRUCTS[s.kind].w, STRUCTS[s.kind].d) / 2;
      if (d < reach) this.damageStruct(s, B.damage * Math.max(0.2, 1 - d / reach), p, null);
    }
    for (const v of this.players.values()) {
      if (!this.canFight(v)) continue;
      let amt;
      if (v === p) amt = B.self;
      else {
        const cx = v.x - x, cy = v.y + 0.9 - y, cz = v.z - z;
        const d = Math.hypot(cx, cy, cz);
        if (d > B.radius) continue;
        if (d > 0.3 && raycastWorld(this.env, x, y, z, cx / d, cy / d, cz / d, d) < d - 0.35) continue;
        amt = B.damage * Math.max(0.15, 1 - d / B.radius);
      }
      const last = v.lastHitBy;
      this.damage(v, p, FUSIL_BURST, false, [v.x, v.y + 0.9, v.z], amt, 0);
      if ((v === p || v.team === p.team) && !v.dead) v.lastHitBy = last;
    }
  }

  // ---------------------------------------------------------------- stall rounds
  endStall(p, st, fell = true) {
    p.stalls = p.stalls.filter((q) => q !== st);
    if (fell) this.broadcast({ t: 'fx', k: 'stallEnd', id: p.id, s: st.id });
  }
  clearStalls(p) {
    if (!p.stalls) return;
    for (const st of [...p.stalls]) this.endStall(p, st);
  }
  // E: every stall round in the air flies at where the soldier now aims. shots: [{s, ex, ey, ez, hits, pts}]
  releaseStalls(p, shots, now) {
    if (!p.stalls.length || !this.canFight(p) || (!this.canAttack(p) && !p.stalls.some((q) => q.ts))) return false;
    // a Time Stop's balls fly only once time has started again
    if (this.tstop && now < this.tstop.until) return false;
    for (const m of shots) {
      if (!m || typeof m !== 'object') continue;
      const st = p.stalls.find((q) => q.id === (num(m.s) | 0));
      if (!st) continue;
      this.endStall(p, st, false);
      const e = [num(m.ex, st.x), num(m.ey, st.y), num(m.ez, st.z)];
      const pts = st.rico ? this.readPts(m.pts) : null;
      const hits = this.readHits(m), shits = this.readStructHits(m);
      this.broadcast({
        t: 'fx', k: 'release', id: p.id, s: st.id, g: st.g ?? st.w, x: r2(st.x), y: r2(st.y), z: r2(st.z), ex: r2(e[0]), ey: r2(e[1]), ez: r2(e[2]),
        hit: hits.length ? 1 : 0, hot: st.hot ? 1 : 0, rico: st.rico ? 1 : 0, pts: pts || undefined,
      }, p.bot ? null : p);
      this.shotDamage(p, st.w, hits, st.hot, st.rico, st, e, now, shits, st.mult || 1, st.balls || 1);
    }
    return true;
  }

  // ---------------------------------------------------------------- the officer's Charge (a spell: see castSpell)
  // kind: 'charge' | 'chargefly' | 'chargestand' | 'chargefire' | 'timestop'
  doCharge(p, kind, now) {
    if (kind === 'timestop') return this.timeStop(p, now);
    const C = CHARGE;
    const dur = kind === 'chargefly' ? C.fly.dur : kind === 'chargestand' ? C.stand.dur : kind === 'chargefire' ? C.fire.dur : C.duration;
    const until = now + dur * 1000;
    const ids = [];
    for (const q of this.players.values()) {
      if (q.team !== p.team || q.dead || regionOf(q.x) !== 'field') continue;
      if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) > C.radius) continue;
      if (kind === 'charge') q.buffUntil = until;
      else if (kind === 'chargefly') { q.flyUntil = until; q.wingsUntil = Math.max(q.wingsUntil, until); }
      else if (kind === 'chargestand') q.standUntil = until;
      else if (kind === 'chargefire') q.cfireUntil = until;
      ids.push(q.id);
    }
    this.broadcast({ t: 'fx', k: 'charge', kind, id: p.id, ids, dur, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }
  // can this officer pay for a Charge now (all his mana, less the spontoon's discount)?
  canCharge(p, now) {
    const k = this.kit(p);
    return k.officer && this.canFight(p) && this.canAttack(p) && this.mana(p, now) >= chargeCost(this.manaMax(p), k.chargeLess) - 0.01;
  }
  // a bot officer sounds the Charge: the book out for a moment, the glyph, and back to the blade
  // seq: the glyphs (the Charge alone, or with the ornamental knife one of its variants)
  botCharge(p, now, seq = [CHARGE_S]) {
    const was = p.weapon;
    p.weapon = SPELLBOOK;
    const ok = this.castSpell(p, seq, now);
    p.weapon = was;
    return ok;
  }
  // Charge + Tempo: time stops. Every enemy on the field is frozen where he stands (and can't be harmed) until it starts
  // again; my side's balls fired meanwhile hang in the air.
  timeStop(p, now) {
    if (this.tstop && now < this.tstop.until) return false;
    this.tstop = { team: p.team, by: p.id, until: now + CHARGE.stop.dur * 1000 };
    for (const v of this.players.values()) {
      if (!this.frozen(v, now)) continue;
      // a frozen soldier lets go of what he was doing
      this.cancelReload(v, now);
      v.braced = false;
      if (v.bot) v.f &= ~(F.MOVE | F.SPRINT);
    }
    this.broadcast({ t: 'fx', k: 'tstop', id: p.id, team: p.team, dur: CHARGE.stop.dur, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }
  stepTimeStop(now) {
    const ts = this.tstop;
    if (!ts) return;
    if (now < ts.until && this.phase === 'match') return;
    this.tstop = null;
    this.broadcast({ t: 'fx', k: 'tstopEnd', team: ts.team });
    // a bot's balls fly on at whoever they were aimed at (a human's client sends its own, 'release')
    for (const q of this.players.values()) {
      if (!q.bot || !q.stalls.length) continue;
      for (const st of [...q.stalls]) {
        if (!st.ts) continue;
        this.endStall(q, st, false);
        const e = [st.x, st.y, st.z];
        this.broadcast({ t: 'fx', k: 'release', id: q.id, s: st.id, g: st.g ?? st.w, x: r2(st.x), y: r2(st.y), z: r2(st.z), ex: r2(st.x), ey: r2(st.y), ez: r2(st.z), hit: 1, hot: st.hot ? 1 : 0 });
        if (st.hits) this.shotDamage(q, st.w, st.hits, st.hot, false, st, e, now, [], st.mult || 1, st.balls || 1);
      }
    }
  }
  // marked (as by an enemy's spyglass): seen through walls by the marker's side, and every blow tells
  markEnemy(v, by, secs, now) {
    const until = now + secs * 1000;
    if (v.markUntil >= until) return;
    const fresh = !(v.markUntil > now);
    v.markUntil = until;
    v.markBy = by.id;
    if (fresh) {
      this.send(v, { t: 'spotted', by: by.id, s: secs });
      this.broadcast({ t: 'fx', k: 'mark', id: by.id, v: v.id, s: secs });
    }
  }
  // Q with the gun in hand: the revolver stock clipped on (steadier, harder-hitting, slower to load, slower mana) or off
  setStock(p, on, now) {
    if (on === p.stock || p.dead || this.itemId(p) !== STOCK_I || !this.carriesGun(p) || p.weapon !== MUSKET) return false;
    this.bankMana(p, now);
    p.stock = on;
    this.sendMana(p, now);
    return true;
  }
  // the steel revolver's pistol bayonet: a quick lunge at whoever is in front (`target`, or nobody)
  stab(p, target, head, now) {
    const G = this.gun0(p), B = G && G.stab != null ? WEAPONS[G.stab] : null;
    if (!B || p.dead || p.weapon !== MUSKET || !this.carriesGun(p) || !this.canAttack(p) || !this.canFight(p)) return false;
    const cd = B.cooldown / (this.buffed(p, now) ? CHARGE.attack : 1) / (p.maltUntil > now ? MALT.rate : 1);
    if (now - p.lastStab < cd * 1000 - 120) return false;
    p.lastStab = now;
    this.cancelReload(p, now);
    this.reveal(p);
    this.broadcast({ t: 'fx', k: 'stab', id: p.id }, p.bot ? null : p);
    if (!this.validTarget(p, target)) return true;
    if (Math.hypot(target.x - p.x, target.z - p.z) > B.reach + 1.4 || Math.abs(target.y - p.y) > 2.2) return true;
    if (this.parried(target, p)) return true;
    let amt = B.damage * (head ? B.headMult : 1), bleed = B.bleed;
    if (p.rageUntil > now) { amt *= RAGE.damage; bleed *= RAGE.bleed; }
    this.damage(target, p, G.stab, head, [target.x, target.y + (head ? 1.55 : 1.1), target.z], amt, bleed);
    return true;
  }
  // Charge + Stick: with a pike, a bayonet or a heavy blade in hand, crouch with the point out (E). Whoever runs onto it dies.
  braceWeapon(p) {
    const w = this.melee(p);
    return w >= 0 && bracesW(w) ? w : -1;
  }
  setBrace(p, on, now) {
    if (!on) { p.braced = false; return true; }
    if (p.dead || !(p.standUntil > now) || this.braceWeapon(p) < 0 || !this.canFight(p) || !this.canAttack(p)) return false;
    p.braced = true;
    return true;
  }
  stepBraces(now) {
    for (const p of this.players.values()) {
      if (!p.braced) continue;
      const w = this.braceWeapon(p);
      if (p.dead || w < 0 || !(p.standUntil > now) || !this.canFight(p) || p.burn) { p.braced = false; if (!p.bot) this.send(p, { t: 'unbrace' }); continue; }
      const W = WEAPONS[w], reach = W.reach + CHARGE.stand.reach;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      for (const v of this.players.values()) {
        if (!this.validTarget(p, v)) continue;
        const rx = v.x - p.x, rz = v.z - p.z;
        const along = rx * fx + rz * fz;
        if (along < 0.4 || along > reach) continue;
        // the point and the length of the blade: close to its line, and at a height it can reach
        const side = Math.abs(rx * fz - rz * fx);
        if (side > 0.55 + along * Math.tan(CHARGE.stand.cone) * 0.5 || Math.abs(v.y - p.y) > 1.8) continue;
        this.damage(v, p, w, false, [p.x + fx * along, p.y + 0.9, p.z + fz * along], (v.hp + 1) * 40, 0);
        this.broadcast({ t: 'fx', k: 'impale', id: p.id, v: v.id });
      }
    }
  }

  // a swing of whichever blade is in hand: the sabre, or an engineer's axe
  // alt: the boarding axe turned about to its spike. A swing begun at a sprint is a charge (a pike, the heavy sabre).
  // wind: how far the forgehammer was wound up (0..1, as the client tells it; held to what the server saw)
  startSlash(p, dir, alt = false, wind = 0) {
    const now = Date.now();
    const mw = this.melee(p);
    if (p.dead || mw < 0 || !this.canAttack(p) || p.parry) return false;
    alt = alt && !!WEAPONS[mw].alt;
    const W = bladeStats(mw, alt);
    const cd = W.cooldown / (this.buffed(p, now) ? CHARGE.attack : 1) / (p.rageUntil > now ? RAGE.rate : 1) / (p.drummed ? DRUM.rate : 1)
      / (p.maltUntil > now ? MALT.rate : 1);
    if (now - p.lastSlash < cd * 1000 - 120) return false;
    p.lastSlash = now;
    // a cut gives a hidden soldier away
    this.reveal(p);
    const charge = !!W.charge && (p.f & F.SPRINT) !== 0 && (p.f & F.MOVE) !== 0;
    // the forgehammer: as hard as it was wound up (a little slack for lag)
    let ck = 0;
    if (W.forge && p.windAt) ck = clamp(Math.min(wind, (now - p.windAt) / (FORGE.full * 1000) + 0.12), 0, 1);
    p.windAt = 0;
    p.slashOpen = { at: now, hit: false, w: mw, alt, dir, charge, ck };
    this.broadcast({ t: 'fx', k: 'slash', id: p.id, d: dir, w: mw, a: alt ? 1 : 0, ch: charge ? 1 : 0, ck: ck ? r2(ck) : undefined }, p.bot ? null : p);
    return true;
  }
  // the forgehammer wound up (the click held) or let go
  setWind(p, on, now) {
    if (!on) { if (p.windAt) { p.windAt = 0; this.broadcast({ t: 'fx', k: 'wind', id: p.id, on: 0 }, p); } return; }
    const mw = this.melee(p);
    if (p.dead || mw < 0 || !WEAPONS[mw].forge || p.parry || !this.canAttack(p)) return;
    p.windAt = now;
    this.broadcast({ t: 'fx', k: 'wind', id: p.id, on: 1 }, p);
  }
  // the forgehammer held up across the body: it turns a blade, and stuns whoever swung it
  setParry(p, on, now) {
    if (!on) {
      if (p.parry) { p.parry = false; p.parryDown = now; this.broadcast({ t: 'fx', k: 'parry', id: p.id, on: 0 }, p); }
      return;
    }
    const mw = this.melee(p);
    if (p.parry || p.dead || mw < 0 || !WEAPONS[mw].forge || !this.canAttack(p) || now - p.parryDown < FORGE.cd * 1000 - 120) return;
    p.parry = true;
    p.windAt = 0;
    this.broadcast({ t: 'fx', k: 'parry', id: p.id, on: 1 }, p);
  }
  // does v's raised forgehammer turn a blow from a? If so the blow does nothing, and a is stunned.
  parried(v, a) {
    if (!v || !a || !v.parry || v.dead || v.team === a.team) return false;
    const mw = this.melee(v);
    if (mw < 0 || !WEAPONS[mw].forge || (v.stunUntil || 0) > Date.now() || v.burn) { v.parry = false; return false; }
    // from in front of him
    const dx = a.x - v.x, dz = a.z - v.z, d = Math.hypot(dx, dz);
    if (d > 0.3 && (dx * -Math.sin(v.yaw) + dz * -Math.cos(v.yaw)) / d < Math.cos(FORGE.arc)) return false;
    this.afflict(a, 'stun', FORGE.stun);
    if (a.windAt) a.windAt = 0;
    this.broadcast({ t: 'fx', k: 'parried', id: v.id, a: a.id, x: r2(v.x), y: r2(v.y + 1.3), z: r2(v.z) });
    return true;
  }
  slashDamage(p, target, head, at) {
    if (!this.canFight(p) || !this.validTarget(p, target)) return;
    const so = p.slashOpen || { w: SABRE, dir: 0 };
    const mw = so.w, W = bladeStats(mw, so.alt);
    const dh = Math.hypot(target.x - p.x, target.z - p.z);
    if (dh > W.reach + 1.4 || Math.abs(target.y - p.y) > 2.2) return;
    // a forgehammer held up across him turns the blade, and stuns whoever swung it
    if (this.parried(target, p)) return;
    let amt = W.damage * (head ? W.headMult : 1), bleed = W.bleed, bt = W.bleedTime, slow = 0;
    // the forgehammer: the harder for the winding up; a full blow to the head kills outright
    if (W.forge && so.ck) {
      amt *= 1 + (FORGE.max - 1) * so.ck;
      if (head && so.ck >= 0.97) amt = Math.max(amt, (target.hp + 1) * 2.1);
    }
    if (so.charge && W.charge) {
      // a charge: a pike runs him through; the heavy sabre and boarding pike cut deep and leave him bleeding
      // (enough to go through Anger and a tonic both)
      if (W.charge.kill) { amt = (target.hp + 1) * 2.1; bleed = 0; }
      else { amt = W.charge.damage; bleed = W.charge.bleed; bt = W.charge.bleedTime; }
    } else if (W.side && so.dir <= 1) {
      // the heavy sabre's side cuts: a light wound, but it hamstrings him
      amt = W.side.damage * (head ? W.headMult : 1); bleed = W.side.bleed; slow = W.side.slow;
    }
    // Anger: the burning blade bites deeper and the wound bleeds more
    if (p.rageUntil > Date.now()) { amt *= RAGE.damage; bleed *= RAGE.bleed; }
    // Duplicate: two blades cut at once
    if (p.dualUntil > Date.now()) { amt *= DUAL.melee; bleed *= DUAL.melee; }
    // (a charge drives the blade deep: the wound lasts and runs at once)
    this.damage(target, p, mw, head, at || [target.x, target.y + (head ? 1.55 : 1.0), target.z], amt, bleed, bt, so.charge && W.charge ? true : undefined);
    if (slow && !target.dead) this.afflict(target, 'slow', slow);
  }
  // hamstrung (slowed) or stunned for `secs`
  afflict(v, kind, secs) {
    const until = Date.now() + secs * 1000;
    if (kind === 'stun') v.stunUntil = Math.max(v.stunUntil || 0, until);
    else v.slowUntil = Math.max(v.slowUntil || 0, until);
    this.send(v, { t: 'afflict', k: kind, s: secs });
    this.broadcast({ t: 'fx', k: 'afflict', id: v.id, a: kind, s: secs }, v);
  }
  // the pocket knife: right click cracks the hilt into the face of whoever is in front (`target`, or nobody)
  bash(p, target, now) {
    const mw = this.melee(p), B = mw >= 0 && WEAPONS[mw].bash;
    if (!B || p.dead || !this.canAttack(p) || !this.canFight(p)) return false;
    if (now - p.lastBash < B.cooldown * 1000 - 120) return false;
    p.lastBash = now;
    this.broadcast({ t: 'fx', k: 'bash', id: p.id }, p.bot ? null : p);
    if (!this.validTarget(p, target)) return true;
    if (Math.hypot(target.x - p.x, target.z - p.z) > B.reach + 1.4 || Math.abs(target.y - p.y) > 2.2) return true;
    if (this.parried(target, p)) return true;
    this.damage(target, p, mw, false, [target.x, target.y + 1.5, target.z], B.damage, 0);
    if (!target.dead) this.afflict(target, 'stun', B.stun);
    return true;
  }
  // a sapper's spade: bank earth against one of your own finished barricades or stakes
  reinforce(p, s, now) {
    const mw = this.melee(p);
    if (mw < 0 || !WEAPONS[mw].reinforce || !canReinforce(s) || s.team !== p.team || !this.canFight(p) || !this.canAttack(p)) return false;
    const S = STRUCTS[s.kind];
    if (Math.hypot(s.x - p.x, s.z - p.z) > REINFORCE.reach + Math.max(S.w, S.d) / 2 + 1.5 || Math.abs(s.y - p.y) > 3) return false;
    if (now - p.lastDig < REINFORCE.rate * 1000 - 120) return false;
    p.lastDig = now;
    s.rf = true;
    s.hp += S.hp * (REINFORCE.hp - 1);
    this.broadcast({ t: 'fx', k: 'dig', id: p.id, s: s.id });
    this.broadcastStruct(s);
    return true;
  }
  // a blade hacking at an enemy structure (an axe makes short work of it); stakes bite back
  slashStruct(p, s, now) {
    if (!s || s.team === p.team || !this.canFight(p)) return;
    const mw = p.slashOpen ? p.slashOpen.w : SABRE, W = bladeStats(mw, p.slashOpen && p.slashOpen.alt), S = STRUCTS[s.kind];
    if (Math.hypot(s.x - p.x, s.z - p.z) > W.reach + Math.max(S.w, S.d) / 2 + 1.4) return;
    this.damageStruct(s, W.damage * (W.struct || 1), p, null);
    const owner = this.players.get(s.owner);
    if (s.kind === 'stakes' && s.done && owner && !p.dead) {
      // molten stakes bite harder, and burn
      this.damage(p, owner, STAKES_W, false, [p.x, p.y + 1.1, p.z], s.molten ? MOLTEN.hack : STAKE.hack, STAKE.bleed);
      if (s.molten && !p.dead && !p.burn) this.ignite(p, owner, 'minor', now);
    }
  }
  // bots: swing and resolve at once
  slashSabre(p, dir, target, head) {
    if (this.startSlash(p, dir) && target) this.slashDamage(p, target, head, null);
  }

  // ---------------------------------------------------------------- magic
  mana(p, now = Date.now()) {
    const M = this.manaSupply(p, now);
    return manaAt(p.mana, p.manaAt, now, M.regen, M.max);
  }
  // this soldier's mana cap and regeneration as he is kitted out now (a repeater halves it, the surgical knife
  // raises it, a French horn nearby quickens it)
  manaSupply(p, now = Date.now()) {
    const malt = p.maltUntil > now ? 1 : p.crashUntil > now ? -1 : 0;
    return manaFor(p.cls, p.loadout, p.blades, p.horned, { items: p.items, water: p.water, rally: p.rally, stock: this.stocked(p), malt, bolts: p.bolts });
  }
  // the mana supply as if malt were in state ms (1 high, -1 crashing, 0 neither)
  manaSupplyFor(p, ms) {
    return manaFor(p.cls, p.loadout, p.blades, p.horned, { items: p.items, water: p.water, rally: p.rally, stock: this.stocked(p), malt: ms, bolts: p.bolts });
  }
  // bank the mana that has come back so far before its rate changes (a horn, a swig of water, a standard)
  bankMana(p, now) {
    p.mana = this.mana(p, now);
    p.manaAt = now;
  }
  // a Warlock reading the advanced spell technique: his help goes quicker and his healing is stronger
  tome(p) {
    return !!p && this.itemId(p) === TOME_I;
  }
  manaMax(p) {
    return this.manaSupply(p).max;
  }
  sendMana(p, now = Date.now()) {
    this.send(p, { t: 'mana', m: Math.floor(this.mana(p, now) * 10) / 10 });
  }
  // seq: spell ids in the order they were inscribed; tg: the comrade a Quick Mend is aimed at (or the cannon to lift,
  // or the body to revive); aim: {o, d} where the caster stands and looks (a blood dagger, ghost fire, a dark cloud)
  castSpell(p, seq, now, tg = 0, aim = null) {
    if (p.dead || !hasBook(p.cls) || p.weapon !== SPELLBOOK || regionOf(p.x) === 'bar' || p.flame || p.grenade || p.charm || p.tend || p.tendBy || !this.canAttack(p)) return false;
    const kit = this.kit(p);
    // only the master grimoire knows Mend, only a soldier carrying the pocket knife knows Hide, only an officer Charge
    const c = seq.every((v) => knowsGlyph(v, kit.grimoire, kit.knife, kit.officer)) ? castOf(seq, kit.chargeSize) : null;
    if (!c) {
      // not a known incantation: it fizzles and costs nothing
      this.broadcast({ t: 'fx', k: 'fizzle', id: p.id }, p.bot ? null : p);
      return false;
    }
    // the reload spells need a gun to load (but a musician's Floating Reload floats his instrument instead)
    if (!this.carriesGun(p) && RELOAD_CASTS.has(c.key) && !(c.key === 'floatgun' && this.floatsInst(p))) {
      this.sendMana(p, now);
      return false;
    }
    const have = this.mana(p, now);
    // Charge takes all an officer's mana (less with the spontoon); it can only be sounded on the battlefield
    const cost = c.charge ? chargeCost(this.manaMax(p), kit.chargeLess) : castCost(c, p.cls);
    if (c.charge && (!this.canFight(p) || (c.key === 'timestop' && this.tstop && now < this.tstop.until))) {
      if (!p.bot) this.send(p, { t: 'cfail', why: c.key === 'timestop' && this.canFight(p) ? 'Time is already stopped.' : 'Save the charge for the battlefield!' });
      this.sendMana(p, now);
      return false;
    }
    // blood magic: what mana is lacking is paid in blood (never the last few drops)
    const blood = have < cost && p.bloodManaUntil > now && p.hp - (cost - have) >= BLOODMANA.floor ? cost - have : 0;
    // the flare burns a packet of powder from the flask; a trap needs your hands on the ground
    const short = (c.powder && !this.hasPowder(p, c.powder)) || ((c.key === 'trap' || c.key === 'garden') && !p.bot && !(p.f & F.GROUND));
    // soaked: a spell that burns powder (Ignis's packet) won't light
    if (c.powder && this.soggy(p)) { if (!p.bot) this.send(p, { t: 'soggy' }); this.sendMana(p, now); return false; }
    // a Quick Mend needs a comrade to aim at
    const ally = c.key === 'quickmend' ? this.players.get(tg) : null;
    const noTarget = c.key === 'quickmend' && !(ally && ally !== p && ally.team === p.team && !ally.dead && regionOf(ally.x) === regionOf(p.x)
      && Math.hypot(ally.x - p.x, ally.y - p.y, ally.z - p.z) <= QUICKMEND.range + 3);
    // Float + Ignis needs a field gun close by to lift
    const lift = c.key === 'hover' ? this.cannonToLift(p, tg) : null;
    const noCannon = c.key === 'hover' && !lift;
    // Revive needs a comrade's body close by
    const body = c.key === 'revive' ? this.corpseToRevive(p, tg) : null;
    const noBody = c.key === 'revive' && !body;
    if ((have < cost && !blood) || short || noTarget || noCannon || noBody) {
      if (c.powder && !this.hasPowder(p, c.powder)) this.send(p, { t: 'dry', why: c.key, need: c.powder });
      if (noCannon && !p.bot) this.send(p, { t: 'cfail', why: 'There is no cannon near enough to lift.' });
      if (noTarget && !p.bot) this.send(p, { t: 'cfail', why: 'Your comrade is out of reach of a Quick Mend.' });
      if (noBody && !p.bot) this.send(p, { t: 'cfail', why: 'There is no fallen comrade close enough to raise.' });
      this.sendMana(p, now);
      return false;
    }
    if (blood) {
      p.mana = 0;
      p.hp -= blood;
      this.broadcast({ t: 'fx', k: 'bloodcast', id: p.id, x: r2(p.x), y: r2(p.y + 1.1), z: r2(p.z), n: Math.round(blood) });
    } else p.mana = have - cost;
    p.manaAt = now;
    if (c.powder) this.takePowder(p, c.powder);
    const o = aim ? aim.o : [p.x, p.y + 1.5, p.z];
    if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
    const d = aim ? aim.d : [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)];
    if (c.key === 'ignis') {
      // a little latency slack, as with reloads: the client's own timeline gates the throw
      p.flame = { readyAt: now + c.light * 1000 - (p.bot ? 0 : 200), until: now + (c.light + c.burn) * 1000 };
    } else if (c.key === 'tempo') p.tempoNext = true;
    else if (c.key === 'hotshot') p.hotNext = true;
    else if (c.key === 'stick') p.stickUntil = now + STICK_SECONDS * 1000;
    else if (c.key === 'trap') {
      // cast onto one of our own finished works, the flame melts into it rather than being laid on the ground
      const w = this.workToMelt(p);
      if (w) this.meltStruct(w, p);
      else this.placeTrap(p, now);
    }
    else if (c.key === 'floatgun' && !this.carriesGun(p)) p.floatInstUntil = now + FLOAT_INST.dur * 1000;
    else if (c.key === 'floatgun') p.floatNext = true;
    else if (c.key === 'rico') p.ricoNext = true;
    else if (c.key === 'stall') p.stallNext = true;
    else if (c.key === 'grenade') p.grenade = { until: now + GRENADE.hold * 1000, cookAt: 0 };
    else if (c.key === 'hover') this.liftCannon(lift, p, now);
    else if (c.key === 'rage') p.rageUntil = now + RAGE.dur * 1000;
    else if (c.key === 'wings') p.wingsUntil = now + WINGS.dur * 1000;
    else if (c.key === 'quickmend') this.quickMend(p, ally);
    else if (c.key === 'garden') this.placeGarden(p, now);
    else if (c.key === 'dagger') this.launchDagger(p, o, d, now);
    else if (c.key === 'revive') this.revive(p, body, now);
    else if (c.key === 'hide') p.hideUntil = now + HIDE.dur * 1000;
    else if (c.key === 'bloodmana') p.bloodManaUntil = now + BLOODMANA.dur * 1000;
    else if (c.key === 'ghostfire') this.ghostFire(p, o, d, now);
    else if (c.key === 'cloud') this.spawnCloud(p, d, now);
    else if (c.key === 'dual') p.dualUntil = now + DUAL.dur * 1000;
    else if (c.key === 'hollow') p.hollowNext = true;
    else if (c.charge) this.doCharge(p, c.key, now);
    else if (HELD_CASTS.includes(c.key)) p.charm = { kind: c.key, until: now + (c.key === 'lightning' ? ZAP.hold : TEND.hold) * 1000 };
    this.broadcast({ t: 'fx', k: 'cast', id: p.id, c: c.key }, p.bot ? null : p);
    this.sendMana(p, now);
    return true;
  }
  // powder for a spell: the black first, then the premium
  // powder for a spell (Ignis's packet, a grenade's charge): a prepackaged soldier tears open a cartridge
  hasPowder(p, n) {
    return this.prepacked(p) ? p.carts > 0 : p.powder + p.premium >= n;
  }
  takePowder(p, n) {
    if (this.prepacked(p)) { p.carts = Math.max(0, p.carts - 1); return; }
    const a = Math.min(p.powder, n);
    p.powder -= a;
    p.premium = Math.max(0, p.premium - (n - a));
  }
  // ---------------------------------------------------------------- Hide, and the dark cloud
  isHidden(p, now = Date.now()) {
    if (p.dead) return false;
    if (p.hideUntil > now) return true;
    return this.inCloud(p);
  }
  inCloud(p) {
    for (const c of this.clouds) {
      if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 < CLOUD.radius * CLOUD.radius && Math.abs(p.y - c.y) < 5) return true;
    }
    return false;
  }
  // an attack shows a soldier who had hidden himself
  reveal(p) {
    if (p.hideUntil > Date.now()) {
      p.hideUntil = 0;
      this.broadcast({ t: 'fx', k: 'reveal', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    }
  }
  cloudMsg(c) {
    return { id: c.id, team: c.team, x: r2(c.x), y: r2(c.y), z: r2(c.z), vx: r2(c.vx), vz: r2(c.vz), left: r2(Math.max(0, (c.until - Date.now()) / 1000)) };
  }
  // a dark cloud gathers round the caster and creeps off the way he looked
  spawnCloud(p, d, now) {
    for (const old of this.clouds.filter((c) => c.owner === p.id)) this.endCloud(old);
    const hd = Math.hypot(d[0], d[2]);
    const ux = hd > 1e-3 ? d[0] / hd : -Math.sin(p.yaw), uz = hd > 1e-3 ? d[2] / hd : -Math.cos(p.yaw);
    const c = { id: this.nextCloud++, owner: p.id, team: p.team, x: p.x, y: p.y, z: p.z, vx: ux * CLOUD.speed, vz: uz * CLOUD.speed, until: now + CLOUD.dur * 1000 };
    this.clouds.push(c);
    this.broadcast({ t: 'fx', k: 'cloud', ...this.cloudMsg(c) });
  }
  endCloud(c) {
    this.clouds = this.clouds.filter((q) => q !== c);
    this.broadcast({ t: 'fx', k: 'cloudEnd', id: c.id });
  }
  stepClouds(now) {
    for (const c of [...this.clouds]) {
      if (now > c.until || !this.players.has(c.owner)) { this.endCloud(c); continue; }
      c.x += c.vx * DT;
      c.z += c.vz * DT;
      c.y += (groundHeight(c.x, c.z) - c.y) * Math.min(1, DT * 2);
    }
  }
  // ---------------------------------------------------------------- Ghost Fire (Ignis + Hide)
  // a cone of white flame from the caster: it hurts nobody, but it sets the enemy's cannons alight, burns his works
  // down slowly, and burns away the walls, houses and other cover in its path (which stay gone till the next battle)
  ghostFire(p, o, d, now) {
    const G = GHOSTFIRE;
    const hd = Math.hypot(d[0], d[2]) || 1;
    const ux = d[0] / hd, uz = d[2] / hd;
    // is a thing at (x, z), `r` across, in the cone?
    const inCone = (x, z, r = 0) => {
      const dx = x - p.x, dz = z - p.z, dist = Math.hypot(dx, dz);
      if (dist - r > G.range) return false;
      if (dist < r + 1) return true;
      const ang = Math.acos(clamp((dx * ux + dz * uz) / dist, -1, 1));
      return ang < G.cone + Math.atan2(r, dist);
    };
    this.broadcast({ t: 'fx', k: 'ghostfire', id: p.id, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), dx: r3(ux), dz: r3(uz) });
    if (regionOf(p.x) !== 'field' || this.phase !== 'match') return;
    for (const c of this.cannons) {
      if (c.team === p.team || !inCone(c.x, c.z, 1.2)) continue;
      c.fireUntil = now + G.cannon * 1000;
      c.work = null;
      this.broadcast({ t: 'fx', k: 'cfire', c: c.id, s: G.cannon });
    }
    for (const st of this.structs) {
      if (st.team === p.team) continue;
      const S = STRUCTS[st.kind];
      if (!inCone(st.x, st.z, Math.max(S.w, S.d) / 2)) continue;
      this.ghostStruct(st, p, now);
    }
    for (const g of WORLD.burn) {
      if (this.env.burned.has(g.id) || this.burns.has(g.id) || !inCone(g.x, g.z, g.r)) continue;
      // nothing in the way between the caster and it but other cover
      this.igniteCover(g, 0, now);
    }
  }
  // fire: real flames (red-hot shot, burning canister) rather than ghostly ones; they burn the same
  ghostStruct(st, by, now, fire = false) {
    if (STRUCTS[st.kind].proof || st.molten) return;
    const was = st.ghostUntil > now;
    st.ghostUntil = now + GHOSTFIRE.structSecs * 1000;
    st.ghostBy = by ? by.id : 0;
    if (!was) st.ghostT = 0;
    this.broadcast({ t: 'fx', k: 'sghost', id: st.id, s: GHOSTFIRE.structSecs, f: fire ? 1 : undefined });
  }
  // Cover catching fire. Ghostly fire burns anything down in GHOSTFIRE.burn s and leaps a few times from piece to piece;
  // real fire burns each piece slowly (COVERFIRE), creeping from panel to panel through a building and on to whatever
  // touches it.
  igniteCover(g, gen, now, fire = false) {
    if (this.burns.has(g.id) || this.env.burned.has(g.id) || (fire && g.hard)) return;
    const secs = fire ? coverFuel(g) * (1 + (Math.random() * 2 - 1) * COVERFIRE.jitter) : GHOSTFIRE.burn;
    const spreadAt = now + (fire ? (g.tinder ? TINDER.hold : COVERFIRE.hold) : GHOSTFIRE.spreadT) * 1000;
    this.burns.set(g.id, { until: now + secs * 1000, secs, gen, spreadAt, spread: false, fire });
    this.broadcast({ t: 'fx', k: 'gburn', g: g.id, f: fire ? 1 : undefined, s: Math.round(secs * 10) / 10 });
  }
  // the gap between two pieces of cover (rough: their centres less their radii)
  coverGap(a, b) {
    return Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
  }
  // real fire reaching out from a burning piece `g` to what touches it
  creepFire(g, b, now) {
    const C = COVERFIRE;
    for (const q of WORLD.burn) {
      if (q === g || q.hard || this.burns.has(q.id) || this.env.burned.has(q.id)) continue;
      const gap = this.coverGap(g, q);
      // tinder (the March map's works): fire runs along it, as far as it goes
      if (q.tinder && gap <= TINDER.far && (g.tinder || gap <= C.far)) {
        if (Math.random() < TINDER.chance) this.igniteCover(q, b.gen, now, true);
        continue;
      }
      if (gap > C.far) continue;
      let chance = 0, gen = b.gen;
      if (g.bld && q.bld === g.bld) {
        if (gap > C.near) continue;
        // fire climbs: a burning wall soon has the roof over it alight
        chance = q.sup && q.sup.some((side) => side.includes(g.id)) ? C.up : C.nearChance;
      } else if (g.crop && q.crop) {
        if (gap > 0.5) continue;
        chance = C.crop;
      } else {
        if (b.gen >= C.gens) continue;
        chance = C.farChance;
        gen = b.gen + 1;
      }
      if (Math.random() < chance) this.igniteCover(q, gen, now, true);
    }
  }
  stepBurns(now) {
    if (!this.burns.size) return;
    for (const [id, b] of [...this.burns]) {
      if (!this.burns.has(id)) continue;
      const g = BURN.get(id);
      if (b.fire) {
        // real fire creeps on to what touches it, a little at a time
        if (now >= b.spreadAt) {
          b.spreadAt = now + COVERFIRE.tick * 1000;
          this.creepFire(g, b, now);
        }
      } else if (!b.spread && now >= b.spreadAt) {
        // the ghostly fire leaps to cover close by (and to the enemy's works beside it)
        b.spread = true;
        if (b.gen < GHOSTFIRE.gens) {
          for (const q of WORLD.burn) {
            if (q === g || this.burns.has(q.id) || this.env.burned.has(q.id)) continue;
            if (this.coverGap(g, q) < GHOSTFIRE.spread) this.igniteCover(q, b.gen + 1, now, false);
          }
        }
      }
      if (now >= b.until) {
        // burned down: gone till the next battle, and shots fly through where it stood
        this.burns.delete(id);
        this.coverGone(g);
        this.broadcast({ t: 'fx', k: 'gburnt', g: id });
        this.settleBuilding(g, now);
      }
    }
  }
  // a piece of cover gone (burned, smashed or fallen)
  coverGone(g) {
    this.burns.delete(g.id);
    this.coverHits.delete(g.id);
    this.env.burned.add(g.id);
  }
  // a portion of a building gone: whatever it held up comes down (a roof bay with every wall under one eave gone)
  settleBuilding(g, now) {
    if (!g || !g.bld) return;
    for (const q of BLD.get(g.bld) || []) {
      if (!q.sup || this.env.burned.has(q.id)) continue;
      if (q.sup.every((side) => side.some((id) => !this.env.burned.has(id)))) continue;
      const fire = this.burns.get(q.id);
      this.coverGone(q);
      this.broadcast({ t: 'fx', k: 'gfall', g: q.id });
      // a burning roof crashing in sets the floor beneath it alight
      if (fire && fire.fire) for (const f of BLD.get(g.bld)) if (f.kind === 'floor' || f.kind === 'loft') this.igniteCover(f, fire.gen, now, true);
      this.settleBuilding(q, now);
    }
  }
  clearNewSpells() {
    for (const m of [...this.pmortars]) this.endMortar(m);
    for (const p of this.players.values()) { p.pmId = 0; p.manPm = 0; }
    if (this.tstop) { this.tstop = null; this.broadcast({ t: 'fx', k: 'tstopEnd', team: -1 }); }
    for (const c of [...this.corpses]) this.endCorpse(c, false);
    for (const g of [...this.gardens]) this.endGarden(g);
    for (const c of [...this.clouds]) this.endCloud(c);
    this.daggers = [];
    this.bolts = [];
    this.burns.clear();
    this.env.burned.clear();
    this.coverHits.clear();
    this.unbuildBridges();
    this.unbuildConvoy();
    for (const q of [...this.mines]) this.endMine(q, false);
    for (const p of this.players.values()) p.plant = null;
    for (const c of this.cannons) c.fireUntil = 0;
    this.broadcast({ t: 'fx', k: 'gbReset' });
  }
  // ---------------------------------------------------------------- the garden (Mend + Stick + Tempo)
  gardenMsg(g) {
    return { id: g.id, team: g.team, owner: g.owner, x: r2(g.x), y: r2(g.y), z: r2(g.z), left: r2(Math.max(0, (g.until - Date.now()) / 1000)) };
  }
  placeGarden(p, now) {
    for (const old of this.gardens.filter((g) => g.owner === p.id)) this.endGarden(old);
    const y = this.env.groundAt(p.x, p.z, p.y + 0.4);
    const g = { id: this.nextGarden++, owner: p.id, team: p.team, x: p.x, y, z: p.z, until: now + GARDEN.dur * 1000 };
    this.gardens.push(g);
    this.broadcast({ t: 'fx', k: 'garden', ...this.gardenMsg(g) });
  }
  endGarden(g) {
    this.gardens = this.gardens.filter((q) => q !== g);
    this.broadcast({ t: 'fx', k: 'gardenEnd', id: g.id });
  }
  stepGardens(now) {
    for (const g of [...this.gardens]) {
      if (now > g.until || !this.players.has(g.owner)) { this.endGarden(g); continue; }
      for (const v of this.players.values()) {
        if (v.team !== g.team || v.dead) continue;
        if ((v.x - g.x) ** 2 + (v.z - g.z) ** 2 > GARDEN.radius * GARDEN.radius || Math.abs(v.y - g.y) > 2.5) continue;
        // the Warlock's garden draws out any crossbow bolts
        if (v.bolts) this.pullBolts(v, this.players.get(g.owner));
        if (v.hp >= this.hpMax(v)) continue;
        // a Warlock reading the advanced spell technique grows a stronger garden
        v.hp = Math.min(this.hpMax(v), v.hp + GARDEN.heal * DT * (this.tome(this.players.get(g.owner)) ? TOME.heal : 1));
      }
    }
  }
  // ---------------------------------------------------------------- the blood dagger (Mend + Ignis + Float)
  launchDagger(p, o, d, now) {
    const b = { id: this.nextDagger++, owner: p.id, x: o[0], y: o[1], z: o[2], dx: d[0], dy: d[1], dz: d[2], gone: 0 };
    this.daggers.push(b);
    this.broadcast({ t: 'fx', k: 'dagger', id: p.id, b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), dx: r3(b.dx), dy: r3(b.dy), dz: r3(b.dz) });
  }
  stepDaggers(now) {
    if (!this.daggers.length) return;
    this.daggers = this.daggers.filter((b) => {
      const owner = this.players.get(b.owner);
      const step = DAGGER.speed * DT;
      if (!owner || b.gone >= DAGGER.range) return this.daggerEnd(b, 0), false;
      let tHit = raycastWorld(this.env, b.x, b.y, b.z, b.dx, b.dy, b.dz, step, owner.team);
      let victim = null, head = false;
      for (const v of this.players.values()) {
        if (!this.validTarget(owner, v)) continue;
        const h = rayCharacter(b.x, b.y, b.z, b.dx, b.dy, b.dz, v.x, v.y, v.z, tHit + DAGGER.radius, this.pose(v));
        if (h && h.t <= tHit + DAGGER.radius) { tHit = h.t; victim = v; head = h.head; }
      }
      if (victim || tHit < step) {
        b.x += b.dx * tHit; b.y += b.dy * tHit; b.z += b.dz * tHit;
        if (victim && this.canFight(owner)) this.drain(owner, victim, head, [b.x, b.y, b.z], now);
        this.daggerEnd(b, victim ? victim.id : 0);
        return false;
      }
      b.x += b.dx * step; b.y += b.dy * step; b.z += b.dz * step;
      b.gone += step;
      return true;
    });
  }
  daggerEnd(b, hit) {
    this.broadcast({ t: 'fx', k: 'daggerEnd', b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), hit });
  }
  // the dagger drinks: his blood and his mana go to the Warlock who threw it
  drain(p, v, head, at, now) {
    if (noMagic(v.cls)) { this.broadcast({ t: 'fx', k: 'immune', id: v.id }); return; }
    const hp0 = v.hp;
    const stole = Math.min(DAGGER.mana, this.mana(v, now));
    v.mana = this.mana(v, now) - stole;
    v.manaAt = now;
    this.sendMana(v, now);
    this.damage(v, p, DAGGER_W, head, at);
    const took = Math.max(0, Math.min(hp0, hp0 - Math.max(0, v.hp))) || (v.numbUntil > now ? WEAPONS[DAGGER_W].damage : 0);
    if (!p.dead) p.hp = Math.min(this.hpMax(p), p.hp + took);
    p.mana = Math.min(this.manaMax(p), this.mana(p, now) + stole);
    p.manaAt = now;
    this.sendMana(p, now);
    this.broadcast({ t: 'fx', k: 'drain', id: p.id, v: v.id, hp: Math.round(took), mp: Math.round(stole) });
  }
  // ---------------------------------------------------------------- bodies, and Revive (Mend + Float + Tempo)
  corpseMsg(c) {
    return { id: c.id, pid: c.pid, team: c.team, cls: c.cls, g: c.g, b: c.b, s1: c.s1, x: r2(c.x), y: r2(c.y), z: r2(c.z), yaw: r2(c.yaw), left: r2(Math.max(0, (c.until - Date.now()) / 1000)) };
  }
  addCorpse(v, now) {
    for (const old of this.corpses.filter((c) => c.pid === v.id)) this.endCorpse(old, false);
    let x = v.x, z = v.z;
    const ride = this.env.riderOf(v) || v.ride;
    if (ride) return; // a soldier killed on a train is carried off with it
    const c = { id: this.nextCorpse++, pid: v.id, team: v.team, cls: v.cls, g: this.gunId(v), b: this.bladeId(v), s1: this.pickId(v), x, y: v.y, z, yaw: v.yaw, until: now + CORPSE.life * 1000 };
    this.corpses.push(c);
    this.broadcast({ t: 'fx', k: 'corpse', ...this.corpseMsg(c) });
  }
  endCorpse(c, rose) {
    this.corpses = this.corpses.filter((q) => q !== c);
    this.broadcast({ t: 'fx', k: 'corpseEnd', id: c.id, r: rose ? 1 : 0 });
  }
  stepCorpses(now) {
    for (const c of [...this.corpses]) if (now > c.until || !this.players.has(c.pid)) this.endCorpse(c, false);
  }
  // can this body be raised? Its soldier must still be dead, or not yet back on the field (at his station, or riding back)
  canRevive(c) {
    const v = this.players.get(c.pid);
    return !!v && this.phase === 'match' && (v.dead || regionOf(v.x) !== 'field' || this.env.riderOf(v) || v.ride);
  }
  // the body the caster aimed at (tg), else the nearest comrade's within reach
  corpseToRevive(p, tg) {
    let best = null, bd = REVIVE.reach + 1;
    for (const c of this.corpses) {
      if (c.team !== p.team || c.pid === p.id || !this.canRevive(c) || Math.abs(c.y - p.y) > 3) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z) - (c.id === tg ? 1 : 0);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  revive(p, c, now) {
    const v = this.players.get(c.pid);
    this.endCorpse(c, true);
    if (!v) return;
    // a fresh soldier, back on his feet where he fell
    this.placeForPhase(v);
    v.x = c.x; v.y = c.y + 0.05; v.z = c.z; v.yaw = c.yaw; v.vy = 0;
    v.hp = REVIVE.hp;
    if (v.bot) resetBotAI(v);
    else this.send(v, { t: 'tp', where: 'field', x: v.x, y: v.y, z: v.z, yaw: v.yaw, revived: p.id });
    this.broadcast({ t: 'fx', k: 'revive', id: p.id, v: v.id, x: r2(c.x), y: r2(c.y), z: r2(c.z) });
  }
  // ---------------------------------------------------------------- whiskey, and Numb
  drinkWhiskey(p, now) {
    if (!p.whiskey || p.dead || (p.burn && p.burn.kind === 'major')) return false;
    p.whiskey = false;
    p.numbUntil = now + WHISKEY.dur * 1000;
    p.numbDebt = 0;
    this.broadcast({ t: 'fx', k: 'drinkW', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }
  // harm that doesn't come through damage() (bleeding, burning): stored up while numb
  drainHp(p, amt) {
    if (p.numbUntil > Date.now()) p.numbDebt += amt;
    else p.hp -= amt;
  }
  // Numb wears off: 80% of everything stored up lands at once
  endNumb(p, now) {
    const amt = Math.round(p.numbDebt * WHISKEY.keep * 10) / 10;
    p.numbUntil = 0;
    p.numbDebt = 0;
    this.broadcast({ t: 'fx', k: 'numbEnd', id: p.id, n: Math.round(amt) });
    if (amt <= 0) return;
    const a = this.players.get(p.lastHitBy) || p;
    p.hp -= amt;
    this.broadcast({ t: 'fx', k: 'blood', id: p.id, x: r2(p.x), y: r2(p.y + 1.1), z: r2(p.z), h: 0, w: NUMB_W });
    this.send(p, { t: 'hurt', amt, from: a.id, ax: r2(a.x), az: r2(a.z), h: 0, w: NUMB_W });
    if (p.hp <= 0.001) this.kill(p, a, NUMB_W, false);
  }
  // Mend + Tempo: a whirl of the hands and a comrade's wounds close at once
  quickMend(p, v) {
    this.heal(v, QUICKMEND.heal * (this.tome(p) ? TOME.heal : 1));
    this.pullBolts(v, p);
    this.broadcast({ t: 'fx', k: 'qmend', id: p.id, v: v.id, x: r2(v.x), y: r2(v.y), z: r2(v.z) });
  }

  // ---------------------------------------------------------------- Lightning (Float + Stick)
  // o = the crackling hand, d = unit direction; hit/head: the enemy the client saw it strike (checked here)
  zap(p, o, d, hit, head, now) {
    if (p.dead || p.weapon !== SPELLBOOK || !p.charm || p.charm.kind !== 'lightning' || !this.canAttack(p)) return false;
    if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
    p.charm = null;
    let tEnd = raycastWorld(this.env, o[0], o[1], o[2], d[0], d[1], d[2], ZAP.range, p.team);
    let end = [o[0] + d[0] * tEnd, o[1] + d[1] * tEnd, o[2] + d[2] * tEnd];
    let v = this.players.get(hit);
    if (v && this.canFight(p) && this.validTarget(p, v)) {
      const cx = v.x - o[0], cy = v.y + (head ? 1.5 : 1.0) - o[1], cz = v.z - o[2];
      const dist = Math.hypot(cx, cy, cz);
      // in reach, and nothing solid between the hand and him
      if (dist > ZAP.range + 4 || (dist > 0.5 && raycastWorld(this.env, o[0], o[1], o[2], cx / dist, cy / dist, cz / dist, dist, p.team) < dist - 0.7)) v = null;
      else end = [v.x, v.y + (head ? 1.5 : 1.0), v.z];
    } else v = null;
    let stole = 0, shot = 0;
    // the Juggernaut: the bolt crackles off his plate and does nothing
    if (v && noMagic(v.cls)) { this.broadcast({ t: 'fx', k: 'immune', id: v.id }); v = null; }
    if (v) {
      if (v.weapon === SHOT_W && v.carryShot) {
        // a cannon shot in his hands: the bolt blows it apart, and a little of its charge comes back to you
        shot = v.carryShot;
        v.carryShot = 0;
        this.switchWeapon(v, v.carrySwab ? SWAB_W : kitOf(v.cls).slot1 === 'swab' ? MUSKET : SABRE);
        stole = Math.max(0, Math.min(ZAP.shot, this.powderMax(p) - p.powder));
        p.powder += stole;
      } else {
        stole = Math.min(ZAP.steal, v.powder);
        v.powder = Math.max(0, v.powder - stole);
        p.powder = Math.min(this.powderMax(p), p.powder + stole);
      }
      this.damage(v, p, LIGHTNING_W, head, end);
    }
    this.broadcast({ t: 'fx', k: 'zap', id: p.id, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), ex: r2(end[0]), ey: r2(end[1]), ez: r2(end[2]), hit: v ? v.id : 0, st: Math.round(stole), sh: shot });
    return true;
  }

  // ---------------------------------------------------------------- Mend: bandages, red powder and the tonic
  // offering what is in hand to a comrade close by; he accepts with E
  offerCharm(p, v, now) {
    const c = p.charm;
    if (!c || !OFFER_CASTS.includes(c.kind) || p.dead || p.weapon !== SPELLBOOK || p.tend || !this.canAttack(p)) return false;
    if (!v || v === p || v.team !== p.team || v.dead || v.tend || v.tendBy || regionOf(v.x) !== regionOf(p.x)) return false;
    if (Math.hypot(v.x - p.x, v.z - p.z) > TEND.reach + 1 || Math.abs(v.y - p.y) > 1.8) return false;
    v.offer = { from: p.id, kind: c.kind, until: now + TEND.offer * 1000 };
    this.send(v, { t: 'offer', from: p.id, k: c.kind });
    this.send(p, { t: 'offered', to: v.id, k: c.kind });
    // a bot takes what a comrade offers it
    if (v.bot) this.acceptOffer(v, p, now);
    return true;
  }
  acceptOffer(v, p, now) {
    const o = v.offer;
    if (!o || !p || o.from !== p.id || now > o.until) return false;
    v.offer = null;
    if (p.dead || v.dead || !p.charm || p.charm.kind !== o.kind || p.tend || p.tendBy || v.tend || v.tendBy) return false;
    if (Math.hypot(v.x - p.x, v.z - p.z) > TEND.reach + 1.5 || Math.abs(v.y - p.y) > 2) {
      this.send(v, { t: 'cfail', why: 'Too far away: step closer to your comrade.' });
      return false;
    }
    p.charm = null;
    if (o.kind === 'tonic') {
      v.tonic = true;
      this.broadcast({ t: 'fx', k: 'tonicGiven', id: p.id, v: v.id });
      // a bot drinks it when it is hurt (see stepCombat)
      return true;
    }
    // the whiskey is his to drink when he likes; premium powder goes straight into his flask; the flying spell takes at once
    if (o.kind === 'whiskey' || o.kind === 'premium' || o.kind === 'flight') {
      if (o.kind === 'whiskey') v.whiskey = true;
      else if (o.kind === 'premium') v.premium = Math.min(PREMIUM.max, v.premium + PREMIUM.pack);
      else v.wingsUntil = now + FLIGHT.dur * 1000;
      this.broadcast({ t: 'fx', k: 'gift', id: p.id, v: v.id, c: o.kind });
      return true;
    }
    p.tend = { pid: v.id, kind: o.kind };
    v.tendBy = p.id;
    // bandages close the bleeding wounds at once; the rest comes back a little at a time
    if (o.kind === 'bandage') { v.bleeds = []; this.pullBolts(v, p); }
    this.broadcast({ t: 'fx', k: 'tend', id: p.id, v: v.id, c: o.kind });
    return true;
  }
  // p: the one tending. why: 'full' | 'stop' | 'gone'
  endTend(p, why) {
    const t = p.tend;
    if (!t) return;
    const v = this.players.get(t.pid);
    if (v && v.tendBy === p.id) v.tendBy = 0;
    p.tend = null;
    this.broadcast({ t: 'fx', k: 'tendEnd', id: p.id, v: t.pid, c: t.kind, why });
  }
  stepTend(p) {
    const t = p.tend, v = this.players.get(t.pid);
    if (!v || v.dead || p.dead || v.burn || p.burn || v.tendBy !== p.id
      || Math.hypot(v.x - p.x, v.z - p.z) > TEND.stop || regionOf(v.x) !== regionOf(p.x)) return this.endTend(p, 'gone');
    if (t.kind === 'bandage') {
      // the advanced spell technique: quicker hands, and stronger healing
      v.hp = Math.min(this.hpMax(v), v.hp + TEND.heal * DT * (this.tome(p) ? TOME.help * TOME.heal : 1));
      if (v.hp >= this.hpMax(v) - 1e-3) this.endTend(p, 'full');
    } else {
      v.powder = Math.min(this.powderMax(v), v.powder + TEND.powder * DT * (this.tome(p) ? TOME.help : 1));
      if (v.powder >= this.powderMax(v) - 1e-3) this.endTend(p, 'full');
    }
  }
  drinkTonic(p, now) {
    if (!p.tonic || p.dead || (p.burn && p.burn.kind === 'major')) return false;
    p.tonic = false;
    p.tonicUntil = now + TONIC.dur * 1000;
    this.heal(p, TONIC.heal);
    this.broadcast({ t: 'fx', k: 'drink', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }
  // blood back, and every bleeding wound closed
  heal(v, amt) {
    if (!v || v.dead) return;
    v.hp = Math.min(this.hpMax(v), v.hp + amt);
    v.bleeds = [];
  }
  douse(p) {
    p.flame = null;
    this.broadcast({ t: 'fx', k: 'douse', id: p.id });
  }
  // o = where the packet left the hand, d = unit direction; n = the client's id for its own predicted copy
  launchFireball(p, o, d, n, now) {
    if (p.dead || p.weapon !== SPELLBOOK || !p.flame || now < p.flame.readyAt || !this.canAttack(p)) return false;
    if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
    p.flame = null;
    const S = FIREBALL.speed;
    const b = { id: this.nextBall++, owner: p.id, x: o[0], y: o[1], z: o[2], vx: d[0] * S, vy: d[1] * S, vz: d[2] * S, born: now };
    this.fireballs.push(b);
    this.broadcast({ t: 'fx', k: 'fireball', id: p.id, b: b.id, n, x: r2(b.x), y: r2(b.y), z: r2(b.z), vx: r2(b.vx), vy: r2(b.vy), vz: r2(b.vz) });
    return true;
  }
  stepFireballs(now) {
    if (!this.fireballs.length) return;
    const SUB = 3, dt = DT / SUB;
    this.fireballs = this.fireballs.filter((b) => {
      const owner = this.players.get(b.owner);
      if (!owner || now - b.born > FIREBALL.life * 1000) return this.boom(b, null), false;
      for (let s = 0; s < SUB; s++) {
        const x0 = b.x, y0 = b.y, z0 = b.z;
        stepFireball(b, dt);
        let dx = b.x - x0, dy = b.y - y0, dz = b.z - z0;
        const len = Math.hypot(dx, dy, dz) || 1e-6;
        dx /= len; dy /= len; dz /= len;
        let tHit = raycastWorld(this.env, x0, y0, z0, dx, dy, dz, len, owner.team);
        const sh = rayStructure(this.env, x0, y0, z0, dx, dy, dz, tHit + 0.01, owner.team);
        let victim = null, head = false;
        for (const v of this.players.values()) {
          if (!this.validTarget(owner, v)) continue;
          const h = rayCharacter(x0, y0, z0, dx, dy, dz, v.x, v.y, v.z, tHit, this.pose(v));
          if (h && h.t <= tHit) { tHit = h.t; victim = v; head = h.head; }
        }
        if (victim || tHit < len) {
          b.x = x0 + dx * tHit; b.y = y0 + dy * tHit; b.z = z0 + dz * tHit;
          this.boom(b, victim);
          // (and catches any tinder it bursts against)
          if (!victim) this.kindle(b.x, b.z, TINDER.kindle, now);
          // the packet bursting against an enemy barricade scorches it
          if (!victim && sh && sh.t <= tHit + 0.02 && this.canFight(owner)) this.damageStruct(this.structs.find((s) => s.id === sh.sid), 25, owner, [b.x, b.y, b.z], 'fire');
          if (victim && this.canFight(owner) && !noMagic(victim.cls)) {
            this.damage(victim, owner, IGNIS, head, [b.x, b.y, b.z]);
            if (!victim.dead) this.ignite(victim, owner, 'minor', now);
          } else if (victim) this.broadcast({ t: 'fx', k: 'immune', id: victim.id });
          return false;
        }
      }
      return true;
    });
  }
  boom(b, victim) {
    this.broadcast({ t: 'fx', k: 'boom', b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), hit: victim ? victim.id : 0 });
  }

  // ---------------------------------------------------------------- fire grenades
  cookGrenade(p, now) {
    const g = p.grenade;
    if (!g || g.cookAt || p.dead || p.weapon !== SPELLBOOK || !this.canAttack(p)) return false;
    g.cookAt = now;
    this.broadcast({ t: 'fx', k: 'cook', id: p.id }, p.bot ? null : p);
    return true;
  }
  // o = where it left the hand, d = unit direction; n = the client's id for its own predicted copy
  throwGrenade(p, o, d, n, now) {
    const g = p.grenade;
    if (!g || !g.cookAt || p.dead || p.weapon !== SPELLBOOK || !this.canAttack(p)) return false;
    if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
    p.grenade = null;
    const S = GRENADE.speed;
    this.launchGrenade(p, o, [d[0] * S, d[1] * S, d[2] * S], g.cookAt + GRENADE.fuse * 1000, n, now);
    return true;
  }
  // put it in the world (rounded as the clients receive it, so everyone simulates the same bounces)
  // kind: 'fire' (the spell's fire grenade) or 'shell' (a hand mortar's)
  launchGrenade(p, o, v, boomAt, n, now, kind = 'fire') {
    // (a tar bottle bursts where it first strikes: `tar`)
    // (a portable mortar's shell bursts where it lands: `impact`)
    const b = { id: this.nextGren++, owner: p.id, team: p.team, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), vx: r2(v[0]), vy: r2(v[1]), vz: r2(v[2]), rest: false, boomAt, kind,
      tar: kind === 'tar', impact: kind === 'pmshell' };
    this.grenades.push(b);
    this.broadcast({ t: 'fx', k: 'grenade', id: p.id, g: b.id, n, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, left: r2(Math.max(0, (boomAt - now) / 1000)),
      sh: kind === 'shell' ? 1 : undefined, tar: b.tar ? 1 : undefined, pm: b.impact ? 1 : undefined });
  }
  // the grenade leaves your hand without a throw: a cooking one drops at your feet, an unlit one goes out
  loseGrenade(p, now) {
    const g = p.grenade;
    if (!g) return;
    p.grenade = null;
    if (g.cookAt) this.launchGrenade(p, [p.x, p.y + 1.0, p.z], [0, 0.5, 0], g.cookAt + GRENADE.fuse * 1000, 0, now);
    else this.broadcast({ t: 'fx', k: 'gout', id: p.id });
  }
  stepGrenades(now) {
    if (!this.grenades.length) return;
    this.grenades = this.grenades.filter((b) => {
      if (now >= b.boomAt) {
        this.explode(b.x, b.y, b.z, this.players.get(b.owner), false, now, b.id, b.kind);
        return false;
      }
      const x0 = b.x, y0 = b.y, z0 = b.z;
      stepGrenade(this.env, b, DT);
      if (b.tar || b.impact) {
        // a tar bottle smashes on the first thing it strikes: the ground, a wall, or an enemy
        let hit = b.hit;
        const dx = b.x - x0, dy = b.y - y0, dz = b.z - z0, L = Math.hypot(dx, dy, dz);
        if (L > 1e-4) {
          for (const v of this.players.values()) {
            if (v.team === b.team || !this.canFight(v)) continue;
            const h = rayCharacter(x0, y0, z0, dx / L, dy / L, dz / L, v.x, v.y, v.z, L, this.pose(v));
            if (h) { b.x = x0 + (dx / L) * h.t; b.y = y0 + (dy / L) * h.t; b.z = z0 + (dz / L) * h.t; hit = true; break; }
          }
        }
        if (hit) {
          this.explode(b.x, b.y, b.z, this.players.get(b.owner), false, now, b.id, b.kind);
          return false;
        }
      }
      return true;
    });
  }
  // the blast: up to GRENADE.damage to enemies in reach (behind a wall is safe), and a little fire on them.
  // held: it went off in the owner's own hand, and they take the worst of it.
  // kind 'shell': a hand mortar's shell (MORTAR's numbers, and no fire)
  explode(x, y, z, owner, held, now, gid = 0, kind = 'fire') {
    // a portable mortar's shell: PMORTAR's numbers, and no fire
    // an infernal: INFERNAL's numbers, and a little fire
    const inf = kind === 'infernal', pm = kind === 'pmshell', shell = kind === 'shell' || pm, B = inf ? INFERNAL : pm ? PMORTAR : shell ? MORTAR : GRENADE;
    this.broadcast({ t: 'fx', k: 'gboom', g: gid, id: owner ? owner.id : 0, x: r2(x), y: r2(y), z: r2(z), held: held ? 1 : 0, sh: shell ? 1 : undefined, tar: kind === 'tar' ? 1 : undefined, pm: pm ? 1 : undefined, inf: inf ? 1 : undefined });
    if (!owner) return;
    if (kind === 'tar') return this.tarBurst(x, y, z, owner, now);
    // a fire grenade or an infernal catches the March map's tinder
    if (!shell) this.kindle(x, z, B.radius * 0.5, now);
    // the blast tears into the enemy's works
    for (const s of [...this.structs]) {
      if (s.team === owner.team) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      const reach = B.radius + Math.max(STRUCTS[s.kind].w, STRUCTS[s.kind].d) / 2;
      if (d < reach) this.damageStruct(s, B.damage * 2 * Math.max(0.2, 1 - d / reach), owner, null);
    }
    for (const v of this.players.values()) {
      if (!this.canFight(v)) continue;
      const self = v === owner;
      if (self ? !held : v.team === owner.team) continue;
      let amt;
      if (self) amt = B.self;
      else {
        const cx = v.x - x, cy = v.y + 0.9 - y, cz = v.z - z;
        const d = Math.hypot(cx, cy, cz);
        if (d > B.radius) continue;
        if (d > 0.3 && raycastWorld(this.env, x, y + 0.05, z, cx / d, (cy - 0.05) / d, cz / d, d) < d - 0.35) continue;
        amt = B.damage * Math.max(0.15, 1 - d / B.radius);
      }
      const last = v.lastHitBy;
      this.damage(v, owner, inf ? INFERNAL_I : pm ? PMSHELL_W : shell ? MORTAR_W : GRENADE_W, false, [v.x, v.y + 0.9, v.z], amt, 0);
      if (self && !v.dead) v.lastHitBy = last;
      if (!v.dead && !shell && !(kind === 'fire' && noMagic(v.cls) && v !== owner)) this.ignite(v, owner, 'minor', now);
    }
  }

  // ---------------------------------------------------------------- the engineer's infernals
  mineMsg(q) {
    return { id: q.id, team: q.team, owner: q.owner, x: r2(q.x), y: r2(q.y), z: r2(q.z) };
  }
  // a click with the infernal in hand: start digging it in (standing still, INFERNAL.plant s)
  startPlant(p, now) {
    if (p.plant || p.itemUses <= 0 || !this.canFight(p) || !this.canAttack(p) || p.burn || !(p.f & F.GROUND)) return false;
    p.plant = { at: now, x: p.x, z: p.z };
    this.broadcast({ t: 'fx', k: 'iplant', id: p.id, on: 1 }, p.bot ? null : p);
    return true;
  }
  stopPlant(p, why = '') {
    if (!p.plant) return;
    p.plant = null;
    this.broadcast({ t: 'fx', k: 'iplant', id: p.id, on: 0 }, p);
    if (why && !p.bot) this.send(p, { t: 'iplantx', why });
  }
  stepMines(now) {
    for (const p of this.players.values()) {
      if (!p.plant) continue;
      if (p.dead || p.weapon !== ITEM_W || this.itemId(p) !== INFERNAL_I || !this.canFight(p)) { this.stopPlant(p, p.dead ? '' : 'You stopped digging in the infernal.'); continue; }
      if (Math.hypot(p.x - p.plant.x, p.z - p.plant.z) > INFERNAL.budge) { this.stopPlant(p, 'You moved: the infernal has to be dug in standing still.'); continue; }
      if (now - p.plant.at < INFERNAL.plant * 1000) continue;
      // in the ground just ahead of his feet
      p.plant = null;
      p.itemUses = Math.max(0, p.itemUses - 1);
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      let x = p.x + fx * INFERNAL.reach, z = p.z + fz * INFERNAL.reach;
      let y = this.env.groundAt(x, z, p.y + 0.6);
      if (Math.abs(y - p.y) > 0.7) { x = p.x; z = p.z; y = this.env.groundAt(x, z, p.y + 0.3); }
      // no more than two of one engineer's in the ground (the oldest is taken up)
      const his = this.mines.filter((q) => q.owner === p.id);
      if (his.length >= 2) this.endMine(his[0], false);
      const q = { id: this.nextMine++, team: p.team, owner: p.id, x, y, z, armAt: now + INFERNAL.arm * 1000 };
      this.mines.push(q);
      this.broadcast({ t: 'fx', k: 'mine', ...this.mineMsg(q) });
      if (!p.bot) this.send(p, { t: 'iplanted', id: q.id });
    }
    if (!this.mines.length || this.phase !== 'match') return;
    for (const q of [...this.mines]) {
      if (now < q.armAt) continue;
      for (const v of this.players.values()) {
        if (v.team === q.team || !this.canFight(v)) continue;
        if (Math.hypot(v.x - q.x, v.z - q.z) > INFERNAL.trigger || Math.abs(v.y - q.y) > 1.1) continue;
        this.endMine(q, true);
        this.explode(q.x, q.y + 0.25, q.z, this.players.get(q.owner) || null, false, now, 0, 'infernal');
        break;
      }
    }
  }
  endMine(q, burst) {
    this.mines = this.mines.filter((m) => m !== q);
    this.broadcast({ t: 'fx', k: 'mineEnd', id: q.id, b: burst ? 1 : 0 });
  }

  // a tar bottle bursting: a splash of burning tar. A little harm, and a little fire, on every enemy it catches
  // (behind a wall is safe). Explosions never bleed.
  tarBurst(x, y, z, owner, now) {
    if (this.phase !== 'match') return;
    this.kindle(x, z, TAR.radius, now);
    for (const v of this.players.values()) {
      if (!this.canFight(v) || v.team === owner.team) continue;
      const cx = v.x - x, cy = v.y + 0.9 - y, cz = v.z - z;
      const d = Math.hypot(cx, cy, cz);
      if (d > TAR.radius) continue;
      if (d > 0.3 && raycastWorld(this.env, x, y + 0.05, z, cx / d, (cy - 0.05) / d, cz / d, d) < d - 0.35) continue;
      this.damage(v, owner, TAR_I, false, [v.x, v.y + 0.9, v.z], TAR.damage * Math.max(TAR.min, 1 - d / TAR.radius), 0);
      if (!v.dead) this.ignite(v, owner, 'minor', now);
    }
  }

  // ---------------------------------------------------------------- flame traps
  // the finished work of our side (barricade, stakes or caltrops, not yet molten) under the caster's hands: the one
  // whose footprint is nearest the spot just ahead of his feet where the trap would go
  workToMelt(p) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const spots = [[p.x + fx * 0.75, p.z + fz * 0.75], [p.x, p.z]];
    let best = null, bd = Infinity;
    for (const s of this.structs) {
      if (s.team !== p.team || !canMelt(s) || Math.abs(s.y - p.y) > 1.6) continue;
      for (const [x, z] of spots) {
        if (!onFootprint(s, x, s.y, z, MOLTEN.reach)) continue;
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < bd) { bd = d; best = s; }
      }
    }
    return best;
  }
  // a Flame Trap melts into a work: molten for the rest of its life
  meltStruct(s, p) {
    s.molten = true;
    s.ghostUntil = 0;
    this.broadcast({ t: 'fx', k: 'melt', id: s.id, by: p.id, sk: s.kind, x: r2(s.x), y: r2(s.y), z: r2(s.z) });
    this.broadcastStruct(s);
  }
  trapMsg(t) {
    return { id: t.id, team: t.team, owner: t.owner, x: r2(t.x), y: r2(t.y), z: r2(t.z), left: Math.max(0, (t.until - Date.now()) / 1000) };
  }
  // hands on the ground just ahead of the feet
  placeTrap(p, now) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let x = p.x + fx * 0.75, z = p.z + fz * 0.75;
    let y = this.env.groundAt(x, z, p.y + 0.6);
    if (Math.abs(y - p.y) > 0.7) { x = p.x; z = p.z; y = this.env.groundAt(x, z, p.y + 0.3); }
    const mine = this.traps.filter((t) => t.owner === p.id);
    if (mine.length >= TRAP.max) this.endTrap(mine[0]);
    const t = { id: this.nextTrap++, owner: p.id, team: p.team, x, y, z, until: now + TRAP.life * 1000, flareAt: 0 };
    this.traps.push(t);
    this.broadcast({ t: 'fx', k: 'trap', ...this.trapMsg(t) });
  }
  endTrap(t) {
    this.traps = this.traps.filter((q) => q !== t);
    this.broadcast({ t: 'fx', k: 'trapEnd', id: t.id });
  }
  clearTraps() {
    for (const t of [...this.traps]) this.endTrap(t);
  }
  stepTraps(now) {
    for (const t of [...this.traps]) if (now > t.until || !this.players.has(t.owner)) this.endTrap(t);
    if (!this.traps.length) return;
    for (const p of this.players.values()) {
      if (!this.canFight(p)) continue;
      let on = null;
      for (const t of this.traps) {
        if (t.team === p.team || Math.abs(p.y - t.y) > 0.9 || noMagic(p.cls)) continue;
        if ((p.x - t.x) ** 2 + (p.z - t.z) ** 2 < TRAP.radius * TRAP.radius) { on = t; break; }
      }
      if (!on) continue;
      p.trapT += DT;
      p.trapSeen = now;
      const by = this.players.get(on.owner);
      // a brush with it is a little fire; linger and you go up
      if (p.trapT >= FIRE.engulf) this.ignite(p, by, 'major', now);
      else if (!p.burn) this.ignite(p, by, 'minor', now);
      if (now > on.flareAt) {
        on.flareAt = now + 350;
        this.broadcast({ t: 'fx', k: 'trapFlare', id: on.id });
      }
    }
  }

  // ---------------------------------------------------------------- engineer structures
  structMsg(s) {
    return { id: s.id, k: s.kind, team: s.team, owner: s.owner, x: r2(s.x), y: r2(s.y), gm: r2(s.gmin), z: r2(s.z), ry: Math.round(s.ry * 1000) / 1000, p: r2(s.prog), hp: Math.round(s.hp), done: s.done ? 1 : 0, rf: s.rf ? 1 : 0, mo: s.molten ? 1 : 0 };
  }
  broadcastStruct(s, at) {
    // (the work's own kind travels as `sk`: `k` names the effect)
    const m = { ...this.structMsg(s), t: 'fx', k: 'struct', sk: s.kind };
    if (at) { m.hx = r2(at[0]); m.hy = r2(at[1]); m.hz = r2(at[2]); }
    this.broadcast(m);
  }
  // an engineer, hammer in hand, lays out the frame of a structure at (x,z), turned by ry
  placeStruct(p, kind, x, z, ry, now) {
    const kit = this.kit(p);
    if (kit.slot2 !== 'hammer' || p.weapon !== SABRE || !this.canFight(p) || !this.canAttack(p)) return false;
    // the wall Q lays: a barricade with the hammer, sandbags with the trowel
    if (kind === 'barricade' || kind === 'sandbags') kind = wallKind(kit.trowel);
    if (Math.hypot(x - p.x, z - p.z) > BUILD.reach + 1.5) return false;
    const why = placeProblem(this.env, this.structs, kind, x, z, ry, p.y);
    if (why) {
      this.send(p, { t: 'noBuild', why });
      return false;
    }
    // each engineer has only so many of each; the oldest comes down to make way
    const S = STRUCTS[kind];
    const mine = this.structs.filter((s) => s.owner === p.id && s.kind === kind);
    if (mine.length >= S.max) this.endStruct(mine[0], false);
    const f = footing(kind, x, z, ry, this.env, p.y);
    const s = { id: this.nextStruct++, kind, team: p.team, owner: p.id, x, z, ry, y: f.y, gmin: f.gmin, prog: 0, hp: S.hp * 0.1, done: false, wearAt: 0, cols: null };
    this.structs.push(s);
    this.broadcastStruct(s);
    // the first blow lands as the frame goes down
    p.lastStrike = 0;
    this.hammerStruct(p, s, now);
    return true;
  }
  // one blow of the hammer: builds a frame up, or repairs a damaged structure
  hammerStruct(p, s, now) {
    if (!s || s.team !== p.team || kitOf(p.cls).slot2 !== 'hammer' || p.weapon !== SABRE || !this.canFight(p) || !this.canAttack(p)) return false;
    const S = STRUCTS[s.kind];
    if (Math.hypot(s.x - p.x, s.z - p.z) > Math.max(BUILD.hammerReach + Math.max(S.w, S.d) / 2, BUILD.reach) + 1.5 || Math.abs(s.y - p.y) > 3) return false;
    if (now - p.lastStrike < BUILD.rate * 1000 - 110) return false;
    if (s.done && s.hp >= structMax(s)) return false;
    p.lastStrike = now;
    // the fife puts a swing in the hammer
    // and Stand Firm (Charge + Stick) sets the sappers to it with a will
    const k = (p.inspired ? FIFE.build : 1) * (p.standUntil > now ? CHARGE.stand.build : 1);
    if (!s.done) {
      s.prog = Math.min(1, s.prog + k / S.strikes);
      s.hp = Math.min(S.hp, s.hp + (S.hp * 0.9 * k) / S.strikes);
      if (s.prog >= 1 - 1e-6) this.finishStruct(s);
    } else s.hp = Math.min(structMax(s), s.hp + (S.hp * k) / S.strikes);
    this.broadcast({ t: 'fx', k: 'strike', id: p.id, s: s.id }, p.bot ? null : p);
    this.broadcastStruct(s);
    return true;
  }
  finishStruct(s) {
    s.prog = 1;
    s.done = true;
    s.cols = structColliders(s);
    this.env.addDyn(s.cols);
  }
  // how: 'ball' (a bullet) or 'fire' (flames, ghostly or real): sandbags shrug off both
  damageStruct(s, amt, a, at, how = '') {
    if (!s || !this.structs.includes(s) || (a && a.team === s.team)) return;
    // sandbags shrug off balls and fire; a molten work, fire
    if ((STRUCTS[s.kind].proof && (how === 'ball' || how === 'fire')) || (s.molten && how === 'fire')) {
      if (a && !a.bot) this.send(a, { t: 'shit', k: s.kind, gone: 0, proof: 1 });
      return;
    }
    // earth banked against it by a spade soaks up some of the blow
    if (s.rf) amt *= REINFORCE.armor;
    s.hp -= Math.round(amt * 10) / 10;
    if (a && !a.bot) this.send(a, { t: 'shit', k: s.kind, gone: s.hp <= 0 ? 1 : 0 });
    if (s.hp <= 0) this.endStruct(s, true);
    else this.broadcastStruct(s, at);
  }
  // down it comes: smashed (debris), or just taken away
  endStruct(s, smashed) {
    this.structs = this.structs.filter((q) => q !== s);
    this.env.removeDyn(s.id);
    this.broadcast({ t: 'fx', k: 'structEnd', id: s.id, d: smashed ? 1 : 0 });
  }
  clearStructs() {
    for (const s of [...this.structs]) this.endStruct(s, false);
  }
  // stakes bite whoever pushes against them; caltrops wear away under the enemy's feet
  stepStructs(now) {
    // works burning in ghostly fire lose a share of their strength every half second until they are gone
    for (const s of [...this.structs]) {
      if (!(s.ghostUntil > now)) continue;
      s.ghostT = (s.ghostT || 0) + DT;
      if (s.ghostT < 0.5) continue;
      s.ghostT -= 0.5;
      this.damageStruct(s, structMax(s) * GHOSTFIRE.structRate * 0.5, null, null, 'fire');
    }
    for (const s of [...this.structs]) {
      if (!s.done || s.kind === 'barricade') continue;
      const owner = this.players.get(s.owner);
      let walkers = 0;
      for (const v of this.players.values()) {
        if (v.team === s.team || !this.canFight(v)) continue;
        if (s.kind === 'stakes') {
          if (!onFootprint(s, v.x, v.y, v.z, PLAYER.R + 0.2) || now - v.stakeAt < STAKE.every) continue;
          v.stakeAt = now;
          if (owner) {
            this.damage(v, owner, STAKES_W, false, [v.x, v.y + 0.8, v.z], s.molten ? MOLTEN.touch : STAKE.touch, STAKE.bleed);
            // molten: a little fire on whoever touches them
            if (s.molten && !v.dead && !v.burn) this.ignite(v, owner, 'minor', now);
          }
          s.hp -= 3;
        } else if (onFootprint(s, v.x, v.y, v.z, 0.1)) {
          if (v.f & F.MOVE) walkers++;
          // molten caltrops sear whoever stands on them, a little at a time
          if (s.molten && owner && now - (v.caltAt || 0) >= MOLTEN.tick) {
            v.caltAt = now;
            this.damage(v, owner, FLAMES, false, [v.x, v.y + 0.2, v.z], (MOLTEN.burn * MOLTEN.tick) / 1000, 0);
          }
        }
      }
      if (walkers) s.hp -= CALTROP.wear * walkers * DT;
      if (s.hp <= 0) this.endStruct(s, true);
      else if (walkers && now > s.wearAt) {
        s.wearAt = now + 450;
        this.broadcastStruct(s);
      }
    }
  }
  // who is within earshot of a fife being played
  // (the fife: quicker reloads and building; the drum: quicker swings; the French horn: harder blows, quicker mana)
  stepFifes() {
    const now = Date.now();
    const horned = new Set();
    for (const p of this.players.values()) { p.inspired = false; p.drummed = false; }
    for (const m of this.players.values()) {
      const held = m.fifeOn ? this.kit(m).inst : -1;
      if (m.fifeOn && (m.dead || m.burn || m.weapon !== MUSKET || held < 0 || held === BUGLE_W || regionOf(m.x) === 'bar')) m.fifeOn = false;
      // a floating instrument plays itself, whatever is in his hands
      if (m.floatInstUntil > now && (m.dead || regionOf(m.x) === 'bar')) m.floatInstUntil = 0;
      if (!m.fifeOn && !(m.floatInstUntil > now)) continue;
      const inst = this.kit(m).inst;
      if (inst < 0 || inst === BUGLE_W) { m.floatInstUntil = 0; continue; }
      const R = inst === DRUM_W ? DRUM.radius : inst === HORN_W ? HORN.radius : FIFE.radius;
      for (const q of this.players.values()) {
        if (q === m || q.team !== m.team || q.dead) continue;
        if (Math.hypot(q.x - m.x, q.z - m.z) > R || Math.abs(q.y - m.y) >= 6) continue;
        if (inst === DRUM_W) q.drummed = true;
        else if (inst === HORN_W) horned.add(q);
        else q.inspired = true;
      }
    }
    // the horn's mana: the regeneration rate changes, so what has come back so far is banked first
    for (const p of this.players.values()) {
      const h = horned.has(p);
      if (h === p.horned) continue;
      p.mana = this.mana(p, now);
      p.manaAt = now;
      p.horned = h;
      if (!p.bot) this.sendMana(p, now);
    }
  }
  // the bugle, charged full: the musician and every comrade near him hit twice as hard for a while
  soundBugle(p, now) {
    if (p.dead || p.cls !== 5 || this.kit(p).inst !== BUGLE_W || p.weapon !== MUSKET || p.charge < BUGLE.max || !this.canFight(p) || !this.canAttack(p)) return false;
    p.charge = 0;
    const until = now + BUGLE.dur * 1000;
    const ids = [];
    for (const q of this.players.values()) {
      if (q.team !== p.team || q.dead || regionOf(q.x) !== 'field') continue;
      if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) > BUGLE.radius) continue;
      q.bugleUntil = until;
      ids.push(q.id);
    }
    this.broadcast({ t: 'fx', k: 'bugle', id: p.id, ids, dur: BUGLE.dur, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }
  // Q with a volley gun in hand: set it on its tripod (true and hard-hitting once it is up), or pack it away
  setTripod(p, on, now) {
    if (!on) { p.tripodAt = 0; this.setSpin(p, false, now); return true; }
    if (p.dead || p.tripodAt || p.weapon !== MUSKET || !this.carriesGun(p) || !this.gun0(p).tripod) return false;
    p.tripodAt = now + setupOf(this.gun0(p)) * 1000 - (p.bot ? 0 : 200);
    p.spinAt = 0;
    return true;
  }
  // the Magicpiercer's trigger held: its barrels start winding up (GATLING.spin s to speed), or are let run down
  setSpin(p, on, now) {
    if (!on) {
      if (p.spinAt) { p.spinAt = 0; this.broadcast({ t: 'fx', k: 'spin', id: p.id, on: 0 }, p); }
      return;
    }
    const G = this.gun0(p);
    if (p.dead || !G.gatling || p.weapon !== MUSKET || !this.carriesGun(p) || !p.tripodAt || now < p.tripodAt - 300 || p.ammo <= 0) return;
    p.spinAt = now;
    p.gatN = 0;
    this.broadcast({ t: 'fx', k: 'spin', id: p.id, on: 1 }, p);
  }
  // the hand mortar: light the shell's fuse (click), then fire it (click again) before it bursts in the gun
  cookMortar(p, now) {
    if (p.mortarCook || p.dead || p.weapon !== MUSKET || !this.carriesGun(p) || !this.gun0(p).mortar || !this.canFight(p) || !this.canAttack(p)) return false;
    this.settleReload(p, now);
    if (p.reloadDone || p.ammo <= 0) return false;
    p.mortarCook = now;
    this.broadcast({ t: 'fx', k: 'mcook', id: p.id }, p.bot ? null : p);
    return true;
  }
  // o = the muzzle, d = unit direction; n = the client's id for its own predicted shell
  fireMortar(p, o, d, n, now) {
    if (!p.mortarCook || p.dead || p.weapon !== MUSKET || !this.carriesGun(p) || !this.gun0(p).mortar || !this.canFight(p) || !this.canAttack(p)) return false;
    if (p.ammo <= 0) return false;
    if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
    const cook = p.mortarCook;
    p.mortarCook = 0;
    p.ammo--;
    p.lastShot = now;
    this.reveal(p);
    const S = MORTAR.speed;
    this.launchGrenade(p, o, [d[0] * S, d[1] * S, d[2] * S], cook + MORTAR.fuse * 1000, n, now, 'shell');
    return true;
  }
  // the lit shell leaves the gun without being fired (the gun put away, the gunner fallen): it drops at his feet
  loseMortar(p, now) {
    if (!p.mortarCook) return;
    const cook = p.mortarCook;
    p.mortarCook = 0;
    p.ammo = Math.max(0, p.ammo - 1);
    this.launchGrenade(p, [p.x, p.y + 1.0, p.z], [0, 0.5, 0], cook + MORTAR.fuse * 1000, 0, now, 'shell');
  }

  // ---------------------------------------------------------------- the Other slot (slot 4)
  // an item that is taken up and used (not one that is worn, like siege armour or the advanced spell technique)
  // the Juggernaut's shield, held up (in hand, and not busy beating out flames)
  shielding(v) {
    return !v.dead && v.weapon === ITEM_W && this.itemId(v) === SHIELD_I && !v.burn;
  }
  // does his shield turn a ball fired from (x, z)? It covers SHIELD.arc either side of the way he faces.
  shieldBlocks(v, x, z) {
    if (!this.shielding(v)) return false;
    const dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz);
    if (d < 0.3) return false;
    return (dx * -Math.sin(v.yaw) + dz * -Math.cos(v.yaw)) / d > Math.cos(SHIELD.arc);
  }
  shieldFx(v, at) {
    const now = Date.now();
    if (now - (v.clangAt || 0) < 80) return;
    v.clangAt = now;
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    const p = at || [v.x + fx * 0.5, v.y + 1.2, v.z + fz * 0.5];
    this.broadcast({ t: 'fx', k: 'clang', id: v.id, x: r2(p[0]), y: r2(p[1]), z: r2(p[2]) });
  }
  // a click with the shield up: its rim driven into whoever stands before him, staggering him
  shieldBash(p, now) {
    if (!this.canFight(p) || !this.canAttack(p) || now - p.lastShield < SHIELD.cd * 1000) return false;
    p.lastShield = now;
    this.reveal(p);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best = null, bd = SHIELD.reach + 0.4;
    for (const v of this.players.values()) {
      if (!this.validTarget(p, v) || Math.abs(v.y - p.y) > 1.5) continue;
      const dx = v.x - p.x, dz = v.z - p.z, d = Math.hypot(dx, dz);
      if (d > bd || (d > 0.4 && (dx * fx + dz * fz) / d < Math.cos(SHIELD.cone))) continue;
      bd = d; best = v;
    }
    this.broadcast({ t: 'fx', k: 'sbash', id: p.id, hit: best ? best.id : 0 }, p.bot ? null : p);
    if (best) {
      this.damage(best, p, SHIELD_BASH_W, false, null);
      if (!best.dead) this.afflict(best, 'stun', SHIELD.stun);
    }
    return true;
  }
  itemInHand(p) {
    const W = WEAPONS[this.itemId(p)];
    return !!W && !W.passive;
  }
  // nothing working any more: a fresh (or fallen) soldier
  resetItemFx(p) {
    const now = Date.now();
    if (p.water) { this.bankMana(p, now); p.water = false; }
    p.waterUntil = p.canteenAt = p.bandUntil = p.maltUntil = p.crashUntil = 0;
    p.glassAt = p.markUntil = p.markBy = 0;
    p.flagHp = STANDARD.hp;
  }
  // high on malt, or crashing off it
  crashing(p, now = Date.now()) {
    return p.crashUntil > now && !(p.maltUntil > now);
  }
  // a: 'use' (a click), 'alt' (a right click), 'mark' (the spyglass); v: the soldier it is aimed at; aim: {o, d} where
  // from and which way (a tar bottle); n: the client's id for its own predicted bottle
  useItem(p, a, v, aim, n, now) {
    const it = this.itemId(p), W = WEAPONS[it];
    if (!W || W.passive || p.dead || regionOf(p.x) === 'bar') return false;
    if (it === SADDLE_I) return a === 'use' && (p.bot || p.weapon === ITEM_W) && this.callGolem(p, now);
    if (it === SHIELD_I) return a === 'use' && p.weapon === ITEM_W && this.shieldBash(p, now);
    // a bot uses what it carries without taking it up first
    if (!p.bot && p.weapon !== ITEM_W) return false;
    if (W.uses && p.itemUses <= 0) return false;
    // the infernal: dug in over a few seconds (spent once it is in the ground); 'stop' gives up the digging
    if (it === INFERNAL_I) return a === 'stop' ? (this.stopPlant(p), true) : a === 'use' && this.startPlant(p, now);
    const spend = () => { if (W.uses) p.itemUses = Math.max(0, p.itemUses - 1); };
    if (it === TAR_I) {
      if (a !== 'use' || !aim || !this.canFight(p) || !this.canAttack(p)) return false;
      const o = aim.o;
      if ((o[0] - p.x) ** 2 + (o[2] - p.z) ** 2 > 16 || Math.abs(o[1] - p.y - 1.4) > 3) { o[0] = p.x; o[1] = p.y + 1.5; o[2] = p.z; }
      spend();
      this.reveal(p);
      const d = aim.d, S = TAR.speed;
      this.launchGrenade(p, o, [d[0] * S, d[1] * S, d[2] * S], now + TAR.life * 1000, n, now, 'tar');
      return true;
    }
    if (it === CANTEEN_I) {
      if (now < p.canteenAt || p.burn) return false;
      if (a === 'alt') {
        // thrown over a burning comrade: he is out at once, no stamping needed
        if (!v || v === p || v.team !== p.team || v.dead || !v.burn || regionOf(v.x) !== regionOf(p.x)) return false;
        if (Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z) > CANTEEN.reach + 1.5) return false;
        spend();
        p.canteenAt = now + CANTEEN.cd * 1000;
        this.extinguish(v, p);
        this.broadcast({ t: 'fx', k: 'splash', id: p.id, v: v.id, x: r2(v.x), y: r2(v.y + 1), z: r2(v.z) });
        return true;
      }
      if (a !== 'use') return false;
      spend();
      p.canteenAt = now + CANTEEN.cd * 1000;
      this.bankMana(p, now);
      p.water = true;
      p.waterUntil = now + CANTEEN.dur * 1000;
      this.sendMana(p, now);
      this.broadcast({ t: 'fx', k: 'swig', id: p.id, it });
      return true;
    }
    if (it === BANDAGES_I) {
      if (a !== 'use' || p.bandUntil > now || p.burn || (!p.bleeds.length && p.hp >= this.hpMax(p) - 0.5)) return false;
      spend();
      // the bleeding stops at once; the rest comes back as the bandage goes on
      p.bleeds = [];
      p.bandUntil = now + BANDAGES.dur * 1000;
      this.cancelReload(p, now);
      this.broadcast({ t: 'fx', k: 'bandage', id: p.id, d: BANDAGES.dur });
      return true;
    }
    if (it === MALT_I) {
      if (a !== 'use' || p.maltUntil > now || p.crashUntil > now || p.burn) return false;
      spend();
      // (the mana comes back at a new rate from here: bank what came back so far)
      this.bankMana(p, now);
      p.maltUntil = now + MALT.dur * 1000;
      p.crashUntil = p.maltUntil + MALT.crash * 1000;
      this.sendMana(p, now);
      this.broadcast({ t: 'fx', k: 'swig', id: p.id, it });
      return true;
    }
    if (it === PMORTAR_I) {
      if (a !== 'use' || p.itemUses <= 0) return false;
      return this.placeMortar(p, now);
    }
    if (it === SPYGLASS_I) {
      if (a !== 'mark' || now < p.glassAt || !this.canFight(p) || !this.validTarget(p, v) || this.isHidden(v, now)) return false;
      const ey = p.y + 1.5, cx = v.x - p.x, cy = v.y + 1.1 - ey, cz = v.z - p.z, d = Math.hypot(cx, cy, cz);
      if (d > SPYGLASS.range + 5 || d < 0.5) return false;
      // he has to be in plain sight
      if (raycastWorld(this.env, p.x, ey, p.z, cx / d, cy / d, cz / d, d, p.team) < d - 0.8) return false;
      v.markUntil = now + SPYGLASS.mark * 1000;
      v.markBy = p.id;
      p.glassAt = now + SPYGLASS.reload * 1000;
      this.send(v, { t: 'spotted', by: p.id, s: SPYGLASS.mark });
      this.broadcast({ t: 'fx', k: 'mark', id: p.id, v: v.id, s: SPYGLASS.mark });
      return true;
    }
    return false;
  }
  // each tick, for each soldier: a swig wearing off, the bandage going on, the malt's high (Charge builds by itself, the
  // hands load quicker), a mark fading
  stepItem(p, now) {
    if (p.water && now >= p.waterUntil) {
      this.bankMana(p, now);
      p.water = false;
      if (!p.bot) this.sendMana(p, now);
    }
    if (p.dead) return;
    if (p.bandUntil > now) {
      const max = this.hpMax(p);
      p.hp = Math.min(max, p.hp + (BANDAGES.heal / BANDAGES.dur) * DT * (this.tome(p) ? TOME.heal : 1));
    }
    // the high wears off into the crash, and the crash wears off: the mana's rate changes each time
    const ms = p.maltUntil > now ? 1 : p.crashUntil > now ? -1 : 0;
    if (ms !== (p.maltState || 0)) {
      p.mana = manaAt(p.mana, p.manaAt, now - DT * 1000, this.manaSupplyFor(p, p.maltState || 0).regen, this.manaSupplyFor(p, p.maltState || 0).max);
      p.manaAt = now - DT * 1000;
      p.maltState = ms;
      if (!p.bot) this.sendMana(p, now);
    }
    // the ammo box's fire pot: the round comes out red hot (or the canister burning) into the arms
    if (p.heat && now >= p.heat.until) this.heated(p, now);
    if (p.maltUntil > now) {
      if (p.reloadDone && now < p.reloadDone) {
        const extra = DT * 1000 * (MALT.reload - 1);
        p.reloadDone -= extra;
        p.reloadStart -= extra;
      }
    }
    if (p.markUntil && now >= p.markUntil) { p.markUntil = 0; p.markBy = 0; }
    // a bot with bandages ties them on once it is hurt and bleeding (or badly hurt)
    if (p.bot && this.itemId(p) === BANDAGES_I && p.itemUses > 0 && this.canFight(p) && !p.burn && !(p.bandUntil > now)
      && ((p.hp < 60 && this.bleedLeft(p) > 6) || p.hp < 35)) this.useItem(p, 'use', null, null, 0, now);
  }
  // who stands near a standard held up: comrades within STANDARD.radius m move faster and regain mana faster, by
  // as much as is left of its flag
  stepStandards(now) {
    const want = new Map();
    for (const m of this.players.values()) {
      if (m.dead || m.weapon !== ITEM_W || this.itemId(m) !== STANDARD_I || regionOf(m.x) === 'bar') continue;
      const k = m.flagHp / STANDARD.hp;
      if (k <= 0.001) continue;
      for (const q of this.players.values()) {
        if (q === m || q.team !== m.team || q.dead) continue;
        if (Math.hypot(q.x - m.x, q.z - m.z) > STANDARD.radius || Math.abs(q.y - m.y) >= 6) continue;
        want.set(q, Math.max(want.get(q) || 0, k));
      }
    }
    for (const p of this.players.values()) {
      // (in steps of a twentieth, so the mana isn't re-banked every tick as the flag tears)
      const r = Math.round((want.get(p) || 0) * 20) / 20;
      if (r === p.rally) continue;
      this.bankMana(p, now);
      p.rally = r;
      if (!p.bot) this.sendMana(p, now);
    }
  }

  // ---------------------------------------------------------------- the artilleryman's ammo box and portable mortar
  // the ammo box in hand: take a round out into the arms (to load into any gun), or put it in the fire pot first
  // (round shot comes out red hot, canister burning). k: 'round' | 'can' | 'case'
  boxTake(p, k, hot, now) {
    if (this.itemId(p) !== AMMOBOX_I || p.weapon !== ITEM_W || p.carryShot || p.heat || !this.canFight(p) || !this.canAttack(p)) return false;
    const key = k === 'can' ? 'can' : k === 'case' ? 'caseShot' : 'round';
    if (hot && key === 'caseShot') return false;
    if (p.box[key] <= 0) return false;
    p.box[key]--;
    if (hot) {
      p.heat = { kind: key, until: now + AMMOBOX.heat * 1000 - (p.bot ? 0 : 150) };
      this.broadcast({ t: 'fx', k: 'heat', id: p.id, w: key === 'can' ? 2 : 1, d: AMMOBOX.heat });
      return true;
    }
    p.carryShot = key === 'can' ? SHOT_CANISTER : key === 'caseShot' ? SHOT_CASE : SHOT_ROUND;
    this.switchWeapon(p, SHOT_W);
    this.broadcast({ t: 'fx', k: 'ctake', id: p.id, c: 0, w: key === 'can' ? 3 : key === 'caseShot' ? 4 : 2 }, p.bot ? null : p);
    return true;
  }
  // out of the fire pot: red-hot shot, or burning canister, in the arms
  heated(p, now) {
    const h = p.heat;
    p.heat = null;
    if (p.dead || !this.canFight(p) || p.carryShot) return;
    p.carryShot = h.kind === 'can' ? SHOT_HOTCAN : SHOT_HOT;
    this.switchWeapon(p, SHOT_W);
    this.broadcast({ t: 'fx', k: 'heated', id: p.id, w: p.carryShot });
  }
  // putting the box down (or falling) with a round in the fire: it goes back in the box
  coolHeat(p) {
    if (!p.heat) return;
    const k = p.heat.kind;
    p.heat = null;
    p.box[k] = Math.min(AMMOBOX[k], p.box[k] + 1);
  }
  refillBox(p) {
    p.box = { round: AMMOBOX.round, can: AMMOBOX.can, caseShot: AMMOBOX.caseShot };
    p.heat = null;
  }
  pmMsg(m) {
    return [m.id, m.team, r2(m.x), r2(m.y), r2(m.z), r3(m.ry), r3(m.e), m.shells, m.manBy, m.owner];
  }
  // set the portable mortar down in front of me
  placeMortar(p, now) {
    if (!this.canFight(p) || p.pmId || !(p.f & F.GROUND) && !p.bot) return false;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const x = p.x + fx * 1.3, z = p.z + fz * 1.3;
    const y = groundHeight(x, z);
    if (Math.abs(y - p.y) > 1.5) return false;
    const m = { id: this.nextPm++, owner: p.id, team: p.team, x, y, z, ry: p.yaw, e: 0.8, shells: p.pmShells, manBy: 0, lastShot: 0 };
    this.pmortars.push(m);
    p.pmId = m.id;
    p.itemUses = 0;
    this.switchWeapon(p, SABRE);
    this.broadcast({ t: 'fx', k: 'pmset', id: p.id, m: this.pmMsg(m) });
    return true;
  }
  endMortar(m, packedBy = null) {
    this.pmortars = this.pmortars.filter((q) => q !== m);
    const owner = this.players.get(m.owner);
    if (owner && owner.pmId === m.id) owner.pmId = 0;
    const man = this.players.get(m.manBy);
    if (man) man.manPm = 0;
    if (packedBy) {
      packedBy.pmShells = m.shells;
      packedBy.itemUses = 1;
    }
    this.broadcast({ t: 'fx', k: 'pmend', m: m.id, by: packedBy ? packedBy.id : 0 });
  }
  pmAct(p, m, msg, now) {
    if (!m) return false;
    const near = Math.hypot(p.x - m.x, p.z - m.z) <= PMORTAR.man + 1.2 && Math.abs(p.y - m.y) < 2;
    const a = msg.a;
    if (a === 'leave') { if (m.manBy === p.id) { m.manBy = 0; p.manPm = 0; } return true; }
    if (a === 'pack') {
      // only the soldier who set it down packs it up (and only beside it)
      if (m.owner !== p.id || !near || p.dead || this.itemId(p) !== PMORTAR_I) return false;
      this.endMortar(m, p);
      return true;
    }
    if (a === 'man') {
      if (m.team !== p.team || !near || !this.canFight(p) || (m.manBy && m.manBy !== p.id && this.players.has(m.manBy))) return false;
      if (p.manPm && p.manPm !== m.id) { const o = this.pmortars.find((q) => q.id === p.manPm); if (o && o.manBy === p.id) o.manBy = 0; }
      m.manBy = p.id;
      p.manPm = m.id;
      return true;
    }
    if (m.manBy !== p.id || !near || !this.canFight(p)) return false;
    if (a === 'aim') {
      m.ry = num(msg.ry, m.ry);
      m.e = clamp(num(msg.e, m.e), 0.5, 1.35);
      return true;
    }
    if (a === 'fire') {
      if (!this.canAttack(p) || m.shells <= 0 || now - m.lastShot < PMORTAR.cd * 1000 - 150) return false;
      if (!Array.isArray(msg.d)) return false;
      let dx = num(msg.d[0]), dy = num(msg.d[1]), dz = num(msg.d[2]);
      const L = Math.hypot(dx, dy, dz);
      if (L < 1e-6) return false;
      dx /= L; dy /= L; dz /= L;
      // a mortar throws high: never flatter than ~30 degrees
      if (dy < 0.5) return false;
      m.shells--;
      m.lastShot = now;
      m.ry = Math.atan2(-dx, -dz);
      m.e = Math.asin(clamp(dy, -1, 1));
      this.reveal(p);
      const o = [m.x + dx * 0.5, m.y + 0.55 + dy * 0.5, m.z + dz * 0.5], S = PMORTAR.speed;
      this.launchGrenade(p, o, [dx * S, dy * S, dz * S], now + 12000, num(msg.n) | 0, now, 'pmshell');
      this.broadcast({ t: 'fx', k: 'pmfire', id: p.id, m: m.id, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]) });
      return true;
    }
    return false;
  }
  stepMortars(now) {
    for (const m of [...this.pmortars]) {
      if (!this.players.has(m.owner)) { this.endMortar(m); continue; }
      if (m.manBy) {
        const g = this.players.get(m.manBy);
        if (!g || g.manPm !== m.id || !this.canFight(g) || Math.hypot(g.x - m.x, g.z - m.z) > PMORTAR.man + 1.8) { if (g) g.manPm = 0; m.manBy = 0; }
      }
    }
  }
  // a flame touching the March map's works (an Ignis packet, a tar bottle, a fire grenade bursting at (x, z)): any
  // tinder within r m of it catches
  kindle(x, z, r, now) {
    if (this.map !== 'march' || this.phase !== 'match' || x < MARCH_X - 1000) return;
    for (const g of WORLD.burn) {
      if (!g.tinder || this.env.burned.has(g.id) || this.burns.has(g.id)) continue;
      if (Math.hypot(g.x - x, g.z - z) - g.r < r) this.igniteCover(g, 0, now, true);
    }
  }
  // ---- the new rounds in flight. Red-hot shot sets everything wooden near its path alight: cover and crops, the enemy's
  // works and gun carriages. Fire leaps from cover to cover as ghost fire does, and what burns is gone till the next battle.
  scorch(x, z, r, owner, now) {
    for (const g of WORLD.burn) {
      if (g.hard || this.env.burned.has(g.id) || this.burns.has(g.id)) continue;
      if (Math.hypot(g.x - x, g.z - z) - g.r < r) this.igniteCover(g, 0, now, true);
    }
    for (const st of this.structs) {
      if (st.team === owner.team || st.ghostUntil > now) continue;
      const S = STRUCTS[st.kind];
      if (Math.hypot(st.x - x, st.z - z) - Math.max(S.w, S.d) / 2 < r) this.ghostStruct(st, owner, now, true);
    }
    for (const c of this.cannons) {
      if (c.team === owner.team || c.fireUntil > now) continue;
      if (Math.hypot(c.x - x, c.z - z) < r + 1.2) {
        c.fireUntil = now + GHOSTFIRE.cannon * 1000;
        c.work = null;
        this.broadcast({ t: 'fx', k: 'cfire', c: c.id, s: GHOSTFIRE.cannon, f: 1 });
      }
    }
  }
  // spherical case shot bursting in the air: its balls rain down on whoever is under it (a roof or wall shields him)
  caseBurst(b, owner, now) {
    this.broadcast({ t: 'fx', k: 'caseburst', b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z) });
    if (!owner || this.phase !== 'match') return;
    const R = AMMOBOX.radius;
    for (const v of this.players.values()) {
      if (!this.validTarget(owner, v)) continue;
      const cx = v.x - b.x, cy = v.y + 1 - b.y, cz = v.z - b.z, d = Math.hypot(cx, cy, cz);
      if (d > R + 2 || Math.hypot(cx, cz) > R) continue;
      if (d > 0.3 && raycastWorld(this.env, b.x, b.y, b.z, cx / d, cy / d, cz / d, d, owner.team) < d - 0.5) continue;
      // the balls spread as they fall: the nearer the burst, the more of them strike
      const n = Math.max(1, Math.round(AMMOBOX.balls * 0.22 * (1 - Math.hypot(cx, cz) / R) ** 1.3 + Math.random()));
      this.damage(v, owner, CASESHOT_W, false, [v.x, v.y + 1.2, v.z], AMMOBOX.damage * n * 0.5, WEAPONS[CASESHOT_W].bleed * n * 0.5);
    }
    for (const st of [...this.structs]) {
      if (st.team === owner.team || !st.done) continue;
      const d = Math.hypot(st.x - b.x, st.z - b.z);
      if (d < R) this.damageStruct(st, 120 * (1 - d / R), owner, null);
    }
  }
  // burning canister: a short, savage cone of fire from the muzzle. Light harm, but whoever it catches goes up in flames,
  // and the cover in its cone catches too.
  fireHotCanister(p, c, o, d, now) {
    const G = WEAPONS[HOTCAN_W], R = AMMOBOX.hotcan.range, cone = AMMOBOX.hotcan.cone;
    const hits = [];
    for (const v of this.players.values()) {
      if (!this.validTarget(p, v)) continue;
      const cx = v.x - o.x, cy = v.y + 1 - o.y, cz = v.z - o.z, dist = Math.hypot(cx, cy, cz);
      if (dist > R || dist < 0.2) continue;
      const cosA = (cx * d[0] + cy * d[1] + cz * d[2]) / dist;
      if (cosA < Math.cos(cone + Math.atan2(0.5, dist))) continue;
      if (raycastWorld(this.env, o.x, o.y, o.z, cx / dist, cy / dist, cz / dist, dist, p.team) < dist - 0.5) continue;
      const n = Math.max(1, Math.round(G.pellets * 0.35 * Math.max(0.2, 1 - dist / R)));
      hits.push({ target: v, n, nh: 0, b: 0 });
    }
    const hx = o.x + d[0] * R * 0.6, hz = o.z + d[2] * R * 0.6;
    this.broadcast({ t: 'fx', k: 'chot', id: p.id, c: c.id, x: r2(o.x), y: r2(o.y), z: r2(o.z), dx: r3(d[0]), dy: r3(d[1]), dz: r3(d[2]) });
    this.shotDamage(p, HOTCAN_W, hits, false, false, o, [hx, o.y, hz], now);
    for (const h of hits) if (!h.target.dead) this.ignite(h.target, p, 'major', now);
    // the cover, works and carriages in the cone catch
    for (let t = 3; t <= R; t += 4) this.scorch(o.x + d[0] * t, o.z + d[2] * t, 2.5 + t * cone * 0.6, p, now);
  }

  // ---------------------------------------------------------------- field guns (shared/cannon.js)
  switchWeapon(p, w) {
    if (w === p.weapon) return;
    // putting the fife down ends the tune
    if (p.weapon === MUSKET) { p.fifeOn = false; if (p.packOn) this.stopPack(p, Date.now()); }
    // (a floating reload carries on by itself)
    this.cancelReload(p, Date.now());
    // closing the book snuffs a lit packet; a cooking grenade is dropped at your feet
    if (p.flame) this.douse(p);
    if (p.grenade && w !== SPELLBOOK) this.loseGrenade(p, Date.now());
    if (p.mortarCook) this.loseMortar(p, Date.now());
    if (p.heat && w !== ITEM_W) this.coolHeat(p);
    p.tripodAt = 0;
    p.braced = false;
    p.weapon = w;
  }
  newCannon(d) {
    const c = { id: d.id, team: d.team, home: d, crate: d.crate, balls: d.balls, x: d.x, z: d.z, ry: d.ry, y: d.y ?? groundHeight(d.x, d.z), a: 0, e: 0.08,
      state: CSTATE.FOUL, load: SHOT_ROUND, work: null, swabBy: 0, floatUntil: 0, floating: false, vx: 0, vz: 0, col: null, fireUntil: 0,
      // an ironclad's gun (the Naval map): served from its rack (`racks`), and an empty charge may lie in the bore
      naval: !!d.naval, racks: d.racks || null, charged: false,
      // a gun fixed up on a rampart (Fort Sumter's barbette guns): it can't be floated, and depresses `dep` rad
      fixed: !!d.fixed, dep: d.dep };
    c.col = cannonCollider(c);
    this.env.addDyn([c.col]);
    return c;
  }
  // every gun back in its emplacement, fouled, its swab hung on it
  resetCannons() {
    for (const c of this.cannons) {
      Object.assign(c, { x: c.home.x, z: c.home.z, ry: c.home.ry, y: c.home.y ?? groundHeight(c.home.x, c.home.z), a: 0, e: 0.08, state: CSTATE.FOUL, load: SHOT_ROUND, work: null,
        swabBy: 0, floatUntil: 0, floating: false, vx: 0, vz: 0, fireUntil: 0, charged: false });
      cannonCollider(c, c.col);
    }
    this.shots = [];
    this.parkCannons();
  }
  cannonById(id) {
    const n = num(id) | 0;
    return this.cannons.find((c) => c.id === n) || null;
  }
  // the swab goes back on its gun, the ball back in the crate
  dropKit(p) {
    if (!this.cannons) return;
    if (p.carrySwab) {
      const c = this.cannons.find((q) => q.id === p.carrySwab);
      if (c && c.swabBy === p.id) c.swabBy = 0;
    }
    p.carrySwab = 0;
    p.carryShot = 0;
    if (p.weapon === SWAB_W || p.weapon === SHOT_W) p.weapon = SABRE;
  }
  // the swab in hand: 0 none, 1 a common one, 2 an artilleryman's own (faster)
  swabIn(p) {
    if (p.weapon === MUSKET && kitOf(p.cls).slot1 === 'swab') return 2;
    return p.weapon === SWAB_W && p.carrySwab ? 1 : 0;
  }
  // take the swab hung on a gun, a round shot from the pile of balls beside it, or canister from its crate (into your hands)
  takeKit(p, c, what) {
    if (!c || c.parked || !this.canFight(p) || !this.canAttack(p)) return false;
    if (what === 'swab') {
      if (p.carrySwab || c.swabBy || kitOf(p.cls).slot1 === 'swab') return false;
      if (Math.hypot(p.x - c.x, p.z - c.z) > CANNON.takeReach + 1.2 || Math.abs(p.y - c.y) > 2.5) return false;
      c.swabBy = p.id;
      p.carrySwab = c.id;
      this.switchWeapon(p, SWAB_W);
    } else if (NAVAL_SHOT[what]) {
      // an ironclad's rack: an empty charge, chain shot, bar shot or grapeshot
      if (p.carryShot || !c.naval || !c.racks) return false;
      const at = c.racks[what];
      if (Math.hypot(p.x - at.x, p.z - at.z) > CANNON.crateReach + 1.2 || Math.abs(p.y - c.y) > 2.5) return false;
      p.carryShot = NAVAL_SHOT[what];
      this.switchWeapon(p, SHOT_W);
    } else {
      // (an ironclad's gun has no pile of round shot nor crate of canister: only its rack)
      if (p.carryShot || c.naval) return false;
      const at = what === 'canister' ? c.crate : c.balls;
      // (and at its height: Fort Sumter's barbette guns stand up on the rampart, over the casemates)
      if (Math.hypot(p.x - at.x, p.z - at.z) > CANNON.crateReach + 1.2 || Math.abs(p.y - c.y) > 2.5) return false;
      p.carryShot = what === 'canister' ? SHOT_CANISTER : SHOT_ROUND;
      this.switchWeapon(p, SHOT_W);
    }
    this.broadcast({ t: 'fx', k: 'ctake', id: p.id, c: c.id, w: what === 'swab' ? 1 : what === 'canister' ? 3 : NAVAL_SHOT[what] ? 4 + NAVAL_SHOT[what] : 2 }, p.bot ? null : p);
    return true;
  }
  // at the muzzle: load the round shot (or canister) you carry, or set to with the swab (cleaning the bore, or ramming the shot)
  workCannon(p, c) {
    if (!c || !this.canFight(p) || !this.canAttack(p) || c.work || this.cannonAlight(c)) return false;
    const ws = workSpot(c);
    if (Math.hypot(p.x - ws.x, p.z - ws.z) > CANNON.workReach + 0.9 || Math.abs(p.y - c.y) > 2.5) return false;
    if (p.weapon === SHOT_W && p.carryShot) {
      if (c.state !== CSTATE.CLEAN) return false;
      const k = p.carryShot;
      // the ship's rounds: chain and bar shot go down on an empty charge; grapeshot (or any round with its own
      // powder) can't go down on one; a wet soldier's charge won't take
      if (needsCharge(k) && !c.charged) { if (!p.bot) this.send(p, { t: 'cfail', why: `The ${k === SHOT_CHAIN ? 'chain' : 'bar'} shot has no powder of its own: load an empty charge first.` }); return false; }
      if (c.charged && !needsCharge(k)) { if (!p.bot) this.send(p, { t: 'cfail', why: 'There is a charge in the bore already: load chain or bar shot on it, or ram it home as a blank.' }); return false; }
      if ((k === SHOT_CHARGE || k === SHOT_GRAPE) && this.soggy(p)) { if (!p.bot) this.send(p, { t: 'cfail', why: 'You are soaked: the powder would be ruined. Dry off first.' }); return false; }
      if (k === SHOT_CHARGE) {
        // the charge goes down first; the gun is still clean, waiting for its ball (or for the rammer, as a blank)
        c.charged = true;
        p.carryShot = 0;
        this.switchWeapon(p, p.carrySwab ? SWAB_W : kitOf(p.cls).slot1 === 'swab' ? MUSKET : SABRE);
        this.broadcast({ t: 'fx', k: 'cload', id: p.id, c: c.id, w: k });
        return true;
      }
      c.state = CSTATE.LOADED;
      c.load = k;
      c.charged = false;
      p.carryShot = 0;
      this.switchWeapon(p, p.carrySwab ? SWAB_W : kitOf(p.cls).slot1 === 'swab' ? MUSKET : SABRE);
      this.broadcast({ t: 'fx', k: 'cload', id: p.id, c: c.id, w: c.load });
      return true;
    }
    const sw = this.swabIn(p);
    // (an empty charge alone in the bore can be rammed home and fired as a blank)
    const blank = c.state === CSTATE.CLEAN && c.charged;
    if (!sw || (c.state !== CSTATE.FOUL && c.state !== CSTATE.LOADED && !blank)) return false;
    c.work = { by: p.id, kind: c.state === CSTATE.FOUL ? 'clean' : 'ram', prog: 0 };
    this.broadcast({ t: 'fx', k: 'cwork', id: p.id, c: c.id, w: c.work.kind === 'clean' ? 1 : 2 }, p.bot ? null : p);
    return true;
  }
  // a gun burning with ghostly fire can't be served or fired
  cannonAlight(c, now = Date.now()) {
    return c.fireUntil > now;
  }
  // is p at the trail of gun c, where the gunner stands? (generous: the carriage may be turning)
  mans(p, c) {
    if (!this.canFight(p)) return false;
    const b = breechPos(c);
    return Math.hypot(p.x - b.x, p.z - b.z) < CANNON.manReach + 1.6 && Math.abs(p.y - c.y) < 2.5;
  }
  // the gunner lays the gun: the barrel turns on the carriage and elevates; a floating gun's whole carriage turns
  aimCannon(p, c, m) {
    if (!c || !m || !this.mans(p, c)) return false;
    c.e = clampElev(num(m.e, c.e), c);
    if (c.floating && m.ry != null) {
      const ry = num(m.ry, c.ry);
      if (Math.abs(ry - c.ry) > 1e-4 && !cannonBlocked(this.env, c, c.x, c.z, ry)) c.ry = Math.atan2(Math.sin(ry), Math.cos(ry));
      c.a = 0;
    } else c.a = clampAim(num(m.a, c.a));
    return true;
  }
  fireCannon(p, c, m, now) {
    if (!c || !this.mans(p, c) || !this.canAttack(p) || c.state !== CSTATE.READY || this.cannonAlight(c)) return false;
    this.aimCannon(p, c, m);
    c.state = CSTATE.FOUL;
    c.work = null;
    const o = muzzlePos(c), d = barrelDir(c), S = CANNON.speed;
    const load = c.load;
    c.load = SHOT_ROUND;
    c.charged = false;
    if (load === SHOT_GRAPE) { this.fireCanister(p, c, o, d, now, GRAPE_W, GRAPE); return true; }
    if (load === SHOT_CHARGE) { this.fireBlank(p, c, o, d, now); return true; }
    if (SHIP_SHOT[load]) {
      // chain or bar shot: off the line it was laid on a little (more for chain), whirling end over end
      const ss = SHIP_SHOT[load], wb = ss.wobble;
      const dx = d[0] + (Math.random() - 0.5) * 2 * wb, dy = d[1] + (Math.random() - 0.5) * wb, dz = d[2] + (Math.random() - 0.5) * 2 * wb, L = Math.hypot(dx, dy, dz);
      const b = { id: this.nextShot++, owner: p.id, cid: c.id, k: load, x: r2(o.x), y: r2(o.y), z: r2(o.z), vx: r2(dx / L * ss.speed), vy: r2(dy / L * ss.speed), vz: r2(dz / L * ss.speed),
        born: now, bounces: 0, roll: false, rest: false, hit: new Set(), shit: new Set(), hot: false, cs: false, scorchAt: 0, sx: o.x, sz: o.z };
      this.shots.push(b);
      this.broadcast({ t: 'fx', k: 'cshot', id: p.id, c: c.id, b: b.id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, a: r3(c.a), e: r3(c.e), ry: r3(c.ry), sk: load });
      return true;
    }
    if (isCanLoad(load)) {
      if (load === SHOT_HOTCAN) this.fireHotCanister(p, c, o, d, now);
      else this.fireCanister(p, c, o, d, now);
      if (c.floating) { c.vx -= d[0] * 4.5; c.vz -= d[2] * 4.5; }
      return true;
    }
    // red-hot shot sets the field alight along its way; case shot bursts in the air over the enemy
    const b = { id: this.nextShot++, owner: p.id, cid: c.id, x: r2(o.x), y: r2(o.y), z: r2(o.z), vx: r2(d[0] * S), vy: r2(d[1] * S), vz: r2(d[2] * S),
      born: now, bounces: 0, roll: false, rest: false, hit: new Set(), shit: new Set(), hot: load === SHOT_HOT, cs: load === SHOT_CASE, scorchAt: 0, sx: o.x, sz: o.z };
    this.shots.push(b);
    this.broadcast({ t: 'fx', k: 'cshot', id: p.id, c: c.id, b: b.id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, a: r3(c.a), e: r3(c.e), ry: r3(c.ry),
      hot: b.hot ? 1 : undefined, cs: b.cs ? 1 : undefined });
    // the recoil kicks a floating gun back across the ground
    if (c.floating) { c.vx -= d[0] * 4.5; c.vz -= d[2] * 4.5; }
    return true;
  }
  // Canister: the can bursts at the muzzle and its balls fly out in a cone, at once, stopped by the first soldier,
  // wall or bank of earth in their way. They hurt soldiers only (not the enemy's works).
  // (grapeshot from an ironclad's gun bursts the same way: w = GRAPE_W, with GRAPE's tighter, longer cone)
  fireCanister(p, c, o, d, now, w = CANISTER_W, CN = CANISTER) {
    const G = WEAPONS[w], R = CN.range;
    // two directions square to the barrel, to spread the cone
    let ux = -d[2], uz = d[0];
    const uL = Math.hypot(ux, uz) || 1;
    ux /= uL; uz /= uL;
    const wx = d[1] * uz, wy = d[2] * ux - d[0] * uz, wz = -d[1] * ux;
    const near = [];
    for (const v of this.players.values()) {
      if (this.validTarget(p, v) && Math.hypot(v.x - o.x, v.z - o.z) < R + 2) near.push(v);
    }
    const byTarget = new Map(), ends = [];
    for (let i = 0; i < G.pellets; i++) {
      const r = CN.spread * Math.sqrt(Math.random()), ang = Math.random() * Math.PI * 2;
      const cr = r * Math.cos(ang), sr = r * Math.sin(ang);
      let dx = d[0] + ux * cr + wx * sr, dy = d[1] + wy * sr, dz = d[2] + uz * cr + wz * sr;
      const L = Math.hypot(dx, dy, dz);
      dx /= L; dy /= L; dz /= L;
      let tEnd = raycastWorld(this.env, o.x, o.y, o.z, dx, dy, dz, R, p.team);
      // the earth: march along the ball's path until it goes under
      for (let t = 0.5; t < tEnd; t += 0.75) {
        if (o.y + dy * t < floorHeight(o.x + dx * t, o.z + dz * t)) { tEnd = t; break; }
      }
      let best = null;
      for (const v of near) {
        const h = rayCharacter(o.x, o.y, o.z, dx, dy, dz, v.x, v.y, v.z, tEnd, this.pose(v));
        if (h && (!best || h.t < best.t)) best = { v, t: h.t, head: h.head };
      }
      if (best) {
        tEnd = best.t;
        let h = byTarget.get(best.v);
        if (!h) byTarget.set(best.v, (h = { target: best.v, n: 0, nh: 0, b: 0 }));
        h.n++;
        if (best.head) h.nh++;
      }
      // where each ball stopped (and whether it struck a soldier), for the clients to draw
      ends.push([r2(o.x + dx * tEnd), r2(o.y + dy * tEnd), r2(o.z + dz * tEnd), best ? 1 : 0]);
    }
    this.broadcast({ t: 'fx', k: 'ccan', id: p.id, c: c.id, x: r2(o.x), y: r2(o.y), z: r2(o.z), a: r3(c.a), e: r3(c.e), ry: r3(c.ry), pts: ends, gr: w === GRAPE_W ? 1 : undefined });
    const first = ends.find((q) => q[3]) || ends[0];
    this.shotDamage(p, w, [...byTarget.values()], false, false, o, [first[0], first[1], first[2]], now);
  }
  // An empty charge fired alone: no ball, but the blast of flame and burning wad maims whoever stands before the
  // muzzle (a wall between shields him)
  fireBlank(p, c, o, d, now) {
    this.broadcast({ t: 'fx', k: 'cblank', id: p.id, c: c.id, x: r2(o.x), y: r2(o.y), z: r2(o.z), a: r3(c.a), e: r3(c.e), ry: r3(c.ry) });
    for (const v of this.players.values()) {
      if (!this.validTarget(p, v)) continue;
      const dx = v.x - o.x, dy = v.y + 1.1 - o.y, dz = v.z - o.z, L = Math.hypot(dx, dy, dz);
      if (L > BLANK.reach || L < 1e-3) continue;
      if ((dx * d[0] + dy * d[1] + dz * d[2]) / L < Math.cos(BLANK.cone)) continue;
      if (raycastWorld(this.env, o.x, o.y, o.z, dx / L, dy / L, dz / L, L, p.team) < L - 0.4) continue;
      this.damage(v, p, BLANK_W, false, [v.x, v.y + 1.1, v.z], WEAPONS[BLANK_W].damage * (1 - 0.6 * L / BLANK.reach), 0);
    }
  }
  // Float + Ignis: the gun the caster aimed at (tg), else the nearest within reach
  cannonToLift(p, tg) {
    let best = null, bd = CANNON.floatReach;
    for (const c of this.cannons) {
      // an ironclad's gun is lashed to her deck: no spell lifts it
      if (c.naval || c.fixed) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z) - (c.id === tg ? 2.5 : 0);
      if (d < bd && Math.abs(c.y - p.y) < 6) { bd = d; best = c; }
    }
    return best;
  }
  // may this soldier hold this gun with the mouse? (it must be floating, and near him on the field)
  canDrag(p, c) {
    return !!c && c.floating && this.canFight(p) && !p.burn && Math.hypot(c.x - p.x, c.z - p.z) < CANNON.dragReach + 2.5 && Math.abs(c.y - p.y) < 4;
  }
  // m: {x, z} the point held, or {off: 1} to let go
  dragCannon(p, c, m, now) {
    if (!c) return;
    if (m.off) {
      if (c.drag && c.drag.by === p.id) c.drag = null;
      return;
    }
    if (!this.canDrag(p, c)) { if (c.drag && c.drag.by === p.id) c.drag = null; return; }
    // one soldier at a time holds it (a fresh hold takes it from a stale one)
    if (c.drag && c.drag.by !== p.id && now - c.drag.at < CANNON.dragStale) return;
    let x = num(m.x, c.x), z = num(m.z, c.z);
    // he can only hold it so far from himself
    const hx = x - p.x, hz = z - p.z, hd = Math.hypot(hx, hz), max = CANNON.dragHold[1] + 0.5;
    if (hd > max) { x = p.x + (hx / hd) * max; z = p.z + (hz / hd) * max; }
    c.drag = { by: p.id, x, z, at: now };
  }
  liftCannon(c, p, now) {
    c.floatUntil = now + CANNON.floatSecs * 1000;
    c.floating = true;
    this.broadcast({ t: 'fx', k: 'cfloat', id: p.id, c: c.id });
  }
  stepCannons(now) {
    // the swab and the ball can't leave the field (they go back to the gun)
    for (const p of this.players.values()) if ((p.carrySwab || p.carryShot) && (p.dead || !this.canFight(p))) this.dropKit(p);
    for (const c of this.cannons) {
      if (c.work) {
        // a soldier at the muzzle with the swab: the work goes on while he stays at it
        const w = this.players.get(c.work.by), ws = workSpot(c), sw = w ? this.swabIn(w) : 0;
        if (!w || !sw || !this.canFight(w) || w.burn || this.cannonAlight(c, now) || Math.hypot(w.x - ws.x, w.z - ws.z) > CANNON.workReach + 1.3) c.work = null;
        else {
          const dur = c.work.kind === 'clean' ? CANNON.clean : CANNON.ram;
          c.work.prog += (DT / dur) * (sw === 2 ? CANNON.fancy : 1) * (w.inspired ? FIFE.build : 1);
          if (c.work.prog >= 1) {
            // rammed: the round (or the empty charge alone, a blank) is home
            if (c.work.kind === 'ram' && c.state === CSTATE.CLEAN && c.charged) { c.load = SHOT_CHARGE; c.charged = false; }
            c.state = c.work.kind === 'clean' ? CSTATE.CLEAN : CSTATE.READY;
            this.broadcast({ t: 'fx', k: 'cdone', id: w.id, c: c.id, w: c.work.kind === 'clean' ? 1 : 2 });
            c.work = null;
          }
        }
      }
      if (c.swabBy) {
        const h = this.players.get(c.swabBy);
        if (!h || h.carrySwab !== c.id) c.swabBy = 0;
      }
      const fl = now < c.floatUntil;
      if (c.floating && !fl) {
        c.vx = c.vz = 0;
        c.drag = null;
        this.broadcast({ t: 'fx', k: 'cland', c: c.id, x: r2(c.x), y: r2(c.y), z: r2(c.z) });
      }
      c.floating = fl;
      if (fl) this.floatCannon(c, now);
      c.y = c.naval || c.fixed ? c.home.y : groundHeight(c.x, c.z) + (c.floating ? CANNON.hover : 0);
      cannonCollider(c, c.col);
    }
  }
  // A floating gun gives way to anyone leaning on it: each soldier overlapping its footprint shoves it out of the
  // way, and it glides on a little after, until it runs into something solid.
  // A drag (a soldier holding it with the mouse) pulls it toward the point he holds.
  floatCannon(c, now = Date.now()) {
    const cos = Math.cos(c.ry), sin = Math.sin(c.ry);
    const ex = CANNON.hx + PLAYER.R, ez = CANNON.hz + PLAYER.R;
    let dx = 0, dz = 0;
    const dr = c.drag && now - c.drag.at < CANNON.dragStale ? c.drag : null;
    const dragger = dr ? this.players.get(dr.by) : null;
    if (c.drag && (!dragger || !this.canDrag(dragger, c))) c.drag = null;
    if (c.drag && dragger) {
      // pulled along toward the point held, gliding on when let go
      let wx = (dr.x - c.x) * CANNON.dragPull, wz = (dr.z - c.z) * CANNON.dragPull;
      const ws = Math.hypot(wx, wz);
      if (ws > CANNON.dragSpeed) { wx *= CANNON.dragSpeed / ws; wz *= CANNON.dragSpeed / ws; }
      const k = 1 - Math.exp(-10 * DT);
      c.vx += (wx - c.vx) * k;
      c.vz += (wz - c.vz) * k;
    }
    for (const v of this.players.values()) {
      if (v.dead || regionOf(v.x) !== 'field' || Math.abs(v.y - c.y) > 1.6) continue;
      if (c.drag && v === dragger) continue;
      // standing on top of it: riding it, not shoving it
      if (v.y > c.y + CANNON_TOP - 0.3) continue;
      const rx = v.x - c.x, rz = v.z - c.z;
      if (rx * rx + rz * rz > 9) continue;
      const lx = cos * rx - sin * rz, lz = sin * rx + cos * rz;
      const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      let mlx = 0, mlz = 0;
      if (px < pz) mlx = -(Math.sign(lx) || 1) * px;
      else mlz = -(Math.sign(lz) || 1) * pz;
      dx += cos * mlx + sin * mlz;
      dz += -sin * mlx + cos * mlz;
    }
    const L = Math.hypot(dx, dz);
    if (L > 0.4) { dx *= 0.4 / L; dz *= 0.4 / L; }
    if (c.drag) { /* the drag set the pace */ } else if (L > 1e-4) {
      c.vx = c.vx * 0.4 + (dx / DT) * 0.6;
      c.vz = c.vz * 0.4 + (dz / DT) * 0.6;
    } else {
      const k = Math.exp(-1.6 * DT);
      c.vx *= k; c.vz *= k;
    }
    const sp = Math.hypot(c.vx, c.vz);
    if (sp > 8) { c.vx *= 8 / sp; c.vz *= 8 / sp; }
    if (sp < 0.03) { c.vx = c.vz = 0; return; }
    const nx = c.x + c.vx * DT, nz = c.z + c.vz * DT;
    if (!cannonBlocked(this.env, c, nx, nz, c.ry)) { c.x = nx; c.z = nz; return; }
    // slide along whatever it ran into
    if (!cannonBlocked(this.env, c, nx, c.z, c.ry)) { c.x = nx; c.vz = 0; }
    else if (!cannonBlocked(this.env, c, c.x, nz, c.ry)) { c.z = nz; c.vx = 0; }
    else c.vx = c.vz = 0;
  }
  // round shot in flight: through everything but the earth, killing whatever it passes
  stepShots(now) {
    if (!this.shots.length) return;
    this.shots = this.shots.filter((b) => {
      const owner = this.players.get(b.owner);
      for (let s = 0; s < 3; s++) {
        const x0 = b.x, y0 = b.y, z0 = b.z;
        const ev = stepRoundShot(b, SHOT_STEP);
        // case shot: its fuse bursts it in the air on the way down, over the enemy's heads (or as it strikes the earth)
        if (b.cs) {
          let burst = ev === 'bounce' || ev === 'rest' || b.rest;
          if (!burst && b.vy < 0 && b.y - groundHeight(b.x, b.z) < AMMOBOX.burstH) burst = true;
          if (!burst && owner && now - b.born > 400) {
            for (const v of this.players.values()) {
              if (this.validTarget(owner, v) && Math.hypot(v.x - b.x, v.z - b.z) < AMMOBOX.near && b.y > v.y + 1) { burst = true; break; }
            }
          }
          if (burst) { this.caseBurst(b, owner, now); return false; }
          if (now - b.born > CANNON.life * 1000) { this.caseBurst(b, owner, now); return false; }
          continue;
        }
        // an ironclad's armour: the shot rings off it and falls into the sea
        const iron = this.ironHit(x0, y0, z0, b.x, b.y, b.z);
        if (iron) {
          b.x = iron[0]; b.y = iron[1]; b.z = iron[2];
          if (owner && Math.hypot(b.vx, b.vy, b.vz) > CANNON.killSpeed) this.shotSweep(b, owner, x0, y0, z0);
          this.broadcast({ t: 'fx', k: 'cshotEnd', b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), iron: 1 });
          return false;
        }
        if (owner && Math.hypot(b.vx, b.vy, b.vz) > CANNON.killSpeed) this.shotSweep(b, owner, x0, y0, z0);
        // red-hot shot: everything wooden near its path catches (sampled every few metres, low enough to touch it)
        if (b.hot && owner && this.phase === 'match' && Math.hypot(b.x - b.sx, b.z - b.sz) > 3) {
          b.sx = b.x; b.sz = b.z;
          if (b.y - groundHeight(b.x, b.z) < 6) this.scorch(b.x, b.z, AMMOBOX.burnR, owner, now);
        }
        if (b.rest || now - b.born > CANNON.life * 1000) {
          if (b.hot && owner && this.phase === 'match' && !b.splash) this.scorch(b.x, b.z, AMMOBOX.burnR + 2, owner, now);
          this.broadcast({ t: 'fx', k: 'cshotEnd', b: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), sp: b.splash ? 1 : undefined });
          return false;
        }
      }
      return true;
    });
  }
  shotSweep(b, owner, x0, y0, z0) {
    // chain and bar shot whirl: a wider swath, their own damage, and heavier blows to timber
    const ss = b.k ? SHIP_SHOT[b.k] : null, hitR = ss ? ss.hitR : CANNON.hitR, sw = b.k === SHOT_CHAIN ? CHAIN_W : b.k === SHOT_BAR ? BAR_W : 0;
    const sx = b.x - x0, sy = b.y - y0, sz = b.z - z0, L2 = sx * sx + sz * sz;
    const along = (x, z) => (L2 > 1e-9 ? clamp(((x - x0) * sx + (z - z0) * sz) / L2, 0, 1) : 0);
    for (const v of this.players.values()) {
      if (b.hit.has(v.id) || !this.validTarget(owner, v)) continue;
      if (Math.abs(v.x - b.x) > 6 || Math.abs(v.z - b.z) > 6) continue;
      const t = along(v.x, v.z), px = x0 + sx * t, py = y0 + sy * t, pz = z0 + sz * t;
      if (Math.hypot(v.x - px, v.z - pz) > hitR) continue;
      const pose = this.pose(v), top = v.y + (pose === 3 ? 2.85 : pose === 2 ? 0.8 : pose === 1 ? 1.4 : 1.95);
      if (py < v.y - 0.2 - (ss ? 0.5 : 0) || py > top + (ss ? 0.5 : 0)) continue;
      b.hit.add(v.id);
      if (sw) { this.damage(v, owner, sw, false, [px, py, pz], WEAPONS[sw].damage, WEAPONS[sw].bleed); continue; }
      this.damage(v, owner, b.hot ? HOTSHOT_W : CANNON_W, false, [px, py, pz], b.hot ? WEAPONS[HOTSHOT_W].damage : CANNON.damage, 0);
      if (b.hot && !v.dead) this.ignite(v, owner, 'major', Date.now());
    }
    for (const st of [...this.structs]) {
      if (b.shit.has(st.id) || !st.done || st.team === owner.team || st.kind === 'caltrops') continue;
      const S = STRUCTS[st.kind];
      if (Math.abs(st.x - b.x) > 8 || Math.abs(st.z - b.z) > 8) continue;
      const t = along(st.x, st.z), px = x0 + sx * t, py = y0 + sy * t, pz = z0 + sz * t;
      if (Math.hypot(st.x - px, st.z - pz) > Math.max(S.w, S.d) / 2 + 0.2 || py > st.y + S.h + 0.3) continue;
      b.shit.add(st.id);
      this.damageStruct(st, ss ? ss.struct : b.hot ? AMMOBOX.struct : CANNON.structDamage, owner, [px, py, pz]);
    }
    // the field itself: walls, houses, trees, boulders... whatever it passes through is battered, and smashed
    if (this.phase !== 'match' || regionOf(b.x) !== 'field') return;
    const L = Math.hypot(sx, sy, sz);
    if (L < 1e-6) return;
    const n = this.env.gather((x0 + b.x) / 2, (z0 + b.z) / 2, L / 2 + 1);
    for (let i = 0; i < n; i++) {
      const c = this.env._cols[i];
      if (!c.bg || (b.ghit && b.ghit.has(c.bg)) || this.env.burned.has(c.bg) || !BURN.has(c.bg)) continue;
      const t = rayBox(x0, y0, z0, sx / L, sy / L, sz / L, c, c.x + this.env._ox[i], c.z + this.env._oz[i]);
      if (t < 0 || t > L) continue;
      (b.ghit || (b.ghit = new Set())).add(c.bg);
      // (chain and bar shot strike timber several times as hard as a round shot)
      for (let k = 0, n = ss ? ss.blows : 1; k < n && !this.env.burned.has(c.bg); k++) this.batterCover(BURN.get(c.bg), x0 + (sx / L) * t, y0 + (sy / L) * t, z0 + (sz / L) * t, Date.now());
    }
  }
  // a round shot through a piece of the field's cover: it takes `hp` blows to bring it down (a house a few, a fence one)
  batterCover(g, x, y, z, now) {
    const n = (this.coverHits.get(g.id) || 0) + 1;
    if (n < (g.hp || 1)) {
      this.coverHits.set(g.id, n);
      this.broadcast({ t: 'fx', k: 'ghit', g: g.id, x: r2(x), y: r2(y), z: r2(z) });
      return;
    }
    this.coverGone(g);
    this.broadcast({ t: 'fx', k: 'gsmash', g: g.id, x: r2(x), y: r2(y), z: r2(z) });
    this.settleBuilding(g, now);
  }
  cannonSnap(now) {
    return this.cannons.map((c) => [c.id, r2(c.x), r2(c.y), r2(c.z), r3(c.ry), r3(c.a), r3(c.e), c.state, c.work ? c.work.by : 0,
      c.work ? Math.min(100, Math.round(c.work.prog * 100)) : 0, c.swabBy, c.floating ? Math.round((c.floatUntil - now) / 100) / 10 : 0,
      c.state >= CSTATE.LOADED && isCanLoad(c.load) ? 1 : 0, c.fireUntil > now ? Math.round((c.fireUntil - now) / 100) / 10 : 0, c.state >= CSTATE.LOADED ? c.load : 0, c.charged ? 1 : 0]);
  }

  // ---------------------------------------------------------------- fire
  ignite(v, a, kind, now) {
    if (!v || v.dead || (v.burn && v.burn.kind === 'major')) return;
    // siege armour: the fire gets in under the plates, and a little fire becomes a blaze
    if (kind === 'minor' && this.itemId(v) === SIEGE_I) kind = 'major';
    // so does a Juggernaut's plate
    if (kind === 'minor' && plated(v.cls)) kind = 'major';
    // a cooking grenade is dropped as the flames take you (an unlit one only if you go down)
    if (v.grenade && (v.grenade.cookAt || kind === 'major')) this.loseGrenade(v, now);
    if (kind === 'major') {
      // down on your back: the gun and the book are dropped, and only a comrade can help
      this.cancelReload(v, now);
      if (v.flame) this.douse(v);
      v.burn = { kind, by: a ? a.id : 0, until: 0, stampBy: 0, stampDone: 0 };
    } else {
      if (v.burn) { v.burn.until = now + FIRE.wipe * 1000; return; }
      v.burn = { kind, by: a ? a.id : 0, until: now + FIRE.wipe * 1000, stampBy: 0, stampDone: 0 };
    }
    if (a && a.team !== v.team) v.lastHitBy = a.id;
    if (v.bot && a) v.ai.hurtBy = a.id;
    this.broadcast({ t: 'fx', k: 'burn', id: v.id, b: kind === 'major' ? 2 : 1, x: r2(v.x), y: r2(v.y), z: r2(v.z) });
  }
  extinguish(v, by) {
    v.burn = null;
    v.trapT = 0;
    this.broadcast({ t: 'fx', k: 'burnEnd', id: v.id, by: by ? by.id : 0 });
  }
  // a comrade stamping out the flames on someone burning on the ground
  startStamp(p, v, now) {
    if (!v || v === p || p.dead || p.burn || v.dead || v.team !== p.team || !v.burn || v.burn.kind !== 'major') return false;
    if (Math.hypot(v.x - p.x, v.z - p.z) > FIRE.reach + 0.6 || Math.abs(v.y - p.y) > 1.5) return false;
    if (v.burn.stampBy && v.burn.stampBy !== p.id && this.players.has(v.burn.stampBy)) return false;
    if (v.burn.stampBy === p.id) return true;
    v.burn.stampBy = p.id;
    // the advanced spell technique: a Warlock stamps it out quicker
    v.burn.stampDone = now + (FIRE.stamp * 1000) / (this.tome(p) ? TOME.help : 1) - (p.bot ? 0 : 150);
    this.broadcast({ t: 'fx', k: 'stamp', id: p.id, v: v.id });
    return true;
  }
  stepFire(p, now) {
    const b = p.burn;
    if (b.kind === 'minor') {
      this.drainHp(p, (FIRE.wipeDmg / FIRE.wipe) * DT * (plated(p.cls) ? PLATE.fire : 1));
      if (now >= b.until) this.extinguish(p, null);
    } else {
      this.drainHp(p, FIRE.rate * DT * (plated(p.cls) ? PLATE.fire : 1));
      if (b.stampBy) {
        const s = this.players.get(b.stampBy);
        if (!s || s.dead || s.burn || Math.hypot(s.x - p.x, s.z - p.z) > FIRE.reach + 1.2) {
          b.stampBy = 0;
          this.broadcast({ t: 'fx', k: 'stampStop', id: s ? s.id : 0, v: p.id });
        } else if (now >= b.stampDone) {
          this.extinguish(p, s);
          return;
        }
      }
    }
    if (p.hp <= 0.001) this.kill(p, this.players.get(b.by) || this.players.get(p.lastHitBy), FLAMES, false);
  }

  // bt: seconds the wound bleeds over (the weapon's own bleedTime, unless given); strong: a blow that both lengthens
  // and quickens the bleeding (the weapon's own `strong`, unless given)
  damage(v, a, w, head, at, amt, bleed, bt, strong) {
    const W = WEAPONS[w];
    if (amt == null) amt = W.damage * (head ? W.headMult : 1);
    if (bleed == null) bleed = W.bleed;
    const now = Date.now();
    // frozen in a Time Stop: nothing can touch him
    if (this.frozen(v, now)) return;
    // the Juggernaut: the enemy's spells can't touch him, his shield turns a ball from the front, and his plate turns
    // everything but fire
    if (a !== v && a.team !== v.team && noMagic(v.cls) && MAGIC_WEAPONS.has(w)) { this.broadcast({ t: 'fx', k: 'immune', id: v.id }); return; }
    if (a !== v && isBullet(w) && this.shieldBlocks(v, a.x, a.z)) { this.shieldFx(v, at); return; }
    // the mace: armour (plate, siege armour) lets most of its blow through, and enough blows shatter it for good
    const armoured = plated(v.cls) || this.itemId(v) === SIEGE_I;
    const maced = w === MACE && a !== v && a.team !== v.team && armoured && !v.armorBroken;
    if (plated(v.cls) && a !== v && (!v.armorBroken || FIRE_WEAPONS.has(w))) {
      const k = FIRE_WEAPONS.has(w) ? PLATE.fire : maced ? SHATTER.through : PLATE.damage;
      amt *= k;
      bleed *= FIRE_WEAPONS.has(w) ? 1 : k;
    }
    // Anger and a tonic both harden you against harm (not against your own grenade); so do Charge and Stand Firm
    if (a !== v) {
      const k = (v.rageUntil > now ? RAGE.armor : 1) * (v.tonicUntil > now ? TONIC.armor : 1)
        * (v.buffUntil > now ? CHARGE.armor : 1) * (v.standUntil > now ? CHARGE.stand.armor : 1);
      amt *= k;
      bleed *= k;
    }
    // a French horn within earshot, and a bugle's call, put weight behind every blow
    if (a !== v && a.team !== v.team) {
      const k = (a.horned ? HORN.damage : 1) * (a.bugleUntil > now ? BUGLE.damage : 1);
      amt *= k;
      bleed *= k;
    }
    // the Other slot: siege armour turns balls and (far better) blades; marked through a spyglass, every blow tells
    if (a !== v) {
      const k = (this.itemId(v) === SIEGE_I && !v.armorBroken ? (maced ? SHATTER.through : isBullet(w) ? SIEGE.shot : isBladeW(w) ? SIEGE.melee : 1) : 1)
        * (CLASSES[v.cls] && CLASSES[v.cls].cuirass ? (isBullet(w) ? CUIRASS.shot : isBladeW(w) ? CUIRASS.melee : 1) : 1)
        * (v.markUntil > now && a.team !== v.team ? SPYGLASS.damage : 1);
      amt *= k;
      bleed *= k;
    }
    // a blow that bleeds does only part of its harm at once: the rest goes into the wound (see BLEED)
    if (bleed > 0 && amt > 0) {
      const moved = amt * BLEED.shift;
      amt -= moved;
      bleed += moved;
    }
    amt = Math.round(amt * 10) / 10;
    // a standard carried: every blow its bearer takes tears the flag (and weakens it)
    if (this.itemId(v) === STANDARD_I && amt > 0) v.flagHp = Math.max(0, v.flagHp - amt);
    // Numb (whiskey): nothing is felt now; it is all stored up for when it wears off
    const numb = v.numbUntil > now;
    if (numb) v.numbDebt += amt + Math.max(0, bleed);
    else {
      v.hp -= amt;
      if (bleed > 0) this.addBleed(v, bleed, bt || W.bleedTime, strong ?? !!W.strong, a.id);
    }
    v.lastHitBy = a.id;
    // a musician carrying the bugle charges it with the harm he does
    if (a.team !== v.team && a.cls === 5 && this.kit(a).inst === BUGLE_W) a.charge = Math.min(BUGLE.max, a.charge + amt);
    const at3 = at || [v.x, v.y + 1.1, v.z];
    this.broadcast({ t: 'fx', k: 'blood', id: v.id, x: r2(at3[0]), y: r2(at3[1]), z: r2(at3[2]), h: head ? 1 : 0, w });
    this.send(v, { t: 'hurt', amt: numb ? 0 : amt, numb: numb ? 1 : undefined, from: a.id, ax: r2(a.x), az: r2(a.z), h: head ? 1 : 0, w });
    if (v.bot) { v.ai.hurtBy = a.id; v.ai.hurtAt = Date.now(); }
    const kill = v.hp <= 0;
    if (a !== v) this.send(a, { t: 'hitm', h: head ? 1 : 0, k: kill ? 1 : 0, amt });
    if (maced && ++v.maceHits >= SHATTER.blows) this.shatterArmor(v, a, at3);
    if (kill) this.kill(v, a, w, head);
  }
  // enough mace blows: the victim's plate (or siege armour) cracks and falls away, and turns nothing more this life
  shatterArmor(v, a, at) {
    v.armorBroken = true;
    this.broadcast({ t: 'fx', k: 'shatter', id: v.id, by: a.id, x: r2(at[0]), y: r2(at[1]), z: r2(at[2]) });
  }

  kill(v, a, w, head) {
    const now = Date.now();
    v.dead = true;
    v.hp = 0;
    v.bleeds = [];
    v.deaths++;
    v.respawnAt = now + RESPAWN_SECONDS * 1000;
    v.ammo = 0;
    v.reloadDone = 0;
    v.buffUntil = 0;
    v.slowUntil = v.stunUntil = 0;
    v.flame = null;
    v.burn = null;
    v.hotRounds = 0;
    v.reloadHot = v.reloadTempo = false;
    v.pack = v.packFrom = 0;
    v.packOn = false;
    v.premRounds = 0; v.reloadPrem = false;
    this.resetMagic(v);
    this.endSpells(v);
    // a cooking grenade rolls from the dead soldier's hand (and a hand mortar's lit shell from his gun)
    if (v.grenade) this.loseGrenade(v, now);
    if (v.mortarCook) this.loseMortar(v, now);
    v.tripodAt = 0;
    this.setSpin(v, false, now);
    v.bugleUntil = 0;
    this.resetItemFx(v);
    // thrown from the saddle: the golem stands where he fell (and from a dinghy: she drifts on without him)
    this.dismount(v);
    this.leaveBoat(v);
    v.swimT = 0;
    for (const pr of this.props) if (pr.holder === v.id) this.dropProp(pr, 0, 0, 0);
    this.dropKit(v);
    // the body lies where he fell for a while (a comrade's Revive can raise it)
    // (but not under the wheels: nothing is left of him to raise)
    if (this.phase === 'match' && regionOf(v.x) === 'field' && !v.zombie && w !== RAILS_W) this.addCorpse(v, now);
    if (a && a !== v && a.team !== v.team) {
      a.kills++;
      this.scores[a.team]++;
      if (this.phase === 'match' && !(this.siege && v.zombie)) this.award(a, NICKELS.kill + (head ? NICKELS.head : 0), head ? 'a headshot kill' : 'a kill');
    }
    if (this.siege) this.siege.onKill(v, a, head, now);
    this.broadcast({ t: 'kill', k: a ? a.id : 0, v: v.id, w, h: head ? 1 : 0 });
    this.broadcastRoster();
  }

  stepCombat(now) {
    for (const p of this.players.values()) {
      const frozen = this.frozen(p, now);
      if (!p.dead && p.burn && !frozen) this.stepFire(p, now);
      this.stepItem(p, now);
      // a fife's tune: the hands fly through the drill (the reload finishes sooner, and stays in step for a perRound gun)
      if (!p.dead && p.inspired && p.reloadDone && now < p.reloadDone) {
        const extra = DT * 1000 * (FIFE.reload - 1);
        p.reloadDone -= extra;
        p.reloadStart -= extra;
      }
      // finish reloads as they complete, so hotshot rounds show as loaded straight away
      if (!p.dead && p.reloadDone) this.settleReload(p, now);
      // your own station keeps a powder magazine: the flask is topped up there
      if (!p.dead && p.powder < this.powderMax(p) && regionOf(p.x) === 'station') p.powder = this.powderMax(p);
      if (p.powder > this.powderMax(p)) p.powder = this.powderMax(p);
      if (!p.dead && p.carts < PREPACK.carts && regionOf(p.x) === 'station') p.carts = PREPACK.carts;
      if (!p.dead && p.trapT > 0 && now - p.trapSeen > 400) p.trapT = 0;
      if (p.dead) {
        if (now >= p.respawnAt) this.placeForPhase(p);
      } else if (p.bleeds.length && !frozen) {
        for (const b of p.bleeds) {
          const d = Math.min(b.left, b.rate * DT);
          b.left -= d;
          this.drainHp(p, d);
        }
        p.bleeds = p.bleeds.filter((b) => b.left > 1e-6);
        if (p.hp <= 0.001) {
          const a = this.players.get(p.lastHitBy);
          this.kill(p, a, -1, false);
        }
      }
      if (p.flame && now > p.flame.until) this.douse(p);
      // what the newer spells put in hand fades if it isn't used; offers lapse; a tending session goes on
      if (p.charm && now > p.charm.until) {
        if (!p.bot) this.send(p, { t: 'charmGone', k: p.charm.kind });
        p.charm = null;
      }
      if (p.offer && now > p.offer.until) p.offer = null;
      if (p.tend && !p.dead) this.stepTend(p);
      // a bot drinks its tonic once it is hurt, and its whiskey when it is in a bad way
      if (p.bot && p.tonic && !p.dead && p.hp < 60) this.drinkTonic(p, now);
      if (p.bot && p.whiskey && !p.dead && p.hp < 45 && !(p.numbUntil > now)) this.drinkWhiskey(p, now);
      // Numb wears off: the harm stored up lands
      if (p.numbUntil && now >= p.numbUntil && !p.dead) this.endNumb(p, now);
      if (p.grenade && !p.dead) {
        const g = p.grenade;
        if (g.cookAt && now >= g.cookAt + GRENADE.fuse * 1000) {
          // held too long: it goes off in your hand
          p.grenade = null;
          this.explode(p.x, p.y + 1.2, p.z, p, true, now);
        } else if (!g.cookAt && now > g.until) {
          p.grenade = null;
          this.broadcast({ t: 'fx', k: 'gout', id: p.id });
        }
      }
      // a hand mortar's lit shell, never fired: it bursts in the gun
      if (p.mortarCook && !p.dead && now >= p.mortarCook + MORTAR.fuse * 1000) {
        p.mortarCook = 0;
        p.ammo = 0;
        this.explode(p.x, p.y + 1.2, p.z, p, true, now, 0, 'shell');
      }
      if (p.stalls.length && (p.dead || now - p.stalls[0].at > STALL.life * 1000)) {
        for (const st of [...p.stalls]) if (p.dead || now - st.at > STALL.life * 1000) this.endStall(p, st);
      }
      // a Time Stop's balls the client never sent on fall where they hung
      if (p.stalls.length && !this.tstop) for (const st of [...p.stalls]) if (st.ts && now - st.at > (CHARGE.stop.dur + 4) * 1000) this.endStall(p, st);
      if (!p.bot) {
        const ch = Math.floor(p.charge);
        const pw = Math.round(p.powder * 10) / 10;
        const bk = p.burn ? (p.burn.kind === 'major' ? 2 : 1) : 0;
        const gk = p.grenade ? (p.grenade.cookAt ? 2 : 1) : 0;
        const st = `${p.tempoNext ? 1 : 0}${p.hotNext ? 1 : 0}${p.floatNext ? 1 : 0}${p.ricoNext ? 1 : 0}${p.stallNext ? 1 : 0}|${p.hotRounds}|${p.ricoRounds}|${p.stallRounds}|${bk}|${p.burn && p.burn.stampBy ? p.burn.stampBy : 0}|${gk}|${p.reloadFloat ? 1 : 0}`;
        const ck = p.charm ? p.charm.kind : '';
        const td = p.tend ? p.tend.pid : 0, tb = p.tendBy, tk = p.tend ? p.tend.kind : p.tendBy ? (this.players.get(p.tendBy)?.tend?.kind || '') : '';
        const sp2 = `${ck}|${p.rageUntil > now ? p.rageUntil : 0}|${p.wingsUntil > now ? p.wingsUntil : 0}|${p.tonic ? 1 : 0}|${p.tonicUntil > now ? p.tonicUntil : 0}|${td}|${tb}|${tk}`;
        const cloud = this.clouds.length && this.inCloud(p) ? 1 : 0;
        const sp3 = `${p.whiskey ? 1 : 0}|${p.numbUntil > now ? p.numbUntil : 0}|${Math.round(p.premium * 10)}|${p.premRounds}|${p.hideUntil > now ? p.hideUntil : 0}|${p.bloodManaUntil > now ? p.bloodManaUntil : 0}|${p.dualUntil > now ? p.dualUntil : 0}|${p.hollowNext ? 1 : 0}|${p.hollowRounds}|${cloud}`;
        const sp4 = `${p.drummed ? 1 : 0}${p.horned ? 1 : 0}|${p.bugleUntil > now ? p.bugleUntil : 0}|${p.tripodAt}|${p.mortarCook}`;
        // the Other slot
        const sp5 = `${p.itemUses}|${p.water ? p.waterUntil : 0}|${p.bandUntil > now ? p.bandUntil : 0}|${p.maltUntil}|${p.crashUntil}|${p.glassAt > now ? p.glassAt : 0}|${p.markUntil}|${Math.ceil(p.flagHp)}|${p.rally}|${this.hpMax(p)}`;
        const sp6 = `${p.stock ? 1 : 0}|${p.buffUntil > now ? p.buffUntil : 0}|${p.flyUntil > now ? p.flyUntil : 0}|${p.standUntil > now ? p.standUntil : 0}|${p.cfireUntil > now ? p.cfireUntil : 0}|${p.braced ? 1 : 0}|${p.box.round}${p.box.can}${p.box.caseShot}|${p.heat ? p.heat.until : 0}|${p.pmShells}|${p.pmId}|${p.manPm}|${p.carts}|${p.bolts}|${Math.round(p.bheat)}|${p.bheatAt}|${p.bhLock}|${p.breechN}|${p.fly}`;
        const vit = `${Math.max(0, Math.round(p.hp * 10) / 10)}|${Math.round(this.bleedLeft(p) * 10) / 10}|${p.dead ? 1 : 0}|${p.ammo}|${ch}|${pw}|${st}|${p.inspired ? 1 : 0}|${p.carrySwab ? 1 : 0}${p.carryShot | 0}|${sp2}|${Math.round(p.pack * 50)}|${sp3}|${sp4}|${sp5}|${sp6}`;
        if (vit !== p.vitals) {
          p.vitals = vit;
          const [hp, bl] = vit.split('|').map(Number);
          this.send(p, {
            t: 'v', hp, bl, dead: p.dead ? 1 : 0, ra: p.respawnAt, by: p.lastHitBy, ld: p.ammo > 0 ? 1 : 0, ch,
            pw, tn: p.tempoNext ? 1 : 0, hn: p.hotNext ? 1 : 0, hr: p.hotRounds, bk, sb: p.burn ? p.burn.stampBy : 0,
            fn: p.floatNext ? 1 : 0, rn: p.ricoNext ? 1 : 0, sn: p.stallNext ? 1 : 0, rr: p.ricoRounds, sr: p.stallRounds, gk, fr: p.reloadFloat ? 1 : 0,
            ins: p.inspired ? 1 : 0, cs: p.carrySwab ? 1 : 0, cb: p.carryShot | 0,
            ck, rg: p.rageUntil > now ? p.rageUntil : 0, wg: p.wingsUntil > now ? p.wingsUntil : 0, to: p.tonic ? 1 : 0,
            tu: p.tonicUntil > now ? p.tonicUntil : 0, td, tb, tk, pk: Math.round(p.pack * 50) / 50, po: p.packOn ? 1 : 0,
            wh: p.whiskey ? 1 : 0, nu: p.numbUntil > now ? p.numbUntil : 0, pm: Math.round(p.premium * 10) / 10, pn: p.premRounds,
            hd: p.hideUntil > now ? p.hideUntil : 0, bm: p.bloodManaUntil > now ? p.bloodManaUntil : 0, du: p.dualUntil > now ? p.dualUntil : 0,
            hn2: p.hollowNext ? 1 : 0, hr2: p.hollowRounds, cl: cloud,
            dr: p.drummed ? 1 : 0, ho: p.horned ? 1 : 0, bu: p.bugleUntil > now ? p.bugleUntil : 0, tp: p.tripodAt ? 1 : 0, mc: p.mortarCook ? 1 : 0, am: p.ammo,
            iu: p.itemUses, wa: p.water ? p.waterUntil : 0, ba: p.bandUntil > now ? p.bandUntil : 0, mu: p.maltUntil > now ? p.maltUntil : 0,
            cu: p.crashUntil > now ? p.crashUntil : 0, ga: p.glassAt > now ? p.glassAt : 0, mk: p.markUntil > now ? p.markUntil : 0,
            fh: Math.ceil(p.flagHp), ry: p.rally, hm: this.hpMax(p),
            sk: p.stock ? 1 : 0, bf: p.buffUntil > now ? p.buffUntil : 0, cf: p.flyUntil > now ? p.flyUntil : 0, cs2: p.standUntil > now ? p.standUntil : 0,
            ci: p.cfireUntil > now ? p.cfireUntil : 0, br: p.braced ? 1 : 0, bx: [p.box.round, p.box.can, p.box.caseShot], ht: p.heat ? p.heat.until : 0,
            pms: p.pmShells, pmi: p.pmId, pmm: p.manPm,
            ct: p.carts, bo: p.bolts, bh: Math.round(p.bheat * 10) / 10, bha: p.bheatAt, bhl: p.bhLock, brn: p.breechN, gf: p.fly,
          });
        }
      }
    }
  }

  // ---------------------------------------------------------------- props (bar mugs & bottles)
  holding(pid) {
    return this.props.find((pr) => pr.holder === pid);
  }
  resetProps() {
    for (const pr of this.props) {
      Object.assign(pr, { holder: 0, broken: false, rest: true, x: pr.home.x, y: pr.home.y, z: pr.home.z, vx: 0, vy: 0, vz: 0, full: pr.type === 'bucket' });
    }
  }
  dropProp(pr, vx, vy, vz) {
    const h = this.players.get(pr.holder);
    if (h) this.holdPos(pr, h);
    pr.holder = 0;
    pr.vx = vx; pr.vy = vy; pr.vz = vz;
    pr.rest = false;
  }
  holdPos(pr, h) {
    const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw);
    pr.x = h.x + fx * 0.55 + fz * -0.35;
    pr.z = h.z + fz * 0.55 - fx * -0.35;
    pr.y = h.y + 1.15;
  }

  stepProps(now) {
    const env = this.env;
    for (const pr of this.props) {
      if (pr.broken) {
        if (now > pr.respawnAt) Object.assign(pr, { broken: false, rest: true, x: pr.home.x, y: pr.home.y, z: pr.home.z, vx: 0, vy: 0, vz: 0 });
        continue;
      }
      const bucket = pr.type === 'bucket';
      if (pr.holder) {
        const h = this.players.get(pr.holder);
        // a bucket carried off the field (aboard the train, say) goes back to its place in the camp
        if (bucket && (!h || h.dead || regionOf(h.x) !== 'field' || this.map !== 'march')) { Object.assign(pr, { holder: 0, rest: true, x: pr.home.x, y: pr.home.y, z: pr.home.z, vx: 0, vy: 0, vz: 0 }); continue; }
        if (!h || (!bucket && regionOf(h.x) !== 'bar')) { pr.holder = 0; pr.rest = false; continue; }
        this.holdPos(pr, h);
        // wading in the river with it: it fills
        if (bucket && !pr.full) {
          const w = waterAt(h.x, h.z);
          if (w > -Infinity && h.y < w - 0.05) {
            pr.full = true;
            if (!h.bot) this.send(h, { t: 'bucket', k: 'full' });
          }
        }
        continue;
      }
      if (pr.rest) continue;
      const R = bucket ? BUCKET.r : 0.12;
      // (the saloon's floor is the ground at y = 0; out on the field, the ground or the water over it)
      const floor = bucket ? floorHeight(pr.x, pr.z) : 0;
      const sub = 4, dt = DT / sub;
      let support = false;
      for (let s = 0; s < sub && !pr.broken; s++) {
        pr.vy -= 20 * dt;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
        if (pr.y < floor + R) {
          this.propImpact(pr, Math.abs(pr.vy), now);
          pr.y = floor + R; pr.vy = Math.abs(pr.vy) * 0.3; pr.vx *= 0.7; pr.vz *= 0.7; support = true;
        }
        const n = env.gather(pr.x, pr.z, 1);
        for (let i = 0; i < n; i++) {
          const c = env._cols[i];
          const cx = c.x + env._ox[i], cz = c.z + env._oz[i];
          const dx = pr.x - cx, dz = pr.z - cz, ly = pr.y - c.y;
          const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
          const px = c.hx + R - Math.abs(lx), py = c.hy + R - Math.abs(ly), pz = c.hz + R - Math.abs(lz);
          if (px <= 0 || py <= 0 || pz <= 0) continue;
          let vlx = c.cos * pr.vx - c.sin * pr.vz, vlz = c.sin * pr.vx + c.cos * pr.vz;
          if (py <= px && py <= pz) {
            const imp = Math.abs(pr.vy);
            pr.y += ly >= 0 ? py : -py;
            if (ly >= 0) { support = true; pr.vy = Math.abs(pr.vy) * 0.3; vlx *= 0.7; vlz *= 0.7; }
            else pr.vy = -Math.abs(pr.vy) * 0.3;
            this.propImpact(pr, imp, now);
          } else if (px < pz) {
            const imp = Math.abs(vlx);
            const nlx = lx + (lx >= 0 ? px : -px);
            const wx = cx + c.cos * nlx + c.sin * lz, wz = cz - c.sin * nlx + c.cos * lz;
            pr.x = wx; pr.z = wz; vlx = -vlx * 0.4; vlz *= 0.8;
            this.propImpact(pr, imp, now);
          } else {
            const imp = Math.abs(vlz);
            const nlz = lz + (lz >= 0 ? pz : -pz);
            const wx = cx + c.cos * lx + c.sin * nlz, wz = cz - c.sin * lx + c.cos * nlz;
            pr.x = wx; pr.z = wz; vlz = -vlz * 0.4; vlx *= 0.8;
            this.propImpact(pr, imp, now);
          }
          pr.vx = c.cos * vlx + c.sin * vlz;
          pr.vz = -c.sin * vlx + c.cos * vlz;
        }
      }
      // hit people
      const speed = Math.hypot(pr.vx, pr.vy, pr.vz);
      if (speed > 6 && !pr.broken) {
        for (const p of this.players.values()) {
          if (p.id === pr.thrower && now - pr.throwAt < 400) continue;
          if (regionOf(p.x) !== 'bar') continue;
          const dy = pr.y - (p.y + 1.1);
          if (Math.abs(dy) > 0.9 || (pr.x - p.x) ** 2 + (pr.z - p.z) ** 2 > 0.55 ** 2) continue;
          this.broadcast({ t: 'fx', k: 'bonk', id: p.id, x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) });
          pr.vx *= -0.25; pr.vz *= -0.25; pr.vy = 2;
          if (pr.type === 'bottle') this.smash(pr, now);
          break;
        }
      }
      if (support && speed < 0.6) { pr.rest = true; pr.vx = pr.vy = pr.vz = 0; }
      if (pr.y < -20) Object.assign(pr, { rest: true, x: pr.home.x, y: pr.home.y, z: pr.home.z });
    }
  }
  // ---- the March map's fire buckets (props of their own kind: see stepProps) and its bridges
  bucketOf(p) {
    for (const pr of this.props) if (pr.holder === p.id && pr.type === 'bucket') return pr;
    return null;
  }
  canTakeBucket(p) {
    return this.map === 'march' && regionOf(p.x) === 'field' && !p.dead && !p.burn && !p.boat && !p.mount && !p.ride && !p.carryShot && !p.carrySwab;
  }
  // a bucket's water thrown along d (from the eyes): it lands on what's in the way, up to BUCKET.reach m off, or on the
  // ground under that, and puts out what burns about where it lands
  pourBucket(p, m, now) {
    const pr = this.bucketOf(p);
    if (!pr || p.dead || (p.burn && p.burn.kind === 'major')) return;
    if (!pr.full) { if (!p.bot) this.send(p, { t: 'bucket', k: 'empty' }); return; }
    const d = Array.isArray(m.d) ? m.d : [];
    let dx = num(d[0]), dy = num(d[1]), dz = num(d[2]);
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return;
    dx /= L; dy /= L; dz /= L;
    const ox = p.x, oy = p.y + 1.45, oz = p.z;
    const t = raycastWorld(this.env, ox, oy, oz, dx, dy, dz, BUCKET.reach);
    const x = ox + dx * t, z = oz + dz * t;
    const y = t >= BUCKET.reach - 0.01 ? floorHeight(x, z) : oy + dy * t;
    pr.full = false;
    this.broadcast({ t: 'fx', k: 'pour', id: p.id, x: r2(x), y: r2(y), z: r2(z) });
    this.douseAt(x, y, z, BUCKET.radius, p, now);
  }
  // water thrown at (x, y, z): out goes the fire in everything within r m (cover, works, a gun's carriage, soldiers)
  douseAt(x, y, z, r, by, now) {
    for (const id of [...this.burns.keys()]) {
      const g = BURN.get(id);
      if (!g || Math.hypot(g.x - x, g.z - z) - g.r > r) continue;
      const gy = g.y0 != null ? g.y0 : groundHeight(g.x, g.z);
      if (y < gy - 2.5 || y > gy + (g.fh || 2.6) + 2.5) continue;
      this.burns.delete(id);
      this.broadcast({ t: 'fx', k: 'gdouse', g: id });
    }
    for (const v of this.players.values()) {
      if (v.burn && !v.dead && Math.hypot(v.x - x, v.z - z) < r && Math.abs(v.y + 0.9 - y) < 2.5) this.extinguish(v, by);
    }
    for (const st of this.structs) {
      if (st.ghostUntil > now && Math.hypot(st.x - x, st.z - z) < r + 1.5) { st.ghostUntil = now; this.broadcast({ t: 'fx', k: 'sghost', id: st.id, s: 0.01 }); }
    }
    for (const c of this.cannons) {
      if (c.fireUntil > now && Math.hypot(c.x - x, c.z - z) < r + 1) { c.fireUntil = now; this.broadcast({ t: 'fx', k: 'cfire', c: c.id, s: 0.01, out: 1 }); }
    }
  }
  // ---------------------------------------------------------------- the Convoy map
  // the cars not drawn for this battle are taken away (as burned-down cover is)
  unbuildConvoy() {
    for (const id of absentGroups(this.map === 'convoy' ? this.convoy : null)) this.env.burned.add(id);
  }
  // a cannon car's gun stands on its car only when that car was drawn for this battle (and the battle is on the
  // Convoy); otherwise it is parked far off, out of everyone's way
  parkCannons() {
    for (const c of this.cannons) {
      const q = c.home.convoy;
      if (!q) continue;
      const here = this.map === 'convoy' && this.convoy[q.team][q.slot] === 'cannon';
      c.x = c.home.x + (here ? 0 : 40000);
      c.parked = !here;
      cannonCollider(c, c.col);
    }
  }
  // the supplies laid out on the tables of the supply and powder cars drawn for this battle
  convoySupplies() {
    return this.map === 'convoy' ? this.supplies.filter((q) => this.convoy[q.team][q.slot] === (q.kind === 'bandage' ? 'supplies' : 'powder')) : [];
  }
  supplyMsg(q) {
    return { id: q.id, k: q.kind, x: r2(q.x), y: r2(q.y), z: r2(q.z) };
  }
  supplyMsgs() {
    return this.convoySupplies().filter((q) => !q.back).map((q) => this.supplyMsg(q));
  }
  resetSupplies() {
    for (const q of this.supplies) q.back = 0;
    this.broadcast({ t: 'fx', k: 'supReset', l: this.supplyMsgs() });
  }
  stepConvoy(now) {
    if (this.map !== 'convoy' || this.phase !== 'match') return;
    const S = CONVOY.supply;
    for (const p of this.players.values()) {
      if (p.dead || viewRegion(p.x) !== 'convoy' || p.ride || this.env.riderOf(p)) continue;
      // off the cars and down by the rails: under the wheels (whoever last hurt him gets the credit)
      if (p.y < CONVOY.fall) {
        const a = this.players.get(p.lastHitBy);
        this.kill(p, a && a.team !== p.team ? a : null, RAILS_W, false);
        continue;
      }
    }
    for (const q of this.convoySupplies()) {
      if (q.back) {
        if (now < q.back) continue;
        q.back = 0;
        this.broadcast({ t: 'drop', d: this.supplyMsg(q) });
      }
      for (const p of this.players.values()) {
        if (p.dead || p.zombie || Math.hypot(p.x - q.x, p.z - q.z) > S.reach || Math.abs(p.y - q.y) > 1.6) continue;
        // bandages close every wound and give back blood; a powder horn tops up the flask
        if (q.kind === 'bandage') {
          if (p.hp >= this.hpMax(p) - 0.5 && !p.bleeds.length) continue;
          p.bleeds = [];
          this.heal(p, S.heal);
        } else {
          const max = this.powderMax(p);
          if (p.powder >= max - 0.5) continue;
          p.powder = Math.min(max, p.powder + S.powder);
        }
        q.back = now + S.again * 1000;
        this.broadcast({ t: 'dropGone', id: q.id, by: p.id, k: q.kind, cv: 1 });
        break;
      }
    }
  }
  // every bridge span starts the battle unbuilt (gone, as burned cover is)
  unbuildBridges() {
    for (const id of BRIDGE_IDS) this.env.burned.add(id);
    if (this.bridgeWork) this.bridgeWork.clear();
  }
  // the unbuilt span of bridge site i nearest p, within BRIDGE.reach (or null)
  bridgeSpan(p, i) {
    const site = WORLD.march.bridges[i];
    if (!site) return null;
    let best = null, bd = BRIDGE.reach;
    for (const sp of site.spans) {
      if (!this.env.burned.has(sp.id)) continue;
      const d = Math.hypot(sp.x - p.x, sp.z - p.z);
      if (d < bd) { bd = d; best = sp; }
    }
    return best;
  }
  // one blow of an engineer's hammer on a bridge site: the span nearest him goes on being built, and once it has had
  // its BRIDGE.strikes blows it is there, whole
  hammerBridge(p, i, now) {
    if (this.map !== 'march' || this.phase !== 'match') return false;
    if (kitOf(p.cls).slot2 !== 'hammer' || p.weapon !== SABRE || !this.canFight(p) || !this.canAttack(p)) return false;
    if (now - p.lastStrike < BUILD.rate * 1000 - 110) return false;
    const sp = this.bridgeSpan(p, i);
    if (!sp || Math.abs(p.y - MARCH.deck) > 3) return false;
    p.lastStrike = now;
    // (the fife and Stand Firm put a will into it, as into any work)
    const k = (p.inspired ? FIFE.build : 1) * (p.standUntil > now ? CHARGE.stand.build : 1);
    const n = (this.bridgeWork.get(sp.id) || 0) + k;
    if (n >= BRIDGE.strikes - 1e-6) {
      this.bridgeWork.delete(sp.id);
      this.env.burned.delete(sp.id);
      this.coverHits.delete(sp.id);
      this.broadcast({ t: 'fx', k: 'gbuild', g: sp.id, id: p.id });
    } else this.bridgeWork.set(sp.id, n);
    this.broadcast({ t: 'fx', k: 'bstrike', id: p.id, g: sp.id, n: Math.min(BRIDGE.strikes, Math.round(n * 10) / 10), of: BRIDGE.strikes });
    return true;
  }
  propImpact(pr, speed, now) {
    if (speed > 3 && pr.type !== 'bottle' && now - (pr.lastClink || 0) > 120) {
      pr.lastClink = now;
      this.broadcast({ t: 'fx', k: 'clink', x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) });
    }
    if (pr.type === 'bottle' && speed > 8) this.smash(pr, now);
  }
  smash(pr, now) {
    if (pr.broken) return;
    pr.broken = true;
    pr.respawnAt = now + 7000;
    this.broadcast({ t: 'fx', k: 'smash', x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) });
  }

  // ---------------------------------------------------------------- tick
  tick() {
    const now = Date.now();
    if (this.closed) return;
    if (this.siege) {
      // a stand at the courthouse has no intermissions: see Siege.tick
    } else if (this.duel && this.duel.over && this.phase === 'intermission') {
      // the duel is fought: once the results have been seen, everyone goes back to the public battle
      if (now >= this.phaseEnd && !this.duel.sent) {
        this.duel.sent = true;
        this.broadcast({ t: 'duelOver' });
      }
    } else if (this.duel && this.humanCount() === 0 && now - this.duel.created > (DUEL.gather + 10) * 1000) {
      // nobody came
      this.close();
      return;
    } else if (this.phase === 'intermission' && now >= this.phaseEnd) this.startMatch(now);
    else if (this.phase === 'match' && (now >= this.phaseEnd || (this.duel && (this.teamCount(0) === 0 || this.teamCount(1) === 0)))) this.endMatch(now);
    if (this.phase === 'intermission' && !this.duel) this.stepParties(now);
    const t = this.matchTime(now);

    const bots = [];
    for (const p of this.players.values()) if (p.bot && !p.zombie) bots.push(p);
    advanceTrains(this.env, bots, t);
    // humans: refresh world coords for riders
    for (const p of this.players.values()) {
      if (p.bot || !p.ride) continue;
      const tr = this.env.trains[p.ride];
      p.x = tr.wx + p.lx; p.z = tr.wz + p.lz;
    }
    for (const b of bots) {
      if (this.frozen(b, now)) { b.f &= ~(F.MOVE | F.SPRINT); continue; }
      updateBot(this, b, DT, now, t);
    }
    // the corrupted, the waves and what they drop
    if (this.siege) this.siege.tick(now, DT);
    this.stepTimeStop(now);
    this.stepBraces(now);
    this.stepMortars(now);
    this.stepProps(now);
    this.stepFireballs(now);
    this.stepGrenades(now);
    this.stepTraps(now);
    this.stepStructs(now);
    this.stepMines(now);
    this.stepCannons(now);
    this.stepShots(now);
    this.stepFifes();
    this.stepStandards(now);
    this.stepClouds(now);
    this.stepBurns(now);
    this.stepGardens(now);
    this.stepDaggers(now);
    this.stepBolts(now);
    this.stepCorpses(now);
    this.stepCombat(now);
    this.stepPacks(now);
    this.stepGolems(now);
    this.stepNaval(now);
    this.stepConvoy(now);

    const ps = [];
    for (const p of this.players.values()) {
      let x = p.x, z = p.z, ride = 0;
      if (p.bot) {
        ride = this.env.riderOf(p);
        if (ride) { x -= this.env.trains[ride].wx; z -= this.env.trains[ride].wz; }
      } else if (p.ride) {
        ride = p.ride; x = p.lx; z = p.lz;
      }
      let f = p.f & ~SERVER_FLAGS;
      if (p.dead) f |= F.DEAD;
      if (p.burn) f |= p.burn.kind === 'major' ? F.ENGULF : F.BURN;
      if (p.stickUntil > now) f |= F.STICK;
      if (p.hotRounds > 0) f |= F.HOT;
      if (p.buffUntil > now) f |= F.CHARGED;
      if (p.weapon === SABRE) f |= F.SABRE;
      if (p.weapon === SPELLBOOK) f |= F.BOOK;
      if (p.flame) f |= F.FLAME;
      if (p.reloadDone && p.reloadFloat) f |= F.FLOATGUN;
      if (p.grenade) f |= p.grenade.cookAt ? F.GRENADE | F.COOK : F.GRENADE;
      if (p.fifeOn) f |= F.FIFE;
      if (p.inspired || p.drummed || p.horned) f |= F.INSPIRED;
      if (p.weapon === SWAB_W && p.carrySwab) f |= F.SWAB;
      if (p.weapon === SHOT_W && p.carryShot) f |= F.SHOT;
      if (p.bleeds.length) f |= F.BLEED;
      // the newer spells, in a second flag word
      let g = 0;
      if (p.rageUntil > now) g |= F2.RAGE;
      if (p.wingsUntil > now) g |= F2.WINGS;
      if (p.charm && p.weapon === SPELLBOOK) g |= HELD_F2[p.charm.kind] || 0;
      if (p.tend) g |= F2.TENDING | (p.tend.kind === 'redpowder' ? F2.REDPOWDER : F2.BANDAGE);
      if (p.tendBy) g |= F2.TENDED;
      if (p.tonicUntil > now) g |= F2.TONICUP;
      if (p.weapon === SHOT_W && isCanLoad(p.carryShot)) g |= F2.CANISTER;
      if (this.isHidden(p, now)) g |= F2.HIDDEN;
      if (p.numbUntil > now) g |= F2.NUMB;
      if (p.dualUntil > now) g |= F2.DUAL;
      if (p.hollowRounds > 0) g |= F2.HOLLOW;
      if (p.bloodManaUntil > now) g |= F2.BLOODMANA;
      if (this.fixId(p) >= 0) g |= F2.FIX;
      if (this.plugged(p)) g |= F2.PLUG;
      if (p.tripodAt) g |= F2.TRIPOD;
      if (p.drummed) g |= F2.DRUMMED;
      if (p.horned) g |= F2.HORNED;
      if (p.bugleUntil > now) g |= F2.BUGLED;
      if (p.mortarCook) g |= F2.MCOOK;
      if (p.weapon === ITEM_W) g |= F2.ITEM;
      if (p.markUntil > now) g |= F2.MARKED;
      if (p.maltUntil > now) g |= F2.MALT;
      if (p.bandUntil > now) g |= F2.BANDAGING;
      // the third flag word: the officer's update and the artilleryman's new things
      let g3 = 0;
      if (this.stocked(p)) g3 |= F3.STOCK;
      if (p.braced) g3 |= F3.BRACE;
      if (this.frozen(p, now)) g3 |= F3.FROZEN;
      if (p.flyUntil > now) g3 |= F3.CFLY;
      if (p.standUntil > now) g3 |= F3.CSTAND;
      if (p.cfireUntil > now) g3 |= F3.CFIRE;
      if (p.weapon === SHOT_W && (p.carryShot === SHOT_HOT || p.carryShot === SHOT_HOTCAN)) g3 |= F3.HOTSHOT;
      if (p.weapon === SHOT_W && p.carryShot === SHOT_CASE) g3 |= F3.CASESHOT;
      if (p.manPm) g3 |= F3.PMAN;
      if (p.floatInstUntil > now && !p.dead) g3 |= F3.FLOATINST;
      if (p.mount && !ride) g3 |= F3.MOUNT;
      if (p.mount && !ride && p.fly) g3 |= F3.GFLY;
      // the Naval map: soaked, swimming, drowning; in a dinghy (at her oars); a ship's round in his arms
      if (this.soggy(p, now)) g3 |= F3.SOGGY;
      if (p.swim && !p.dead) g3 |= F3.SWIM;
      if (p.swim && p.swimT > WATER.breath && !p.dead) g3 |= F3.DROWN;
      if (p.boat) { g3 |= F3.BOAT; const bt = this.boats.find((q) => q.id === p.boat); if (bt && bt.seats[0] === p.id) g3 |= F3.OARS; }
      if (p.weapon === SHOT_W && isNavalLoad(p.carryShot)) g3 |= [F3.NCHARGE, F3.NCHAIN, F3.NBAR, F3.NGRAPE][p.carryShot - SHOT_CHARGE];
      ps.push([p.id, r2(x), r2(p.y), r2(z), r2(p.yaw), r2(p.pitch), f, ride, g, g3, p.bolts | 0]);
    }
    const props = this.props.map((pr) => [pr.id, r2(pr.x), r2(pr.y), r2(pr.z), pr.holder, pr.broken ? 1 : 0, pr.full ? 1 : 0]);
    this.broadcast({ t: 's', n: now, ph: this.phase, pe: this.phaseEnd, ms: this.matchStart, sc: this.scores, p: ps, o: props, cn: this.cannonSnap(now),
      pm: this.pmortars.length ? this.pmortars.map((q) => this.pmMsg(q)) : undefined,
      gm: this.golems.length ? this.golems.map((q) => [q.id, q.owner, q.team, q.hue, q.rider, r2(q.x), r2(q.y), r2(q.z), r2(q.yaw)]) : undefined,
      bt: this.map === 'naval' ? this.boats.map((q) => [q.id, r2(q.x), r2(q.z), r3(q.yaw), r2(q.v), ...q.seats]) : undefined });
  }

  // ---------------------------------------------------------------- the Naval map: water, dinghies, ironclads
  // soaked: his powder won't take (prepackaged powder in its oilskin keeps dry)
  soggy(p, now = Date.now()) {
    return p.soggyUntil > now && this.itemId(p) !== PREPACK_I;
  }
  // Does the straight line (x0,y0,z0)-(x1,y1,z1) strike an ironclad's armour? The point it strikes (a little short
  // of it), or null.
  ironHit(x0, y0, z0, x1, y1, z1) {
    if (x0 < 11000) return null;
    const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0, L = Math.hypot(sx, sy, sz);
    if (L < 1e-6) return null;
    const n = this.env.gather((x0 + x1) / 2, (z0 + z1) / 2, L / 2 + 1);
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const c = this.env._cols[i];
      if (!c.iron) continue;
      const t = rayBox(x0, y0, z0, sx / L, sy / L, sz / L, c, c.x + this.env._ox[i], c.z + this.env._oz[i]);
      if (t >= 0 && t <= L && t < best) best = t;
    }
    if (best === Infinity) return null;
    const t = Math.max(0, best - 0.15);
    return [x0 + (sx / L) * t, y0 + (sy / L) * t, z0 + (sz / L) * t];
  }
  // Q with an empty charge or grapeshot in the arms: tear it open and pour its powder into the flask. Chain and bar
  // shot have no powder in them.
  extractPowder(p) {
    if (p.dead || p.weapon !== SHOT_W || !p.carryShot) return;
    const n = EXTRACT[p.carryShot];
    if (!n) { if (!p.bot) this.send(p, { t: 'cfail', why: p.carryShot === SHOT_CHAIN || p.carryShot === SHOT_BAR ? 'There is no powder in chain or bar shot: it is all iron.' : 'There is no loose powder to be had from that.' }); return; }
    if (this.soggy(p)) { if (!p.bot) this.send(p, { t: 'soggy' }); return; }
    const was = p.carryShot;
    p.powder = Math.min(this.powderMax(p), p.powder + n);
    p.carryShot = 0;
    this.switchWeapon(p, p.carrySwab ? SWAB_W : kitOf(p.cls).slot1 === 'swab' ? MUSKET : SABRE);
    this.send(p, { t: 'cext', n, w: was, pw: Math.round(p.powder * 10) / 10 });
  }
  resetBoats() {
    for (const p of this.players.values()) this.leaveBoat(p);
    for (const q of this.boats) { q.x = q.home.x; q.z = q.home.z; q.yaw = q.home.yaw; q.v = 0; q.seats.fill(0); }
  }
  // where the soldier in seat i of dinghy q sits (world coords): the oarsman amidships, one in the bow, two in the stern
  seatAt(q, i) {
    const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), rx = Math.cos(q.yaw), rz = -Math.sin(q.yaw);
    const [lf, lr] = [[-0.1, 0], [1.35, 0], [-1.35, -0.32], [-1.35, 0.32]][i] || [0, 0];
    return { x: q.x + fx * lf + rx * lr, y: WATER.surface + BOAT.seatY, z: q.z + fz * lf + rz * lr };
  }
  seatPos(p, q) {
    const i = q.seats.indexOf(p.id);
    if (i < 0) return;
    const at = this.seatAt(q, i);
    p.x = at.x; p.y = at.y; p.z = at.z; p.vy = 0;
  }
  // E beside a dinghy (from a dock, a deck or a quay, not from the water): sit down in her, at the oars if they're free
  boardBoat(p, q, now) {
    if (!q || p.dead || p.boat || p.mount || p.ride || p.manPm || p.tripodAt || p.braced || regionOf(p.x) !== 'field') return false;
    if (Math.hypot(q.x - p.x, q.z - p.z) > BOAT.reach + 0.8 || p.y < WATER.surface - 0.3 || p.y > WATER.surface + 2.6) return false;
    const i = q.seats.indexOf(0);
    if (i < 0) { if (!p.bot) this.send(p, { t: 'cfail', why: 'That dinghy is full.' }); return false; }
    q.seats[i] = p.id;
    p.boat = q.id;
    p.swimT = 0;
    this.seatPos(p, q);
    this.send(p, { t: 'boat', k: 'in', id: q.id, s: i });
    return true;
  }
  // up out of the dinghy: onto a dock, deck or quay beside her if there is one, else over the side into the water
  leaveBoat(p, asked = false) {
    if (!p.boat) return false;
    const q = this.boats.find((b) => b.id === p.boat);
    p.boat = 0;
    if (!q) return false;
    const i = q.seats.indexOf(p.id);
    if (i >= 0) q.seats[i] = 0;
    if (!asked) return true;
    let best = null, bd = Infinity;
    for (let r = 1.4; r <= 3.6; r += 0.55) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r;
      const y = this.env.groundAt(x, z, WATER.surface + 2.6);
      if (y < WATER.surface + 0.3 || !this.env.isFree(x, y, z)) continue;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bd) { bd = d; best = { x, y, z }; }
    }
    if (!best) {
      const rx = Math.cos(q.yaw), rz = -Math.sin(q.yaw);
      best = { x: q.x + rx * 1.4, y: WATER.surface - 0.6, z: q.z + rz * 1.4 };
    }
    p.x = best.x; p.y = best.y; p.z = best.z; p.vy = 0;
    this.send(p, { t: 'boat', k: 'out', x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }
  // the oarsman's word on where his dinghy is: believed, within reason (no faster than she can go, inside the roads)
  rowBoat(q, x, z, yaw, v) {
    const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), max = BOAT.speed * DT * 3 + 0.3;
    if (d > max) { x = q.x + (dx / d) * max; z = q.z + (dz / d) * max; }
    const lx = clamp(x - NAVAL_X, -WATER.edge + 1, WATER.edge - 1);
    q.x = NAVAL_X + lx;
    q.z = clamp(z, -WATER.quay + 1.0, WATER.quay - 1.0);
    q.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    q.v = clamp(v, -BOAT.back, BOAT.speed);
    q.rowAt = Date.now();
  }
  // E on a comrade swimming (or drowning) close by, from a dinghy or a deck, dock or quay: haul him out
  haul(p, v, now) {
    if (!v || v === p || p.dead || v.dead || v.team !== p.team || !v.swim || p.swim || regionOf(p.x) !== 'field') return false;
    if (Math.hypot(v.x - p.x, v.z - p.z) > WATER.haul + 0.8 || p.y - v.y > WATER.haulY + 0.6 || p.y < WATER.surface - 0.4) return false;
    v.swimT = 0;
    v.swim = false;
    const q = p.boat ? this.boats.find((b) => b.id === p.boat) : null;
    const i = q ? q.seats.indexOf(0) : -1;
    if (q && i >= 0 && !v.bot) {
      q.seats[i] = v.id;
      v.boat = q.id;
      this.seatPos(v, q);
      this.send(v, { t: 'boat', k: 'in', id: q.id, s: i, hauled: p.id });
    } else {
      // up beside him, onto whatever he stands on
      let at = null;
      const ux = v.x - p.x, uz = v.z - p.z, L = Math.hypot(ux, uz) || 1;
      spots: for (const d of [0.8, 0.4, 1.2, 0]) for (const a of [0, 0.6, -0.6, 1.2, -1.2, Math.PI]) {
        const c = Math.cos(a), sn = Math.sin(a), dx = (ux / L) * c - (uz / L) * sn, dz = (ux / L) * sn + (uz / L) * c;
        const x = p.x + dx * d, z = p.z + dz * d, y = this.env.groundAt(x, z, p.y + 0.6);
        if (y > WATER.surface && this.env.isFree(x, y, z)) { at = { x, y, z }; break spots; }
      }
      if (!at) at = { x: p.x, y: p.y, z: p.z };
      v.x = at.x; v.y = at.y; v.z = at.z; v.vy = 0;
      this.send(v, { t: 'boat', k: 'out', x: r2(v.x), y: r2(v.y), z: r2(v.z), hauled: p.id });
    }
    this.broadcast({ t: 'fx', k: 'haul', id: p.id, v: v.id, x: r2(v.x), y: r2(v.y), z: r2(v.z) });
    return true;
  }
  stepNaval(now) {
    if (this.map !== 'naval' && this.map !== 'fort' && this.map !== 'march' && !this.boats.some((q) => q.seats.some(Boolean))) return;
    // the dinghies: one with nobody rowing her drifts on and slows (and fetches up against what she meets)
    for (const q of this.boats) {
      if (q.seats[0] && now - (q.rowAt || 0) < 600) continue;
      if (Math.abs(q.v) < 0.02) { q.v = 0; continue; }
      q.v *= Math.exp(-0.9 * DT);
      const probe = { x: q.x - Math.sin(q.yaw) * q.v * DT, y: WATER.surface - 0.3, z: q.z - Math.cos(q.yaw) * q.v * DT, rider: 0 };
      this.env.resolve(probe, BOAT.r, 1.0);
      q.x = NAVAL_X + clamp(probe.x - NAVAL_X, -WATER.edge + 1, WATER.edge - 1);
      q.z = clamp(probe.z, -WATER.quay + 1, WATER.quay - 1);
    }
    for (const p of this.players.values()) {
      if (p.boat) {
        const q = this.boats.find((b) => b.id === p.boat);
        if (!q || p.dead || regionOf(p.x) !== 'field' || this.phase !== 'match') this.leaveBoat(p);
        else this.seatPos(p, q);
        p.swim = false; p.swimT = 0;
        continue;
      }
      const vr = viewRegion(p.x);
      if (p.dead || (vr !== 'naval' && vr !== 'fort' && vr !== 'march') || p.ride) { p.swim = false; p.swimT = 0; continue; }
      const w = waterAt(p.x, p.z);
      const wet = w > -Infinity && p.y < w - 0.05;
      // (wading in puts out the flames on him)
      if (wet && p.burn) this.extinguish(p, null);
      if (wet && this.itemId(p) !== PREPACK_I) {
        if (!(p.soggyUntil > now) && !p.bot) this.send(p, { t: 'soggy', on: 1 });
        p.soggyUntil = now + WATER.soggy * 1000;
      }
      p.swim = wet && swimmingAt(this.env, p.x, p.y, p.z);
      if (!p.swim) { p.swimT = 0; continue; }
      p.swimT += DT;
      if (p.swimT <= WATER.breath) continue;
      // under: he drowns, unless a comrade hauls him out (a bot by him does it at once)
      for (const b of this.players.values()) {
        if (b.bot && b.team === p.team && !b.dead && !b.swim && this.haul(b, p, now)) break;
      }
      if (!p.swim) continue;
      this.drainHp(p, WATER.drown * DT);
      if (p.hp <= 0.001) {
        const a = this.players.get(p.lastHitBy);
        this.kill(p, a && a.team !== p.team ? a : null, DROWN_W, false);
      }
    }
  }

  // ---------------------------------------------------------------- the cuirassier's golems
  golemOf(p) {
    return p.golemId ? this.golems.find((g) => g.id === p.golemId) || null : null;
  }
  // the saddle, clicked at his own side's stable (by the depot on the field, where the train lets him off): a golem rises
  // there (the old one crumbles), and he is up in the saddle
  callGolem(p, now) {
    if (p.dead || p.mount || regionOf(p.x) !== 'field' || this.phase !== 'match' || this.itemId(p) !== SADDLE_I) return false;
    const st = this.world.stables.find((q) => q.team === p.team && Math.hypot(q.x - p.x, q.z - p.z) < GOLEM.stable);
    if (!st) { this.send(p, { t: 'golem', k: 'far' }); return false; }
    this.removeGolem(p);
    const g = { id: this.nextGolem++, owner: p.id, team: p.team, hue: Math.floor(Math.random() * 360), rider: 0, x: p.x, y: p.y, z: p.z, yaw: p.yaw, lx: p.x, lz: p.z, hits: new Map() };
    this.golems.push(g);
    p.golemId = g.id;
    this.broadcast({ t: 'golem', k: 'rise', id: g.id, owner: p.id, x: r2(g.x), y: r2(g.y), z: r2(g.z) });
    this.mount(p, now);
    return true;
  }
  mount(p, now) {
    const g = this.golemOf(p);
    if (!g || p.dead || p.mount || g.rider || p.ride || p.braced || p.manPm || p.tripodAt) return false;
    // no saddle, no ride
    if (this.itemId(p) !== SADDLE_I) return false;
    if (Math.hypot(g.x - p.x, g.z - p.z) > GOLEM.mount + 1 || Math.abs(g.y - p.y) > 2.5) return false;
    // he has to have the mana to ride
    if (this.mana(p, now) < 1) { this.send(p, { t: 'golem', k: 'nomana' }); return false; }
    g.rider = p.id;
    p.mount = g.id;
    p.fly = 0; p.flyGrace = 0;
    g.lx = p.x; g.lz = p.z;
    // up in the saddle, where the golem stands
    this.send(p, { t: 'mounted', on: 1, id: g.id, x: r2(g.x), y: r2(g.y), z: r2(g.z), yaw: r2(g.yaw) });
    return true;
  }
  // down from the saddle: the golem stays where it is (it never wanders off)
  dismount(p, asked = false) {
    if (!p.mount) return false;
    // not aboard a train: the golem is folded away until it reaches the far end
    if (asked && p.ride) return false;
    // nor up in the air: he lands first (F)
    if (asked && p.fly) return false;
    const g = this.golems.find((q) => q.id === p.mount);
    p.mount = 0;
    p.fly = 0; p.flyGrace = 0;
    if (g) {
      g.rider = 0;
      g.x = p.x; g.y = p.y; g.z = p.z; g.yaw = p.yaw;
      // left aboard a train (or somewhere it can't stand), it crumbles
      if (p.ride) this.removeGolem(p);
    }
    this.send(p, { t: 'mounted', on: 0 });
    return true;
  }
  // the bridle: up into the air (s 1), coming down to land (2), or landed (0)
  setFly(p, s, now) {
    if (!p.mount || p.ride || p.dead) { p.fly = 0; return; }
    if (s === 1) {
      if (!this.kit(p).bridle || this.mana(p, now) < 1 || p.flyGrace) return;
      p.fly = 1;
    } else if (s === 2) { if (p.fly) p.fly = 2; }
    else { p.fly = 0; p.flyGrace = 0; }
  }
  removeGolem(p) {
    if (p.mount) { p.mount = 0; this.send(p, { t: 'mounted', on: 0 }); }
    p.fly = 0; p.flyGrace = 0;
    const i = this.golems.findIndex((g) => g.id === p.golemId);
    if (i >= 0) {
      const g = this.golems[i];
      this.golems.splice(i, 1);
      this.broadcast({ t: 'golem', k: 'crumble', id: g.id, x: r2(g.x), y: r2(g.y), z: r2(g.z) });
    }
    p.golemId = 0;
  }
  clearGolems() {
    for (const p of this.players.values()) { if (p.mount) this.send(p, { t: 'mounted', on: 0 }); p.mount = 0; p.golemId = 0; p.fly = 0; p.flyGrace = 0; }
    this.golems = [];
  }
  stepGolems(now) {
    for (const g of this.golems) {
      const p = this.players.get(g.rider);
      if (!p || p.mount !== g.id) { g.rider = 0; continue; }
      // the golem carries its rider
      const dx = p.x - g.lx, dz = p.z - g.lz;
      g.x = p.x; g.y = p.y; g.z = p.z; g.yaw = p.yaw;
      g.lx = p.x; g.lz = p.z;
      // on a train it rides folded away: no drain, no trampling
      if (p.ride) continue;
      // riding drains mana (flying, far more); with none left he is thrown off
      // (up in the air, the golem first comes down to land, and that drains nothing)
      const m = this.mana(p, now) - (p.fly === 1 ? GOLEM.fly.drain : GOLEM.drain) * DT;
      p.mana = Math.max(0, m); p.manaAt = now;
      if (m <= 0 && p.fly) {
        if (!p.flyGrace) {
          p.flyGrace = now + GOLEM.fly.grace * 1000;
          p.fly = 2;
          this.sendMana(p, now);
          this.send(p, { t: 'golem', k: 'land' });
        }
        if (now < p.flyGrace) continue;
      }
      if (m <= 0) {
        this.dismount(p);
        this.sendMana(p, now);
        this.send(p, { t: 'golem', k: 'spent' });
        continue;
      }
      if ((now / 1000 | 0) !== ((now - DT * 1000) / 1000 | 0)) this.sendMana(p, now);
      // galloping through the enemy tramples them
      const speed = Math.hypot(dx, dz) / DT;
      if (speed < GOLEM.trample || speed > 60 || !this.canFight(p)) continue;
      for (const v of this.players.values()) {
        if (v === p || v.dead || v.team === p.team || !this.validTarget(p, v)) continue;
        if (Math.hypot(v.x - p.x, v.z - p.z) > GOLEM.reach || Math.abs(v.y - p.y) > 1.6) continue;
        if (now - (g.hits.get(v.id) || 0) < GOLEM.cd * 1000) continue;
        g.hits.set(v.id, now);
        this.damage(v, p, GOLEM_W, false, [v.x, v.y + 0.6, v.z], GOLEM.damage, 0, 1);
        this.broadcast({ t: 'golem', k: 'trample', id: g.id, v: v.id, x: r2(v.x), y: r2(v.y), z: r2(v.z) });
      }
    }
  }

  // ---------------------------------------------------------------- duels
  partyMsg(q) {
    return { id: q.id, host: q.host, members: q.members.map((id) => ({ id, name: this.players.get(id)?.name || '?' })) };
  }
  sendParty(q) {
    for (const id of q.members) { const m = this.players.get(id); if (m) this.send(m, { t: 'duelParty', party: this.partyMsg(q) }); }
  }
  // E on another soldier in the saloon: challenge him to a duel (into my party, or a new one with me at its head)
  challenge(p, v, now) {
    if (!v || v === p || v.bot || p.bot || this.duel || this.phase !== 'intermission') return;
    if (regionOf(p.x) !== 'bar' || regionOf(v.x) !== 'bar' || Math.hypot(v.x - p.x, v.z - p.z) > DUEL.reach + 1.5) return;
    let q = p.party ? this.parties.get(p.party) : null;
    if (q && q.members.includes(v.id)) return;
    // he challenged me first: that's a yes
    if (!q && v.party) {
      const vq = this.parties.get(v.party);
      if (vq && vq.invites.has(p.id)) { this.answerDuel(p, vq.id, true, now); return; }
    }
    if (!q) {
      q = { id: this.nextParty++, host: p.id, members: [p.id], invites: new Map() };
      this.parties.set(q.id, q);
      p.party = q.id;
    }
    if (q.members.length >= DUEL.max) { this.send(p, { t: 'duelNote', k: 'full' }); return; }
    if (v.party === q.id) return;
    q.invites.set(v.id, now + DUEL.invite * 1000);
    this.send(v, { t: 'duelInvite', party: q.id, from: p.id, name: p.name, n: q.members.length, until: now + DUEL.invite * 1000 });
    this.send(p, { t: 'duelNote', k: 'sent', name: v.name });
    this.sendParty(q);
  }
  answerDuel(p, pid, yes, now) {
    const q = this.parties.get(pid);
    if (!q || !q.invites.has(p.id)) return;
    const until = q.invites.get(p.id);
    q.invites.delete(p.id);
    const host = this.players.get(q.host);
    if (!yes) { if (host) this.send(host, { t: 'duelNote', k: 'declined', name: p.name }); return; }
    if (until < now) return;
    if (q.members.length >= DUEL.max) { this.send(p, { t: 'duelNote', k: 'full' }); return; }
    // one party at a time
    if (p.party && p.party !== q.id) this.leaveParty(p);
    q.members.push(p.id);
    p.party = q.id;
    for (const id of q.members) { const m = this.players.get(id); if (m && m !== p) this.send(m, { t: 'duelNote', k: 'joined', name: p.name }); }
    this.sendParty(q);
  }
  leaveParty(p) {
    const q = p.party ? this.parties.get(p.party) : null;
    p.party = 0;
    if (!q) return;
    q.members = q.members.filter((id) => id !== p.id);
    this.send(p, { t: 'duelParty', party: null });
    if (q.members.length === 0 || (q.members.length === 1 && q.invites.size === 0)) {
      // nobody left to fight
      for (const id of q.members) { const m = this.players.get(id); if (m) { m.party = 0; this.send(m, { t: 'duelParty', party: null }); } }
      this.parties.delete(q.id);
      return;
    }
    if (q.host === p.id) q.host = q.members[0];
    for (const id of q.members) { const m = this.players.get(id); if (m) this.send(m, { t: 'duelNote', k: 'left', name: p.name }); }
    this.sendParty(q);
  }
  stepParties(now) {
    for (const q of this.parties.values()) for (const [id, until] of q.invites) if (until < now) q.invites.delete(id);
  }
  // the head of the party starts the duel: the matchmaker opens a private room and sends everyone there
  startDuel(p, now) {
    const q = p.party ? this.parties.get(p.party) : null;
    if (!q || q.host !== p.id || !this.startDuelHook) return;
    const list = q.members.map((id) => this.players.get(id)).filter((m) => m && !m.bot);
    if (list.length < 2) { this.send(p, { t: 'duelNote', k: 'alone' }); return; }
    // sides: in the order they joined, alternately Union and Confederate (the head of the party is Union)
    const seats = list.map((m, i) => ({ m, team: i % 2 }));
    const tokens = this.startDuelHook(seats.map((x) => ({ name: x.m.name, team: x.team })));
    seats.forEach((x, i) => this.send(x.m, { t: 'duelGo', token: tokens[i], team: x.team }));
    for (const m of list) m.party = 0;
    this.parties.delete(q.id);
    console.log(`[room ${this.id}] duel started by ${p.name} for ${list.length}`);
  }

  send(p, msg) {
    if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg));
  }
  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values()) if (p !== except && p.ws && p.ws.readyState === 1) p.ws.send(s);
  }
}
