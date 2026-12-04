// The courthouse: criminal trials, civil cases, small claims, hearings in person. node tools/scenario10.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { fileCase, courtAction, courtBuilding, judgeOf, myHearing } from '../src/court.js';
import { skipTime } from '../src/dynasty.js';
import { dowOf, DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const adults = (s, k = 3) => s.npcs.filter(n => !n.isPlayer && !n.cast && n.age >= 25 && n.age <= 55 && !(n.job && s.world.bldgs[n.job.bid].kind === 'court')).slice(0, k);
const until = (s, t) => { while (s.t < t) tick(s); };
{
  const s = createSim(1842, { size: 'small' }), ct = courtBuilding(s);
  ok(ct && ct.kind === 'court' && s.world.bldgs.filter(b => b.kind === 'court').length === 1, 'a small town has a courthouse');
  ok(judgeOf(s), 'there is someone on the bench'); ok(!createSim(1842, { size: 'hamlet' }).world.bldgs.some(b => b.kind === 'court') && courtBuilding(createSim(1842, { size: 'hamlet' })).kind === 'hall', 'a hamlet hears cases in the town hall');
  const [a, b, w] = adults(s); const c = fileCase(s, { kind: 'criminal', title: 'State v. Test', def: a.id, ev: 0.9, truth: true, witnesses: [w.id] });
  ok(dowOf(c.t) >= 1 && dowOf(c.t) <= 5 && c.t > s.t, 'a hearing is set on a weekday in the future');
  until(s, c.t - 5);
  ok([a, w].every(n => n.in === ct.id), `the accused and the witness are at the courthouse (${a.in}, ${w.in} of ${ct.id})`);
  const gal = c.gallery.map(i => s.byId[i]); ok(c.summoned, 'the hearing was called');
  until(s, c.t + 2); ok(c.status === 'decided' && /guilty/.test(c.verdict), `the judge decides: ${c.text}`);
  ok(s.facts.some(f => f.kind === 'verdict' && f.subjects[0] === a.id), 'the verdict becomes a public fact');
  ok(b.know && w.know[s.facts.findLast(f => f.kind === 'verdict').id], 'witnesses learn it');
}
{ // the player as plaintiff
  const s = createSim(1842, { size: 'small' }), p = s.player, [d] = adults(s, 1); p.money = 500;
  ok(!courtAction(s, 'sue', d.id, 50).ok, 'only set claim sizes'); const r = courtAction(s, 'sue', d.id, 300); ok(r.ok && p.money === 470, `filing costs $30 (${r.text})`);
  ok(!courtAction(s, 'sue', d.id, 100).ok, 'one claim at a time'); const c = s.docket[0];
  ok(courtAction(s, 'lawyer', c.id).ok && p.money === 320, 'a lawyer costs $150'); ok(!courtAction(s, 'lawyer', c.id).ok, 'but only once');
  ok(!skipTime(s, 30).ok && /hearing/.test(skipTime(s, 30).text), 'time cannot be skipped over your own hearing');
  ok(courtAction(s, 'withdraw', c.id).ok && c.status === 'decided', 'a claim can be withdrawn');
  p.money = 10; ok(!courtAction(s, 'sue', d.id, 100).ok, 'no filing without the fee');
}
{ // the player as the accused: a plea
  const s = createSim(1842, { size: 'small' }), p = s.player, ct = courtBuilding(s); p.money = 1000;
  const c = fileCase(s, { kind: 'criminal', title: 'State v. You', def: p.id, ev: 0.9, truth: true }); ok(courtAction(s, 'plea', c.id, 0).ok && c.plea === 'guilty', 'plead guilty');
  until(s, c.t - 3); ok(s.alerts.some(a => a.kind === 'hearing'), 'the player is told about the hearing');
  until(s, c.t + 2); ok(c.verdict === 'guilty' && (p.money < 1000 || p.arrested), `a guilty plea is a conviction (${c.text})`); ok((p.record || 0) === 1, 'it goes on the record');
  const d = createSim(1842, { size: 'small' }), q = d.player; const k = fileCase(d, { kind: 'criminal', title: 'State v. You', def: q.id, ev: 0.2, truth: false }); until(d, k.t + 2);
  ok(k.status === 'decided', `absent from your own hearing, it goes ahead without you (${k.text})`);
}
{ // a town that runs for a while
  const s = createSim(77, { size: 'small' }); skipTime(s, 120); const dk = s.docket || [];
  ok(dk.length >= 3, `the docket fills with disputes (${dk.length} in 120 days)`); ok(dk.filter(c => c.status === 'pending').every(c => c.t > s.t - DAY), 'nothing is overdue');
  ok(dk.every(c => c.status !== 'decided' || c.text), 'every decided case has a ruling'); ok(dk.filter(c => c.paid).every(c => c.paid <= c.claim), 'nobody pays more than claimed');
  const t = createSim(5, { size: 'small' }); for (let i = 0; i < 1440 * 12; i++) tick(t); ok(t.docket === undefined || t.docket.every(c => Number.isFinite(c.t)), `twelve days live: ${t.stats.arrests} arrests, ${(t.docket || []).length} cases`);
}
{ const mk = () => { const s = createSim(9, { size: 'small' }); skipTime(s, 60); for (let i = 0; i < 2000; i++) tick(s); return s; }; const a = mk(), b = mk(); ok(snapshotHash(a) === snapshotHash(b) && JSON.stringify((a.docket || []).map(c => c.text)) === JSON.stringify((b.docket || []).map(c => c.text)), 'a replay gives the same verdicts'); }
process.exit(fails ? 1 : 0);
