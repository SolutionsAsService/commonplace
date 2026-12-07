// Slice 42, inside life: room variety, someone to talk to in open businesses, and walking indoors.
// node tools/scenario35.mjs
import { createSim, tick, snapshotHash, isOpen } from '../src/sim.js';
import { SETS, layout, inteWalk, IW, IH } from '../src/interiors.js';
import { KINDS } from '../src/data.js';
import { staffTick, staffAction, insideWith, interiorNpcStep } from '../src/staff.js';
import { act } from '../src/player.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const midday = s => { s.t = 2 * DAY + 11 * 60; };
const mk = (seed = 1842, size = 'small') => createSim(seed, { size });

{ // variety
  const keys = Object.keys(KINDS), distinct = new Set(Object.values(SETS));
  ok(distinct.size >= 22, `${distinct.size} distinct room sets for ${keys.length} building kinds`);
  for (const k of ['bank', 'hotel', 'cafe', 'bakery', 'hardware', 'shelter', 'tower']) ok(SETS[k] !== SETS.hall && SETS[k] !== SETS.market && SETS[k] !== SETS.diner, `${k} has its own room set`);
  const sizes = keys.map(k => layout(k).items.length);
  ok(Math.min(...sizes) >= 8, `every room has at least 8 props (min ${Math.min(...sizes)}, max ${Math.max(...sizes)})`);
  const free = keys.map(k => layout(k).free.length);
  ok(Math.min(...free) >= 6, `every room keeps at least 6 standing spots (min ${Math.min(...free)})`);
}

{ // staffing uses its own deterministic stream
  const s = mk(); midday(s); const rng0 = s.rng.a; staffTick(s);
  ok(s.rng.a === rng0, 'staffTick never draws from the simulation RNG');
  const open = s.world.bldgs.filter(b => s.kinds[b.kind].hours && isOpen(s, b, s.t));
  let empty = 0;
  for (const b of open) if (!s.npcs.some(n => n.in === b.id)) empty++;
  ok(empty <= Math.max(1, Math.floor(open.length * 0.15)), `${open.length - empty} of ${open.length} open buildings have someone inside`);
  const shop = open.find(b => ['market', 'hardware', 'cafe', 'bakery'].includes(b.kind)) || open[0];
  const worker = s.npcs.find(n => n.in === shop.id);
  ok(!!worker, `${shop.kind} has a person inside during opening hours`);
  const s2 = mk(); midday(s2); staffTick(s2);
  ok(JSON.stringify(s.npcs.filter(n => n.in != null).map(n => [n.id, n.in, n.ix, n.iy])) === JSON.stringify(s2.npcs.filter(n => n.in != null).map(n => [n.id, n.in, n.ix, n.iy])), 'the same seed puts the same people behind the same counters');
}

{ // talking to someone inside
  const s = mk(); midday(s); for (let i = 0; i < 20; i++) tick(s);
  const b = s.world.bldgs.find(x => s.kinds[x.kind].hours && isOpen(s, x, s.t) && s.npcs.some(n => n.in === x.id && !n.isPlayer));
  ok(!!b, 'an open, occupied building exists');
  const p = s.player; p.in = b.id; p.ipath = []; p.st = 'idle';
  const folk = insideWith(s), n = folk[0];
  ok(folk.length > 0 && folk.every(x => x.in === b.id), `who-is-inside lists ${folk.length} people in the same building`);
  const g = staffAction(s, 'greet', n.id); ok(g.ok && g.text.includes(n.name), 'greeting names the person');
  ok(!staffAction(s, 'greet', 999999).ok && /Look around/.test(staffAction(s, 'greet', 999999).text), 'an unmapped person names the Look around control');
  const look = staffAction(s, 'look'); ok(look.ok && folk.every(x => look.text.includes(x.name)), 'Look around reads the live roster');
  const g2 = staffAction(s, 'greet', n.id); ok(g2.ok && /said hello today/.test(g2.text), 'a second greeting today is bounded');
  ok(!staffAction(s, 'what', n.id).ok, 'an unknown verb refuses');
  p.in = null; ok(insideWith(s).length === 0 && !staffAction(s, 'greet', n.id).ok, 'outside there is nobody inside');
  p.in = b.id; const r = act(s, 'talk', n.id); ok(!!r, `talking to staff works indoors (${r && (r.text || 'conversation')})`);
}

{ // indoor walking: paths, frames and no walking through furniture
  const s = mk(); midday(s);
  const p = s.player; p.in = s.world.bldgs.find(b => b.kind === 'diner').id; p.ipath = [];
  let walked = 0, bad = 0, frames = 0, glide = 0;
  for (let i = 0; i < 180; i++) {
    tick(s);
    for (const n of s.npcs) {
      if (n.in == null) continue;
      if (n.iwalk || (n.ipath && n.ipath.length)) frames++;
      if (Math.abs(n.ix - n.pix) + Math.abs(n.iy - n.piy) > 0.001) walked++;
      if (Math.abs(n.ix - n.pix) + Math.abs(n.iy - n.piy) > 1.1) glide++;
      if (!inteWalk(s.world.bldgs[n.in].kind, n.ix, n.iy)) bad++;
    }
  }
  ok(walked > 0 && frames > 0, `indoor people walk along visible paths (${walked} moving minutes, ${frames} walk frames)`);
  ok(bad === 0 && glide === 0, `no one walks through furniture and a teleport never glides (${glide} long interpolations)`);
  const n = s.npcs.find(x => x.in != null); interiorNpcStep(s, n);
  ok(n.iwalk === !!n.ipath.length || n.ipath.length === 0, 'the standing frame flag follows the path');
}

{ // replay
  const run = () => { const s = mk(); midday(s); for (let i = 0; i < 120; i++) tick(s); return snapshotHash(s); };
  ok(run() === run(), 'the same seed and ticks replay identically with staff and interior walks');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
