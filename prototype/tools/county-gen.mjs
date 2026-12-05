// Builds a county from the SHADW Terrain HEIGHTFIELD generator, in any of its languages, instead of the realm map:
//   node tools/county-gen.mjs "Willow Bend" [engine=ts|python|go|rust|dart] [size=128]
// The terrain (water, fords, forest, brush, cliffs) comes from terrain/heightfield in a shadw-terrain checkout (SHADW_TERRAIN,
// default ../../shadw-terrain); every language gives the same map, so the engine only changes how it is made. Towns, farms, roads and
// fields are then placed here, from the phrase's genome, so the same phrase is the same county everywhere.
// After building, run: node tools/county-index.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { genomeFromPhrase, deriveSeed } from '../src/shadw.js';
import { RNG } from '../src/rng.js';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..');
const [phrase, engine = 'ts', sizeArg = '128'] = process.argv.slice(2); if (!phrase) { console.error('usage: node tools/county-gen.mjs "Phrase" [ts|python|go|rust|dart] [size]'); process.exit(2); }
const size = +sizeArg, terrain = resolve(process.env.SHADW_TERRAIN || join(root, '..', '..', 'shadw-terrain')), H = join(terrain, 'terrain', 'heightfield');
const dart = process.env.DART || 'dart';
const CMD = { ts: [process.execPath, ['--experimental-strip-types', '--no-warnings', join(H, 'ts/src/cli.ts'), phrase, String(size)], H], python: ['python3', [join(H, 'python/shadw_terrain.py'), phrase, String(size)], H], go: ['go', ['run', '.', phrase, String(size)], join(H, 'go')], rust: ['cargo', ['run', '--release', '-q', '--', phrase, String(size)], join(H, 'rust')], dart: [dart, ['run', 'bin/gen.dart', phrase, String(size)], join(H, 'dart')] }[engine];
if (!CMD) { console.error('unknown engine ' + engine); process.exit(2); }
const hf = JSON.parse(execFileSync(CMD[0], CMD[1], { cwd: CMD[2], maxBuffer: 1 << 28, encoding: 'utf8' }));
const g = genomeFromPhrase(phrase); if (hf.genome.hash !== g.hash) throw new Error('the generator and Commonplace disagree about the genome');
const rng = new RNG(deriveSeed(g, 'county-layout')), W = size, T = hf.tiles.map(r => r.split(''));
const land = (x, y) => x >= 3 && y >= 3 && x < W - 3 && y < W - 3 && '.,'.includes(T[y][x]);
const clear = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!land(x + dx, y + dy)) return false; return true; };
// towns: the best of many candidates, far from each other, on open dry ground
const want = Math.max(3, Math.min(7, Math.round(size / 26))), towns = [];
for (let n = 0; n < want; n++) { let best = null, bd = -1; for (let k = 0; k < 400; k++) { const x = rng.int(8, W - 9), y = rng.int(8, W - 9); if (!clear(x, y, 3)) continue; const d = towns.length ? Math.min(...towns.map(t => Math.hypot(t.x - x, t.y - y))) : 99; if (d > bd) { bd = d; best = { x, y }; } } if (best && bd >= 22) towns.push(best); }
if (towns.length < 3) throw new Error('not enough dry land for three towns; try another phrase or a bigger size');
const buildings = [], taken = new Set(), occupied = (x, y) => { for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) if (taken.has((x + dx) + ',' + (y + dy))) return true; return false; };
const house = (x, y) => { if (!land(x, y) || !land(x + 1, y + 1) || occupied(x, y)) return false; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) taken.add((x + dx) + ',' + (y + dy)); buildings.push({ kind: 'house', x, y, w: 2, h: 2 }); return true; };
const sizes = [5, 9, 13, 10, 6, 12, 8]; towns.forEach((t, i) => { const n = sizes[i % sizes.length]; let placed = 0; for (let k = 0; k < 600 && placed < n; k++) { const r = 1 + rng.next() * 6.5, a = rng.next() * 6.283; if (house(Math.round(t.x + Math.cos(a) * r), Math.round(t.y + Math.sin(a) * r))) placed++; } t.houses = placed; });
// farms: lone houses far from every town
for (let k = 0, f = 0; k < 800 && f < Math.round(size / 18); k++) { const x = rng.int(6, W - 8), y = rng.int(6, W - 8); if (towns.every(t => Math.hypot(t.x - x, t.y - y) > 14) && buildings.every(b => Math.hypot(b.x - x, b.y - y) > 12) && house(x, y)) f++; }
// roads: each town to its nearest two neighbours, over the cheapest ground; a ford becomes a bridge
const cost = c => ({ '.': 1.2, ',': 1.6, ':': 1.5, '-': 4, T: 6, '&': 12, '=': 0.4, H: 0.5 })[c] ?? 1e9;
function road(a, b) {
  const dist = new Float32Array(W * W).fill(1e9), prev = new Int32Array(W * W).fill(-1), done = new Uint8Array(W * W), heap = [[0, a.y * W + a.x]]; dist[a.y * W + a.x] = 0;
  while (heap.length) { heap.sort((p, q) => p[0] - q[0]); const [d, i] = heap.shift(); if (done[i]) continue; done[i] = 1; if (i === b.y * W + b.x) break; const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const c = cost(T[ny][nx]); if (c >= 1e8) continue; const j = ny * W + nx; if (d + c < dist[j]) { dist[j] = d + c; prev[j] = i; heap.push([d + c, j]); } } }
  for (let i = b.y * W + b.x; i >= 0 && i !== a.y * W + a.x; i = prev[i]) { const x = i % W, y = (i / W) | 0; if (taken.has(x + ',' + y)) continue; T[y][x] = T[y][x] === '-' ? 'H' : '='; }
}
const links = new Set(); towns.forEach((t, i) => { towns.map((u, j) => ({ j, d: Math.hypot(t.x - u.x, t.y - u.y) })).filter(o => o.j !== i).sort((p, q) => p.d - q.d).slice(0, 2).forEach(o => links.add(Math.min(i, o.j) + '-' + Math.max(i, o.j))); });
for (const l of links) { const [i, j] = l.split('-').map(Number); road(towns[i], towns[j]); }
// fields: open ground near a town
const fields = []; for (let k = 0; k < 500 && fields.length < towns.length * 2; k++) { const t = towns[k % towns.length], x = Math.round(t.x + rng.next() * 24 - 12), y = Math.round(t.y + rng.next() * 24 - 12), w = rng.int(6, 11), h = rng.int(4, 7); let okf = true; for (let dy = 0; dy < h && okf; dy++) for (let dx = 0; dx < w; dx++) if (!land(x + dx, y + dy) || occupied(x + dx, y + dy)) { okf = false; break; } if (okf) fields.push({ kind: rng.chance(0.3) ? 'orchard' : 'field', x, y, w, h }); }
const slug = phrase.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), tiles = T.map(r => r.join(''));
const stats = {}; for (const r of tiles) for (const c of r) stats[hf.legend[c] || ({ '=': 'road', H: 'bridge' })[c] || c] = (stats[hf.legend[c] || ({ '=': 'road', H: 'bridge' })[c] || c] || 0) + 1;
const legend = { ...hf.legend, '=': 'road', H: 'bridge' };
const county = { format: 'commonplace.county', formatVersion: 1, phrase, genome: g, kind: 'heightfield', era: 'modern', size, terrain: { generator: { name: 'shadw.terrain.heightfield', version: 'v1', language: engine }, contentHash: hf.contentHash, legend, stats }, tiles, buildings, fields };
mkdirSync(join(root, 'counties'), { recursive: true }); writeFileSync(join(root, 'counties', slug + '.json'), JSON.stringify(county));
console.error(`wrote counties/${slug}.json (heightfield ${hf.contentHash} via ${engine}; ${towns.length} towns: ${towns.map(t => t.houses).join(', ')} houses; ${links.size} roads)`);
