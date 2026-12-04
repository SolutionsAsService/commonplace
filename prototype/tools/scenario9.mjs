// Wills and disputes. node tools/scenario9.mjs
import { createSim, snapshotHash } from '../src/sim.js';
import { skipTime, succeed, heirCandidates, lifeAction } from '../src/dynasty.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const kids = (s, n = 3) => { const p = s.player, ks = s.npcs.filter(x => !x.isPlayer && !x.cast && x.age >= 22 && x.age <= 40 && x.home !== p.home).slice(0, n); p.children = ks.map(k => k.id); for (const k of ks) { k.parents = [p.id]; k.hh = k.hh || [k]; k.money = 0; } p.spouse = null; return ks; };
const die = (s, m) => { const p = s.player; p.age = 80; p.money = m; p.dead = true; s.succession = { t: s.t }; };
{ // writing
  const s = createSim(1842), [a, b, c] = kids(s);
  ok(lifeAction(s, 'will', a.id, 60).ok && lifeAction(s, 'will', b.id, 30).ok, 'shares can be written');
  ok(!lifeAction(s, 'will', c.id, 20).ok, 'a will cannot pass 100%'); ok(!lifeAction(s, 'will', 99999, 10).ok, 'a stranger id is refused');
  ok(lifeAction(s, 'will', b.id, 0).ok && !s.player.will.shares[b.id], 'a share can be removed');
}
{ // the will is paid
  const s = createSim(1842), [a, b, c] = kids(s); lifeAction(s, 'will', a.id, 40); lifeAction(s, 'will', b.id, 40); lifeAction(s, 'will', c.id, 20); die(s, 10000);
  const r = succeed(s, a.id); ok(r.ok && b.money === 4000 && c.money === 2000, `the will is paid (b $${b.money}, c $${c.money})`);
  ok(a.money === 4000, `the heir takes their share (${a.money})`);
}
{ // intestate: a quarter shared
  const s = createSim(1842), [a, b, c] = kids(s); die(s, 12000); succeed(s, a.id);
  ok(b.money >= 1500 && c.money >= 1500, `no will: the others get a share (${b.money}, ${c.money})`);
}
{ // disinherited kids contest often; fees paid; grudge; money conserved
  let contests = 0, runs = 40, cons = true, grudge = true;
  for (let i = 0; i < runs; i++) {
    const s = createSim(2000 + i), [a, b] = kids(s, 2); if (!b) { runs--; continue; } lifeAction(s, 'will', a.id, 100); die(s, 20000); const before = 20000, aff0 = (b.rel[a.id] || { aff: 0 }).aff;
    succeed(s, a.id); const after = a.money + b.money; if (s.chronicle.some(x => /contests/.test(x.text))) { contests++; if (!(b.rel[a.id] && b.rel[a.id].aff <= aff0 - 30)) grudge = false; }
    if (after > before) cons = false;
  }
  ok(contests >= 10 && contests <= 38, `disinherited children often contest (${contests}/${runs})`); ok(cons, 'no money appears from nowhere'); ok(grudge, 'a contest leaves a grudge');
}
{ // a fair will rarely draws a fight
  let c = 0; for (let i = 0; i < 40; i++) { const s = createSim(3000 + i), [a, b, d] = kids(s); if (!d) continue; for (const k of [a, b, d]) lifeAction(s, 'will', k.id, 33); die(s, 20000); succeed(s, a.id); if (s.chronicle.some(x => /contests/.test(x.text))) c++; }
  ok(c === 0, `a fair will is not contested (${c}/40)`);
}
{ const mk = () => { const s = createSim(7), [a, b] = kids(s, 2); lifeAction(s, 'will', a.id, 70); die(s, 9000); succeed(s, b.id); skipTime(s, 30); return s; }; ok(snapshotHash(mk()) === snapshotHash(mk()), 'replays the same'); }
process.exit(fails ? 1 : 0);
