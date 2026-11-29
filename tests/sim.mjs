// Headless match simulator: runs the real server Room (bots, combat, spells, structures, trains)
// on a fake clock, so a full 5-minute match takes about a second, with no browser.
// Fake human clients join and fire every kind of message at the server, valid and junk.
//
// Run: npm run sim                    (3 full matches, random seed)
//      npm run sim -- --matches 5 --seed 123 --humans 6 --progress --verbose
// Fails (exit 1) on: any exception thrown by the server, NaN/Infinity in a broadcast,
// a match that never starts or ends, a match where nobody dies, or the server freezing
// (no tick finishes for --hang seconds, default 5).
import { Worker } from 'node:worker_threads';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const HANG = Number(arg('hang', 5)) * 1000;
const argv = process.argv.slice(2);
if (!argv.includes('--seed')) argv.push('--seed', String(Math.floor(Math.random() * 1e9)));
if (!argv.includes('--matches')) argv.push('--matches', '3');
const seed = argv[argv.indexOf('--seed') + 1];

const progress = new SharedArrayBuffer(8);
const crumb = new SharedArrayBuffer(512);
const ticks = new Int32Array(progress);
const worker = new Worker(new URL('./sim-worker.mjs', import.meta.url), { argv, workerData: { progress, crumb } });

let last = -1, lastAt = Date.now();
const dog = setInterval(() => {
  if (ticks[0] !== last) { last = ticks[0]; lastAt = Date.now(); return; }
  if (Date.now() - lastAt < HANG) return;
  const what = new TextDecoder().decode(new Uint8Array(crumb)).replace(/\0+$/, '');
  console.log(`\nsim: FAILED: the server froze at game time ${(ticks[0] / 20).toFixed(1)}s (no tick for ${HANG / 1000}s).`);
  console.log(`  last thing it was doing: ${what}`);
  console.log(`  rerun the same case with: npm run sim -- ${argv.join(' ')}`);
  console.log(`  to see the frozen stack:  node --inspect tests/sim-worker.mjs ${argv.join(' ')}  then pause it in chrome://inspect`);
  worker.terminate();
  process.exitCode = 1;
  clearInterval(dog);
}, 250);
worker.on('error', (e) => { console.log(`sim: worker crashed (seed ${seed}):`, e); process.exitCode = 1; });
worker.on('exit', (code) => { clearInterval(dog); if (code && !process.exitCode) process.exitCode = code; });
