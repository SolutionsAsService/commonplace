// Slice 47: interior walking feel and focus. node tools/scenario39.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { interiorNpcStep } from '../src/staff.js';
import { layout, inteWalk } from '../src/interiors.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = () => { const s = createSim(1842, { size: 'small' }); s.t = 2 * 1440 + 11 * 60; return s; };

{ // a controlled interior path eases in, eases out and settles
  const s = mk(), n = s.npcs.find(x => x.in != null && x.age > 20), b = s.world.bldgs[n.in], L = layout(b.kind);
  const start = L.free.reduce((a, q) => Math.hypot(q.x - n.ix, q.y - n.iy) < Math.hypot(a.x - n.ix, a.y - n.iy) ? q : a, L.free[0]);
  n.ix = n.ispx = start.x; n.iy = n.ispy = start.y;
  // four adjacent walkable cells in a row, if the room allows it
  const row = L.free.filter(q => Math.abs(q.y - start.y) < 0.01 && q.x > start.x).sort((a, b) => a.x - b.x).slice(0, 4);
  ok(row.length >= 2, `a room has a straight run of ${row.length} free cells`);
  n.ipath = row.map(q => ({ x: q.x, y: q.y })); n.iwalkTicks = 0; n.isettle = 0;
  const steps = []; let bad = 0;
  for (let i = 0; i < 30; i++) { const x = n.ix, y = n.iy; interiorNpcStep(s, n); steps.push({ d: Math.hypot(n.ix - x, n.iy - y), ticks: n.iwalkTicks, left: n.ipath.length, walk: n.iwalk, settle: n.isettle }); if (!inteWalk(b.kind, n.ix, n.iy)) bad++; }
  const first = steps[0].d, middle = steps[2].d;
  ok(first > 0 && first <= 0.171 && middle > first, `the first step eases in (${first.toFixed(2)} vs ${middle.toFixed(2)} tiles/tick)`);
  ok(steps.some(x => x.left === 0 && x.settle === 1), 'the path ends with one settle frame');
  ok(steps.some(x => x.walk) && steps[steps.length - 1].walk === false, 'walking ends in a standing frame');
  ok(steps.filter(x => x.d > 0.3).length >= 2, 'the cruise lasts at least two ticks so the ramp cannot flatten');
  ok(typeof n.facey === 'number' && typeof n.back === 'boolean', 'vertical facing is carried on the walker');
  ok(bad === 0, 'no furniture crossed during the eased walk');
}

{ // simulation-level: frames, safety and replay
  const run = () => {
    const s = mk(); let frames = 0, bad = 0, settle = 0;
    for (let i = 0; i < 120; i++) { tick(s); for (const n of s.npcs) { if (n.in == null || n.isPlayer) continue; if (n.iwalk) frames++; if (n.isettle) settle++; if (!inteWalk(s.world.bldgs[n.in].kind, n.ix, n.iy)) bad++; } }
    return { h: snapshotHash(s), frames, bad, settle };
  };
  const a = run(), b = run();
  ok(a.frames > 0 && a.settle > 0 && a.bad === 0, `${a.frames} walk frames and ${a.settle} settle frames, no furniture crossings`);
  ok(a.h === b.h && a.frames === b.frames, 'the same seed and ticks replay identically with the eased walk');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
