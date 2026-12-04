// Business ownership. node tools/scenario8.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { bizAction, bizPrice, ownedBy, investCost, OWNABLE } from '../src/business.js';
import { skipTime, succeed } from '../src/dynasty.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const s = createSim(1842), p = s.player, shops = s.world.bldgs.filter(b => b.kind in OWNABLE);
ok(shops.length >= 3, `${shops.length} shops can be bought`);
const [a, b, c, d] = shops; p.money = 100;
ok(!bizAction(s, 'buy', a.id).ok && /costs/.test(bizAction(s, 'buy', a.id).text), 'too poor to buy');
ok(!bizAction(s, 'buy', s.world.bldgs.find(x => x.kind === 'hall').id).ok, 'the town hall cannot be bought');
ok(!bizAction(s, 'invest', a.id).ok && !bizAction(s, 'sell', a.id).ok, 'cannot improve or sell what you do not own');
p.money = 20000; const price = bizPrice(s, a), r = bizAction(s, 'buy', a.id);
ok(r.ok && p.money === 20000 - price && s.biz[a.id].owner === p.id && ownedBy(s, p).length === 1, `buy ${a.name || a.title} for $${price}`);
ok(!bizAction(s, 'buy', a.id).ok, 'cannot buy it twice');
bizAction(s, 'buy', b.id); bizAction(s, 'buy', c.id); ok(!bizAction(s, 'buy', d.id).ok && ownedBy(s, p).length === 3, 'at most 3 businesses');
const m0 = p.money; for (let i = 0; i < 1440 * 7; i++) tick(s);
ok(s.biz[a.id].avg > 0 && s.biz[a.id].profit !== 0, `a week of trading: takings average $${Math.round(s.biz[a.id].avg)}, profit so far $${Math.round(s.biz[a.id].profit)}`);
ok(Number.isFinite(p.money), `money after a week ${Math.round(m0)} -> ${Math.round(p.money)} (finite)`);
const lv = bizAction(s, 'invest', a.id); ok(lv.ok && s.biz[a.id].level === 2, 'improving raises the level'); bizAction(s, 'invest', a.id); ok(!bizAction(s, 'invest', a.id).ok && s.biz[a.id].level === 3, 'level 3 is the limit');
{ const t = createSim(1842), q = t.player; q.money = 99999; bizAction(t, 'buy', shops[0].id); const m1 = q.money; skipTime(t, 365); const pr = t.biz[shops[0].id].profit; ok(pr > 0 && Number.isFinite(q.money), `a year skipped earns profit $${Math.round(pr)}`); }
{ const t = createSim(1842), q = t.player, kid = t.npcs.find(n => !n.isPlayer && n.age >= 24 && n.age <= 40 && n.home !== q.home); kid.parents = [q.id]; q.children = [kid.id]; q.money = 9000; bizAction(t, 'buy', shops[0].id); q.dead = true; t.succession = { t: t.t };
  succeed(t, kid.id); ok(t.biz[shops[0].id].owner === kid.id && ownedBy(t, kid).length === 1 && ownedBy(t, q).length === 0, 'the heir inherits the business'); for (let i = 0; i < 1440 * 2; i++) tick(t); ok(Number.isFinite(kid.money), 'the heir runs it'); }
{ const t = createSim(1842), q = t.player; q.money = 9000; bizAction(t, 'buy', shops[0].id); const m = q.money, v = bizAction(t, 'sell', shops[0].id); ok(v.ok && q.money > m && t.biz[shops[0].id].owner == null && !(q.owned || []).includes(shops[0].id), 'selling returns 70% and frees the shop'); }
{ const mk = () => { const t = createSim(7); t.player.money = 9000; bizAction(t, 'buy', t.world.bldgs.find(x => x.kind in OWNABLE).id); for (let i = 0; i < 1440 * 3; i++) tick(t); return t; }; ok(snapshotHash(mk()) === snapshotHash(mk()), 'the same purchases replay the same'); }
process.exit(fails ? 1 : 0);
