// Pets: ownership, behaviour, needs, adoption, neglect. node tools/scenario3.mjs
import { createSim, tick } from '../src/sim.js';
import { petAction, petsOf, adoptionBuilding } from '../src/pets.js';
import { enterBuilding } from '../src/player.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, m) => { for (let i = 0; i < m; i++) tick(sim); };
{
  const sim = createSim(1842), hh = new Set(sim.npcs.map(n => n.home.id + ':' + n.unit)).size, owners = new Set(sim.pets.map(p => sim.byId[p.owner].home.id + ':' + sim.byId[p.owner].unit)).size;
  ok(sim.pets.length >= 8 && owners / hh > 0.18 && owners / hh < 0.5, `about a quarter of households keep pets: ${sim.pets.length} pets in ${owners} of ${hh} households`);
  ok(sim.pets.every(p => p.owner != null && sim.byId[p.owner].home.id === p.home), 'every pet lives where its owner lives');
  ok(sim.world.bldgs.some(b => b.kind === 'shelter') && sim.shelter.length >= 3, `the town has a shelter with ${sim.shelter.length} animals`);
  let maxD = 0, samples = 0; const dogs = sim.pets.filter(p => p.kind === 'dog' && !sim.byId[p.owner].isPlayer);
  for (let i = 0; i < 2 * 1440; i++) { tick(sim); if (i % 7) continue; for (const d of dogs) { const o = sim.byId[d.owner]; if (d.in == null && o.in == null && o.st === 'moving') { samples++; maxD = Math.max(maxD, Math.hypot(d.x - o.x, d.y - o.y)); } } }
  ok(dogs.length === 0 || samples === 0 || maxD < 6, `dogs stay with their walking owner (max gap ${maxD.toFixed(1)} tiles over ${samples} samples)`);
  const together = dogs.filter(d => d.in != null && sim.byId[d.owner].in === d.in).length, apart = dogs.filter(d => d.in != null && sim.byId[d.owner].in != null && sim.byId[d.owner].in !== d.in).length;
  ok(apart === 0, `a dog is never inside a building its owner is not in (${together} of ${dogs.length} dogs indoors with their owner now)`);
  const cats = sim.pets.filter(p => p.kind === 'cat'); ok(cats.every(c => c.in === c.home || c.in == null), 'cats are at home or roaming near it');
  ok(sim.pets.filter(p => !sim.byId[p.owner].isPlayer).every(p => p.needs.food > 5), 'NPC owners keep their pets fed');
}
{
  const sim = createSim(1842), p = sim.player, sh = adoptionBuilding(sim); p.money = 500;
  const bad = petAction(sim, 'adopt', 0); ok(!bad.ok && /Go to/.test(bad.text), `cannot adopt away from the shelter (${bad.text})`);
  enterBuilding(sim, sh.id); for (let i = 0; i < 600 && p.in !== sh.id; i++) tick(sim);
  const fee = sim.shelter[0].fee, m0 = p.money, r = petAction(sim, 'adopt', 0);
  ok(r.ok && p.money === m0 - fee && petsOf(sim, p).length === 1, `adopting costs the fee ($${fee}) and gives a pet: ${r.text}`);
  const pet = petsOf(sim, p)[0]; pet.needs.food = 20; p.in = pet.in;
  const f = petAction(sim, 'feed', pet.id); ok(f.ok && pet.needs.food === 100, 'feeding restores food');
  const pl = petAction(sim, 'play', pet.id); ok(pl.ok && pet.needs.play === 100, 'playing works');
  const v = petAction(sim, 'vet', pet.id); ok(!v.ok, `the vet visit needs the clinic (${v.text})`);
  const lost0 = sim.stats.petsLost || 0; p.in = null; pet.needs.food = 0; run(sim, 3 * 1440 + 30);
  ok(pet.away && (sim.stats.petsLost || 0) === lost0 + 1 && sim.facts.some(x => x.kind === 'lostpet' && x.public), 'a pet that is never fed runs away and it becomes public news');
  ok(petsOf(sim, p).length === 0, 'the runaway is no longer yours');
  const st = createSim(7), p2 = st.player, r2 = petAction(st, 'starter', 'cat', 'Miso'); ok(r2.ok && petsOf(st, p2)[0].name === 'Miso', 'a starter pet from the creator is named as chosen');
}
for (const size of ['hamlet', 'city']) { const sim = createSim(3, { size }); ok(sim.pets.length > 0 && !!adoptionBuilding(sim), `${size}: pets exist (${sim.pets.length}) and adoption is possible`); }
process.exit(fails ? 1 : 0);
