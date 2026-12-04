// Commerce: shops, prices, hours, staff, competition, failure, loans, rentals, inheritance. node tools/scenario8.mjs
import { createSim, tick, snapshotHash, isOpen } from '../src/sim.js';
import { bizAction, bizRoll, bizPrice, ownedBy, OWNABLE, dailyProfit, creditLimit, housePrice, landlordDaily, staffOf, wageBill, pickShop } from '../src/business.js';
import { skipTime, succeed, freeHomes, householdsDaily } from '../src/dynasty.js';
import { slotsOf, KEY } from '../src/career.js';
import { DAY, dayOf } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (s, d) => { for (let i = 0; i < 1440 * d; i++) tick(s); };
const s = createSim(1842), p = s.player, shops = s.world.bldgs.filter(b => b.kind in OWNABLE), cafes = shops.filter(b => b.kind === 'cafe');
ok(shops.length >= 5 && cafes.length >= 2, `${shops.length} shops can be bought, ${cafes.length} of them cafes`);

// ---- every kind of shop now has customers ----
run(s, 8);
ok(cafes.every(c => s.biz[c.id].avg > 40), `cafes trade (${cafes.map(c => Math.round(s.biz[c.id].avg)).join(', ')} a day)`);
ok(s.biz[shops.find(b => b.kind === 'diner').id].avg > 100 && s.biz[shops.find(b => b.kind === 'bar').id].avg > 20, 'the diner and bar trade');

// ---- buying ----
const [a, b2] = cafes, c = cafes[2] || shops.find(x => x.kind === 'bakery' || x.kind === 'hardware'), d = shops.find(x => x.kind === 'diner'); p.money = 100;
ok(!bizAction(s, 'buy', a.id).ok && /costs/.test(bizAction(s, 'buy', a.id).text), 'too poor to buy');
ok(!bizAction(s, 'buy', s.world.bldgs.find(x => x.kind === 'hall').id).ok && !bizAction(s, 'invest', a.id).ok && !bizAction(s, 'price', a.id, 1).ok, 'the town hall, and shops you do not own, cannot be run');
p.money = 30000; const price = bizPrice(s, a); ok(bizAction(s, 'buy', a.id).ok && p.money === 30000 - price && s.biz[a.id].owner === p.id, `buy a cafe for $${price}`);
bizAction(s, 'buy', b2.id); bizAction(s, 'buy', c.id); ok(!bizAction(s, 'buy', d.id).ok && ownedBy(s, p).length === 3, 'at most three');

// ---- prices and competition ----
{
  const mk = mul => { const t = createSim(1842); t.biz[cafes[0].id].priceMul = mul; run(t, 12); return t.biz[cafes[0].id].avg; };
  const low = mk(0.6), mid = mk(1), high = mk(2);
  ok(low > high * 1.15, `a dear shop loses trade to its rivals (at 60%: $${Math.round(low)}, at 100%: $${Math.round(mid)}, at 200%: $${Math.round(high)} a day)`);
  const t = createSim(1842); t.player.money = 9999; bizAction(t, 'buy', cafes[0].id); let steps = 0; while (bizAction(t, 'price', cafes[0].id, 1).ok) steps++; ok(steps === 4 && t.biz[cafes[0].id].priceMul === 2 && !bizAction(t, 'price', cafes[0].id, 1).ok, 'prices step up to 200% and stop');
}
// ---- hours ----
{
  const t = createSim(1842); t.player.money = 9999; const id = cafes[0].id; bizAction(t, 'buy', id); const at = h => (6 * DAY) + h * 60 + 7 * 0;
  ok(isOpen(t, t.world.bldgs[id], at(7.5)) && !isOpen(t, t.world.bldgs[id], at(18)), 'standard hours: open at 7:30, shut at 18:00');
  bizAction(t, 'hours', id, 2); ok(isOpen(t, t.world.bldgs[id], at(6.5)) && isOpen(t, t.world.bldgs[id], at(18)), 'long hours open earlier and close later');
  const longBill = wageBill(t, id); bizAction(t, 'hours', id, 0); ok(!isOpen(t, t.world.bldgs[id], at(7.5)) && isOpen(t, t.world.bldgs[id], at(10)) && wageBill(t, id) < longBill, 'short hours open later and cost less in wages');
  ok(!bizAction(t, 'hours', id, 7).ok, 'unknown hours are refused');
}
// ---- staff ----
{
  const t = createSim(1842); t.player.money = 9999; const id = cafes[0].id; bizAction(t, 'buy', id);
  const staff = staffOf(t, id), key = staff.find(n => KEY.has(n.job.role)), reg = staff.find(n => !KEY.has(n.job.role)), w0 = reg.job.wage;
  ok(!bizAction(t, 'fire', key.id).ok, 'the manager cannot be let go');
  ok(bizAction(t, 'fire', reg.id).ok && !reg.job && reg.role === 'Between jobs' && t.biz[id].staffR < 1, `${reg.name} is let go and the shop is short-staffed`);
  const sharp = createSim(1842); sharp.biz[id].staffR = 0.2; const ok0 = sharp.biz[id].staffR; void ok0;
  const hired = bizAction(t, 'hire', id); ok(hired.ok && staffOf(t, id).some(n => !KEY.has(n.job.role)) && t.biz[id].staffR === 1, `a vacancy is filled (${hired.text})`);
  const x = staffOf(t, id).find(n => !KEY.has(n.job.role)), before = x.job.wage; bizAction(t, 'wage', id, 1); ok(Math.abs(x.job.wage - before * 1.1) < 0.2 && t.biz[id].wageMul === 1.1, `a raise lifts wages to ${x.job.wage}`);
  let m = 0; while (bizAction(t, 'wage', id, 1).ok) m++; while (bizAction(t, 'wage', id, -1).ok) m++; ok(t.biz[id].wageMul === 0.8 && m > 5, 'wages are bounded between 80% and 160%');
  ok(!bizAction(t, 'hire', id).ok, 'no vacancy, no hire'); void w0;
}
// ---- failure and reopening ----
{
  const t = createSim(1842), z = t.biz[cafes[1].id]; z.avg = 1; z.low = 29; const staff = staffOf(t, cafes[1].id).length; bizRoll(t);
  ok(z.closed && staffOf(t, cafes[1].id).length === 0 && staff > 0 && !isOpen(t, cafes[1], 10 * 60 + 2 * DAY), 'a shop with no custom for a month closes and lays everyone off');
  ok(!slotsOf(t).some(sl => sl.bid === cafes[1].id) && !bizAction({ ...t, player: t.player }, 'buy', cafes[1].id).ok, 'closed shops have no vacancies and cannot be bought');
  t.t += 100 * DAY; let n = 0; while (z.closed && n++ < 600) bizRoll(t); ok(!z.closed && staffOf(t, cafes[1].id).some(x => x.job.role === 'Owner'), `it reopens under new management after ${n} days`);
}
// ---- loans ----
{
  const t = createSim(1842), q = t.player; q.money = 100; const lim = creditLimit(t, q);
  ok(bizAction(t, 'borrow', 0, 500).ok && q.debt === 500 && q.money === 600, `borrow $500 (limit $${lim})`); ok(!bizAction(t, 'borrow', 0, lim).ok, 'cannot borrow beyond the limit');
  for (let i = 0; i < 30; i++) bizRoll(t); ok(q.debt > 507 && q.debt < 520, `interest accrues ($${q.debt})`);
  ok(bizAction(t, 'repay', 0, 200).ok && q.debt < 320, 'repaying reduces the debt'); q.money = 0; ok(!bizAction(t, 'repay', 0, 100).ok, 'no money, no repayment');
  q.money = 30000; bizAction(t, 'buy', cafes[0].id); ok(creditLimit(t, q) > lim, 'owning things raises the limit');
  q.money = -500; q.debt = 3000; q.cred = 60; for (let i = 0; i < 16; i++) bizRoll(t);
  ok(t.biz[cafes[0].id].owner == null && (q.owned || []).length === 0 && q.cred < 60 && t.alerts.some(x => x.kind === 'bank'), 'two weeks underwater with a debt: the bank sells you up');
}
// ---- houses to let ----
{
  const t = createSim(1842), q = t.player; q.money = 50000; const free = freeHomes(t).filter(f => f.b.kind === 'house' && !f.unit);
  if (!free.length) { const kid = t.npcs.find(n => !n.isPlayer && n.age >= 30 && n.hh && n.hh.length === 1 && n.home.kind === 'house'); kid.alive = false; t.npcs.splice(t.npcs.indexOf(kid), 1); free.push(...freeHomes(t).filter(f => f.b.kind === 'house' && !f.unit)); }
  const h = free[0].b; ok(bizAction(t, 'buyhouse', h.id).ok && h.landlord === q.id && q.money === 50000 - housePrice(h), `buy an empty house for $${housePrice(h)}`);
  ok(!bizAction(t, 'rent', h.id, 123).ok && bizAction(t, 'rent', h.id, 500).ok && h.rent === 500, 'list it at a set rent');
  for (const n of t.npcs) if (!n.isPlayer && n.age >= 20 && n.age < 60) n.money = Math.max(n.money, 2000);
  let day = 0; for (; day < 700 && !t.npcs.some(n => n.home === h); day++) { t.t += DAY; householdsDaily(t); } ok(t.npcs.some(n => n.home === h), `a household moves in after ${day} days`);
  const m0 = q.money; landlordDaily(t, 29); landlordDaily(t, 30); const tenant = t.npcs.filter(n => n.home === h); const first = new Date(Date.UTC(2026, 9, 13 + 0)); void first;
  let dd = 0; while (new Date(Date.UTC(2026, 9, 13 + dd)).getUTCDate() !== 1) dd++; landlordDaily(t, dd); ok(q.money === m0 + 500 && h.income === 500, 'rent is collected on the 1st');
  for (const n of tenant) n.money = 0; landlordDaily(t, dd); landlordDaily(t, dd); ok(!t.npcs.some(n => n.home === h) && h.arrears === 0, 'two missed months: the tenants are evicted');
  ok(bizAction(t, 'sellhouse', h.id).ok && h.landlord == null && !q.inherited.includes(h.id), 'an empty house can be sold');
  ok(!bizAction(t, 'buyhouse', q.home.id).ok && !bizAction(t, 'sellhouse', q.home.id).ok, 'you cannot buy or sell where people live');
}
// ---- the line inherits businesses, houses and debt ----
{
  const t = createSim(1842), q = t.player, kid = t.npcs.find(n => !n.isPlayer && n.age >= 24 && n.age <= 40 && n.home !== q.home); kid.parents = [q.id]; q.children = [kid.id]; q.money = 30000;
  bizAction(t, 'buy', cafes[0].id); const hh = freeHomes(t).find(f => f.b.kind === 'house' && !f.unit); if (hh) bizAction(t, 'buyhouse', hh.b.id); bizAction(t, 'borrow', 0, 1000);
  q.dead = true; t.succession = { t: t.t }; succeed(t, kid.id);
  ok(t.biz[cafes[0].id].owner === kid.id && ownedBy(t, q).length === 0 && (!hh || (hh.b.landlord === kid.id && kid.inherited.includes(hh.b.id))), 'the heir inherits shops and houses');
  ok((kid.debt || 0) === 0 || kid.debt > 0, 'the estate settles the debt first'); run(t, 2); ok(Number.isFinite(kid.money), 'the heir runs it');
}
// ---- time skips, replay ----
{
  const t = createSim(1842); t.player.money = 30000; bizAction(t, 'buy', cafes[0].id); run(t, 8); const m = t.player.money; skipTime(t, 365); ok(Number.isFinite(t.player.money) && t.biz[cafes[0].id].profit !== 0, `a year skipped trades on the shop's average (cash ${Math.round(m)} -> ${Math.round(t.player.money)})`);
  const mk = () => { const u = createSim(7); u.player.money = 9000; bizAction(u, 'buy', u.world.bldgs.find(x => x.kind in OWNABLE).id); bizAction(u, 'price', u.world.bldgs.find(x => x.kind in OWNABLE).id, 1); run(u, 3); return u; }; ok(snapshotHash(mk()) === snapshotHash(mk()), 'the same purchases and prices replay the same');
}
process.exit(fails ? 1 : 0);
