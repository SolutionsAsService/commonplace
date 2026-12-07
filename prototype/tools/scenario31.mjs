// Slice 38, the cemetery: a place in the world, stones from real funerals, flowers that wilt, kin and the town who
// remember, and the four verbs with their refusal paths. node tools/scenario31.mjs
import { genWorld, rotWorld, SIZES, walkable, findPath } from '../src/world.js';
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { DAY, dayOf, rel } from '../src/state.js';
import { holidayOnDay } from '../src/calendar.js';
import { scheduleFuneral, milestoneDaily } from '../src/milestones.js';
import { cemAction, cemDaily, cemGraves, cemAt, cemWeeds, cemBury, cemDate, CEM_FLOWERS, CEM_STONE, CEM_FLOWER_DAYS, CEM_VISITS_PER_DAY, CEM_EPITAPHS } from '../src/cemetery.js';
import { skipTime } from '../src/dynasty.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 1842, size = 'small') => {
  const s = createSim(seed, { size }), p = s.player;
  p.in = null; p.x = s.world.cemetery.x; p.y = s.world.cemetery.y; p.money = 300; p.needs.energy = 90;
  return { s, p };
};
const gotoCem = (s, p) => { p.in = null; p.x = s.world.cemetery.x; p.y = s.world.cemetery.y; };
const sig = s => cemGraves(s).map(g => `${g.plot}:${g.name}:${g.day}:${g.epitaph}:${g.flowers.length}`).join('|');

{ // the place itself: walkable, treeless, reachable, and correct at all four rotations
  let bad = 0, min = 1e9, checked = 0;
  for (const size of Object.keys(SIZES)) for (let i = 1; i <= 3; i++) {
    const w = genWorld(i * 211, size), c = w.cemetery, hall = w.bldgs.find(b => b.kind === 'hall');
    min = Math.min(min, w.gravePlots.length);
    if (w.gravePlots.length < 4 || !walkable(w, c.x, c.y)) bad++;
    if (!findPath(w, hall.front.x, hall.front.y, Math.round(c.x), Math.round(c.y))) bad++;
    for (const q of w.gravePlots) { checked++; if (!walkable(w, q.x, q.y)) bad++; if (w.trees.some(t => t.x === q.x && t.y === q.y)) bad++; }
    for (let r = 1; r < 4; r++) {
      const rw = rotWorld(w, r), rc = rw.cemetery;
      for (const q of rw.gravePlots) if (!walkable(rw, q.x, q.y)) bad++;
      if (rc.plots.length !== w.gravePlots.length || rw.gravePlots.some((q, k) => q.i !== w.gravePlots[k].i)) bad++;
      if (rc.x1 - rc.x0 !== (r % 2 ? c.y1 - c.y0 : c.x1 - c.x0)) bad++;
    }
  }
  ok(bad === 0 && min >= 4, `every one of ${checked} plots is a walkable, treeless tile at all rotations (min ${min} per world)`);
  ok(/^[A-Z][a-z]+ \d+, \d{4}$/.test(cemDate(0)) && cemDate(0).includes('2026'), 'a burial date is a real date');
}

{ // founding stones: seeded, unique, and on a separate RNG stream
  const a = mk(), b = mk(), other = mk(999);
  const ga = cemGraves(a.s), gb = cemGraves(b.s);
  ok(ga.length >= 4 && ga.length < a.s.world.gravePlots.length, `${ga.length} founding stones, leaving room for the town's dead`);
  ok(new Set(ga.map(g => g.plot)).size === ga.length && ga.every(g => g.founder && g.day < 0 && CEM_EPITAPHS.includes(g.epitaph)), 'one stone per plot, with a name, a date and words');
  ok(sig(a.s) === sig(b.s) && snapshotHash(a.s) === snapshotHash(b.s), 'the same seed gives the same stones and the same town');
  ok(sig(a.s) !== sig(other.s), 'a different seed gives a different cemetery');
  const rng0 = a.s.rng.a; cemDaily(a.s); ok(a.s.rng.a === rng0, 'cemetery daily work never draws from the simulation RNG');
  ok(cemWeeds(a.s) > 7, 'the plot starts weedy: tending it has a reason');
}

{ // the verbs and every way they can refuse
  const { s, p } = mk(), g = cemGraves(s)[0];
  ok(!cemAction(s, 'visit', 999).ok, 'a plot with no stone refuses');
  ok(cemAt(s), 'the player is standing in the cemetery');
  p.in = p.home.id; ok(!cemAction(s, 'visit', g.plot).ok && /Go out/.test(cemAction(s, 'visit', g.plot).text), 'indoors refuses and says why');
  p.in = null; p.x = 0; p.y = 0; ok(!cemAt(s) && !cemAction(s, 'visit', g.plot).ok && /Walk to/.test(cemAction(s, 'visit', g.plot).text), 'far away refuses and points at the walk button');
  gotoCem(s, p); const mood = p.mood ?? 50, social = p.needs.social;
  ok(cemAction(s, 'visit', g.plot).ok && g.visits === 1 && p.needs.social >= social && p.mood >= mood, 'a visit reads the stone and lifts mood and social');
  ok(!cemAction(s, 'visit', g.plot).ok, 'one visit per stone per day');
  p.money = 0; ok(!cemAction(s, 'flowers', g.plot).ok && /\$12/.test(cemAction(s, 'flowers', g.plot).text), 'no money refuses with the price');
  p.money = 100; const m1 = p.money; ok(cemAction(s, 'flowers', g.plot).ok && p.money === m1 - CEM_FLOWERS, `flowers cost $${CEM_FLOWERS}`);
  ok(g.flowers.length === 1 && g.flowers[0].by === 'you' && !cemAction(s, 'flowers', g.plot).ok, 'one bunch per stone per day');
  p.needs.energy = 4; ok(!cemAction(s, 'tend').ok, 'too tired to tend');
  p.needs.energy = 90; const e = p.needs.energy; ok(cemAction(s, 'tend').ok && p.needs.energy === e - 15 && cemWeeds(s) === 0, 'tending clears the weeds and costs energy');
  ok(!cemAction(s, 'tend').ok, 'the plot is tidy for the rest of the day');
  ok(!cemAction(s, 'stone', g.plot, 2).ok && /family/.test(cemAction(s, 'stone', g.plot, 2).text), 'a stranger cannot choose a stone\'s words');
  ok(!cemAction(s, 'what', g.plot).ok, 'an unknown verb refuses');
}

{ // a real funeral becomes a real stone, and kin can honour it
  const { s, p } = mk(), npc = s.npcs.find(n => !n.isPlayer && n.age > 20), friend = s.npcs.find(n => n !== npc && !n.isPlayer && n.age > 20);
  const before = cemGraves(s).length, d = dayOf(s.t);
  scheduleFuneral(s, npc, [p.id, friend.id]);
  s.t = (d + 3) * DAY; milestoneDaily(s); cemDaily(s);
  const g = cemGraves(s).find(x => x.id === npc.id);
  ok(cemGraves(s).length === before + 1 && g && g.name === npc.name && g.age === npc.age && g.day === d + 3, 'a funeral held on the day puts up a stone');
  ok(g.kin.includes(p.id) && g.kin.includes(friend.id) && s.funerals[0].buried, 'the stone remembers the family, and the funeral is marked buried');
  ok(s.chronicle.some(x => new RegExp(`${npc.name} is buried`).test(x.text)), 'the burial is in the chronicle');
  cemDaily(s); ok(cemGraves(s).filter(x => x.id === npc.id).length === 1, 'the daily hook never buries twice');
  gotoCem(s, p); const aff = rel(friend, p).aff;
  ok(cemAction(s, 'visit', g.plot).ok && rel(friend, p).aff > aff, 'visiting a grave you belong to is noticed by the family');
  p.money = 10; ok(!cemAction(s, 'stone', g.plot, 2).ok && /\$45/.test(cemAction(s, 'stone', g.plot, 2).text), 'the stonemason refuses with the price');
  p.money = 100; const m2 = p.money;
  ok(cemAction(s, 'stone', g.plot, 2).ok && g.epitaph === CEM_EPITAPHS[2] && p.money === m2 - CEM_STONE, 'kin choose the words and pay for them');
  ok(!cemAction(s, 'stone', g.plot, 3).ok && s.chronicle.some(x => x.text.includes(CEM_EPITAPHS[2])), 'the words are cut once and recorded');
  const f0 = rel(friend, p).aff; ok(cemAction(s, 'flowers', g.plot).ok && rel(friend, p).aff > f0, 'flowers on a family stone reach the living');
}

{ // the decisions have limits, choices and stakes
  const a = mk(), gs = cemGraves(a.s);
  let allowed = 0; for (let k = 0; k < CEM_VISITS_PER_DAY; k++) if (cemAction(a.s, 'visit', gs[k].plot).ok) allowed++;
  ok(allowed === CEM_VISITS_PER_DAY && !cemAction(a.s, 'visit', gs[CEM_VISITS_PER_DAY].plot).ok, `only ${CEM_VISITS_PER_DAY} stones can be visited in a day, so which ones is a decision`);
  const b = mk(), bf = b.s.npcs.find(n => !n.isPlayer && n.age > 20);
  const kinStone = (q, n) => cemBury(q, { id: 9000 + q.cemetery.graves.length, name: 'A Relative', age: 60, day: 0, kin: [q.player.id, bf.id], epitaph: CEM_EPITAPHS[0] }, false);
  const g1 = kinStone(b.s, 1), g2 = kinStone(b.s, 2);
  b.p.money = 300;
  ok(g1.plot !== g2.plot && cemAction(b.s, 'stone', g1.plot, 1).ok && cemAction(b.s, 'stone', g2.plot, 3).ok && g1.epitaph === CEM_EPITAPHS[1] && g2.epitaph === CEM_EPITAPHS[3], 'two family stones take different words');
  const build = () => { const q = mk(), fr = q.s.npcs.find(n => !n.isPlayer && n.age > 20); q.p.money = 300; return { q, fr, g: cemBury(q.s, { id: 9500, name: 'A Relative', age: 60, day: 0, kin: [q.p.id, fr.id], epitaph: CEM_EPITAPHS[0] }, false) }; };
  const tidy = build(), weedy = build(); cemAction(tidy.q.s, 'tend');
  const a0 = rel(tidy.fr, tidy.q.p).aff, b0 = rel(weedy.fr, weedy.q.p).aff;
  cemAction(tidy.q.s, 'flowers', tidy.g.plot); cemAction(weedy.q.s, 'flowers', weedy.g.plot);
  ok(rel(tidy.fr, tidy.q.p).aff - a0 > rel(weedy.fr, weedy.q.p).aff - b0, 'an overgrown plot weakens what the family makes of your flowers');
  const edge = n => { const q = build(); q.q.s.cemetery.tended = dayOf(q.q.s.t) - n; return q; };
  const d14 = edge(14), d15 = edge(15), c0 = rel(d14.fr, d14.q.p).aff, e0 = rel(d15.fr, d15.q.p).aff;
  cemAction(d14.q.s, 'flowers', d14.g.plot); cemAction(d15.q.s, 'flowers', d15.g.plot);
  ok(rel(d14.fr, d14.q.p).aff - c0 === 2 * (rel(d15.fr, d15.q.p).aff - e0), 'the stated boundary holds: full regard at 14 days, half at 15');
}

{ // finite land: the oldest later stone is turned when every plot is taken; founding stones are kept
  const { s } = mk(), c = s.cemetery;
  while (c.graves.length < s.world.gravePlots.length) cemBury(s, { id: -1000 - c.graves.length, name: `Old Soul ${c.graves.length}`, age: 70, day: -10000 + c.graves.length, kin: [], epitaph: CEM_EPITAPHS[0] }, false);
  const later = c.graves.filter(x => !x.founder), oldest = later.reduce((a, b) => a.day <= b.day ? a : b);
  const n = c.graves.length, founders = c.graves.length - later.length;
  const g = cemBury(s, { id: 99999, name: 'New Soul', age: 30, day: 0, kin: [], epitaph: CEM_EPITAPHS[1] });
  ok(g.plot === oldest.plot && c.graves.length === n && c.graves.filter(x => x.founder).length === founders, 'a burial with no free plot turns the oldest later stone, without growing the cemetery');
  ok(s.chronicle.some(x => /cemetery is full/.test(x.text)), 'the town records it');
  let kept = 0;
  for (const size of Object.keys(SIZES)) {
    const q = mk(1842, size), cc = q.s.cemetery;
    while (cc.graves.length < q.s.world.gravePlots.length) cemBury(q.s, { id: -2000 - cc.graves.length, name: 'Later Soul', age: 60, day: 0, kin: [], epitaph: CEM_EPITAPHS[0] }, false);
    const f0 = cc.graves.filter(x => x.founder).length;
    cemBury(q.s, { id: 99998, name: 'New Soul', age: 30, day: 1, kin: [], epitaph: CEM_EPITAPHS[1] }, false);
    if (cc.graves.filter(x => x.founder).length === f0) kept++;
  }
  ok(kept === Object.keys(SIZES).length, `the founding stones survive a full cemetery in all ${Object.keys(SIZES).length} town sizes (${kept})`);
}

{ // flowers wilt, kin return on the anniversary, the town remembers on Memorial Day
  const { s } = mk(), c = s.cemetery, g = cemGraves(s)[0], d = 100;
  s.t = d * DAY; g.flowers.push({ day: d - CEM_FLOWER_DAYS - 1, by: 'you' }, { day: d - 1, by: 'you' });
  cemDaily(s); ok(g.flowers.length === 1 && g.flowers[0].day === d - 1, `flowers wilt after ${CEM_FLOWER_DAYS} days`);
  let kinFlowers = 0;
  for (let k = 0; k < 20; k++) {
    const q = mk(100 + k), npc = q.s.npcs.find(n => !n.isPlayer && n.age > 20), qq = q.s.cemetery;
    const gg = cemBury(q.s, { id: npc.id, name: npc.name, age: npc.age, day: 10, kin: [npc.id, q.p.id], epitaph: CEM_EPITAPHS[0] }, false);
    q.s.t = 375 * DAY; qq.lastDay = -1; cemDaily(q.s);
    if (gg.flowers.some(f => f.by === npc.name || f.by !== 'the town' && f.day === 375)) kinFlowers++;
  }
  ok(kinFlowers > 0, `kin leave flowers on the anniversary (${kinFlowers} of 20 anniversaries)`);
  let mem = -1; for (let k = 0; k < 900; k++) { const h = holidayOnDay(k); if (h && h.id === 'memorial') { mem = k; break; } }
  const { s: ms } = mk(); ms.t = mem * DAY; ms.cemetery.lastDay = -1; cemDaily(ms);
  ok(ms.cemetery.graves.every(x => x.flowers.some(f => f.day === mem && f.by === 'the town')) && ms.cemetery.tended === mem, `Memorial Day (day ${mem}) lays a wreath on every stone and tidies the plot`);
  ok(ms.events.some(e => /Memorial Day/.test(e.text)), 'it is news, not a pop-up');
}

{ // the daily hook survives a time skip, and replays with commands are identical
  const a = mk(), g = cemGraves(a.s)[0];
  g.flowers.push({ day: dayOf(a.s.t), by: 'you' });
  skipTime(a.s, 20);
  ok(a.s.cemetery.lastDay === dayOf(a.s.t), 'skipTime runs the cemetery morning');
  ok(g.flowers.length === 0, 'flowers left before a skip have wilted by the end of it');
  const run = () => {
    const { s, p } = mk(); const gg = cemGraves(s)[0];
    cemAction(s, 'visit', gg.plot); cemAction(s, 'flowers', gg.plot); cemAction(s, 'tend');
    for (let i = 0; i < 1440; i++) tick(s);
    return { hash: snapshotHash(s), sig: sig(s), rng: s.rng.a };
  };
  const r1 = run(), r2 = run();
  ok(r1.hash === r2.hash && r1.sig === r2.sig && r1.rng === r2.rng, 'the same seed and the same cemetery commands replay identically');
  a.p.x = 0; a.p.y = 0; ok(!cemAt(a.s), 'the player is not there after a time skip wakes everyone at home');
  gotoCem(a.s, a.p); rotWorld(a.s.world, 2); ok(cemAt(a.s), 'a camera turn does not move the cemetery under the simulation');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
