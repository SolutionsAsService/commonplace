// Slice 39, parade floats on Main Street: the parade is ambient, a pure function of the calendar and the clock.
// node tools/scenario32.mjs
import { createSim } from '../src/sim.js';
import { paradeAt, PARADE_DAYS, PARADE_FLOATS, milestoneAction } from '../src/milestones.js';
import { holidayOnDay, dateOfDay } from '../src/calendar.js';
import { genWorld, rotWorld, rotPt, T } from '../src/world.js';
import { DAY, dayOf, hourOf } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const at = (s, day, hour = 12) => { s.t = day * DAY + hour * 60; };
const daysOf = id => { const out = []; for (let d = 0; d < 800; d++) { const h = holidayOnDay(d); if (h && h.id === id) out.push(d); } return out; };

{ // the calendar: exactly the three parade days, with their own floats
  ok(PARADE_DAYS.size === 3 && Object.keys(PARADE_FLOATS).length === 3 && [...PARADE_DAYS].every(id => PARADE_FLOATS[id].length === 4), 'three parade holidays, four floats each');
  ok(daysOf('memorial').length && daysOf('july4').length && daysOf('xmaseve').length, 'each parade holiday really occurs on the calendar');
  ok(new Set(['memorial', 'july4', 'xmaseve'].map(id => PARADE_FLOATS[id].join())).size === 3, 'the three parades have different processions');
  ok(dateOfDay(daysOf('july4')[0]).m === 6 && dateOfDay(daysOf('xmaseve')[0]).m === 11, 'the Fourth is in July and Christmas Eve in December');
}

{ // off, on, hours and determinism
  const s = createSim(1842, { size: 'small' }), off = daysOf('memorial')[0] + 1;
  at(s, off); ok(paradeAt(s).length === 0 && paradeAt(s, 0.5).length === 0, 'no parade on an ordinary day');
  const d = daysOf('memorial')[0];
  at(s, d, 10); ok(paradeAt(s).length === 0, 'not before eleven');
  at(s, d, 11); ok(paradeAt(s).length === 4, 'the parade starts at eleven');
  at(s, d, 12.99); ok(paradeAt(s).length === 4, 'and runs until one');
  at(s, d, 13); ok(paradeAt(s).length === 0, 'not after one');
  at(s, d, 12);
  const f0 = paradeAt(s), f1 = paradeAt(s), rng0 = s.rng.a;
  ok(JSON.stringify(f0) === JSON.stringify(f1) && s.rng.a === rng0, 'a fixed frame repeats and consumes no simulation RNG');
  ok(JSON.stringify(paradeAt(s, 0.5)) !== JSON.stringify(f0), 'the floats move with the clock');
  s.t += 60; ok(JSON.stringify(paradeAt(s)) !== JSON.stringify(f0), 'and with the simulation minute');
  ok(f0.every(f => f.kind === PARADE_FLOATS.memorial[f.i] && f.id === 'memorial'), 'each float names its place in the procession');
}

{ // the floats are on a real street, in every size, at all four rotations
  let bad = 0, checked = 0;
  for (const size of ['hamlet', 'small', 'large', 'city', 'metropolis']) for (const seed of [1842, 211, 999]) {
    const s = createSim(seed, { size }); at(s, daysOf('july4')[0], 12);
    const w = s.world, floats = paradeAt(s);
    for (const f of floats) { checked++; if (![T.ROAD, T.BRIDGE].includes(w.tiles[Math.floor(f.y) * w.W + Math.floor(f.x)])) bad++; if (f.x < 0 || f.x >= w.W) bad++; }
    for (let r = 1; r < 4; r++) {
      const rw = rotWorld(w, r);
      for (const f of floats) { const [x, y] = rotPt(r, f.x, f.y, w.W, w.H); if (![T.ROAD, T.BRIDGE].includes(rw.tiles[Math.floor(y) * rw.W + Math.floor(x)])) bad++; }
    }
  }
  ok(bad === 0, `all ${checked} floats sit on a street or bridge at every size and rotation (${bad} bad)`);
}

{ // the holiday, the watch action and the drawn parade agree
  for (const id of ['memorial', 'july4', 'xmaseve']) {
    const s = createSim(1842, { size: 'small' }), d = daysOf(id)[0], p = s.player;
    at(s, d, 12); p.in = null; p.money = 200;
    const fs = paradeAt(s), r = milestoneAction(s, 'parade');
    ok(r.ok && fs.length === 4 && fs.every(f => r.text.includes(f.kind)), `${id}: watching the parade names the four floats you can see`);
    ok(!milestoneAction(s, 'parade').ok, `${id}: once a day`);
  }
  const s = createSim(1842, { size: 'small' }); at(s, daysOf('memorial')[0] + 1, 12);
  ok(!milestoneAction(s, 'parade').ok, 'no watching a parade on an ordinary day');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
