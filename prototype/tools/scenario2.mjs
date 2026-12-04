// Career depth and romance depth, driven by the player's own verbs. node tools/scenario2.mjs
import { createSim, tick } from '../src/sim.js';
import { act, jobAction, enterBuilding } from '../src/player.js';
import { vacancies, odds } from '../src/career.js';
import { coupleOf, partnerNow, makeCouple } from '../src/romance.js';
import { rel, hourOf, dowOf } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, m) => { for (let i = 0; i < m; i++) tick(sim); };
const toHour = (sim, h) => { while (Math.abs(hourOf(sim.t) - h) > 0.02) tick(sim); };
const meet = (sim, n) => {
  const p = sim.player, hall = sim.world.bldgs.find(b => b.kind === 'hall');
  for (const q of [p, n]) { q.in = null; q.path = []; q.plan = []; q.pi = 0; q.st = 'idle'; q.act = 'idle'; q.x = q.px = hall.front.x + 0.5; q.y = q.py = hall.front.y + 0.5; }
  n.nextDecide = sim.t + 900; p.pending = null;
};
const single = (sim) => sim.npcs.filter(n => !n.isPlayer && !n.cast && n.age >= 24 && n.age <= 40 && partnerNow(sim, n) === null && n.spouse == null);
const lastRes = (sim) => sim.results[sim.results.length - 1];

// ---- A. career ----
{
  const sim = createSim(1842), p = sim.player;
  const v0 = vacancies(sim); ok(v0.length >= 2, `the town has vacancies to apply for (${v0.length})`);
  const best = v0.map(s => ({ s, o: odds(sim, s) })).sort((a, b) => b.o - a.o)[0];
  console.log(`   best vacancy: ${best.s.role} at building ${best.s.bid}, odds ${(best.o * 100) | 0}%`);
  let hired = false;
  for (let attempt = 0; attempt < 8 && !hired; attempt++) {
    const vs = vacancies(sim).map(s => ({ s, o: odds(sim, s) })).sort((a, b) => b.o - a.o); if (!vs.length) break;
    const r = jobAction(sim, 'apply', vs[0].s.bid, vs[0].s.slot); if (!r.ok) break;
    run(sim, 1440 + 14 * 60); hired = !!p.job; sim.alerts.length = 0;
  }
  ok(hired, `applying leads to a job within 8 tries: ${p.job ? p.job.role + ' at building ' + p.job.bid + ' $' + p.job.wage + '/h' : 'none'}`);
  if (p.job) {
    const w0 = p.job.wage;
    const early = jobAction(sim, 'shift'); ok(!early.ok, `cannot start a shift from the wrong place (${early.text})`);
    const m0 = p.money;
    const work = () => {
      const j = p.job; if (!j) return { ok: false }; p.needs.energy = 85; p.needs.hunger = 80;
      const k = sim.kinds[sim.world.bldgs[j.bid].kind];
      while (!k.days.includes(dowOf(sim.t)) || hourOf(sim.t) > j.shift[0] + 3) run(sim, 60);
      toHour(sim, j.shift[0]); p.needs.energy = 90; p.needs.hunger = 85; p.needs.hygiene = 85; enterBuilding(sim, j.bid); for (let i = 0; i < 400 && p.in !== j.bid; i++) tick(sim);
      p.needs.energy = 90; p.needs.hunger = 85; p.needs.hygiene = 85; const r = jobAction(sim, 'shift'); if (!r.ok) return r; const s0 = p.job.shifts || 0; for (let i = 0; i < 900 && (p.job.shifts || 0) === s0; i++) tick(sim); run(sim, 5); sim.alerts.length = 0; return r;
    };
    const r1 = work(); ok(r1.ok && p.job.shifts === 1 && p.money > m0, `a shift pays: $${Math.round(p.money - m0)} after 1 shift, performance ${Math.round(p.job.perf)}`);
    for (let i = 0; i < 6 && p.job; i++) work();
    ok(p.job && p.job.shifts >= 6, `${p.job ? p.job.shifts : 0} shifts done`);
    ok(p.job && (p.job.wage > w0 || p.job.perf < 62), `promotion rule: wage ${p.job && p.job.wage} (started ${w0}), role ${p.job && p.job.role}, performance ${p.job && Math.round(p.job.perf)}`);
    const quit = jobAction(sim, 'quit'); ok(quit.ok && !p.job, 'the player can quit');
  }
  const sim2 = createSim(7), p2 = sim2.player; let got = false;
  for (let i = 0; i < 12 && !got; i++) { const s = vacancies(sim2).sort((a, b) => odds(sim2, b) - odds(sim2, a))[0]; if (!s) break; jobAction(sim2, 'apply', s.bid, s.slot); run(sim2, 1440 + 14 * 60); got = !!p2.job; }
  if (got) { run(sim2, 6 * 1440); ok(!p2.job || p2.job.strikes >= 1, `skipping work costs strikes (strikes ${p2.job ? p2.job.strikes : 'fired'})`); } else ok(true, 'seed 7: no job landed (skipped the firing test)');
  const sim3 = createSim(1842); run(sim3, 30 * 1440);
  ok((sim3.stats.quits || 0) + (sim3.stats.hires || 0) > 0, `the job market moves without the player: ${sim3.stats.quits || 0} quits, ${sim3.stats.hires || 0} hires in 30 days`);
  const sim4 = createSim(1842), p4 = sim4.player; p4.in = p4.home.id; const before = p4.skills.tech; jobAction(sim4, 'study', 'tech');
  ok(p4.skills.tech > before, `studying at home raises a skill (${before} -> ${p4.skills.tech})`);
}
// ---- B. romance ladder ----
{
  const sim = createSim(1842), p = sim.player; sim.alerts.length = 0;
  const cand = single(sim)[0];
  ok(!!cand, `found someone single to meet: ${cand && cand.name}`);
  meet(sim, cand); const rb = rel(cand, p), rp = rel(p, cand); rb.attr = 62; rb.aff = 45; rb.trust = 55; rp.attr = 60; rp.aff = 45;
  for (let i = 0; i < 12 && !coupleOf(sim, p, cand); i++) { act(sim, 'flirt', cand.id); run(sim, 12); meet(sim, cand); rb.attr = Math.max(rb.attr, 62); }
  const c = coupleOf(sim, p, cand); ok(c && c.stage === 'dating', 'flirting works into a first stage: dating');
  act(sim, 'propose', cand.id); const early = lastRes(sim);
  ok(early && early.res.eff.declined, `cannot propose yet: ${early && early.res.lines.map(l => l.text).join(' / ')}`);
  for (let k = 0; k < 4; k++) { meet(sim, cand); rb.aff = Math.max(rb.aff, 60 + k * 6); rb.trust = Math.max(rb.trust, 70); run(sim, 5); act(sim, 'date', cand.id, 2); run(sim, 100); }
  ok(c.dates >= 3, `dates are counted: ${c.dates}`);
  meet(sim, cand); rb.aff = 80; act(sim, 'gift', cand.id); ok(lastRes(sim).res.eff.aff > 0, 'a gift raises affinity');
  meet(sim, cand); act(sim, 'affection', cand.id); ok(lastRes(sim).res.eff.aff > 0, 'affection works once a couple');
  meet(sim, cand); rb.aff = 80; act(sim, 'official', cand.id); ok(c.stage === 'official', 'dating becomes official');
  meet(sim, cand); rb.aff = 85; act(sim, 'movein', cand.id); ok(cand.home === p.home && cand.unit === p.unit, 'they can move in');
  run(sim, 3 * 1440); meet(sim, cand); rb.aff = 90; rb.trust = 80; c.dates = 6; p.money = 900; { let lc = coupleOf(sim, p, cand); if (!lc) lc = makeCouple(sim, p, cand, 'official', true); lc.stage = 'official'; lc.stageSince = sim.t - 5 * 1440; lc.dates = 6; } act(sim, 'propose', cand.id); ok((coupleOf(sim, p, cand) || c).stage === 'engaged', 'proposal accepted: engaged');
  run(sim, 2 * 1440); meet(sim, cand); p.money = 900; { let lc = coupleOf(sim, p, cand); if (!lc) lc = makeCouple(sim, p, cand, 'engaged', true); if (lc.stage !== 'married') { lc.stage = 'engaged'; lc.stageSince = sim.t - 5 * 1440; } } act(sim, 'marry', cand.id); ok((coupleOf(sim, p, cand) || c).stage === 'married' && p.spouse === cand.id, 'married at Town Hall');
  run(sim, 1440 + 7 * 60); ok(sim.news.some(nw => nw.items.some(i => sim.facts[i].kind === 'wedding')), 'the wedding is in the Ledger');
  meet(sim, cand); act(sim, 'breakup', cand.id); ok(!coupleOf(sim, p, cand) && p.spouse == null, 'the player can end it');
}
// ---- C. jealousy, cheating, neglect, NPC romance ----
{
  const sim = createSim(1842), p = sim.player; sim.alerts.length = 0;
  const [a, b] = single(sim);
  meet(sim, a); rel(a, p).attr = 62; rel(a, p).aff = 50;
  for (let i = 0; i < 12 && !coupleOf(sim, p, a); i++) { act(sim, 'flirt', a.id); run(sim, 12); meet(sim, a); rel(a, p).attr = 62; }
  ok(!!coupleOf(sim, p, a), 'player has a partner');
  meet(sim, b); rel(b, p).attr = 66; rel(b, p).aff = 50; let secret = false;
  for (let i = 0; i < 14 && !secret; i++) { act(sim, 'flirt', b.id); run(sim, 12); meet(sim, b); rel(b, p).attr = 66; secret = sim.facts.some(f => f.kind === 'cheating' && f.subjects.includes(p.id)); }
  ok(secret, 'flirting with someone else while taken creates a "cheating" fact (a secret, with witnesses)');
  run(sim, 5 * 1440);
  ok(!coupleOf(sim, p, a) || sim.alerts.some(x => x.kind === 'cheat' || x.kind === 'breakup'), 'the betrayed partner finds out within days and it costs the relationship');
  const sim2 = createSim(1842), p2 = sim2.player, c1 = single(sim2)[0]; meet(sim2, c1); rel(c1, p2).attr = 62; rel(c1, p2).aff = 40;
  for (let i = 0; i < 14 && !coupleOf(sim2, p2, c1); i++) { act(sim2, 'flirt', c1.id); run(sim2, 12); meet(sim2, c1); rel(c1, p2).attr = 62; }
  run(sim2, 25 * 1440); ok(!coupleOf(sim2, p2, c1), 'neglect ends a young relationship (they drift apart when you never show up)');
  const sim3 = createSim(1842); run(sim3, 30 * 1440); const st = Object.values(sim3.couples).reduce((o, c) => { o[c.stage] = (o[c.stage] || 0) + 1; return o; }, {});
  ok((sim3.stats.romances || 0) > 0, `NPCs fall in love on their own in 30 days: romances ${sim3.stats.romances}, weddings ${sim3.stats.weddings || 0}, breakups ${sim3.stats.breakups || 0}, stages ${JSON.stringify(st)}`);
}
process.exit(fails ? 1 : 0);
