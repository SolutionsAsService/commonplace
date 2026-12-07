// Inside life (slice 42): open businesses and civic buildings have someone to talk to, and everyone indoors walks
// between the furniture instead of teleporting. Staffing uses its own deterministic stream, never sim.rng, so a
// replay sees the same clerk behind the same counter. jitterInside's existing draws are left alone.
import { fnv } from './rng.js';
import { layout, inteWalk, IW, IH } from './interiors.js';
import { hourOf, dayOf, clamp, rel, first, log } from './state.js';
import { isOpen } from './sim.js';

const stReply = (ok, text) => ({ ok, text });
export const STAFF_MIN = 1, VISITOR_MAX = 1;
// Slice 48: something to actually do at the counter. Prices and effects are data, so a test can read them.
export const SERVICES = {
  cafe: { name: 'a coffee', cost: 6, blurb: 'the regulars nod as you take a cup', need: 'fun', amount: 8 },
  bakery: { name: 'a warm pastry', cost: 5, blurb: 'still warm from the oven', need: 'hunger', amount: 22 },
  diner: { name: 'the plate of the day', cost: 11, blurb: 'the cook rings the bell', need: 'hunger', amount: 40 },
  bar: { name: 'a drink', cost: 8, blurb: 'someone puts a coin in the jukebox', need: 'social', amount: 12 },
  market: { name: 'some groceries', cost: 9, blurb: 'the clerk ties the bag with string', need: 'hunger', amount: 25 },
  books: { name: 'a browse', cost: 0, blurb: 'the clerk knows every spine in the shop', skill: 'writing', amount: 1 },
  hardware: { name: 'a look at the tools', cost: 0, blurb: 'you get a lecture on hinge sizes', skill: 'trades', amount: 1 },
  police: { name: 'a word with the desk', cost: 0, blurb: 'the desk sergeant hears you out', need: 'social', amount: 6 },
};

const stHash = (...parts) => parseInt(fnv(parts.join('|')), 16);
const stPlace = (sim, n, b, why) => {
  const L = layout(b.kind), s = L.free[stHash(sim.seed, b.id, n.id, dayOf(sim.t)) % L.free.length];
  n.in = b.id; n.ix = n.pix = s.x; n.iy = n.piy = s.y; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5;
  n.path = []; n.ipath = []; n.st = 'doing'; n.act = 'staff'; n.until = sim.t + 90; n.staffWhy = why;
};
// Every ten minutes: an open, staffed place has at least one worker inside, and at most one waiting visitor.
export function staffTick(sim) {
  if (sim.t % 10 !== 0) return;
  let placed = 0;
  for (const b of sim.world.bldgs) {
    if (!isOpen(sim, b, sim.t) || !sim.kinds[b.kind].hours) continue;
    const inside = sim.npcs.filter(n => n.in === b.id && !n.arrested);
    for (const n of inside) if (n.staffWhy === 'waiting' && n.until && sim.t >= n.until) { n.in = null; delete n.staffWhy; n.st = 'idle'; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5; }
    if (!inside.some(n => n.job && n.job.bid === b.id)) {
      const worker = sim.npcs.find(n => n.job && n.job.bid === b.id && n.in == null && !n.arrested && n.st !== 'moving');
      if (worker) { stPlace(sim, worker, b, 'shift'); placed++; }
      else if (!inside.length && placed < 3) {
        const clerk = sim.npcs.find(n => n.in == null && !n.isPlayer && !n.arrested && n.age >= 18 && n.st === 'idle' && !n.encounter);
        if (clerk) { stPlace(sim, clerk, b, 'covering'); placed++; }
      }
      continue;
    }
    // a staffed counter sometimes has a customer waiting, from a separate deterministic stream
    if (inside.length < STAFF_MIN + VISITOR_MAX && placed < 3 && stHash(sim.seed, b.id, dayOf(sim.t), Math.floor(sim.t / 10)) % 3 === 0) {
      const visitor = sim.npcs.find(n => n.in == null && !n.isPlayer && !n.arrested && n.age >= 6 && n.st === 'idle' && !n.job);
      if (visitor) { stPlace(sim, visitor, b, 'waiting'); placed++; }
    }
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
    n.iwalk = false; n.isettle = Math.max(0, (n.isettle || 0) - 1);   // one landing frame with a standing pose
    if (sim.t % 23 !== (n.id % 23) || L.free.length < 2) { n.ispx = n.ix; n.ispy = n.iy; return; }
    const s = L.free[stHash(sim.seed, n.id, Math.floor(sim.t / 23)) % L.free.length];
    if (Math.hypot(s.x - n.ix, s.y - n.iy) > 1.5) n.ipath = intePath(b.kind, n.ix, n.iy, s.x, s.y);
  }
  // anticipation: ease in and out of a walk instead of starting and stopping at full speed
  // anticipation: ease in and out of a walk instead of starting and stopping at full speed
  const left = n.ipath ? n.ipath.length : 0;
  n.iwalkTicks = left ? (n.iwalkTicks || 0) + 1 : 0;
  const easing = (n.iwalkTicks <= 2 || left === 1) ? 0.17 : 0.34;
  let budget = easing;
  while (budget > 0 && n.ipath && n.ipath.length) {
    const t = n.ipath[0], dx = t.x - n.ix, dy = t.y - n.iy, d = Math.hypot(dx, dy);
    if (!inteWalk(b.kind, t.x, t.y)) { n.ipath = []; break; }
    if (d <= budget) { n.ix = t.x; n.iy = t.y; n.ipath.shift(); budget -= d; } else { n.ix += dx / d * budget; n.iy += dy / d * budget; budget = 0; }
    n.face = dx >= 0 ? 1 : -1; n.facey = dy; n.back = dy < -0.01;
  }
  n.iwalk = !!(n.ipath && n.ipath.length); if (!n.iwalk && n.iwalkTicks) n.isettle = 1; n.ispx = n.ix; n.ispy = n.iy;
}
// A short queue of customers at the counter, in arrival order, used by the drawing and service verb.
export const queueOf = sim => {
  const p = sim.player; if (p.in == null) return [];
  const Q = sim.queues || (sim.queues = {}), id = p.in, folk = insideWith(sim);
  Q[id] = (Q[id] || []).filter(x => folk.some(n => n.id === x));
  for (const n of folk) if (!Q[id].includes(n.id) && n.staffWhy === 'waiting' && Q[id].length < 3) Q[id].push(n.id);
  return Q[id];
};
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
  if (what === 'yield') {
    if (p.in == null) return stReply(false, 'Step inside a shop with a queue first.');
    const b = sim.world.bldgs[p.in], Q = queueOf(sim), staff = insideWith(sim)[0];
    if (!Q.length) return stReply(false, 'There is no queue here. Order at the counter instead.');
    sim.t += 10; const next = Q.shift(), v = sim.byId[next];
    if (v) { delete v.staffWhy; v.in = null; v.st = 'idle'; v.x = v.px = b.front.x + 0.5; v.y = v.py = b.front.y + 0.5; }
    if (staff) rel(staff, p).aff = clamp(rel(staff, p).aff + 3, -100, 100);
    return stReply(true, `You let the person ahead of you go first. Ten minutes pass, ${staff ? first(staff.name) + ' notices' : 'the room notices'}, and the queue is shorter.`);
  }
  if (what === 'serve') {
    if (p.in == null) return stReply(false, 'Step inside a shop or office first.');
    const b = sim.world.bldgs[p.in], S = SERVICES[b.kind], z = sim.biz[b.id];
    if (!S) return stReply(false, `There is no counter service at ${b.name || b.title}. Choose their name in the Here panel to talk instead.`);
    if (sim.kinds[b.kind].hours && !isOpen(sim, b, sim.t)) return stReply(false, `${b.name || b.title} is closed. Come back in opening hours.`);
    const staff = insideWith(sim).find(x => x.job && x.job.bid === b.id) || insideWith(sim)[0];
    if (!staff) return stReply(false, 'Nobody is behind the counter. Look around in the Here panel, or come back later.');
    if (S.cost && p.money < S.cost) return stReply(false, `${S.name} is $${S.cost}; you have $${Math.round(p.money)}. Borrow from the bank or try another shop.`);
    const Q = queueOf(sim);
    if (Q.length && stHash(sim.seed, b.id, d) % 2 === 0) return stReply(false, `There is a queue of ${Q.length}. Wait your turn, or Look around in the Here panel and come back.`);
    const G = p.served || (p.served = {}), key = b.id + ':' + d;
    if (G[key]) return stReply(true, `You have been served today at ${b.name || b.title}. Come back tomorrow.`);
    G[key] = 1; if (S.cost) { p.money -= S.cost; z.today += S.cost; z.rev += S.cost; } z.visits = (z.visits || 0) + 1;
    const next = Q.shift();
    if (next != null) { const v = sim.byId[next]; if (v) { delete v.staffWhy; v.in = null; v.x = v.px = b.front.x + 0.5; v.y = v.py = b.front.y + 0.5; v.st = 'idle'; z.today += S.cost; z.visits += 1; } }
    if (S.need) p.needs[S.need] = clamp(p.needs[S.need] + S.amount);
    if (S.skill) p.skills[S.skill] = Math.min(100, (p.skills[S.skill] || 0) + S.amount);
    rel(staff, p).aff = clamp(rel(staff, p).aff + 2, -100, 100);
    return stReply(true, `${staff.name} serves you ${S.name}${S.cost ? ` for $${S.cost}` : ''}: ${S.blurb}.${next ? ' The queue shuffles forward.' : ''}`);
  }
  if (what !== 'greet') return stReply(false, 'What? Greet someone inside.');
  if (p.in == null) return stReply(false, 'Step inside a shop or office first.');
  if (!n) return stReply(false, 'They have moved on. Use Look around in the Here panel to refresh the list.');
  const b = sim.world.bldgs[p.in], why = n.job && n.job.bid === b.id ? 'on shift' : n.staffWhy === 'covering' ? 'covering the counter' : 'waiting';
  const G = p.greet || (p.greet = {});
  if (G[n.id] === d) return stReply(true, `${first(n.name)} nods; you have said hello today. Choose their name in the Here panel to talk, ask, or trade gossip.`);
  G[n.id] = d; if (why !== 'waiting') rel(n, p).aff = clamp(rel(n, p).aff + 3, -100, 100);
  return stReply(true, `${n.name} looks up from ${why === 'waiting' ? 'the room' : 'behind the counter'}: ${b.name || b.title} is ${why === 'waiting' ? 'quiet today' : 'open'}. ${why === 'waiting' ? 'You pass the time of day.' : 'They are glad to see a familiar face.'} Choose their name in the Here panel to talk, ask, or trade gossip.`);
}
