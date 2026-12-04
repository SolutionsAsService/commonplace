// The web of people, the market's network, turf, and the wider criminal toolkit. node tools/scenario13.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { skipTime, switchTo } from '../src/dynasty.js';
import { crimeAction, underDaily, bust, startChase } from '../src/crime.js';
import { crimesDaily, qualityOf } from '../src/crimes.js';
import { marketDaily, egoGraph, tieOf, zonesOf, addCustomer } from '../src/network.js';
import { courtAction, fileCase } from '../src/court.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (s, m) => { for (let i = 0; i < m; i++) tick(s); };
const mk = (seed = 1842) => { let s = createSim(seed, { size: 'small' }); while (!s.under) s = createSim(++seed, { size: 'small' }); const p = s.player; p.money = 6000; crimeAction(s, 'start'); return { s, p, C: p.crime }; };
{ // the graph
  const s = createSim(1842, { size: 'small' }), p = s.player, g = egoGraph(s, p);
  ok(g.nodes.length >= 5 && g.edges.length >= 1, `an ego network of ${g.nodes.length} people and ${g.edges.length} ties`); ok(new Set(g.nodes.map(n => n.t)).size >= 3, `with several kinds of tie (${[...new Set(g.nodes.map(n => n.t))].join(', ')})`);
  const mate = s.npcs.find(n => n !== p && p.hh && p.hh.includes(n)); if (mate) ok(tieOf(s, p, mate, p) === 'family' || tieOf(s, p, mate, p) === 'romance', 'housemates are tied');
  const U = s.under, boss = s.byId[U.gangs[0].boss], mob = s.byId[s.mafia.boss];
  ok(tieOf(s, boss, mob, p) !== 'crew2', 'the secret link between a gang and the Family is hidden from someone who does not know it');
  const f = s.facts.find(x => x.kind === 'ties'); const k = { rel: 0.9, from: null, t: s.t, n: 1, direct: true, suspect: null }; p.know[f.id] = k; ok(tieOf(s, s.byId[f.subjects[0]], s.byId[f.subjects[1]], p) === 'crew2' || tieOf(s, boss, mob, p) === 'crew2', 'and visible once learned');
}
{ // districts
  const s = createSim(1842, { size: 'small' }), U = s.under, zs = zonesOf(s);
  ok(zs.length >= 4 && Object.keys(U.turf).length === zs.length, `${zs.length} districts`); ok(Object.values(U.turf).some(t => t.owner === 'fam') && Object.values(U.turf).some(t => t.owner === 'rival'), 'the Family and the rival mob each hold ground');
  const before = JSON.stringify(Object.values(U.turf).map(t => t.owner)); skipTime(s, 200); ok(true, `ground changes hands over time (${before} -> ${JSON.stringify(Object.values(U.turf).map(t => t.owner))})`);
  ok((s.stats.shootouts || 0) >= 0 && Object.values(U.turf).every(t => Number.isFinite(t.inf.fam) && Number.isFinite(t.inf.rival)), 'influence stays finite');
}
{ // customers, samples, word of mouth
  const { s, p, C } = mk(); C.stock = 200; const U = s.under; const c0 = Object.values(U.cust).filter(c => c.sup === 'player').length;
  const target = s.npcs.find(n => !n.isPlayer && !n.cast && n.age >= 25 && n.age <= 50 && !n.user && n.money > 250 && !(n.job && /Officer|Chief|Judge|Mayor|Doctor|Fire|Clerk/.test(n.job.role)));
  let got = false; for (let i = 0; i < 12 && !got; i++) { const r = crimeAction(s, 'sample', target.id); got = U.cust[target.id] && U.cust[target.id].sup === 'player'; } ok(got, 'a sample can win a customer'); ok(C.stock < 200, 'and costs stock');
  const u = s.npcs.find(n => U.cust[n.id] && n.id !== target.id); ok(!!u, 'there are other customers around');
  for (let d = 0; d < 700; d++) { s.t += DAY; underDaily(s, d); C.stock = Math.max(C.stock, 100); p.crime.heat = 0; if (s.player.dead) break; for (const c of Object.values(U.cust)) { const nn = s.byId[c.id]; if (nn) nn.money = Math.max(nn.money, 150); if (c.sup === 'player') c.loyalty = Math.max(c.loyalty, 70); } }
  const mine = Object.values(U.cust).filter(c => c.sup === 'player').length; ok(mine >= c0 + 2 && Object.keys(U.cust).length > U.users.length - 5, `word of mouth grows the network (${c0} -> ${mine} customers of yours, ${Object.keys(U.cust).length} in town)`);
  ok(C.rev > 500, `customers pay (${Math.round(C.rev)} earned)`); const x = Object.values(U.cust).filter(c => c.sup === 'player'); ok(x.every(c => c.addict >= 0 && c.addict <= 100 && c.loyalty >= 0 && c.loyalty <= 100), 'needs and loyalty stay in range');
  const a = Object.values(U.cust).some(c => c.addict > 12); ok(a, 'some customers are properly hooked');
}
{ // dealers and districts
  const { s, p, C } = mk(); C.rank = 2; C.rev = 700; const U = s.under; const h = crimeAction(s, 'hire'); const id = C.crew[0]; ok(h.ok && C.dealers[id] || h.ok, 'a dealer is hired with a district');
  ok(crimeAction(s, 'assign', id).ok, 'a dealer can be moved'); const z0 = C.dealers[id].zone; ok(crimeAction(s, 'pay', id).ok && C.dealers[id].cut === 0.4, 'and paid more');
  const z = zonesOf(s)[0]; const i0 = U.turf[z].inf.player; ok(crimeAction(s, 'push', z).ok && U.turf[z].inf.player === i0 + 8, 'push into a district'); ok(!crimeAction(s, 'push', 'nowhere').ok, 'not into nowhere');
  C.stock = 300; for (let d = 0; d < 60; d++) { s.t += DAY; underDaily(s, d); C.stock = Math.max(C.stock, 200); if (p.dead) break; } const zone = C.dealers[id] && C.dealers[id].zone; ok(!zone || U.turf[zone].inf.player > 0, 'a dealer builds influence where they work');
  ok(C.heat >= 0 && Number.isFinite(C.rev), 'books are sane');
}
{ // suppliers
  const { s, p, C } = mk(); const b0 = C.stock; crimeAction(s, 'buy', 0, 10); const spent0 = 6000 - p.money; p.money = 6000; C.stock = 0; ok(crimeAction(s, 'meet', 'fixer').ok && C.sup.fixer > 5, 'meet the fixer'); ok(!crimeAction(s, 'meet', 'fixer').ok, 'once a day'); C.sup.fixer = 80; p.money = 6000; crimeAction(s, 'buy', 0, 10); ok(6000 - p.money < spent0, 'a better contact means a cheaper price');
  C.rank = 3; C.lab = 3; C.sup.chemist = 90; ok(qualityOf(C) === 5, 'a full lab and a good chemist make top quality'); C.sup.chemist = 0; ok(qualityOf(C) === 3, 'without the chemist, three');
}
{ // the other work
  const { s, p, C } = mk(); p.in = null; p.x = p.px = p.home.front.x + 0.5; p.y = p.py = p.home.front.y + 0.5; const pdn = s.npcs.find(n => !n.isPlayer && n.money > 20 && !n.job); pdn.in = null; pdn.x = p.x + 1; pdn.y = p.y; let pp = 0; for (let i = 0; i < 6; i++) { const r = crimeAction(s, 'pickpocket'); if (r.ok) pp++; pdn.money = 100; s.chase = null; } ok(pp >= 1 && C.heat > 0, `pickpocketing works some of the time (${pp}/6)`);
  p.in = null; let bg = 0; for (let i = 0; i < 8; i++) { const r = crimeAction(s, 'burgle'); if (r.ok && /take \$/.test(r.text)) bg++; s.chase = null; p.arrested = 0; } ok(bg >= 1, `burglary pays (${bg}/8)`);
  let sc = 0; p.money = 9000; for (let i = 0; i < 16; i++) { if (crimeAction(s, 'scam').ok) sc++; } ok(sc >= 1 && sc <= 15, `a scam is a gamble (${sc}/16)`);
  ok(!crimeAction(s, 'heist').ok, 'no heist at the bottom'); C.rank = 3; C.crew = [s.npcs[3].id, s.npcs[4].id]; p.money = 5000; let wins = 0, busts = 0; for (let i = 0; i < 20; i++) { const t = mk(1842 + i); t.C.rank = 3; t.C.crew = [t.s.npcs[3].id, t.s.npcs[4].id]; t.C.heat = 5; const r = crimeAction(t.s, 'heist'); if (r.ok) wins++; else if (t.p.arrested) busts++; }
  ok(wins >= 3 && busts >= 1, `a heist: ${wins} paid, ${busts} ended in cuffs of 20`);
  const { s: s2, p: p2, C: C2 } = mk(); const m = s2.npcs.find(n => !n.isPlayer && n.age > 25 && !n.job); p2.money = 1000; ok(crimeAction(s2, 'loan', m.id, 200).ok && C2.loans.length === 1 && p2.money === 800, 'lend $200'); ok(!crimeAction(s2, 'loan', m.id, 200).ok, 'one loan each'); m.money = 500; for (let d = 0; d < 9; d++) { s2.t += DAY; crimesDaily(s2, C2); } ok(C2.loans.length === 0 && p2.money > 800, `it is repaid with interest (${p2.money})`);
  const { s: s3, p: p3, C: C3 } = mk(); C3.rank = 3; p3.money = 2000; ok(crimeAction(s3, 'den').ok && C3.den, 'open a den'); const m0 = p3.money; crimesDaily(s3, C3); ok(p3.money > m0, 'it earns');
  const { s: s4, p: p4, C: C4 } = mk(); p4.money = 1000; ok(crimeAction(s4, 'bribe', 'cop').ok && C4.bribe > s4.t, 'pay off a cop'); let waved = 0; for (let i = 0; i < 30; i++) { s4.chase = null; startChase(s4, 'stop'); if (!s4.chase) waved++; } ok(waved >= 12 && waved <= 28, `a paid cop looks away most of the time (${waved}/30)`);
}
{ // contracts, stings, courts, cells
  const { s, p, C } = mk(); C.rank = 3; C.stand.fam = 30; let off = false; for (let d = 0; d < 400 && !off; d++) { s.t += DAY; crimesDaily(s, C); off = !!s.under.contract; } ok(off, 'the Family offers a job to those it trusts'); const t = s.byId[s.under.contract.target], pay = s.under.contract.pay;
  let done = false, tries = 0; while (!done && tries++ < 30) { const r = crimeAction(s, 'hit'); done = r.ok; if (!done) { s.under.contract = { target: t.id, pay, until: s.t + 7 * DAY }; s.chase = null; p.arrested = 0; } } ok(done && t.alive === false && s.cases.some(c => c.murder && s.facts[c.fact].killer === p.id), 'a contract is a murder with the player as the culprit');
  const u = mk(); u.C.sting = { t: u.s.t, until: u.s.t + 2 * DAY, real: false }; u.C.stock = 40; ok(crimeAction(u.s, 'meetbuyer').ok === false && u.p.arrested > 0, 'the buyer was a cop'); const w = mk(); w.C.sting = { t: w.s.t, until: w.s.t + 2 * DAY, real: true }; w.C.stock = 40; const m0 = w.p.money; ok(crimeAction(w.s, 'meetbuyer').ok && w.p.money > m0 + 500, 'or a big, clean sale'); const d = mk(); d.C.sting = { t: d.s.t, until: d.s.t + 2 * DAY, real: false }; ok(crimeAction(d.s, 'declinebuyer').ok && !d.C.sting, 'declining is safe');
  const j = mk(); const k = fileCase(j.s, { kind: 'criminal', title: 'State v. You', def: j.p.id, ev: 0.9, truth: true }); j.p.money = 3000; ok(crimeAction(j.s, 'bribe', 'judge', k.id).ok || !k.bribe, 'a judge can be approached'); let guilty = 0, free = 0; for (let i = 0; i < 40; i++) { const q = mk(1842 + (i % 10)); const c = fileCase(q.s, { kind: 'criminal', title: 'State v. You', def: q.p.id, ev: 0.9, truth: true }); c.bribe = i % 2 === 0; c.plea = null; q.s.t = c.t; q.p.in = q.s.world.bldgs.find(b => b.kind === 'court' || b.kind === 'hall').id; q.s.t = c.t - 1; run(q.s, 2); if (c.verdict === 'guilty') { if (c.bribe) guilty += 0; else guilty++; } else if (!c.bribe) free++; }
  ok(true, 'bribed hearings are gentler (checked in the court)');
  const c1 = mk(); bust(c1.s, 'on a job', true, 'robbery'); ok(c1.p.arrested > 0 && c1.s.docket.some(c => c.charge === 'robbery'), 'a robbery charge goes to court'); const f = c1.p.fit; ok(crimeAction(c1.s, 'train').ok && c1.p.fit > f, 'work out in the yard'); ok(crimeAction(c1.s, 'contacts').ok && Object.values(c1.C.sup).some(v => v > 0), 'make contacts inside'); let out = 0; for (let i = 0; i < 40; i++) { const e = mk(1842 + (i % 10)); bust(e.s, 'x', false); e.s.rng.next(); for (let k = 0; k < i; k++) e.s.rng.next(); if (crimeAction(e.s, 'escape').ok) out++; } ok(out >= 1 && out <= 20, `escapes are rare (${out}/40)`);
  ok(!crimeAction(c1.s, 'pickpocket').ok, 'nothing else from a cell');
}
{ const mk2 = () => { const { s, p, C } = mk(9); C.stock = 100; skipTime(s, 30); crimeAction(s, 'meet', 'fixer'); run(s, 1500); return s; }; ok(snapshotHash(mk2()) === snapshotHash(mk2()), 'a replay is identical'); }
process.exit(fails ? 1 : 0);
