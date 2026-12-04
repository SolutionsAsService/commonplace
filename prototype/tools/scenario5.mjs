// Families: kinship, ageing, births, deaths, inheritance, the player's own family, divorce settlement. node tools/scenario5.mjs
import { createSim, tick } from '../src/sim.js';
import { familyDaily, familyAction, die, parentsOf, childrenOf, siblingsOf, treeOf, lastOf } from '../src/family.js';
import { makeCouple, breakUp } from '../src/romance.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const jump = (sim, days) => { for (let i = 0; i < days; i++) { sim.t += DAY; familyDaily(sim); } };

{ // the opening
  const s = createSim(1842), kids = s.npcs.filter(n => n.age < 18), linked = kids.filter(k => k.parents.length);
  ok(linked.length / kids.length > 0.9, `${linked.length} of ${kids.length} children have parents`);
  ok(s.npcs.every(n => n.parents.every(p => s.byId[p].children.includes(n.id)) && n.children.every(c => s.byId[c].parents.includes(n.id))), 'parent and child links agree both ways');
  ok(s.npcs.every(n => parentsOf(s, n).every(p => p.age >= n.age + 14)), 'every parent is at least 14 years older');
  const sibs = kids.filter(k => siblingsOf(s, k).length); ok(sibs.length > 0 && sibs.every(k => siblingsOf(s, k).every(x => x.parents.some(p => k.parents.includes(p)))), `siblings share a parent (${sibs.length} children have siblings)`);
  const grown = s.npcs.filter(n => n.age >= 22 && n.parents.length); ok(grown.length >= 2, `${grown.length} grown-up children are linked to parents who live elsewhere`);
  const t = treeOf(s, s.npcs.find(n => n.children.length && n.parents.length) || s.npcs[0]); ok(t.me && Array.isArray(t.kids), 'a family tree can be walked');
}
{ // ageing
  const s = createSim(1842), before = new Map(s.npcs.map(n => [n.id, n.age]));
  jump(s, 366); const gone = new Set(s.dead);
  const grew = s.npcs.filter(n => before.has(n.id)).every(n => n.age === before.get(n.id) + 1);
  ok(grew, 'everyone alive is exactly one year older after 366 days');
  ok(s.npcs.every(n => n.stage === (n.age < 3 ? 'infant' : n.age < 13 ? 'child' : n.age < 18 ? 'teen' : n.age < 30 ? 'young adult' : n.age < 50 ? 'adult' : n.age < 65 ? 'middle-aged' : 'senior')), 'life stage always matches age');
  ok(s.npcs.filter(n => n.age >= 72 && !n.cast).every(n => !n.job), 'nobody over 72 still works (owners retire at 72, everyone else at 66)');
  ok(s.npcs.filter(n => before.get(n.id) === 17 && n.age === 18).every(n => n.role === 'Between jobs' || n.job), 'new adults look for work');
}
{ // twenty years of demographics
  const s = createSim(21), p0 = s.npcs.length; jump(s, 365 * 20);
  ok(s.stats.births >= 8 && s.stats.deaths >= 3, `20 years: ${s.stats.births} births, ${s.stats.deaths} deaths, population ${p0} -> ${s.npcs.length}`);
  ok(s.npcs.length > p0 * 0.6 && s.npcs.length < p0 * 2, 'the town neither dies out nor explodes');
  ok(s.npcs.every(n => n.alive !== false) && s.dead.every(id => s.byId[s.dead.indexOf(id) >= 0 ? id : 0].alive === false) && s.dead.every(id => !s.npcs.includes(s.byId[id])), 'the dead are out of the town and marked dead');
  ok(s.npcs.every(n => !n.hh || n.hh.every(m => m.alive !== false)), 'no household still lists someone who died');
  const babies = s.npcs.filter(n => n.age < 3); ok(babies.every(b => b.parents.length >= 1 && b.home && b.in != null || b.in == null), `${babies.length} infants all have parents`);
  ok(s.npcs.every(n => n.age >= 0 && n.age < 110), 'no impossible ages');
  const veryOld = s.npcs.filter(n => n.age > 100).length; ok(veryOld <= 1, `old age ends: ${veryOld} people over 100`);
  for (let i = 0; i < 1440; i++) tick(s); ok(babies.every(b => b.alive === false || b.in === b.home.id), 'a day later every infant is still at home');
}
{ // death and inheritance
  const s = createSim(1842), elder = s.npcs.find(n => n.age >= 50 && !n.cast && n.spouse != null && n.children.length && n.home.kind === 'house');
  if (!elder) { ok(false, 'found an elder with a spouse and children'); } else {
    const sp = s.byId[elder.spouse]; elder.money = 400; sp.money = 100; const m0 = sp.money, jobs0 = !!elder.job;
    die(s, elder);
    ok(!s.npcs.includes(elder) && sp.spouse == null && sp.money === m0 + 400, `the spouse inherits the money ($${sp.money}) and is widowed`);
    ok(s.facts.some(f => f.kind === 'death' && f.subjects[0] === elder.id && f.public), 'the death becomes public news');
    ok(s.estates.length === 1 && s.estates[0].to.length === 1, 'the estate is recorded');
  }
  const lone = s.npcs.find(n => n.age >= 40 && !n.cast && !n.isPlayer && n.home.kind === 'house' && n.home !== s.player.home), pl = s.player;
  if (lone) { lone.hh = [lone]; lone.spouse = null; for (const k of Object.keys(s.couples)) if (s.couples[k].a === lone.id || s.couples[k].b === lone.id) delete s.couples[k];
    pl.money = 0; lone.parents = lone.parents || []; pl.children = pl.children || []; lone.children = [pl.id]; pl.parents = [lone.id]; lone.spouse = null; lone.money = 600;
    die(s, lone);
    ok(pl.money === 600 && (pl.inherited || []).includes(lone.home.id), `the player inherits $600 and ${lone.home.name}`);
    const r = familyAction(s, 'house', lone.home.id); ok(r.ok && pl.home === lone.home && pl.hh.includes(pl), 'the player can move into the inherited house');
    for (let i = 0; i < 1440; i++) tick(s); ok(pl.home === lone.home && s.npcs.includes(pl), 'a day passes in the new home');
  } else ok(false, 'found a lone elder in a house');
}
{ // the player starts a family
  const s = createSim(1842), p = s.player, sp = s.npcs.find(n => n.sex === 'm' && n.age >= 28 && n.age <= 40 && !n.cast && !n.spouse && n.home !== p.home);
  makeCouple(s, p, sp, 'married'); p.spouse = sp.id; sp.spouse = p.id;
  const no = familyAction(s, 'try'); ok(!no.ok && /live with you/.test(no.text), `they must live together first (${no.text})`);
  sp.home = p.home; sp.unit = p.unit; sp.hh = p.hh = [...new Set([...(p.hh || [p]), sp])];
  const r = familyAction(s, 'try', undefined, 'Juniper'); ok(r.ok && s.preg.length === 1, `a pregnancy starts: ${r.text}`);
  ok(!familyAction(s, 'try').ok, 'a second attempt is refused while one is under way');
  jump(s, 271); const kid = s.npcs.find(n => n.name.startsWith('Juniper'));
  ok(kid && kid.age === 0 && kid.parents.includes(p.id) && kid.home === p.home && p.children.includes(kid.id), `the baby arrives with the chosen name: ${kid && kid.name}`);
  ok(lastOf(kid) === lastOf(sp), 'the child takes the father\'s surname');
  ok(s.alerts.some(a => a.kind === 'birth'), 'the player is told');
  // adoption path: two men
  const s2 = createSim(1842), p2 = s2.player; p2.sex = 'm'; const sp2 = s2.npcs.find(n => n.sex === 'm' && n.age >= 28 && n.age <= 40 && !n.cast && n.home !== p2.home);
  makeCouple(s2, p2, sp2, 'married'); p2.spouse = sp2.id; sp2.spouse = p2.id; sp2.home = p2.home; sp2.unit = p2.unit; sp2.hh = p2.hh = [...new Set([...(p2.hh || [p2]), sp2])]; p2.money = 100;
  ok(!familyAction(s2, 'try').ok, 'adoption needs $400'); p2.money = 500; const a = familyAction(s2, 'try'); ok(a.ok && p2.money === 100, 'adoption costs $400');
  jump(s2, 31); const ad = s2.npcs.find(n => n.parents.includes(p2.id)); ok(ad && ad.age === 3 && ad.home === p2.home, 'an adopted child of three joins the household');
}
{ // divorce settlement
  const s = createSim(1842), c = Object.values(s.couples).find(x => x.stage === 'married'), a = s.byId[c.a], b = s.byId[c.b];
  a.money = 900; b.money = 100; breakUp(s, a, b, 'divorce');
  ok(a.money === 500 && b.money === 500 && s.facts.some(f => f.kind === 'breakup' && /settlement/.test(f.note || '')), 'a divorce splits the savings evenly and says so');
}
process.exit(fails ? 1 : 0);
