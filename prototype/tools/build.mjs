// Bundles src/*.js and style.css into one file: dist/commonplace.html (opens by double-click, no server).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const order = ['rng','sound', 'data', 'looks', 'theme', 'themes', 'iso', 'world', 'traffic', 'viewcull', 'worldedit', 'mods', 'calendar', 'state', 'interiors', 'people', 'social', 'career', 'romance', 'family', 'business','court','body','emergency','mafia','network','arena','guns','smuggle','hierarchy','prison','vehicle','county_data','shadw','county','flavor','weather','inventory','holidays','milestones','cemetery','festivals','road','realm','crime','crimes','dynasty', 'pets', 'history', 'staff', 'sim', 'player', 'draw_people', 'draw_pets', 'spritelab', 'draw_tower', 'draw_world', 'draw_interior', 'draw_dollhouse', 'draw_weather', 'render', 'studio', 'world_fight', 'ui', 'main'];
let js = ''; const mods = {}, nsAlias = {};
for (const m of order) { const raw = readFileSync(join(root, 'src', m + '.js'), 'utf8'); for (const mm of raw.matchAll(/^import \* as (\w+) from '\.\/(\w+)\.js';/gm)) nsAlias[mm[2]] = (nsAlias[mm[2]] || new Set()).add(mm[1]); }
const seen = new Map(), dup = [];   // gate: the bundle is one scope, so two modules must never declare the same top-level name
for (const m of order) {
  let s = readFileSync(join(root, 'src', m + '.js'), 'utf8'); const s0 = s;
  s = s.replace(/^import [^\n]*;\s*$/gm, '').replace(/^export (async function|function|class|const|let|var)/gm, '$1');
  for (const mm of s.matchAll(/^(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) { if (seen.has(mm[1])) dup.push(`${mm[1]} (${seen.get(mm[1])} and ${m})`); else seen.set(mm[1], m); }
  js += `\n// ---- ${m}.js ----\n` + s;
  if (nsAlias[m]) { const names = [...s0.matchAll(/^export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map(x => x[1]); for (const al of nsAlias[m]) js += `\nconst ${al} = { ${names.join(', ')} };\n`; }
  mods[m] = { src: s0 };
}
try { new Script(js); } catch (e) { console.error('BUNDLE SYNTAX: ' + e.message); process.exit(1); }   // gate: a stray brace must never ship a white screen
if (dup.length) { console.error('DUPLICATE TOP-LEVEL NAMES: ' + dup.join(', ')); process.exit(1); }
let html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'style.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`).replace('<script type="module" src="src/main.js"></script>', () => `<script type="module">\n${js}\n</script>`);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/commonplace.html'), html);
console.log('dist/commonplace.html', (html.length / 1024).toFixed(0) + ' KB');
