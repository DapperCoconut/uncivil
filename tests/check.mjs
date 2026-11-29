// Fast static check of every JS file (about a second, no browser):
//   1. syntax: `node --check` on each file
//   2. imports: every `import { a, b } from './x.js'` names something x.js really exports
// Run: npm run check
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['shared', 'server', 'client/js', 'tests'];
const files = DIRS.flatMap((d) =>
  fs.readdirSync(path.join(ROOT, d)).filter((f) => /\.m?js$/.test(f)).map((f) => path.join(ROOT, d, f)),
);

let bad = 0;
const fail = (msg) => { bad++; console.log(`  FAIL ${msg}`); };
const rel = (f) => path.relative(ROOT, f);

// 1. syntax
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fail(`${rel(f)}: syntax error\n${String(e.stderr).split('\n').slice(0, 6).join('\n')}`);
  }
}

// 2. named imports resolve (client files are served with /shared/ mounted next to them)
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const exportsCache = new Map();
function exportsOf(file) {
  if (exportsCache.has(file)) return exportsCache.get(file);
  const src = strip(fs.readFileSync(file, 'utf8'));
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  // export const A = 1, B = 2;
  for (const m of src.matchAll(/export\s+(?:const|let|var)\s+([^;]+);/g))
    for (const part of m[1].split(/,(?![^{[(]*[}\])])/)) {
      const n = part.trim().match(/^([A-Za-z_$][\w$]*)\s*=/);
      if (n) names.add(n[1]);
    }
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g))
    for (const part of m[1].split(',')) {
      const p = part.trim().split(/\s+as\s+/);
      if (p[0]) names.add((p[1] || p[0]).trim());
    }
  if (/export\s+default\b/.test(src)) names.add('default');
  exportsCache.set(file, names);
  return names;
}
function resolve(from, spec) {
  // client/js reaches shared/ as ../shared/ (the server mounts it at /shared/; the Pages build copies it there)
  if (spec.startsWith('../shared/') && path.dirname(from) === path.join(ROOT, 'client', 'js')) return path.join(ROOT, 'shared', spec.slice(10));
  if (spec.startsWith('.')) return path.resolve(path.dirname(from), spec);
  return null; // bare specifiers (three, ws, node:*) are not checked
}
for (const f of files) {
  const src = strip(fs.readFileSync(f, 'utf8'));
  for (const m of src.matchAll(/import\s+(?:([A-Za-z_$][\w$]*)\s*,?\s*)?(?:\{([^}]*)\})?\s*(?:\*\s+as\s+\w+\s*)?from\s*['"]([^'"]+)['"]/g)) {
    const target = resolve(f, m[3]);
    if (!target) continue;
    if (!fs.existsSync(target)) { fail(`${rel(f)}: imports missing file ${m[3]}`); continue; }
    const have = exportsOf(target);
    const want = (m[2] || '').split(',').map((s) => s.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean);
    if (m[1]) want.push('default');
    for (const n of want) if (!have.has(n)) fail(`${rel(f)}: imports '${n}' but ${m[3]} does not export it`);
  }
}

console.log(bad ? `check: ${bad} problem(s) in ${files.length} files` : `check: ok (${files.length} files)`);
process.exit(bad ? 1 : 0);
