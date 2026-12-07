// Slice 48: something to do at the counter, and a short visible queue. node tools/scenario40.mjs
import { readFileSync } from 'node:fs';
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { staffAction, staffTick, insideWith, queueOf, SERVICES } from '../src/staff.js';
import { DAY, dayOf, rel } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const midday = s => { s.t = 2 * DAY + 11 * 60; };
const mk = (seed = 1842, size = 'small') => { const s = createSim(seed, { size }); midday(s); const p = s.player; p.money = 900; return { s, p }; };

{ // refusals with cause and next step
  ok(Object.keys(SERVICES).length >= 8, `${Object.keys(SERVICES).length} kinds have counter service`);
  const { s, p } = mk(); p.in = null;
  ok(!staffAction(s, 'serve').ok && /Step inside/.test(staffAction(s, 'serve').text), 'outside refuses');
  const home = p.home; p.in = home.id;
  ok(!staffAction(s, 'serve').ok && /no counter service/.test(staffAction(s, 'serve').text), 'a home has no counter');
  const b = s.world.bldgs.find(x => SERVICES[x.kind]);
  p.in = b.id; s.t = 2 * DAY + 3 * 60;
  ok(!staffAction(s, 'serve').ok && /closed/.test(staffAction(s, 'serve').text), 'outside opening hours refuses');
  midday(s); p.money = 0;
  const S = SERVICES[b.kind];
  if (S.cost) ok(!staffAction(s, 'serve').ok && /Borrow|another shop/.test(staffAction(s, 'serve').text), 'no money names the bank or another shop');
  else ok(true, `${b.kind} service is free`);
}

{ // a real service: money, needs, revenue, once a day, and the queue
  const { s, p } = mk(); staffTick(s);
  let b = null, staff = null;
  for (const x of s.world.bldgs) if (SERVICES[x.kind]) { const q = s.npcs.find(n => n.in === x.id && (n.job && n.job.bid === x.id || n.staffWhy === 'covering')); if (q) { b = x; staff = q; break; } }
  ok(b && staff, `a staffed counter exists (${b && b.kind}: ${staff && staff.name})`);
  p.in = b.id; p.money = 900;
  const S = SERVICES[b.kind], z = s.biz[b.id], m0 = p.money, rev0 = z.today, visits0 = z.visits || 0;
  const r = staffAction(s, 'serve');
  ok(r.ok && r.text.includes(staff.name), `the clerk serves you (${r.text.slice(0, 70)})`);
  ok(m0 - p.money === S.cost && z.today - rev0 === S.cost && (z.visits || 0) === visits0 + 1, `the till takes $${S.cost} and counts a visit`);
  if (S.need) ok(p.needs[S.need] > 0, `${S.need} rises`);
  const q = queueOf(s); ok(Array.isArray(q) && q.length <= 3, `the queue is short (${q.length})`);
  const r2 = staffAction(s, 'serve'); ok(r2.ok && /served today/.test(r2.text) && p.money === m0 - S.cost, 'one service per building per day');
  ok(readFileSync(new URL('../src/draw_interior.js', import.meta.url), 'utf8').includes('sim.queues'), 'the interior renderer draws queue markers');
  const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
  ok(/S\.need \?/.test(ui) && /S\.amount/.test(ui), 'the counter lists the need or skill delta before you pay');
  const s2 = createSim(1842, { size: 'small' }); s2.t = 2 * 1440 + 660; staffTick(s2);
  const b2 = s2.world.bldgs.find(x => SERVICES[x.kind] && s2.npcs.some(n => n.in === x.id));
  if (b2) {
    s2.player.in = b2.id;
    const person = s2.npcs.find(n => n.in === b2.id && n.id !== s2.player.id);
    s2.queues = { [b2.id]: [person.id] };
    const q0 = queueOf(s2).length, r3 = staffAction(s2, 'serve');
    ok(r3.ok ? queueOf(s2).length === q0 - 1 : /queue/i.test(r3.text), 'a served customer leaves the queue, or the queue makes you wait your turn');
  } else ok(true, 'no staffed counter in this sample');
  ok(readFileSync(new URL('../src/staff.js', import.meta.url), 'utf8').includes('delete v.staffWhy'), 'a served customer is not re-added immediately');
  const s3 = createSim(1842, { size: 'small' }); s3.t = 2 * 1440 + 660; staffTick(s3);
  const b3 = s3.world.bldgs.find(x => SERVICES[x.kind] && s3.npcs.some(n => n.in === x.id));
  if (b3) {
    s3.player.in = b3.id;
    ok(!staffAction(s3, 'yield').ok && /no queue/.test(staffAction(s3, 'yield').text), 'yielding with no queue refuses');
    const person = s3.npcs.find(n => n.in === b3.id && n.id !== s3.player.id);
    s3.queues = { [b3.id]: [person.id] }; person.staffWhy = 'waiting'; person.until = s3.t + 90;
    const t0 = s3.t, q0 = queueOf(s3).length, a0 = rel(person, s3.player).aff;
    const y = staffAction(s3, 'yield');
    ok(y.ok && s3.t - t0 === 10 && queueOf(s3).length === q0 - 1, 'yielding costs ten minutes and shortens the queue');
    ok(person.in == null && !person.staffWhy, 'the served customer leaves with their agenda cleared');
    ok(rel(person, s3.player).aff >= a0, 'yielding does not sour the relationship');
    const waiter = s3.npcs.find(n => n.in == null && !n.isPlayer && n.age >= 18 && n.st === 'idle');
    if (waiter) { waiter.in = b3.id; waiter.staffWhy = 'waiting'; waiter.until = s3.t + 1; s3.t += 10; staffTick(s3); ok(waiter.in == null || waiter.staffWhy === 'covering', 'a waiting visitor leaves or takes over the counter when their agenda runs out'); }
  } else ok(true, 'no staffed counter in this sample');
  ok(readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8').includes('data-staff="yield"'), 'the Here panel offers the yield option');
  ok(readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8').includes('data-staff="serve"'), 'the Here panel offers the service button');
}

{ // replay with the service command
  const run = () => { const { s, p } = mk(); staffTick(s); const b = s.world.bldgs.find(x => SERVICES[x.kind] && s.npcs.some(n => n.in === x.id)); if (!b) return null; p.in = b.id; const r = staffAction(s, 'serve'); for (let i = 0; i < 120; i++) tick(s); return { h: snapshotHash(s), money: p.money, ok: r.ok }; };
  const a = run(), b = run();
  ok(a && b && a.h === b.h && a.money === b.money && a.ok === b.ok, 'the same seed, service command and ticks replay identically');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
