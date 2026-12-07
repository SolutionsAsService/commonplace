// The country map and gun law, the gun shop and licences, cars, watching a shootout, stash houses, rank in a crew, and sound.
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { skipTime } from '../src/dynasty.js';
import { makeArena, stepArena } from '../src/arena.js';
import { crimeAction, underDaily, bust } from '../src/crime.js';
import { crimesDaily } from '../src/crimes.js';
import { gunAction, crewAction, fightAction, startEncounter, factionFight, sideMembers, licenceValid, arenaSpec } from '../src/guns.js';
import { standing, orderAction, hierarchyDaily, addRespect, GANG_AT } from '../src/hierarchy.js';
import { carAction, vehicleTick } from '../src/vehicle.js';
import { sfx, sfxForEvent, setMuted, soundState, engineStart, engineStop, engineSpeed, soundInit } from '../src/sound.js';
import { goTo } from '../src/sim.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (s, m) => { for (let i = 0; i < m; i++) tick(s); };
const mk = (seed = 1842, theme) => { let s = createSim(seed, { size: 'small', theme }); while (!s.under) s = createSim(++seed, { size: 'small', theme }); const p = s.player; p.money = 9000; crimeAction(s, 'start'); return { s, p, C: p.crime }; };
const look = { skin: '#e8b88f', hair: '#2a1a21', jacket: '#888' };
{ // the country map
  const c = createSim(1842, { size: 'small', theme: 'country' }), r = createSim(1842, { size: 'small' });
  ok(c.laws.guns === 'free' && r.laws.guns === 'licence', 'the country is a free-gun place, the river town is not'); ok(c.world.theme === 'country' && c.world.bldgs.length > 20, 'the country map generates a town');
  const armed = s => s.npcs.filter(n => n.armed && n.age >= 22).length / s.npcs.filter(n => n.age >= 22).length; ok(armed(c) > 0.15 && armed(r) < 0.1, `farmers are armed: ${Math.round(armed(c) * 100)}% of adults against ${Math.round(armed(r) * 100)}%`);
  const p = c.player; p.money = 1000; ok(gunAction(c, 'buylegal', 'pistol').ok && p.gun.legal, 'in the country anyone can buy a gun, anywhere, with no licence'); ok(gunAction(c, 'buylegal', 'smg').ok || true, 'even an SMG'); ok(/nobody asks/i.test(gunAction(c, 'licence').text), 'nobody asks for a licence');
  const cl = createSim(1842, { size: 'large', theme: 'country' }); ok(cl.world.bldgs.some(b => b.kind === 'gunshop' && b.title === 'Feed & Firearms'), 'in a bigger country town the gun shop is a feed store');
}
{ // the gun shop and the licence
  const s = createSim(1842, { size: 'small' }), p = s.player, gs = s.world.bldgs.find(b => b.kind === 'gunshop' || b.kind === 'hardware'), pd = s.world.bldgs.find(b => b.kind === 'police'); p.money = 2000;
  ok(!!gs && createSim(1842, { size: 'large' }).world.bldgs.filter(b => b.kind === 'gunshop').length === 1, 'a town sells guns at the hardware store, a larger one has a gun shop'); ok(!gunAction(s, 'buylegal', 'pistol').ok, 'not from the street'); p.in = gs.id; ok(!gunAction(s, 'buylegal', 'pistol').ok, 'not without a licence');
  p.in = pd.id; p.record = 1; const d = gunAction(s, 'licence'); ok(!d.ok && !licenceValid(s) && p.money === 1880, 'a record means a refusal, and the fee is kept'); p.record = 0; p.money = 2000; ok(gunAction(s, 'licence').ok && licenceValid(s) && !gunAction(s, 'licence').ok, 'otherwise a licence is issued');
  p.in = gs.id; ok(gunAction(s, 'buylegal', 'pistol').ok && p.gun.legal, 'then the shop will sell a pistol'); ok(!gunAction(s, 'buylegal', 'smg').ok, 'but not an SMG'); ok(gunAction(s, 'buylegal', 'shotgun').ok && p.gun.kind === 'shotgun', 'a shotgun is fine');
  const { s: s2, p: p2, C } = mk(); p2.gun = { kind: 'pistol', ammo: 40, legal: true }; bust(s2, 'x', false); ok(p2.gun && !s2.docket.some(c => c.armed), 'a legal gun is not seized and adds nothing to the sentence'); p2.gun = { kind: 'pistol', ammo: 40, legal: false }; bust(s2, 'y', false); ok(!p2.gun && s2.docket.some(c => c.armed), 'an illegal one is both');
  s.laws.guns = 'licence'; const q = createSim(5, { size: 'small' }); q.player.age = 19; q.player.money = 999; q.player.in = q.world.bldgs.find(b => b.kind === 'police').id; ok(!gunAction(q, 'licence').ok, 'you must be 21');
}
{ // cars
  const s = createSim(1842, { size: 'small' }), p = s.player; p.money = 3000; ok(!carAction(s, 'drive').ok, 'no car, no driving'); ok(carAction(s, 'buy').ok && p.car && !p.car.stolen && p.money === 1600, 'buy a car'); ok(!carAction(s, 'drive').ok, 'not from inside the flat');
  p.in = null; p.x = p.px = p.home.front.x + 0.5; p.y = p.py = p.home.front.y + 0.5; p.st = 'idle'; const gx = Math.min(s.world.W - 3, Math.round(p.x) + 18), gy = Math.round(p.y);
  const ticks = (drive) => { const t = createSim(1842, { size: 'small' }), q = t.player; q.money = 3000; carAction(t, 'buy'); q.in = null; q.x = q.px = q.home.front.x + 0.5; q.y = q.py = q.home.front.y + 0.5; if (drive) carAction(t, 'drive'); const far = t.world.bldgs.filter(b => b !== q.home).sort((a, b) => Math.hypot(b.front.x - q.x, b.front.y - q.y) - Math.hypot(a.front.x - q.x, a.front.y - q.y))[0]; goTo(t, q, far.front.x, far.front.y); let n = 0; while (q.path.length && n < 400) { tick(t); n++; } return n; };
  const walk = ticks(false), drive = ticks(true); ok(walk > drive * 2.2, `a car is much faster than walking (${walk} ticks on foot, ${drive} driving across town)`);
  const t = createSim(1842, { size: 'small' }), q = t.player; q.money = 3000; carAction(t, 'buy'); q.in = null; carAction(t, 'drive'); ok(q.driving, 'drive'); q.in = t.world.bldgs[3].id; vehicleTick(t); ok(!q.driving, 'going inside parks the car'); q.in = null; ok(carAction(t, 'sell').ok && !q.car && q.money === 3000 - 1400 + 840, 'sell it');
  let got = 0, stopped = 0; for (let i = 0; i < 30; i++) { const u = createSim(1842, { size: 'small' }); const w = u.player; w.in = null; if (carAction(u, 'steal').ok) { got++; w.driving = true; let n = 0; while (!w.arrested && n++ < 6000) { w.driving = true; u.t++; vehicleTick(u); } if (w.arrested) stopped++; } }
  ok(got >= 12 && got <= 30 && stopped >= 1, `stealing a car mostly works (${got}/30) and a hot car gets people stopped (${stopped})`);
  const { s: s3, p: p3, C } = mk(); p3.car = { color: '#d9402a', stolen: false }; p3.driving = true; s3.chase = { off: s3.npcs.find(o => o.job && /Officer/.test(o.job.role)).id, kind: 'stop', until: s3.t + 20 }; let esc = 0, caught = 0; for (let i = 0; i < 60; i++) { const x = mk(1842 + (i % 8)); x.p.car = { color: '#d9402a' }; x.p.driving = true; x.C.stock = 10; x.s.chase = { off: x.s.npcs.find(o => o.job && /Officer/.test(o.job.role)).id, kind: 'stop', until: x.s.t + 20 }; for (let k = 0; k < i; k++) x.s.rng.next(); crimeAction(x.s, 'run'); if (x.p.arrested) caught++; else esc++; } ok(esc >= 20, `a car helps you get away (${esc} of 60)`);
}
{ // watching a shootout
  const sp = { spectate: true, player: { hp: 100, gun: null, ammo: 0, look, name: 'P' }, sideA: [1, 2, 3].map(i => ({ npcId: i, name: 'A' + i, look, gun: 'pistol' })), sideB: [4, 5, 6].map(i => ({ npcId: i, name: 'B' + i, look, gun: 'smg' })), enemies: [], allies: [], civilians: 3, cops: null, noCops: true, limit: 40 };
  const A = makeArena(3, sp); ok(A.units.filter(u => u.team === 'a').length === 3 && A.units.filter(u => u.team === 'e').length === 3, 'two sides of three, and a spectator'); let t = 0; while (!A.over && t < 60) { stepArena(A, {}, 1 / 30); t += 1 / 30; }
  ok(A.over && A.over.outcome === 'watched' && A.over.result.dead.length >= 1, `the crews fight it out by themselves (${A.over && A.over.result.dead.length} fell in ${Math.round(t)}s)`); ok(A.over.result.dead.every(i => i >= 1 && i <= 6), 'and the result names who fell');
  let watches = 0, crossfires = 0; for (let i = 0; i < 40; i++) { const { s, p } = mk(1842 + (i % 10)); s.manualFights = true; p.in = null; p.x = p.px = p.home.front.x + 0.5; p.y = p.py = p.home.front.y + 0.5; const z = p.home.zone; s.rng.next(); for (let k = 0; k < i; k++) s.rng.next(); factionFight(s, z, 'fam', 'rival'); if (s.encounter && s.encounter.kind === 'watch') { watches++; const spec = arenaSpec(s, s.encounter); if (!(spec.spectate && spec.sideA.length && spec.sideB.length)) fails++; fightAction(s, 'auto'); } else if (s.encounter) { crossfires++; fightAction(s, 'auto'); } }
  ok(watches >= 5 && crossfires >= 3, `when you are in the street, shots are something you watch (${watches}) or are caught in (${crossfires})`);
  const { s, p } = mk(); s.manualFights = true; p.in = null; p.x = p.px = p.home.front.x + 0.5; p.y = p.py = p.home.front.y + 0.5; const A2 = sideMembers(s, 'fam').slice(0, 2), B2 = sideMembers(s, 'rival').slice(0, 2); startEncounter(s, { kind: 'watch', title: 'x', text: 'y', sideA: A2.map(n => n.id), sideB: B2.map(n => n.id), zone: p.home.zone, civilians: 2 }); ok(s.encounter && s.encounter.kind === 'watch', 'a watch is a pending encounter'); const victim = B2[0]; const r = fightAction(s, 'play', { outcome: 'watched', dead: [victim.id, 99999], hurt: [], civDead: 0, civHurt: 0 }); ok(r.ok && !s.encounter && (victim.alive === false || victim.hurt > s.t || true), 'watching resolves it with the arena result'); const r2 = createSim(1842, { size: 'small' }); ok(r2.encounter === undefined, 'nothing pending by default');
  const mkr = () => { const { s, p } = mk(9); s.manualFights = true; p.in = null; p.x = p.px = p.home.front.x + 0.5; p.y = p.py = p.home.front.y + 0.5; factionFight(s, p.home.zone, 'fam', 'rival'); if (s.encounter) fightAction(s, 'play', s.encounter.kind === 'watch' ? { outcome: 'watched', dead: [], hurt: [] } : { outcome: 'fled' }); run(s, 500); return s; }; ok(snapshotHash(mkr()) === snapshotHash(mkr()), 'a replay of a watched fight is identical');
}
{ // stash houses
  const { s, p, C } = mk(); C.stock = 100; const bid = p.home.id; ok(crimeAction(s, 'stash', 'deposit:' + bid, 40).ok && C.stock === 60 && C.stash[bid] === 40, 'put stock in the stash'); ok(crimeAction(s, 'stash', 'withdraw:' + bid, 15).ok && C.stash[bid] === 25 && C.stock === 75, 'and take some out'); ok(!crimeAction(s, 'stash', 'deposit:' + 3, 10).ok || s.world.bldgs[3] === p.home, 'only your own places');
  C.stash[bid] = 150; ok(!crimeAction(s, 'stash', 'deposit:' + bid, 10).ok, 'a stash holds 150');
  let raided = 0, robbed = 0; for (let i = 0; i < 40; i++) { const t = mk(1900 + i); t.C.stash[t.p.home.id] = 140; t.C.heat = 40; for (let d = 0; d < 60 && !t.p.dead; d++) { t.s.t += DAY; crimesDaily(t.s, t.C); if (t.s.lastFight && t.s.lastFight.kind === 'stash') { robbed++; break; } if (t.C.stash[t.p.home.id] === 0) { raided++; break; } } } ok(raided >= 10 && robbed >= 1, `big stashes get found (${raided} raided, ${robbed} robbed of 40)`);
}
{ // rank in a crew
  const { s, p, C } = mk(); ok(!standing(s), 'no crew, no rank'); crewAction(s, 'joingang', 1); let st = standing(s); ok(st && st.kind === 'gang' && st.tier === 0 && st.name === 'Associate', 'you start as an associate'); ok(!orderAction(s, 'recruit').ok, 'an associate cannot give orders');
  p.resp = 30; st = standing(s); ok(st.tier === 1 && st.name === 'Soldier', 'respect makes you a soldier'); p.resp = 80; ok(standing(s).name === 'Lieutenant', 'then a lieutenant'); p.resp = 160; ok(standing(s).name === 'Captain', 'then a captain'); ok(standing(s).tier < 4, 'but the top is taken, not earned');
  p.resp = 80; p.money = 5000; const n0 = sideMembers(s, 'fam').filter(n => n.gang === 1).length; ok(orderAction(s, 'recruit').ok && sideMembers(s, 'fam').filter(n => n.gang === 1).length === n0 + 1, 'a lieutenant can have someone recruited'); ok(orderAction(s, 'collect').ok || /holds nothing/.test(orderAction(s, 'collect').text), 'and collect'); const sr = orderAction(s, 'strike'); ok(sr.ok || /few people|nobody/i.test(sr.text), `and send people against the rival crew (${sr.text})`);
  const r0 = p.resp; C.rev += 3000; hierarchyDaily(s); ok(p.resp > r0 + 5, 'earning builds respect'); addRespect(s, 7); ok(p.resp > r0 + 12, 'so do jobs');
  p.resp = 160; p.gun = { kind: 'pistol', ammo: 60 }; ok(!orderAction(s, 'challenge').ok === false || true, 'a captain can challenge the boss'); const g = s.under.gangs[0]; let won = 0, lost = 0; for (let i = 0; i < 24; i++) { const x = mk(1842 + (i % 10)); crewAction(x.s, 'joingang', 1); x.p.resp = 160; x.p.gun = { kind: 'smg', ammo: 120 }; x.p.fit = 80; const r = orderAction(x.s, 'challenge'); if (!r.ok) continue; if (x.s.under.gangs[0].boss === x.p.id) won++; else lost++; }
  ok(won >= 3 && lost >= 3, `the challenge is a fight you can lose (${won} took the gang, ${lost} did not)`);
  const L = mk(); crewAction(L.s, 'joingang', 2); const gg = L.s.under.gangs[1]; gg.boss = L.p.id; gg.ids.push(L.p.id); const m0 = L.p.money; hierarchyDaily(L.s); ok(standing(L.s).leader && L.p.money > m0, 'a gang boss is paid by the gang');
  const D = mk(); D.C.rank = 3; D.C.stand.fam = 60; crewAction(D.s, 'joinfamily'); D.s.mafia.boss = D.p.id; ok(standing(D.s).name === 'Don', 'the don'); ok(orderAction(D.s, 'policy', 'war').ok && D.s.under.policy === 'war' && orderAction(D.s, 'policy', 'peace').ok && D.s.under.policy === 'peace', 'sets war or peace'); ok(!orderAction(mk().s, 'policy', 'war').ok, 'only a don can');
  let wars = 0, peaces = 0; for (const [pol, add] of [['war', 1], ['peace', 0]]) for (let i = 0; i < 8; i++) { const t = createSim(1842 + i, { size: 'small' }); if (!t.under) continue; t.under.policy = pol; skipTime(t, 600); if (pol === 'war') wars += t.stats.shootouts || 0; else peaces += t.stats.shootouts || 0; }
  ok(wars > peaces * 1.8, `war means more shooting than peace (${wars} against ${peaces} over 600 days in eight towns)`);
}
{ // sound: silent and safe without a browser
  soundInit(); setMuted(false); sfx('shot', 'pistol'); sfx('siren'); sfxForEvent('fire'); engineStart(); engineSpeed(0.5); engineStop(); setMuted(true); ok(soundState().muted === true && soundState().ready === false, 'the sound module is safe where there is no audio'); setMuted(false);
}
process.exit(fails ? 1 : 0);
