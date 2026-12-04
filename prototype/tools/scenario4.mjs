// Themes and history: generation per theme, determinism, plaques, archive. node tools/scenario4.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { historyAction, plaqueOf } from '../src/history.js';
import { THEME_KEYS } from '../src/themes.js';
import { enterBuilding } from '../src/player.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const a = createSim(1842), b = createSim(1842);
ok(snapshotHash(a) === snapshotHash(b) && JSON.stringify(a.history) === JSON.stringify(b.history), 'same seed and theme give the same town and the same history');
for (const th of THEME_KEYS) {
  const s = createSim(1842, { theme: th }), h = s.history, w = s.world;
  ok(s.npcs.length >= 30 && w.theme === th && h.theme === th, `${th}: ${s.npcs.length} people, theme recorded`);
  ok(h.events.length >= 6 && h.events.every((e, i, A) => i === 0 || A[i - 1].year <= e.year) && h.events.every(e => e.year >= h.founded && e.year <= 2025), `${th}: ${h.events.length} events in order between ${h.founded} and 2025`);
  ok(w.bldgs.every(x => h.built[x.id] >= h.founded && h.built[x.id] < 2026), `${th}: every building has a build year after the founding`);
  ok(h.events.every(e => e.bid == null || h.built[e.bid] < e.year || e.id === 'founding'), `${th}: a building tied to an event already stood when it happened`);
  const hall = w.bldgs.find(x => x.kind === 'hall'); ok(h.built[hall.id] - h.founded <= 14, `${th}: the town hall dates from the founding years`);
  if (th !== 'river') ok(w.trees.some(t => t.style) && w.bldgs.find(x => x.kind === 'light').name !== 'Maple Point Lighthouse', `${th}: planting and landmark differ from the river town`);
  for (let i = 0; i < 1440; i++) tick(s);
  ok(s.npcs.filter(n => !n.isPlayer).every(n => n.x >= 0 && n.x < w.W), `${th}: a day runs`);
}
{
  const s = createSim(1842), p = s.player, hall = s.world.bldgs.find(x => x.kind === 'hall');
  const away = historyAction(s, 'archive'); ok(!away.ok && /Go to/.test(away.text), 'the archive needs the town hall');
  enterBuilding(s, hall.id); for (let i = 0; i < 900 && p.in !== hall.id; i++) tick(s);
  const w0 = p.skills.writing, r = historyAction(s, 'archive');
  ok(r.ok && s.history.read.length === 1 && p.skills.writing === w0 + 1, `reading gives one entry and a point of writing: ${r.text.slice(0, 60)}`);
  for (let i = 0; i < 20; i++) historyAction(s, 'archive'); ok(s.history.read.length === s.history.events.length, 'every entry can be read once');
  const q = plaqueOf(s, hall); ok(q && q.built > 1800 && q.events.length >= 1, 'the hall plaque names a build year and its events');
}
process.exit(fails ? 1 : 0);
