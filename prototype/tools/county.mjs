// Builds a county file from SHADW Terrain: node tools/county.mjs "Maple County" [river_valley] [128]
// It needs a checkout of PrometheusIntelligence/shadw-terrain (SHADW_TERRAIN, default ../shadw-terrain) and Node >= 22.6.
// The county is the realm map Terrain generates for the phrase; this keeps what Commonplace needs: the terrain tiles (roads,
// rivers, forests), the buildings (which become towns) and the fields, plus the genome and Terrain's content hash.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..');
const [phrase, kind = 'river_valley', size = '128'] = process.argv.slice(2); if (!phrase) { console.error('usage: node tools/county.mjs "Phrase" [kind] [size]'); process.exit(2); }
const terrain = resolve(process.env.SHADW_TERRAIN || join(root, '..', '..', 'shadw-terrain'));
const out = execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(here, 'county-export.ts'), terrain, phrase, kind, size], { maxBuffer: 1 << 28, encoding: 'utf8' });
const r = JSON.parse(out), m = r.map;
const slug = phrase.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const county = { format: 'commonplace.county', formatVersion: 1, phrase, genome: r.genome, kind: r.kind, era: r.era, size: r.size, terrain: { generator: m.generator, contentHash: m.contentHash, legend: m.legend, stats: m.stats }, tiles: m.tiles, buildings: m.structures, fields: (m.decor || []).filter(d => d.kind === 'field' || d.kind === 'orchard') };
mkdirSync(join(root, 'counties'), { recursive: true });
writeFileSync(join(root, 'counties', slug + '.json'), JSON.stringify(county));
console.error(`wrote counties/${slug}.json (terrain ${m.generator.name} ${m.generator.version}, hash ${m.contentHash.slice(0, 16)}, ${m.structures.length} buildings)`);
