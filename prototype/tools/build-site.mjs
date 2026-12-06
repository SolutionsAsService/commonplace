// Builds the website in ../site: puts the built game at site/play/, then checks that every local link and image on every page
// resolves. node tools/build-site.mjs [--serve [port]]   (--serve then serves ../site at http://localhost:port for a look)
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..'), site = resolve(root, '..', 'site');
if (!existsSync(site)) { console.error('no ../site folder'); process.exit(1); }
const dist = join(root, 'dist', 'commonplace.html');
if (!existsSync(dist)) { const r = spawnSync(process.execPath, [join(here, 'build.mjs')], { stdio: 'inherit' }); if (r.status !== 0) process.exit(1); }
mkdirSync(join(site, 'play'), { recursive: true }); copyFileSync(dist, join(site, 'play', 'index.html'));
console.log(`play/index.html  ${(statSync(join(site, 'play', 'index.html')).size / 1024).toFixed(0)} KB (the game)`);

const pages = []; (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html') && !p.includes(join(site, 'play'))) pages.push(p); } })(site);
let bad = 0, checked = 0;
for (const page of pages) {
  const html = readFileSync(page, 'utf8'), base = dirname(page), ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  for (const m of html.matchAll(/(?:href|src|data-full)="([^"]+)"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|data:|javascript:)/.test(u)) continue; checked++;
    if (u.startsWith('#')) { if (u.length > 1 && !ids.has(u.slice(1))) { bad++; console.log(`  missing anchor ${u} in ${page.replace(site, '')}`); } continue; }
    const [path, hash] = u.split('#'), target = path.startsWith('/') ? join(site, path) : resolve(base, path), file = existsSync(target) && statSync(target).isDirectory() ? join(target, 'index.html') : target;
    if (!existsSync(file)) { bad++; console.log(`  broken link ${u} in ${page.replace(site, '')}`); continue; }
    if (hash && file.endsWith('.html')) { const ids2 = new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(x => x[1])); if (!ids2.has(hash)) { bad++; console.log(`  missing anchor #${hash} in ${file.replace(site, '')} (from ${page.replace(site, '')})`); } }
  }
}
console.log(`${pages.length} pages, ${checked} local links checked, ${bad} problems`);
if (bad) process.exit(1);
const si = process.argv.indexOf('--serve');
if (si >= 0) {
  const port = +process.argv[si + 1] || 8080, TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain' };
  createServer((q, r) => { let p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''), f = join(site, p); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { f = join(site, '404.html'); r.statusCode = 404; } r.setHeader('Content-Type', TYPES[extname(f)] || 'application/octet-stream'); r.end(readFileSync(f)); }).listen(port, () => console.log(`serving ${site} at http://localhost:${port}`));
}
