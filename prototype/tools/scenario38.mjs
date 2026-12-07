// Slice 46: a town that knows what water it has — landmark, placed cues and history.
// node tools/scenario38.mjs
import { readFileSync } from 'node:fs';
import { genWorld, validate, rotWorld, waterPattern, WATER_NAMES, WATER_CUES, WATER_LIGHT, T, walkable } from '../src/world.js';
import { createSim } from '../src/sim.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const seedFor = p => { for (let s = 1; s < 500; s++) if (waterPattern(s) === p) return s; return -1; };

{ // every layout has a landmark, a name and its own cues
  for (const p of Object.keys(WATER_NAMES)) {
    const s = seedFor(p); ok(s > 0, `${p} has a seed (${s})`);
    const w = genWorld(s, 'large');
    ok(w.water === p && w.waterName === WATER_NAMES[p], `${p}: the world names its water (${w.waterName})`);
    ok(w.bldgs.some(b => b.kind === 'light') && w.landmarkName === (WATER_LIGHT[p] || 'Maple Point Lighthouse'), `${p}: a landmark exists (${w.landmarkName})`);
    const light = w.bldgs.find(b => b.kind === 'light');
    ok(light && w.tiles[light.y * w.W + light.x] === T.BLDG && (p === 'meadow' || light.x > Math.min(...w.riverX)), `${p}: the landmark sits past the last water band`);
    ok(w.landmarks.length === WATER_CUES[p].length && w.landmarks.every((q, i) => q.kind === WATER_CUES[p][i]), `${p}: placed cues ${w.landmarks.map(q => q.kind).join(' + ')}`);
    ok(w.landmarks.every(q => walkable(w, Math.floor(q.x), Math.floor(q.y)) && w.tiles[Math.floor(q.y) * w.W + Math.floor(q.x)] !== T.WATER), `${p}: cues stand on dry, walkable land`);
    ok(validate(w).ok, `${p}: the world still validates`);
  }
}

{ // history follows the water, not just the theme
  const meadow = createSim(seedFor('meadow'), { size: 'large' });
  const h = meadow.history, all = [h.origin, ...h.events.map(e => e.text)].join(' ');
  ok(!/river|ferry|bridge|harbour|flood/i.test(all), `a meadow's founding and archive never claim a river (${h.origin})`);
  ok(/crossroads|green|well|market/.test(h.origin), `it claims dry ground instead`);
  const lake = createSim(seedFor('lake'), { size: 'large' });
  ok(/lake|landing|quay|boat/.test(lake.history.origin), `a lake's founding names the lake (${lake.history.origin})`);
  ok(lake.history.events.some(e => /Regatta|quay/i.test(e.title + e.text)), 'and has a lake event in the archive');
  const foreign = { meadow: /river|flood|harbour|canal/i, lake: /river rose|harbour wall/i, canal: /river rose|harbour wall/i, delta: /river rose|harbour wall/i, fork: /river rose|harbour wall/i };
  for (const [wp, re] of Object.entries(foreign)) { const s = createSim(seedFor(wp), { size: 'large' }), text = [s.history.origin, ...s.history.events.map(e => e.text)].join(' '); ok(!re.test(text), `${wp}: the archive never claims another layout's water`); }
  ok(readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8').includes('sim.world.waterName'), 'the property panel reads the water name from the world');
}

{ // rotation and replay do not lose the cues
  const s = seedFor('delta'), w = genWorld(s, 'large');
  for (let r = 1; r < 4; r++) ok(rotWorld(w, r).landmarks.length === w.landmarks.length, `rotation ${r} keeps the cues`);
  const b = genWorld(s, 'large');
  ok(JSON.stringify(w.landmarks) === JSON.stringify(b.landmarks) && w.landmarkName === b.landmarkName, 'the same seed places the same cues');
  const a = createSim(s, { size: 'large' }), c = createSim(s, { size: 'large' });
  ok(a.history.origin === c.history.origin && JSON.stringify(a.history.events) === JSON.stringify(c.history.events), 'the same seed tells the same founding story');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
