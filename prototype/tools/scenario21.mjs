// Moonshine, county-line customs, drawing a gun from a container, wallets, heightfield counties. node tools/scenario21.mjs
import { createSim, tick } from '../src/sim.js';
import { invAction, ensureInv, contOf, roomIn, drawDelay, placeItem } from '../src/inventory.js';
import { roadAction, roadEvent, roadDaily, STILL_COST, JAR_PRICE } from '../src/road.js';
import { crimeJob } from '../src/crimes.js';
import { arenaSpec } from '../src/guns.js';
import { makeArena } from '../src/arena.js';
import { Realm } from '../src/realm.js';
import { County, COUNTY_KEYS } from '../src/county.js';
import { COUNTY_DATA } from '../src/county_data.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.age = 30; p.money = 900; return { R, s, p }; };
const atHome = (s, p) => { p.in = p.home.id; };
const room = (s, kinds) => { const b = s.world.bldgs.find(x => kinds.includes(x.kind)); return b; };
{ // moonshine
  const { s, p } = county(); p.in = null; ok(!roadAction(s, 'still').ok, 'a still goes in at home, not in the street'); atHome(s, p); const m0 = p.money; ok(roadAction(s, 'still').ok && p.money === m0 - STILL_COST && p.still, 'buy a still'); ok(!roadAction(s, 'still').ok, 'only one');
  ok(roadAction(s, 'brew').ok && p.still.batch === 1 && !roadAction(s, 'brew').ok, 'start a batch, one at a time'); ok(!roadAction(s, 'bottle').ok, 'not ready on day one');
  s.t += 3 * DAY + 5; const r = roadAction(s, 'bottle'); const jars = p.inv.c.reduce((a, c) => a + (c.items.moonshine || 0), 0); ok(r.ok && jars >= 3 && p.still.jars + jars >= 4, `bottled ${jars} jars, ${p.still.jars} wait for room`);
  const bar = room(s, ['bar', 'diner']); p.in = null; ok(!roadAction(s, 'sellshine').ok, 'not in the street'); p.in = bar.id; const m1 = p.money; const sr = roadAction(s, 'sellshine'); ok(sr.ok && p.money > m1 + jars * 15 && !p.inv.c.some(c => c.items.moonshine), `sold for $${p.money - m1}`);
  const q = createSim(1842, { size: 'small' }); q.player.age = 30; ok(/country work/i.test(roadAction(q, 'still').text), 'a city town has no still');
  // raids and blasts happen sometimes, only with a batch on
  let raided = 0, blew = 0; for (let i = 0; i < 400; i++) { const t = county(); atHome(t.s, t.p); t.p.still = { batch: 1, ready: 0, jars: 4 }; for (let k = 0; k < i; k++) t.s.rng.next(); roadDaily(t.s); if (!t.p.still) { if (t.s.alerts.some(a => /blows/.test(a.text))) blew++; else raided++; } }
  ok(raided > 5 && raided < 80 && blew < 30, `a running still gets raided now and then (${raided} raids, ${blew} blasts in 400 days)`);
  const z = county(); z.p.still = { batch: 0 }; roadDaily(z.s); ok(!!z.p.still, 'an idle still is left alone');
}
{ // customs: only on long hauls, and it inspects harder
  let line = 0, short = 0, tools = 0; for (let i = 0; i < 300; i++) { const t = county(); ensureInv(t.p); placeItem(t.p, 'picks'); for (let k = 0; k < i; k++) t.s.rng.next(); const e = roadEvent(t.s, 'bus', { km: 60 }); if (e && /county line/.test(e.text)) { line++; if (/found and taken/.test(e.text)) tools++; } const u = county(); for (let k = 0; k < i; k++) u.s.rng.next(); const f = roadEvent(u.s, 'bus', { km: 20 }); if (f && /county line/.test(f.text)) short++; }
  ok(line > 40 && short === 0, `the county line inspects long journeys only (${line}/300 long, ${short} short)`); ok(tools > 10, `and finds burglar tools (${tools})`);
  const t = county(); t.p.money = 5; let duty = 0; for (let i = 0; i < 200; i++) { const u = county(); u.p.money = 100; for (let k = 0; k < i; k++) u.s.rng.next(); const e = roadEvent(u.s, 'bus', { km: 80 }); if (e && e.cost === 12) duty++; } ok(duty > 10, 'a $12 duty is charged');
}
{ // drawing a gun: slow from a suitcase, quick from the waistband, and the arena starts the gun on cooldown
  const { s, p } = county(); p.gun = { kind: 'pistol', ammo: 12, legal: true }; ensureInv(p); const I = p.inv;
  I.gunAt = 'waistband'; const a = drawDelay(p); I.gunAt = 'suitcase'; const b = drawDelay(p); I.gunAt = 'pockets'; const c = drawDelay(p);
  ok(a < c && c < b && a <= 0.2 && b >= 2, `draw: waistband ${a}s, pockets ${c}s, suitcase ${b}s`); p.gun = null; ok(drawDelay(p) === 0, 'no gun, no delay');
  p.gun = { kind: 'pistol', ammo: 12, legal: true }; I.gunAt = 'suitcase'; const spec = arenaSpec(s, { kind: 'brawl', enemyIds: [] }); ok(spec.player.draw === b, 'the fight spec carries the delay');
  const A = makeArena(s.seed, spec); ok(A.player.gun && A.player.gun.cd >= 2, 'and the gun starts on cooldown'); I.gunAt = 'waistband'; const A2 = makeArena(s.seed, arenaSpec(s, { kind: 'brawl', enemyIds: [] })); ok(A2.player.gun.cd < 0.5, 'a waistband gun is ready at once');
}
{ // wallets from pickpocketing
  let got = 0, cash = 0; for (let i = 0; i < 80; i++) { const s = createSim(1842 + (i % 7), { size: 'small' }), p = s.player; p.age = 30; p.crime = { rank: 1, stock: 0, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [] }; p.fit = 80;
    const v = s.npcs.find(n => n !== p && n.age >= 25 && !(n.job && ['Officer', 'Chief', 'Judge', 'Clerk', 'Bailiff', 'Firefighter', 'Fire chief', 'Doctor', 'Mayor'].includes(n.job.role))); v.money = 200; v.in = null; v.x = p.x + 1; v.y = p.y; p.in = null; for (let k = 0; k < i; k++) s.rng.next();
    const r = crimeJob(s, 'pickpocket'); if (r.ok && p.inv && p.inv.c.some(c => c.items.wallet)) { got++; const m = p.money; const w = p.inv.c.find(c => c.items.wallet); const u = invAction(s, 'use', 'wallet:' + w.k); if (u.ok && p.money > m && !p.inv.c.some(c => c.items.wallet)) cash++; } }
  ok(got > 5, `a lifted purse sometimes comes with a wallet (${got}/80)`); ok(cash === got && got > 0, 'cashing out the cards pays and ditches it');
}
{ // heightfield counties, built by other languages
  ok(COUNTY_KEYS.includes('willow-bend') && COUNTY_KEYS.includes('dry-prairie') && COUNTY_KEYS.includes('quail-run'), 'three counties come from the heightfield generator');
  for (const k of ['willow-bend', 'dry-prairie', 'quail-run']) { const d = COUNTY_DATA[k], c = new County(k); ok(d.terrain.generator.name === 'shadw.terrain.heightfield' && /^[0-9a-f]{8}$/.test(d.terrain.contentHash), `${k}: terrain by ${d.terrain.generator.language}, hash ${d.terrain.contentHash}`); const t = c.towns; ok(t.length >= 4 && c.route(t[0].id, t[t.length - 1].id) && c.route(t[0].id, t[t.length - 1].id).km > 8, `${k}: ${t.length} towns joined by roads`); }
  const R = new Realm('dry-prairie', {}), s = R.open(); s.player.money = 400; const to = R.county.towns.find(t => t.id !== R.current).id; ok(R.travel(to, 'bus').ok, 'a heightfield county can be travelled');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
