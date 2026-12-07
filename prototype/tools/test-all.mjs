// Runs every test script and prints one line each: node tools/test-all.mjs [--smoke] [--fast] [name ...]
//   --smoke   also run the browser smoke test (needs Playwright and a built dist/commonplace.html)
//   --fast    skip the slowest scripts (sizes, themes, rotate)
//   name ...  run only these (e.g. scenario5 headless)
// Each script prints PASS and FAIL lines; a script passes when none of them says FAIL and it exits 0. Exit code 1 if anything failed.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), flag = f => args.includes(f), names = args.filter(a => !a.startsWith('--'));
const all = readdirSync(here).filter(f => /^(headless|sizes|rotate|themes|ui-audit|scenario\d*)\.mjs$/.test(f)).map(f => f.replace('.mjs', '')).sort((a, b) => (parseInt(a.replace(/\D/g, '') || '0') - parseInt(b.replace(/\D/g, '') || '0')) || a.localeCompare(b));
let list = names.length ? names : all.filter(n => !(flag('--fast') && /^(sizes|themes|rotate)$/.test(n)));
const jobs = list.map(n => ({ n, file: join(here, n + '.mjs'), cmd: process.execPath })); if (flag('--smoke')) jobs.push({ n: 'smoke', file: join(here, 'smoke.cjs'), cmd: process.execPath });
let bad = 0, t0 = Date.now();
for (const j of jobs) {
  const t = Date.now(), r = spawnSync(j.cmd, [j.file], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 26 }), out = (r.stdout || '') + (r.stderr || '');
  const fails = out.split('\n').filter(l => /^FAIL/.test(l)), passes = out.split('\n').filter(l => /^PASS/.test(l)).length, ok = r.status === 0 && !fails.length;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${j.n.padEnd(11)} ${String(passes).padStart(4)} checks  ${((Date.now() - t) / 1000).toFixed(1)}s`);
  if (!ok) { bad++; for (const f of fails.slice(0, 6)) console.log('       ' + f.slice(0, 160)); if (!fails.length) console.log('       ' + out.trim().split('\n').slice(-3).join('\n       ').slice(0, 400)); }
}
console.log(`\n${jobs.length - bad} of ${jobs.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
process.exit(bad ? 1 : 0);
