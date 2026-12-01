// Per-size acceptance: generation, validation, and a 2-day run for several seeds. node tools/sizes.mjs [seedsPerSize]
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { validate, SIZES } from '../src/world.js';
const per = +process.argv[2] || 4; let fails = 0; const rows = [];
for (const size of Object.keys(SIZES)) {
  let pop = 0, stuck = 0, bad = 0, talks = 0, ms = 0, bl = 0;
  for (let i = 1; i <= per; i++) {
    const t0 = Date.now(), sim = createSim(i * 313, { size }); const v = validate(sim.world); if (!v.ok) { bad++; console.log('INVALID', size, i, v.errs.slice(0, 3)); }
    const last = new Map(sim.npcs.map(n => [n.id, sim.t]));
    for (let k = 0; k < 2 * 1440; k++) { tick(sim); for (const n of sim.npcs) if (!n.isPlayer && (n.st !== 'idle' || n.act !== 'idle')) last.set(n.id, sim.t); }
    stuck += sim.npcs.filter(n => !n.isPlayer && sim.t - last.get(n.id) > 360).length; pop += sim.npcs.length; talks += sim.stats.talks / 2; bl += sim.world.bldgs.length; ms += Date.now() - t0;
  }
  const row = { size, seeds: per, 'avg pop': Math.round(pop / per), 'avg bldgs': Math.round(bl / per), 'invalid worlds': bad, 'stuck people': stuck, 'talks/day': Math.round(talks / per), 'ms per seed (gen+2 days)': Math.round(ms / per) };
  rows.push(row); if (bad || stuck) fails++;
  if (row['avg pop'] < SIZES[size].pop * 0.85) { fails++; console.log('LOW POP', size); }
}
console.table(rows); process.exit(fails ? 1 : 0);
