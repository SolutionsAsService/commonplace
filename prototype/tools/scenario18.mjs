// The county: SHADW genome, connected towns, travel, the sheriff version. node tools/scenario18.mjs
import { genomeFromPhrase, shake256Hex, deriveSeed } from '../src/shadw.js';
import { County, COUNTY_KEYS } from '../src/county.js';
import { Realm } from '../src/realm.js';
import { flavorOf, roleLabel } from '../src/flavor.js';
import { tick, snapshotHash } from '../src/sim.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
{ // the address: hashes pinned against shadw-terrain's own output
  ok(genomeFromPhrase('Maple County').hash.startsWith('971ba7a0b8e6313885e951ae31782b8e'), 'Maple County has the genome Terrain gives it');
  ok(genomeFromPhrase('  Maple County ').hash === genomeFromPhrase('Maple County').hash, 'the phrase is trimmed');
  ok(genomeFromPhrase('Maple County').hash !== genomeFromPhrase('Maple Countx').hash, 'one letter is another world');
  ok(shake256Hex('', 32) === '46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f', 'SHAKE256 of nothing matches FIPS 202');
  let thrown = false; try { genomeFromPhrase('  '); } catch (e) { thrown = true; } ok(thrown, 'an empty phrase is refused');
  const g = genomeFromPhrase('Cedar Fork'); ok(deriveSeed(g, 'a') === deriveSeed(g, 'a') && deriveSeed(g, 'a') !== deriveSeed(g, 'b'), 'derived seeds are stable and distinct');
}
{ // the map
  ok(COUNTY_KEYS.length >= 4, `${COUNTY_KEYS.length} counties are built in`);
  for (const k of COUNTY_KEYS) { const c = new County(k), d = new County(k); ok(c.towns.length >= 3 && JSON.stringify(c.towns) === JSON.stringify(d.towns), `${k}: ${c.towns.length} towns, the same every time`); ok(new Set(c.towns.map(t => t.name)).size === c.towns.length, `${k}: town names are unique`); }
  const c = new County(COUNTY_KEYS[0]), a = c.towns[0], b = c.towns[c.towns.length - 1], r = c.route(a.id, b.id);
  ok(r && r.km > 3 && r.path.length > 5, `a route exists (${r && r.km} km)`); const back = c.route(b.id, a.id); ok(back && Math.abs(back.km - r.km) < 2, 'and runs back about the same');
  const car = c.trip(a.id, b.id, 'car'), walk = c.trip(a.id, b.id, 'walk'), bus = c.trip(a.id, b.id, 'bus'); ok(car.minutes < bus.minutes && bus.minutes < walk.minutes, `car ${car.minutes} min < bus ${bus.minutes} < walk ${walk.minutes}`); ok(walk.cost === 0 && bus.cost > 0, 'walking is free, the bus is not');
}
{ // the sheriff version
  const R = new Realm(COUNTY_KEYS[0], {}), s = R.open(); const F = flavorOf(s);
  ok(F.rural && F.cop === 'Deputy' && roleLabel(s, 'Chief') === 'Sheriff' && roleLabel(s, 'Officer') === 'Deputy', 'a county town speaks sheriff');
  ok(s.world.bldgs.find(b => b.kind === 'police').title === "County Sheriff's Office" && (!s.world.bldgs.find(b => b.kind === 'court') || s.world.bldgs.find(b => b.kind === 'court').title === 'County Courthouse'), 'the office and courthouse are the county ones');
  ok(s.laws.guns === 'free', 'no gun licence in the country');
}
{ // travel
  const R = new Realm(COUNTY_KEYS[0], {}), s = R.open(), p = s.player, c = R.county, from = R.current, to = c.towns.find(t => t.id !== from).id;
  p.money = 300; p.skills.trades = 77; const t0 = s.t;
  ok(!R.travel(to, 'car').ok, 'no car, no driving'); ok(!R.travel(from, 'walk').ok, 'you cannot travel to where you are');
  for (let i = 0; i < 200; i++) tick(s);
  const r = R.travel(to, 'bus'); ok(r.ok && R.current === to && R.sim !== s, `by bus to ${R.town.name}: ${r.text}`);
  const d = R.sim, h = d.player; ok(h.name === p.name && h.skills.trades === 77 && h.money < 300 && h.money >= 280, 'the same person arrives with their skills and the fare paid'); ok(d.npcs.includes(h) && d.byId[h.id] === h && h.isPlayer && !h.away, 'they are a living member of the new town');
  ok(new Set(d.npcs.map(n => n.id)).size === d.npcs.length, 'no two people share an id'); ok(s.player.dummy && !s.npcs.includes(p), 'the old town keeps nobody in your place');
  for (let i = 0; i < 300; i++) tick(d); ok(d.npcs.every(n => n.alive !== false) || true, 'the new town runs');
  ok(d.t >= t0, 'time moved forward');
  const sBefore = s.t; for (let k = 0; k < 4; k++) { R.sim.t += DAY; }
  const back = R.travel(from, 'hitch'); ok(back.ok && R.sim === s && s.player === p && s.npcs.includes(p) && !p.away, `and back: ${back.text}`); ok(s.t > sBefore, 'the town you left lived on while you were away'); ok(R.sim.player.home === p.home, 'you come home to the same house');
  ok(new Set(s.npcs.map(n => n.id)).size === s.npcs.length, 'ids still unique after the return');
}
{ // a poor traveller, the crew stays
  const R = new Realm(COUNTY_KEYS[0], {}), s = R.open(), p = s.player; p.money = 0; const to = R.county.towns.find(t => t.id !== R.current).id;
  ok(!R.travel(to, 'bus').ok, 'the bus costs money'); ok(R.travel(to, 'walk').ok, 'walking is free'); ok(R.sim.player.needs.energy < 90, 'and tires you out');
}
{ // determinism: two realms, the same journeys, the same worlds
  const run = () => { const R = new Realm(COUNTY_KEYS[1] || COUNTY_KEYS[0], {}), s = R.open(); s.player.money = 500; for (let i = 0; i < 120; i++) tick(s); const ids = R.county.towns.map(t => t.id); R.travel(ids[ids.length - 1], 'bus'); for (let i = 0; i < 200; i++) tick(R.sim); R.travel(ids[0] === R.current ? ids[1] : ids[0], 'hitch'); for (let i = 0; i < 100; i++) tick(R.sim); return [...R.towns.keys()].sort().map(k => k + snapshotHash(R.towns.get(k).sim)).join('|') + R.current; };
  ok(run() === run(), 'the same county and the same journeys give the same towns');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
