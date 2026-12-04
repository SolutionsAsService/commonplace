// The underworld, injuries, chases, arson, rescues, children, and playing anyone. node tools/scenario12.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { skipTime, switchTo } from '../src/dynasty.js';
import { startFire, rescueAction, onFire } from '../src/emergency.js';
import { bodyAction, bodyDaily, hurt, healthOf } from '../src/body.js';
import { mafiaDaily, mobsters } from '../src/mafia.js';
import { crimeAction, underDaily, RANKS, streetPrice } from '../src/crime.js';
import { jobAction, doHere } from '../src/player.js';
import { bizAction } from '../src/business.js';
import { courtAction } from '../src/court.js';
import { DAY, dowOf } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (s, m) => { for (let i = 0; i < m; i++) tick(s); };
{ // the cast of the underworld
  const s = createSim(1842, { size: 'small' }), U = s.under;
  ok(U && U.gangs.length === 2 && U.rival.ids.length === 3, `two gangs and a rival mob (${U && U.gangs.map(g => g.name).join(', ')}; ${U && U.rival.name})`);
  ok(U.gangs.every(g => g.ids.every(i => s.byId[i].look.hat === 'bandana' && s.byId[i].look.hatCol === g.color)), 'gang members wear their colours');
  const law = n => n.job && /Officer|Chief|Judge|Mayor|Firefighter|Fire chief|Doctor/.test(n.job.role);
  ok([...U.rival.ids, ...U.gangs.flatMap(g => g.ids)].every(i => !law(s.byId[i]) && !s.mafia.ids.includes(i)), 'nobody is in two crews or in the law');
  ok(U.gangs.every(g => s.facts.some(f => f.kind === 'ties' && f.subjects[0] === g.boss && f.subjects[1] === s.mafia.boss && !f.public)), 'the gangs secretly answer to the Family (a hidden fact)');
  ok(U.users.length >= 2, `${U.users.length} users in town`);
}
{ // crime, injuries, cases
  const s = createSim(77, { size: 'small' }); skipTime(s, 90);
  ok((s.stats.assaults || 0) >= 3, `the gangs beat people up (${s.stats.assaults} assaults in 90 days)`); ok(s.cases.some(c => s.facts[c.fact].kind === 'assault'), 'and the police open cases');
  const v = s.npcs.find(n => n.hurt > s.t); ok(!v || healthOf(s, v) < 85, 'the hurt are in worse health');
  const t = createSim(5, { size: 'small' }), p = t.player, cl = t.world.bldgs.find(b => b.kind === 'clinic'); p.money = 100; hurt(t, p, 5, 'a fall'); ok(p.hurt > t.t && t.alerts.some(a => a.kind === 'hurt'), 'the player can be hurt');
  const gym = t.world.bldgs.find(b => b.kind === 'gym'); p.in = gym.id; ok(!bodyAction(t, 'workout').ok, 'not while hurt'); p.in = cl.id; ok(bodyAction(t, 'doctor').ok && !p.hurt && p.money === 75, 'the doctor fixes it');
  const w = createSim(5, { size: 'small' }), e = w.npcs.find(n => n.job && w.world.bldgs[n.job.bid].kind === 'diner' && n.job.role === 'Cook'); if (e) { e.hurt = w.t + 4 * DAY; for (let d = 0; d < 1; d++) run(w, 1440); ok(!(e.in === e.job.bid && e.act === 'work'), 'a hurt worker stays off the job'); }
}
{ // the player's business
  const s = createSim(1842, { size: 'small' }), p = s.player; p.money = 3000;
  ok(!crimeAction(s, 'buy').ok, 'not in the trade yet'); ok(crimeAction(s, 'start').ok && p.crime.rank === 1, 'ask around: a runner');
  ok(crimeAction(s, 'buy', 0, 10).ok && p.crime.stock === 10 && p.money === 3000 - 180, 'buy ten units'); const m0 = p.money; const r = crimeAction(s, 'sell'); ok(r.ok && p.crime.stock <= 6 && p.money > m0, `sell on the street (${r.text})`);
  ok(!crimeAction(s, 'lab').ok && !crimeAction(s, 'smuggle').ok && !crimeAction(s, 'hire').ok, 'labs, runs and crews need a dealer');
  p.crime.rank = 2; p.crime.rev = 700; ok(crimeAction(s, 'lab').ok && p.crime.lab === 1, 'build a lab'); p.in = p.home.id; p.needs.energy = 80; const st = p.crime.stock; ok(crimeAction(s, 'cook').ok || p.home.fire, 'cook at home (or the house burns)');
  ok(p.crime.stock > st || p.home.fire, 'cooking adds stock'); const hr = crimeAction(s, 'hire'); ok(hr.ok && p.crime.crew.length === 1, `hire a runner (${hr.text})`);
  ok(crimeAction(s, 'smuggle').ok && p.crime.job, 'send a smuggling run'); for (let d = 0; d < 4; d++) { s.t += DAY; underDaily(s, 100 + d); } ok(!p.crime.job, 'the run comes back, one way or another');
  const sh = s.world.bldgs.find(b => b.kind === 'cafe' || b.kind === 'bakery' || b.kind === 'hardware'); ok(!crimeAction(s, 'launder').ok, 'no front, no laundering'); s.biz[sh.id].owner = p.id; p.crime.heat = 40; ok(crimeAction(s, 'launder').ok && p.crime.heat <= 15, 'a shop launders the heat away');
  ok(streetPrice(s, { q: 3 }) > streetPrice(s, { q: 1 }), 'better product sells for more');
  let up = createSim(1842, { size: 'small' }), q = up.player; crimeAction(up, 'start'); q.crime.stock = 4000; q.crime.rank = 1; q.money = 0; for (let d = 0; d < 400; d++) { up.t += DAY; underDaily(up, d); if (q.dead) break; } ok(q.crime.rev > 600 && q.crime.rank >= 2, `daily sales earn money and rank (${RANKS[q.crime.rank]}, $${Math.round(q.crime.rev)})`);
}
{ // the chase
  const s = createSim(1842, { size: 'small' }), p = s.player; crimeAction(s, 'start'); p.crime.stock = 20; p.crime.heat = 80; p.crime.rank = 2; let n = 0; while (!s.chase && n++ < 400) { p.crime.heat = 80; underDaily(s, n); }
  ok(s.chase, 'a high heat brings the police'); ok(s.alerts.some(a => a.kind === 'chase'), 'with a warning'); const d = crimeAction(s, 'surrender'); ok(d.ok && p.arrested > 0 && p.crime.stock === 0 && s.docket.some(c => c.charge === 'drugs'), 'surrendering is a drugs charge and a hearing');
  let esc = 0, caught = 0; for (let i = 0; i < 40; i++) { const t = createSim(1842, { size: 'small' }), q = t.player; crimeAction(t, 'start'); q.crime.stock = 20; q.fit = 80; t.chase = { off: t.npcs.find(o => o.job && /Officer/.test(o.job.role)).id, kind: 'stop', until: t.t + 20 }; t.rng = t.rng; for (let k = 0; k < i; k++) t.rng.next(); crimeAction(t, 'run'); if (q.arrested) caught++; else esc++; }
  ok(esc >= 8 && caught >= 8, `running is a gamble (${esc} got away, ${caught} caught)`);
  const u = createSim(1842, { size: 'small' }), z = u.player; crimeAction(u, 'start'); z.crime.stock = 5; u.chase = { off: u.npcs.find(o => o.job && /Officer/.test(o.job.role)).id, kind: 'stop', until: u.t + 20 }; run(u, 30); ok(!u.chase && z.arrested, 'dithering counts as surrender');
}
{ // the cost of the top
  let dead = 0, mid = 0; for (const rank of [5, 2]) { let d = 0; for (let i = 0; i < 12; i++) { const s = createSim(1842 + i, { size: 'small' }), p = s.player; if (!s.under) continue; crimeAction(s, 'start'); p.crime.rank = rank; p.crime.rev = rank === 5 ? 31000 : 700; p.crime.hostile = rank >= 4; p.crime.stock = 0; for (let k = 0; k < 150; k++) { s.t += DAY; underDaily(s, k); if (p.dead) { d++; break; } } } if (rank === 5) dead = d; else mid = d; }
  ok(dead >= 8 && mid <= dead - 4, `kingpins are shot far more than dealers (${dead}/12 vs ${mid}/12 in 150 days)`);
}
{ // the war, arson cases and rescues
  let wars = 0, towns = 0; for (const seed of [1842, 5, 9]) { const s = createSim(seed, { size: 'small' }); for (let i = 0; i < 4; i++) skipTime(s, 365 * 5); wars += s.mafia.kills.filter(k => k.how === 'war').length; towns++; }
  ok(wars >= 2, `the Family and the rival mob kill each other (${wars} war killings in ${towns} towns over twenty years)`);
  const a = createSim(1842, { size: 'small' }), b = a.world.bldgs.find(x => x.kind === 'cafe' || x.kind === 'diner'), pl = a.player; pl.money = 5000; a.biz[b.id].owner = pl.id; a.mafia.demand = { bid: b.id, amt: 150, until: a.t - 1 };
  for (let i = 0; i < 80 && !(b.fire && b.fire.cause === 'arson'); i++) { a.t += DAY; a.biz[b.id].owner = pl.id; a.mafia.demand = { bid: b.id, amt: 150, until: a.t - 1 }; mafiaDaily(a, 200 + i); b.fire = i < 79 ? b.fire : b.fire; if (b.fire && !b.fire.out) { } if (b.fire && b.fire.cause !== 'arson') b.fire = null; }
  ok(a.cases.some(c => c.arson && a.facts[c.fact].kind === 'fire' && a.facts[c.fact].killer != null), 'an arson is a police case with a hidden culprit');
  let trapped = null; for (let seed = 1; seed < 40 && !trapped; seed++) { const s = createSim(seed, { size: 'small' }), h = s.world.bldgs.find(x => x.kind === 'house' && x !== s.player.home && s.npcs.filter(n => n.home === x).length >= 2); if (!h) continue; for (const n of s.npcs) if (n.home === h) n.in = h.id; startFire(s, h); if (h.fire.trapped && h.fire.trapped.length) trapped = { s, h }; }
  ok(!!trapped, 'house fires can leave someone trapped inside'); if (trapped) {
    const { s, h } = trapped, t = s.byId[h.fire.trapped[0]], p = s.player; p.in = null; p.x = h.front.x; p.y = h.front.y + 1; p.fit = 95; let saved = false; for (let i = 0; i < 6 && h.fire.trapped.length; i++) { const r = rescueAction(s, h.id); if (r.ok) saved = true; p.hurt = 0; }
    ok(saved || !h.fire.trapped.length, 'the player can rush in and carry them out'); ok(t.trapped === 0 || t.alive === false, 'they are out (or the crew got them)');
    const far = createSim(3, { size: 'small' }); far.player.in = null; ok(!rescueAction(far, far.world.bldgs[0].id).ok, 'no rescue where there is no fire');
  }
  let lives = 0, deaths = 0; for (let seed = 1; seed <= 30; seed++) { const s = createSim(seed, { size: 'small' }), h = s.world.bldgs.find(x => x.kind === 'house' && x !== s.player.home && s.npcs.filter(n => n.home === x).length >= 2); if (!h) continue; for (const n of s.npcs) if (n.home === h) n.in = h.id; startFire(s, h); if (h.fire.trapped) { const t = s.byId[h.fire.trapped[0]]; run(s, 200); if (t.alive === false) deaths++; else lives++; } }
  ok(lives > deaths * 2, `the crew usually gets them out (${lives} saved, ${deaths} lost)`);
}
{ // children, and playing anyone
  const s = createSim(1842, { size: 'small' }), kid = s.npcs.find(n => !n.isPlayer && n.age >= 8 && n.age <= 12), old = s.player;
  const r = switchTo(s, kid.id); ok(r.ok && s.player === kid && /child/.test(r.text), `play a child: ${kid.name}, ${kid.age}`);
  ok(!jobAction(s, 'apply', 1, 0).ok && !bizAction(s, 'buy', 1).ok && !crimeAction(s, 'start').ok, 'a child cannot work, own a shop or join the trade'); kid.money = 0; bodyDaily(s); ok(kid.money >= 3, 'pocket money');
  const sc = s.world.bldgs.find(b => b.kind === 'school'); kid.in = sc.id; while (dowOf(s.t) < 1 || dowOf(s.t) > 5 || (s.t % 1440) / 60 < 8 || (s.t % 1440) / 60 > 12) tick(s); const go = doHere(s, 'school'); ok(go.ok, `class: ${go.text}`);
  const mayor = s.npcs.find(n => n.name === 'Constance Whitlock'); ok(switchTo(s, mayor.id).ok && s.player === mayor && !kid.isPlayer, 'you can be anyone: the mayor'); run(s, 200); ok(s.npcs.filter(n => n.isPlayer).length === 1 && kid.alive !== false, 'still one player, and the child carries on');
  ok(!switchTo(s, 99999).ok && !switchTo(s, mayor.id).ok, 'but not nobody, or yourself'); const tod = s.npcs.find(n => n.age < 6); ok(!switchTo(s, tod.id).ok, 'toddlers are not playable');
}
{ const mk = () => { const s = createSim(9, { size: 'small' }); skipTime(s, 200); crimeAction(s, 'start'); s.player.crime.stock = 30; run(s, 1500); return s; }; ok(snapshotHash(mk()) === snapshotHash(mk()), 'a replay is identical'); }
process.exit(fails ? 1 : 0);
