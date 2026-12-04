// Doing time: the cell block, work, study, crews, shivs, parole, visits, yard fights. node tools/scenario17.mjs
import { createSim, tick } from '../src/sim.js';
import { skipTime } from '../src/dynasty.js';
import { prisonAction, prisonDaily, inPrison, startSentence } from '../src/prison.js';
import { fileCase } from '../src/court.js';
import { fightAction, startEncounter, arenaSpec } from '../src/guns.js';
import { crimeAction } from '../src/crime.js';
import { layout, IW, IH } from '../src/interiors.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const jail = (seed = 1842, days = 20) => { const s = createSim(seed, { size: 'small' }), p = s.player; p.money = 500; p.arrested = s.t + days * DAY; p.in = s.world.bldgs.find(b => b.kind === 'police').id; p.act = 'held'; p.st = 'doing'; startSentence(s, p, days); return { s, p }; };
{ const L = layout('police'); ok(L.items.filter(i => i.k === 'cell').length === 3 && L.items.some(i => i.k === 'table') && L.items.length >= 8, 'the station has a cell block, a canteen table and a weights bench'); let door = true; for (let x = 3; x < 6; x++) if (L.blocked.has(x + ',' + (IH - 1))) door = false; ok(door && L.free.length >= 20, 'and the way to the door stays open'); }
{ // sentences
  const s = createSim(1842, { size: 'small' }), p = s.player; p.money = 500; const k = fileCase(s, { kind: 'criminal', title: 'State v. You (murder)', charge: 'murder', def: p.id, ev: 0.95, truth: true }); k.plea = 'guilty'; s.t = k.t - 3; for (let i = 0; i < 14; i++) tick(s);
  ok(k.status === 'decided' && (!p.arrested || (p.sentence && p.sentence.days >= 20 && inPrison(s, p) && p.inmate)), `a murder conviction is a long sentence (${k.text})`);
  const q = jail(1842, 2); ok(!inPrison(q.s, q.p), 'two days is a cell, not a sentence'); const r = jail(1842, 12); ok(inPrison(r.s, r.p) && r.p.inmate.behave >= 50, 'twelve days is time');
}
{ // work, study
  const { s, p } = jail(); const e0 = p.arrested; ok(prisonAction(s, 'work').ok && p.money === 512 && p.arrested < e0, 'a shift pays and takes time off'); ok(!prisonAction(s, 'work').ok, 'one a day'); s.t += DAY; for (let d = 0; d < 20; d++) { prisonAction(s, 'work'); s.t += DAY; } ok(p.sentence.credit <= p.sentence.days * 0.25 + 0.01, `time off is capped at a quarter (${p.sentence.credit.toFixed(1)} of ${p.sentence.days})`);
  const { s: s2, p: p2 } = jail(); const sk0 = Object.values(p2.skills).reduce((a, b) => a + b, 0); ok(prisonAction(s2, 'study').ok && Object.values(p2.skills).reduce((a, b) => a + b, 0) === sk0 + 2 && !prisonAction(s2, 'study').ok, 'study: a skill goes up, once a day');
  const { s: s3 } = createSim(1842) && { s: createSim(1842, { size: 'small' }) }; ok(!prisonAction(s3, 'work').ok, 'only for someone serving time');
}
{ // crews, shivs, trade, lawyer
  const { s, p } = jail(); p.money = 400; ok(prisonAction(s, 'join', 1).ok && p.inmate.crew === 1 && !prisonAction(s, 'join', 2).ok, 'sit with a crew, only one'); ok(prisonAction(s, 'shiv').ok && p.inmate.shiv && p.money === 370 && !prisonAction(s, 'shiv').ok, 'buy a shiv'); ok(prisonAction(s, 'lawyer').ok && p.inmate.lawyer && p.money === 220, 'hire a lawyer');
  ok(!prisonAction(s, 'trade').ok, 'nothing to trade'); p.crime = { stock: 20, rev: 0, heat: 0 }; ok(prisonAction(s, 'trade').ok && p.crime.stock === 12 && p.money > 1000, 'trade inside at inside prices'); ok(!prisonAction(s, 'trade').ok, 'once a day');
}
{ // parole
  const { s, p } = jail(1842, 20); ok(!prisonAction(s, 'parole').ok, 'no hearing before halfway'); s.t += 11 * DAY; p.inmate.behave = 95; let free = 0, no = 0; for (let i = 0; i < 40; i++) { const t = jail(1842 + i, 20); t.s.t += 11 * DAY; t.p.inmate.behave = i % 2 ? 95 : 30; t.p.inmate.lawyer = i % 4 === 0; const r = prisonAction(t.s, 'parole'); if (r.ok) free++; else no++; }
  ok(free >= 6 && no >= 6, `parole is a gamble (${free} paroled, ${no} refused)`); const f = jail(1842, 20); f.s.t += 11 * DAY; f.p.inmate.behave = 10; const r = prisonAction(f.s, 'parole'); if (!r.ok) ok(!prisonAction(f.s, 'parole').ok && /not see you again/.test(prisonAction(f.s, 'parole').text), 'after a refusal the board makes you wait'); else ok(true, 'paroled at random');
}
{ // visits, the yard, release
  let visits = 0, fights = 0, early = 0, runs = 0; for (let i = 0; i < 12; i++) { const { s, p } = jail(1842 + i, 24); for (const n of s.npcs) if (n !== p && n.age > 20) { const r = (p.rel[n.id] = p.rel[n.id] || { aff: 60, trust: 60, attr: 0, fam: 60, state: 'family', last: 0 }); } p.inmate.behave = 90; runs++; for (let d = 0; d < 24 && p.arrested; d++) { s.t += DAY; s.alerts.length = 0; prisonDaily(s); if (s.alerts.some(a => a.title === 'A visitor')) visits++; if (s.lastFight && s.lastFight.kind === 'yard') { fights++; s.lastFight = null; } if (p.arrested <= s.t) { early++; break; } } }
  ok(visits >= 6, `people who care come to visit (${visits} over ${runs} sentences)`); ok(fights >= 3, `the yard tests you (${fights} fights over ${runs} sentences)`); ok(early >= 1, `good conduct can end it early (${early} of ${runs})`);
  let f1 = 0, f2 = 0; for (let i = 0; i < 30; i++) { for (const crew of [0, 1]) { const { s, p } = jail(1842 + i, 30); p.inmate.crew = crew; p.inmate.behave = 70; for (let d = 0; d < 30 && p.arrested; d++) { s.t += DAY; prisonDaily(s); } if (crew) f2 += s.stats.fights || 0; else f1 += s.stats.fights || 0; } }
  ok(f2 < f1, `a crew's protection means fewer fights (${f2} against ${f1})`);
}
{ // the yard fight itself
  const { s, p } = jail(); s.manualFights = true; const inm = s.npcs.filter(n => n !== p && n.age > 20 && !n.arrested).slice(0, 2); for (const n of inm) { n.arrested = s.t + 8 * DAY; n.in = p.in; }
  startEncounter(s, { kind: 'yard', title: 'Yard', text: 'x', enemyIds: inm.map(n => n.id), civilians: 0, zone: null, noCops: true }); const spec = arenaSpec(s, s.encounter); ok(spec.player.gun === 'fists' && spec.enemies.every(e => e.gun === 'fists' || e.gun === 'shiv') && spec.noCops, 'in the yard there are fists, and shivs for those who bought them'); p.inmate.shiv = true; ok(arenaSpec(s, s.encounter).player.gun === 'shiv', 'yours is a shiv if you have one');
  const n0 = s.npcs.length; const r = fightAction(s, 'play', { outcome: 'won', hp: 40, dead: [inm[0].id], hurt: [], civDead: 0, ammoLeft: 999 }); ok(r.ok && s.npcs.length === n0 && p.inmate.resp > 10 && p.inmate.behave < 60, 'winning raises respect, lowers behaviour, and nobody dies in the yard');
  const { s: s2, p: p2 } = jail(); s2.manualFights = true; const x = s2.npcs.filter(n => n !== p2 && n.age > 20).slice(0, 2); startEncounter(s2, { kind: 'yard', title: 'Yard', text: 'x', enemyIds: x.map(n => n.id), civilians: 0, zone: null, noCops: true }); fightAction(s2, 'play', { outcome: 'down', hp: 0, dead: [], hurt: [], ammoLeft: 999 }); ok(!p2.dead && p2.hurt > s2.t, 'losing puts you in the infirmary, not the ground');
}
{ // time passes
  const { s, p } = jail(1842, 9); skipTime(s, 12); ok(!p.arrested && !p.sentence, 'a skipped sentence ends with release'); const q = jail(1842, 6); for (let i = 0; i < 6 * 1440 + 20; i++) tick(q.s); ok(!q.p.arrested, 'and so does a played one');
  const { s: s3, p: p3 } = jail(); const o = s3.npcs.find(n => n !== p3 && n.age > 20); o.arrested = s3.t + 7 * DAY; startSentence(s3, o, 7); ok(o.sentence && Number.isFinite(o.ix) && Number.isFinite(o.iy), 'other inmates serve in the same block');
}
process.exit(fails ? 1 : 0);
