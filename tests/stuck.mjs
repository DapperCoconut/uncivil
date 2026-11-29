// Bot "stuck" meter: runs the real server Room with a full set of bots on a fake clock and measures how often a
// bot is trying to walk but getting nowhere. Each seed runs in its own worker thread, all at once.
//
// Run: npm run stuck                          (4 seeds x 3 match-minutes, a few seconds)
//      npm run stuck -- --seeds 8 --minutes 5 --saloon --spots 15 --max 3
//   --seeds N     how many seeds to run (default 4); --seed S picks the first one (default 1)
//   --minutes M   game-minutes of battle per seed (default 3)
//   --saloon      start in the saloon intermission instead of jumping straight into the match
//   --spots N     list the N worst stuck spots (default 8)
//   --max P       fail (exit 1) if more than P% of bot moving-time is stuck
// "Stuck": a bot that has been trying to move for the last 2 s but has covered less than 0.6 m.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };

if (isMainThread) {
  const SEEDS = Number(arg('seeds', 4)), FIRST = Number(arg('seed', 1));
  const opts = { minutes: Number(arg('minutes', 3)), saloon: process.argv.includes('--saloon') };
  const SPOTS = Number(arg('spots', 8)), MAX = arg('max', null);
  const t0 = performance.now();
  const seeds = Array.from({ length: SEEDS }, (_, i) => FIRST + i);
  // a few at a time if there are more seeds than cores
  const limit = Math.max(1, Math.min(seeds.length, availableParallelism() - 1));
  const results = [];
  let next = 0;
  const run = () => {
    if (next >= seeds.length) return Promise.resolve();
    const seed = seeds[next++];
    return new Promise((res, rej) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { seed, ...opts } });
      w.on('message', (r) => results.push(r));
      w.on('error', rej);
      w.on('exit', res);
    }).then(run);
  };
  await Promise.all(Array.from({ length: limit }, run));
  results.sort((a, b) => a.seed - b.seed);

  const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) : '0.0');
  const sum = { moving: 0, stuck: 0, where: {}, spots: {} };
  for (const r of results) {
    console.log(`  seed ${String(r.seed).padEnd(4)} stuck ${pct(r.stuck, r.moving).padStart(4)}%   ${Object.entries(r.where).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}`);
    sum.moving += r.moving; sum.stuck += r.stuck;
    for (const [k, v] of Object.entries(r.where)) sum.where[k] = (sum.where[k] || 0) + v;
    for (const [k, v] of Object.entries(r.spots)) sum.spots[k] = (sum.spots[k] || 0) + v;
  }
  const total = pct(sum.stuck, sum.moving);
  console.log(`stuck: ${total}% of bot moving-time (${sum.stuck} of ${sum.moving} samples) over ${results.length} seeds x ${opts.minutes} min, in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`  by place: ${Object.entries(sum.where).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}`);
  const spots = Object.entries(sum.spots).sort((a, b) => b[1] - a[1]).slice(0, SPOTS);
  if (spots.length) {
    console.log('  worst spots (samples  place  x,z  [train spots are in the train\'s own coordinates]):');
    for (const [k, v] of spots) console.log(`    ${String(v).padStart(4)}  ${k}`);
  }
  if (MAX != null && Number(total) > Number(MAX)) {
    console.log(`stuck: FAILED: ${total}% is over the --max ${MAX}%`);
    process.exitCode = 1;
  }
} else {
  const { seed, minutes, saloon } = workerData;
  // deterministic randomness and a fake clock, set before the server code loads
  let s = seed >>> 0;
  Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let clock = 1_700_000_000_000;
  Date.now = () => clock;
  globalThis.setInterval = () => 0;
  console.log = () => {};
  const { Room } = await import('../server/room.js');
  const { TICK_RATE, regionOf } = await import('../shared/constants.js');

  const room = new Room(1, () => {});
  if (!saloon) room.phaseEnd = clock; // straight into the battle
  const ticks = Math.round(minutes * 60 * TICK_RATE) + (saloon ? 0 : 1);
  const hist = new Map();
  const r = { seed, moving: 0, stuck: 0, where: {}, spots: {} };
  for (let i = 0; i < ticks; i++) {
    clock += 1000 / TICK_RATE;
    room.tick();
    if (i % TICK_RATE) continue; // sample once a second
    for (const b of room.players.values()) {
      if (!b.bot || b.dead) { hist.delete(b.id); continue; }
      const h = hist.get(b.id) || [];
      h.push(b.x, b.z, b.f & 1);
      if (h.length > 9) h.splice(0, 3);
      hist.set(b.id, h);
      if (h.length < 9 || !(h[2] && h[5] && h[8])) continue;
      r.moving++;
      if (Math.hypot(h[6] - h[0], h[7] - h[1]) >= 0.6) continue;
      r.stuck++;
      const ride = room.env.riderOf(b);
      const place = ride ? 'train' : regionOf(b.x) === 'bar' ? 'saloon' : regionOf(b.x);
      r.where[place] = (r.where[place] || 0) + 1;
      const tr = ride ? room.env.trains[ride] : null;
      const sx = tr ? b.x - tr.wx : b.x, sz = tr ? b.z - tr.wz : b.z;
      const round = (v) => (tr ? Math.round(v * 2) / 2 : Math.round(v / 2) * 2);
      const key = `${place.padEnd(7)} ${round(sx)},${round(sz)}`;
      r.spots[key] = (r.spots[key] || 0) + 1;
    }
  }
  parentPort.postMessage(r);
}
