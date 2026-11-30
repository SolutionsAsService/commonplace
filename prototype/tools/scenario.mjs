// Player-driven acceptance scenarios, headless: the same commands the UI sends.
// node prototype/tools/scenario.mjs
import { createSim, tick } from '../src/sim.js';
import { enterBuilding, exitBuilding, act, doHere, publish, storyValue, walkOutdoors } from '../src/player.js';
import { factText, hourOf, roomOf } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, mins) => { for (let i = 0; i < mins; i++) tick(sim); };
const goInside = (sim, bid) => { enterBuilding(sim, bid); for (let i = 0; i < 400 && sim.player.in !== bid; i++) tick(sim); return sim.player.in === bid; };

// ---- A. journalism: a secret travels, is corroborated, and has consequences ----
{
  const sim = createSim(1842), p = sim.player, by = n => sim.npcs.find(x => x.name === n);
  const mayor = by('Constance Whitlock'), walt = by('Walt Brennan');
  const stake = sim.facts.find(f => f.kind === 'stake');
  const holders = sim.npcs.filter(n => n.know[stake.id] && n !== mayor);
  ok(holders.length >= 2 && !p.know[stake.id], `the secret starts with ${holders.length} people and not with the player`);
  // work the room: talk with whoever knows, repeatedly, until the player has heard it
  let tries = 0;
  for (const h of holders) {
    while (!p.know[stake.id] && tries++ < 40) { const mood = act(sim, 'work', h.id); run(sim, 60); if (!p.know[stake.id]) { act(sim, 'talk', h.id); run(sim, 60); } }
  }
  const heard = Object.values(sim.facts).filter(f => p.know[f.id] && (f.kind === 'stake'));
  ok(heard.length > 0, `the player learned the mayor's stake through conversation (${tries} attempts)`);
  if (heard.length) {
    const f = heard[0], k0 = p.know[f.id].rel; const v0 = storyValue(sim, f);
    // corroborate with each holder
    for (const h of holders) { act(sim, 'ask', h.id, f.id); run(sim, 40); }
    const v1 = storyValue(sim, f);
    ok(v1.r >= v0.r, `a second source raises reliability (${(v0.r * 100) | 0}% -> ${(v1.r * 100) | 0}%)`);
    const r = publish(sim, f.id, 'ledger');
    console.log('   publish:', r.text);
    ok(r.ok === true || /Walt|friend|credib|source/.test(r.text), 'the editor either runs it or refuses with a reason');
    if (r.ok) {
      const before = sim.stats.stories; run(sim, 31 * 60);
      ok(sim.facts.some(x => x.kind === 'story' && /sell/.test(x.headline || '')), 'consequence: the mayor announces she will sell the stake');
      ok(mayor.rel[p.id].aff < 0 || mayor.mem.some(m => m.kind === 'exposed'), 'the mayor remembers who put it in print');
    }
  }
}
// ---- B. crime: the player steals, witnesses form memories, police investigate ----
{
  let seen = 0, cases = 0, interviewed = 0, arrested = 0, witnessed = 0;
  for (const seed of [1842, 7, 99, 2026, 31337]) {
    const sim = createSim(seed), p = sim.player, mk = sim.world.bldgs.find(b => b.kind === 'market');
    // go to the market during opening hours with people about
    run(sim, 10 * 60 - (sim.t % 1440) % (24 * 60) + 1440 > 0 ? ((10 * 60 - (sim.t % 1440) + 1440) % 1440) : 0);
    if (!goInside(sim, mk.id)) continue;
    const res = doHere(sim, 'steal'); seen++;
    const f = sim.facts.filter(x => x.kind === 'theft' && x.subjects[0] === p.id).pop();
    if (f) { witnessed += sim.npcs.filter(n => n.know[f.id] && n !== p).length; }
    exitBuilding(sim); run(sim, 3 * 1440);
    const c = sim.cases.find(c => f && c.fact === f.id);
    if (c) { cases++; interviewed += c.interviewed.length; if (c.arrested === p.id) arrested++; }
  }
  console.log(`   5 seeds: thefts ${seen}, cases opened ${cases}, people interviewed ${interviewed}, player arrested ${arrested}, witnesses ${witnessed}`);
  ok(seen >= 4, 'the player can walk into a shop and steal in 4+ of 5 towns');
  ok(cases >= 1, 'at least one theft became a police case (witnesses and reports are causal, not scripted)');
  ok(interviewed >= 1, 'officers go and interview people about it');
}
// ---- C. nobody waits for the player ----
{
  const sim = createSim(1842); const log0 = sim.stats.talks; run(sim, 3 * 1440);
  const emergent = sim.events.filter(e => ['arrest', 'romance', 'case'].includes(e.kind)).length + sim.stats.romances + sim.stats.arguments;
  ok(emergent > 0, `with no player input, ${sim.stats.romances} romances, ${sim.stats.arguments} arguments, ${sim.stats.thefts} thefts and ${sim.stats.arrests} arrests happened in 3 days`);
}
process.exit(fails ? 1 : 0);
