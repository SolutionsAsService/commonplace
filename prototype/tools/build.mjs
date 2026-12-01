// Bundles src/*.js and style.css into one file: dist/commonplace.html (opens by double-click, no server).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const order = ['rng', 'data', 'theme', 'iso', 'world', 'state', 'interiors', 'people', 'social', 'sim', 'player', 'draw_people', 'spritelab', 'draw_world', 'draw_interior', 'render', 'ui', 'main'];
let js = '';
for (const m of order) {
  let s = readFileSync(join(root, 'src', m + '.js'), 'utf8');
  s = s.replace(/^import [^\n]*;\s*$/gm, '').replace(/^export (async function|function|class|const|let|var)/gm, '$1');
  js += `\n// ---- ${m}.js ----\n` + s;
  if (m === 'data') js += '\nconst D = { FIRST_F, FIRST_M, LAST, HAIR, HAIR_COL, SKIN, JACKET, PANTS, ZONES, KINDS, JOBS };\n';
}
let html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'style.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`).replace('<script type="module" src="src/main.js"></script>', () => `<script type="module">\n${js}\n</script>`);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/commonplace.html'), html);
console.log('dist/commonplace.html', (html.length / 1024).toFixed(0) + ' KB');
