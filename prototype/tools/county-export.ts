// Runs inside shadw-terrain's generator (Node >= 22.6 with --experimental-strip-types) and prints one county as JSON.
// usage: node --experimental-strip-types tools/county-export.ts <path to shadw-terrain> <phrase> <realm kind> <size>
const [terrain, phrase, kind, size] = process.argv.slice(2);
const { generateRealmFromPhrase } = await import(`${terrain}/terrain/tactical-maps/src/realm-phrase.ts`);
const r = generateRealmFromPhrase(phrase, { kind, era: 'modern', size: Number(size) });
const m = r.map as any;
process.stdout.write(JSON.stringify({ genome: r.genome, kind: r.kind, era: r.era, size: r.size, map: { width: m.width, height: m.height, legend: m.legend, tiles: m.tiles, structures: m.structures.map((s: any) => ({ kind: s.kind, x: s.x, y: s.y, w: s.width, h: s.height })), decor: m.decor, contentHash: m.contentHash, generator: m.generator, stats: m.stats } }));
