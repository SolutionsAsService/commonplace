// Headless proofs: determinism, liveness, emergence. Run: node prototype/tools/headless.mjs [days]
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { factText, dayOf, hourOf } from '../src/state.js';
const days = +process.argv[2] || 3;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const a = createSim(1842), b = createSim(1842);
for (let i = 0; i < 1440; i++) { tick(a); tick(b); }
ok(snapshotHash(a) === snapshotHash(b), `replay hash identical after 24h (${snapshotHash(a)})`);
const c = createSim(7); for (let i = 0; i < 1440; i++) tick(c);
ok(snapshotHash(c) !== snapshotHash(a), 'different seed gives different town');
const sim = createSim(1842);
console.log('population', sim.npcs.length, 'buildings', sim.world.bldgs.length);
const startPos = new Map(sim.npcs.map(n => [n.id, 0])); const acts = {};
const t0 = Date.now(); let lastMoved = new Map(sim.npcs.map(n => [n.id, sim.t]));
for (let i = 0; i < days * 1440; i++) {
  tick(sim);
  for (const n of sim.npcs) { if (!n.isPlayer && (n.st !== 'idle' || n.act !== 'idle')) lastMoved.set(n.id, sim.t); acts[n.act] = (acts[n.act] || 0) + 1; }
}
console.log(`ran ${days} days in ${Date.now() - t0} ms`, sim.stats);
const stuck = sim.npcs.filter(n => !n.isPlayer && sim.t - lastMoved.get(n.id) > 360);
ok(stuck.length === 0, `no NPC idle for 6h (stuck: ${stuck.map(n => n.name).join(', ') || 'none'})`);
const avg = k => sim.npcs.reduce((s, n) => s + n.needs[k], 0) / sim.npcs.length;
ok(['hunger', 'energy', 'social', 'fun', 'hygiene'].every(k => avg(k) > 25), `mean needs stay healthy: ${['hunger','energy','social','fun','hygiene'].map(k => k + ' ' + avg(k).toFixed(0)).join(', ')}`);
ok(sim.stats.talks / days > 25, `${(sim.stats.talks / days).toFixed(0)} conversations per day`);
ok(sim.stats.gossip > 5, `rumours passed: ${sim.stats.gossip}, distorted: ${sim.stats.distorted}`);
const ids = new Set(); for (const n of sim.npcs) for (const id in n.know) ids.add(id);
const knowers = f => sim.npcs.filter(n => n.know[f.id]).length;
console.log('fact spread:', sim.facts.slice(0, 12).map(f => `${f.kind}(${knowers(f)})`).join(' '));
const kn = knowers(sim.facts[0]); ok(kn > 1 && kn < sim.npcs.length * 0.8, `the mayor's secret is known by ${kn} of ${sim.npcs.length}: not everyone knows everything`);
const day = sim.npcs.filter(n => !n.isPlayer); const out = day.filter(n => n.in == null).length;
console.log('acts', acts, 'outdoors now', out, 'hour', hourOf(sim.t).toFixed(1));
console.log('cases', sim.cases.map(c => `${c.open ? 'open' : 'closed'}:${c.arrested ?? '-'}`).join(' '), 'thefts', sim.stats.thefts, 'arrests', sim.stats.arrests, 'romances', sim.stats.romances);
console.log(sim.events.filter(e => ['arrest', 'case', 'romance', 'theft'].includes(e.kind)).slice(0, 8).map(e => ' - ' + e.text).join('\n'));
process.exit(fails ? 1 : 0);
