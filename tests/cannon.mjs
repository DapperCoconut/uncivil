// The field guns, end to end on the real server Room with a fake clock: take the swab and a ball, clean, load,
// ram, lay the gun on an enemy, fire, and check the ball flies through a wall and kills; serve it again with canister
// and cut down a soldier in the open; then float a gun and push it.
// Run: npm run cannon   (well under a second)
let clock = 1_700_000_000_000;
Date.now = () => clock;
globalThis.setInterval = () => 0;
console.log = () => {};

const { Room } = await import('../server/room.js');
const { CANNON, CSTATE, workSpot, breechPos, muzzlePos, barrelDir, SHOT_CANISTER } = await import('../shared/cannon.js');
const { SWAB_W, SHOT_W, CANNON_W, CANISTER_W, SPELLBOOK, IGNIS_S, FLOAT_S, MANA } = await import('../shared/combat.js');
const { raycastWorld } = await import('../shared/combat.js');

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const out = [];
const ws = { readyState: 1, send: (s) => out.push(JSON.parse(s)) };
const room = new Room(1, () => {});
const me = room.addHuman(ws, 'Gunner', null);
const tick = (n = 1) => { for (let i = 0; i < n; i++) { clock += 50; room.tick(); } };
const { groundHeight } = await import('../shared/terrain.js');
const stand = (x, z, yaw = 0) => room.onMessage(me, { t: 'st', x, y: groundHeight(x, z), z, yw: yaw, pt: 0, f: 2, r: 0 });

// into the battle, on the field
clock = room.phaseEnd + 1;
tick();
check(room.phase === 'match', 'the match started');
const c = room.cannons.find((q) => q.team === me.team);
check(c.state === CSTATE.FOUL, 'a gun starts the battle fouled');

// take the swab hung on the gun, and clean the bore
stand(c.x + 1.5, c.z);
room.onMessage(me, { t: 'ctake', id: c.id, k: 'swab' });
check(me.carrySwab === c.id && me.weapon === SWAB_W && c.swabBy === me.id, 'took the swab');
const ws1 = workSpot(c);
stand(ws1.x, ws1.z);
room.onMessage(me, { t: 'cwork', id: c.id });
check(c.work && c.work.kind === 'clean', 'started cleaning');
tick(Math.ceil(CANNON.clean * 20) + 2);
check(c.state === CSTATE.CLEAN, `the bore is clean (state ${c.state})`);

// a ball from the pile of balls, into the muzzle
stand(c.balls.x, c.balls.z);
room.onMessage(me, { t: 'ctake', id: c.id, k: 'shot' });
check(me.carryShot && me.weapon === SHOT_W, 'took a round shot');
stand(ws1.x, ws1.z);
room.onMessage(me, { t: 'cwork', id: c.id });
check(c.state === CSTATE.LOADED && !me.carryShot && me.weapon === SWAB_W, 'loaded the ball (swab back in hand)');
room.onMessage(me, { t: 'cwork', id: c.id });
check(c.work && c.work.kind === 'ram', 'started ramming');
// walking off stops the work
stand(ws1.x + 6, ws1.z);
tick(2);
check(!c.work && c.state === CSTATE.LOADED, 'walking away stops the ramming');
stand(ws1.x, ws1.z);
room.onMessage(me, { t: 'cwork', id: c.id });
tick(Math.ceil(CANNON.ram * 20) + 2);
check(c.state === CSTATE.READY, 'rammed home: ready to fire');

// lay the gun on an enemy standing behind something solid, out in front
const bp = breechPos(c);
stand(bp.x, bp.z);
const foe = [...room.players.values()].find((p) => p.team !== me.team);
const d = barrelDir({ ...c, a: 0, e: 0 });
const mz = muzzlePos({ ...c, a: 0, e: 0 });
const dist = 24;
foe.x = mz.x + d[0] * dist; foe.z = mz.z + d[2] * dist; foe.y = groundHeight(foe.x, foe.z);
foe.dead = false; foe.hp = 100;
// an enemy barricade square across the line of fire, a few metres in front of him
const bx = mz.x + d[0] * (dist - 4), bz = mz.z + d[2] * (dist - 4);
const bar = { id: room.nextStruct++, kind: 'barricade', team: foe.team, owner: foe.id, x: bx, z: bz, ry: c.ry, y: groundHeight(bx, bz), prog: 1, hp: 320, done: false, wearAt: 0, cols: null };
room.structs.push(bar);
room.finishStruct(bar);
const gy = groundHeight(bx, bz) + 0.8;
const wallAt = raycastWorld(room.env, bx - d[0] * 3, gy, bz - d[2] * 3, d[0], 0, d[2], 6, me.team);
check(wallAt < 5, `the barricade stops my team's bullets (${wallAt.toFixed(2)})`);
// lay it by trial: the elevation whose ball is at his chest when it reaches him
const { stepRoundShot, SHOT_STEP } = await import('../shared/cannon.js');
const heightAt = (e, dist) => {
  const o = muzzlePos({ ...c, a: 0, e }), dd = barrelDir({ ...c, a: 0, e });
  const b = { x: o.x, y: o.y, z: o.z, vx: dd[0] * CANNON.speed, vy: dd[1] * CANNON.speed, vz: dd[2] * CANNON.speed };
  for (let k = 0; k < 600 && !b.rest; k++) {
    stepRoundShot(b, SHOT_STEP);
    if ((b.x - o.x) * d[0] + (b.z - o.z) * d[2] >= dist) return b.y;
  }
  return -99;
};
// a flat shot; he stands (and the barricade sits) where the ball will pass, whatever the lie of the land
const e = 0.03;
foe.y = heightAt(e, dist) - 1.1;
bar.y = heightAt(e, dist - 4) - 0.9;
room.onMessage(me, { t: 'cfire', id: c.id, a: 0, e });
check(c.state === CSTATE.FOUL && room.shots.length === 1, 'fired: the gun is fouled and a ball is in flight');
// keep the foe standing where we put him while the ball flies
for (let i = 0; i < 40 && room.shots.length; i++) { const fx = foe.x, fz = foe.z, fy = foe.y; tick(); if (process.env.DBG && room.shots[0]) process.stderr.write(`${JSON.stringify([room.shots[0].x, room.shots[0].y, room.shots[0].z].map((v) => +v.toFixed(2)))} foe ${[fx, fy, fz].map((v) => +v.toFixed(2))} ${foe.dead}\n`); if (!foe.dead) { foe.x = fx; foe.z = fz; foe.y = fy; } }
const killed = out.some((m) => m.t === 'kill' && m.w === CANNON_W && m.v === foe.id);
check(killed, 'the ball went through the barricade and killed the enemy behind it');
check(!room.structs.includes(bar), 'the ball smashed the barricade on its way');
room.onMessage(me, { t: 'cfire', id: c.id, a: 0, e });
check(room.shots.length === 0 || room.shots.every((b) => b.born < clock - 100), 'a fouled gun does not fire');

// canister: clean again, a can from the crate, load, ram, and blast a soldier standing in the open
stand(ws1.x, ws1.z);
room.onMessage(me, { t: 'cwork', id: c.id });
tick(Math.ceil(CANNON.clean * 20) + 2);
check(c.state === CSTATE.CLEAN, `cleaned again for canister (state ${c.state})`);
stand(c.crate.x, c.crate.z);
room.onMessage(me, { t: 'ctake', id: c.id, k: 'canister' });
check(me.carryShot === SHOT_CANISTER && me.weapon === SHOT_W, 'took canister from the crate');
stand(ws1.x, ws1.z);
room.onMessage(me, { t: 'cwork', id: c.id });
check(c.state === CSTATE.LOADED && c.load === SHOT_CANISTER && !me.carryShot, 'loaded the canister');
room.onMessage(me, { t: 'cwork', id: c.id });
tick(Math.ceil(CANNON.ram * 20) + 2);
check(c.state === CSTATE.READY, 'canister rammed home');
stand(bp.x, bp.z);
const mz0 = muzzlePos({ ...c, a: 0, e: 0 }), d0 = barrelDir({ ...c, a: 0, e: 0 });
foe.x = mz0.x + d0[0] * 12; foe.z = mz0.z + d0[2] * 12; foe.y = mz0.y - 1.2;
foe.dead = false; foe.hp = 100; foe.bleeds = [];
const shots0 = room.shots.length;
out.length = 0;
room.onMessage(me, { t: 'cfire', id: c.id, a: 0, e: 0 });
check(c.state === CSTATE.FOUL && room.shots.length === shots0, 'canister fired: fouled, and no round shot in flight');
check(out.some((m) => m.t === 'fx' && m.k === 'ccan' && m.pts.length > 10), 'the clients are sent the spray of balls');
check(foe.dead || foe.hp < 60, `canister tore into the enemy at 12 m (hp ${foe.hp.toFixed(1)})`);
check(!foe.dead || out.some((m) => m.t === 'kill' && m.w === CANISTER_W), 'the kill is credited to canister');

// Float + Ignis lifts a gun, and walking into it pushes it
me.mana = MANA.max; me.manaAt = clock;
room.onMessage(me, { t: 'wep', w: SPELLBOOK });
stand(c.x + 3, c.z);
room.onMessage(me, { t: 'cast', s: [IGNIS_S, FLOAT_S], tg: c.id });
tick();
check(c.floating && c.col.noMove, 'Float + Ignis lifted the gun');
const x0 = c.x;
// lean on the side by its ammunition crate, pushing it away from the crate
const side = Math.sign(c.crate.x - c.x);
for (let i = 0; i < 20; i++) { stand(c.x + side * (CANNON.hx + 0.2), c.z); tick(); }
check(Math.abs(c.x - x0) > 1, `pushing moved the floating gun (${Math.abs(x0 - c.x).toFixed(2)} m)`);
check(Math.abs(c.y - (room.env.groundAt(c.x, c.z, c.y + 5, 0) || c.y)) < 2, 'the gun stays by the ground');
clock += CANNON.floatSecs * 1000;
tick();
check(!c.floating && !c.col.noMove, 'the float wears off after 30 s');

if (fails.length) {
  process.stdout.write(`cannon: FAILED\n${fails.map((f) => `  - ${f}`).join('\n')}\n`);
  process.exit(1);
}
process.stdout.write('cannon: ok (serve, fire through a barricade, kill, canister, float, push)\n');
process.exit(0);
