// Inside life (slice 42): open businesses and civic buildings have someone to talk to, and everyone indoors walks
// between the furniture instead of teleporting. Staffing uses its own deterministic stream, never sim.rng, so a
// replay sees the same clerk behind the same counter. jitterInside's existing draws are left alone.
import { fnv } from './rng.js';
import { layout, inteWalk, IW, IH } from './interiors.js';
import { hourOf, dayOf, clamp, rel, first, log } from './state.js';
import { isOpen } from './sim.js';

const stReply = (ok, text) => ({ ok, text });
export const STAFF_MIN = 1, VISITOR_MAX = 1;
const stHash = (...parts) => parseInt(fnv(parts.join('|')), 16);
const stPlace = (sim, n, b, why) => {
  const L = layout(b.kind), s = L.free[stHash(sim.seed, b.id, n.id, dayOf(sim.t)) % L.free.length];
  n.in = b.id; n.ix = n.pix = s.x; n.iy = n.piy = s.y; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5;
  n.path = []; n.ipath = []; n.st = 'doing'; n.act = 'staff'; n.until = sim.t + 90; n.staffWhy = why;
};
// Every ten minutes: an open, staffed place has at least one worker inside, and at most one visitor.
export function staffTick(sim) {
  if (sim.t % 10 !== 0) return;
  let placed = 0;
  for (const b of sim.world.bldgs) {
    if (!isOpen(sim, b, sim.t) || !sim.kinds[b.kind].hours) continue;
    const inside = sim.npcs.filter(n => n.in === b.id && !n.arrested);
    if (inside.length >= STAFF_MIN + VISITOR_MAX || inside.some(n => n.job && n.job.bid === b.id)) continue;
    const worker = sim.npcs.find(n => n.job && n.job.bid === b.id && n.in == null && !n.arrested && n.st !== 'moving');
    if (worker) { stPlace(sim, worker, b, 'shift'); placed++; continue; }
    if (inside.length >= STAFF_MIN || placed >= 3) continue;
    const clerk = sim.npcs.find(n => n.in == null && !n.isPlayer && !n.arrested && n.age >= 18 && n.st === 'idle' && !n.encounter);
    if (clerk) { stPlace(sim, clerk, b, 'covering'); placed++; }
  }
}
// A short interior path between free cells, so NPCs visibly walk; deterministic, no RNG.
function intePath(kind, sx, sy, gx, gy) {
  const S = [Math.floor(sx), Math.floor(sy)], G = [Math.floor(gx), Math.floor(gy)], key = (x, y) => x + ',' + y;
  const q = [S], from = { [key(...S)]: null };
  while (q.length) {
    const [x, y] = q.shift(); if (x === G[0] && y === G[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inteWalk(kind, nx + .5, ny + .5) || key(nx, ny) in from) continue; from[key(nx, ny)] = [x, y]; q.push([nx, ny]); }
  }
  if (!(key(...G) in from)) return [];
  const out = []; let c = G;
  while (c && key(...c) !== key(...S)) { out.push({ x: c[0] + .5, y: c[1] + .5 }); c = from[key(...c)]; }
  return out.reverse();
}
export function interiorNpcStep(sim, n) {
  if (n.in == null || n.arrested || n.act === 'sleep') { n.iwalk = false; return; }
  const b = sim.world.bldgs[n.in], L = layout(b.kind);
  // jitterInside and entering a room teleport people; a stale path would walk them through furniture
  if ((n.ispx != null && Math.abs(n.ispx - n.ix) > 0.001) || (n.ispy != null && Math.abs(n.ispy - n.iy) > 0.001)) n.ipath = [];
  if (!n.ipath || !n.ipath.length) {
    n.iwalk = false;
    if (sim.t % 23 !== (n.id % 23) || L.free.length < 2) { n.ispx = n.ix; n.ispy = n.iy; return; }
    const s = L.free[stHash(sim.seed, n.id, Math.floor(sim.t / 23)) % L.free.length];
    if (Math.hypot(s.x - n.ix, s.y - n.iy) > 1.5) n.ipath = intePath(b.kind, n.ix, n.iy, s.x, s.y);
  }
  let budget = 0.34;
  while (budget > 0 && n.ipath && n.ipath.length) {
    const t = n.ipath[0], dx = t.x - n.ix, dy = t.y - n.iy, d = Math.hypot(dx, dy);
    if (!inteWalk(b.kind, t.x, t.y)) { n.ipath = []; break; }
    if (d <= budget) { n.ix = t.x; n.iy = t.y; n.ipath.shift(); budget -= d; } else { n.ix += dx / d * budget; n.iy += dy / d * budget; budget = 0; }
    n.face = dx >= 0 ? 1 : -1;
  }
  n.iwalk = !!(n.ipath && n.ipath.length); n.ispx = n.ix; n.ispy = n.iy;
}
// Who is in the room with the player, for the Here panel.
export const insideWith = sim => {
  const p = sim.player; if (p.in == null) return [];
  return sim.npcs.filter(n => n !== p && n.in === p.in && !n.arrested).slice(0, 8);
};
export function staffAction(sim, what, id) {
  const p = sim.player, d = dayOf(sim.t);
  if (what === 'look') {
    if (p.in == null) return stReply(false, 'You are out on the street. Step inside a shop or office first.');
    const folk = insideWith(sim);
    return stReply(true, folk.length ? `In ${sim.world.bldgs[p.in].name || sim.world.bldgs[p.in].title}: ${folk.map(n => n.name).join(', ')}. Choose a name in the Here panel, then Say hello.` : 'Nobody else is in the room. The Here panel will show anyone who comes in.');
  }
  const n = insideWith(sim).find(x => x.id === +id);
  if (what !== 'greet') return stReply(false, 'What? Greet someone inside.');
  if (p.in == null) return stReply(false, 'Step inside a shop or office first.');
  if (!n) return stReply(false, 'They have moved on. Use Look around in the Here panel to refresh the list.');
  const b = sim.world.bldgs[p.in], why = n.job && n.job.bid === b.id ? 'on shift' : n.staffWhy === 'covering' ? 'covering the counter' : 'waiting';
  const G = p.greet || (p.greet = {});
  if (G[n.id] === d) return stReply(true, `${first(n.name)} nods; you have said hello today. Choose their name in the Here panel to talk, ask, or trade gossip.`);
  G[n.id] = d; if (why !== 'waiting') rel(n, p).aff = clamp(rel(n, p).aff + 3, -100, 100);
  return stReply(true, `${n.name} looks up from ${why === 'waiting' ? 'the room' : 'behind the counter'}: ${b.name || b.title} is ${why === 'waiting' ? 'quiet today' : 'open'}. ${why === 'waiting' ? 'You pass the time of day.' : 'They are glad to see a familiar face.'} Choose their name in the Here panel to talk, ask, or trade gossip.`);
}
