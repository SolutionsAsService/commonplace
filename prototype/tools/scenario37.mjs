// Slice 44: varied water, a bigger size, and a faster generator. node tools/scenario37.mjs
import { genWorld, rotWorld, validate, SIZES, T, WATER_PATTERNS, waterPattern, walkable, findPath } from '../src/world.js';
import { createSim } from '../src/sim.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const hist = a => { const h = {}; for (const t of a) h[t] = (h[t] || 0) + 1; return JSON.stringify(h); };
const count = (w, t) => w.tiles.reduce((a, x) => a + (x === t ? 1 : 0), 0);

{ // the patterns
  ok(new Set(WATER_PATTERNS).size >= 6, `${new Set(WATER_PATTERNS).size} water patterns: ${[...new Set(WATER_PATTERNS)].join(', ')}`);
  ok(waterPattern(1842) === waterPattern(1842), 'the pattern is a pure function of the seed');
  const seen = {}; for (let s = 1; s <= 120; s++) seen[waterPattern(s)] = (seen[waterPattern(s)] || 0) + 1;
  ok(Object.keys(seen).length === new Set(WATER_PATTERNS).size && Math.max(...Object.values(seen)) < 60, `all patterns occur and none dominates (${JSON.stringify(seen)})`);
}

{ // many seeds, all sizes: valid, reachable, no water under a building or inside a block
  let bad = 0, checked = 0, bridges = {}, patterns = {};
  for (const size of Object.keys(SIZES)) for (let i = 1; i <= 5; i++) {
    const w = genWorld(i * 211, size), v = validate(w); checked++;
    if (!v.ok) { bad++; console.log('   invalid', size, i, v.errs.slice(0, 2)); }
    patterns[w.water] = (patterns[w.water] || 0) + 1; bridges[w.water] = bridges[w.water] || new Set(); bridges[w.water].add(count(w, T.BRIDGE));
    for (const b of w.blocks) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (w.tiles[y * w.W + x] === T.WATER) bad++;
    for (const b of w.bldgs) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (w.tiles[y * w.W + x] === T.WATER) bad++;
    const hall = w.bldgs.find(b => b.kind === 'hall');
    if (!findPath(w, hall.front.x, hall.front.y, Math.round(w.cemetery.x), Math.round(w.cemetery.y))) bad++;
  }
  ok(bad === 0, `${checked} worlds across ${Object.keys(SIZES).length} sizes: valid, no water under blocks, cemetery reachable`);
  ok(Object.keys(patterns).length >= 4, `the sample covers ${Object.keys(patterns).length} patterns`);
  const meadowSeed = Array.from({ length: 400 }, (_, i) => i + 1).find(s => waterPattern(s) === 'meadow');
  ok(meadowSeed && count(genWorld(meadowSeed, 'large'), T.BRIDGE) === 0, `a meadow layout (seed ${meadowSeed}) has no bridges at all`);
  ok(Object.values(bridges).some(s => [...s].some(n => n > 0)), 'river layouts still have bridges where roads cross');
}

{ // the bigger size and the generator budget
  ok(SIZES.region && SIZES.region.W > SIZES.metropolis.W && SIZES.region.pop > SIZES.metropolis.pop, `Region ${SIZES.region.W}x${SIZES.region.H}, ${SIZES.region.pop} people, bigger than Metropolis`);
  const r = genWorld(1842, 'region'); ok(validate(r).ok && r.bldgs.length > 100, `a region generates ${r.bldgs.length} buildings and validates`);
  const s = createSim(1842, { size: 'region' }); ok(s.npcs.length >= SIZES.region.pop * 0.85, `a region town holds ${s.npcs.length} people`);
  let ms = Date.now(); for (let i = 0; i < 20; i++) genWorld(1000 + i, 'metropolis'); ms = (Date.now() - ms) / 20;
  ok(ms < 200, `metropolis generation averages ${ms.toFixed(1)} ms (door-cell cache instead of a per-tile building scan)`);
  let rm = Date.now(); for (let i = 0; i < 10; i++) genWorld(2000 + i, 'region'); rm = (Date.now() - rm) / 10;
  ok(rm < 400, `region generation averages ${rm.toFixed(1)} ms`);
}

{ // rotation and replay
  let rotBad = 0;
  for (const seed of [211, 422, 633]) {
    const w = genWorld(seed, 'large'), base = hist(w.tiles);
    for (let r = 0; r < 4; r++) if (hist(rotWorld(w, r).tiles) !== base) rotBad++;
  }
  ok(rotBad === 0, 'water and bridge counts survive all four camera rotations');
  const a = genWorld(1842, 'large'), b = genWorld(1842, 'large');
  ok(a.water === b.water && hist(a.tiles) === hist(b.tiles) && JSON.stringify(a.bldgs) === JSON.stringify(b.bldgs), 'the same seed, size and water layout replay identically');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
