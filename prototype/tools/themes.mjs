// Theme acceptance: every size x theme generates a valid world; default theme unchanged. node tools/themes.mjs [seeds]
import { genWorld, validate, SIZES, T } from '../src/world.js';
import { THEME_KEYS } from '../src/themes.js';
const per = +process.argv[2] || 3; let fails = 0; const rows = [];
for (const th of THEME_KEYS) for (const size of Object.keys(SIZES)) {
  let ok = 0, sand = 0, styles = new Set(), water = 0;
  for (let i = 1; i <= per; i++) {
    try { const w = genWorld(i * 211, size, th); if (validate(w).ok && w.theme === th) ok++; for (const x of w.tiles) { if (x === T.SAND) sand++; if (x === T.WATER) water++; } for (const t of w.trees) styles.add(t.style || 'round'); } catch (e) { console.log('FAIL', th, size, i, e.message); }
  }
  if (ok < per) fails++; rows.push({ theme: th, size, valid: `${ok}/${per}`, 'sand tiles': Math.round(sand / per), 'water tiles': Math.round(water / per), trees: [...styles].join(',') });
}
console.table(rows); process.exit(fails ? 1 : 0);
