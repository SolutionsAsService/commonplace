import { IW, IH, layout, inteWalk } from './interiors.js';
import { bodyAction } from './body.js';
import { mobHeat } from './mafia.js';
import { goTo } from './sim.js';
import { isOpen } from './sim.js';
import { converse, transmit, learn, newFact, theft, nearPlayer } from './social.js';
import { rel, clamp, log, nm, first, bname, bld, factText, onShift, hourOf, dowOf, roomOf } from './state.js';
import { findPath } from './world.js';
import * as RM from './romance.js';
import * as CR from './career.js';

const PL = sim => sim.player;
export function colocated(sim, n) {
  const p = PL(sim);
  if (n.in != null || p.in != null) return n.in === p.in && roomOf(sim, n) === roomOf(sim, p);
  return Math.hypot(n.x - p.x, n.y - p.y) < 3.2;
}
function push(sim, r) { sim.results.push(r); return r; }

// ---- movement ----
export function walkOutdoors(sim, x, y) {
  const p = PL(sim); p.pending = null; CR.abandonShift(sim, p);
  if (p.arrested) return false;
  if (p.act === 'sleep') { p.act = 'idle'; p.st = 'idle'; }
  p.st = 'idle'; p.path = []; p.dest = null;
  return goTo(sim, p, Math.floor(x), Math.floor(y));
}
export function enterBuilding(sim, bid, then, keep) {
  const p = PL(sim); if (p.arrested) return false;
  if (p.in === bid) return true;
  if (!keep) p.pending = null;
  p.st = 'idle'; p.act = 'idle';
  p.dest = { bid, force: true, verb: then || 'arrived', mins: 5, act: 'idle', player: true };
  const b = sim.world.bldgs[bid];
  if (p.in != null) { const cb = sim.world.bldgs[p.in]; p.x = p.px = cb.front.x + 0.5; p.y = p.py = cb.front.y + 0.5; p.in = null; }
  return goTo(sim, p, b.front.x, b.front.y);
}
export function exitBuilding(sim) {
  const p = PL(sim); if (p.in == null) return; CR.abandonShift(sim, p);
  const b = sim.world.bldgs[p.in]; p.in = null; p.x = p.px = b.front.x + 0.5; p.y = p.py = b.front.y + 0.5; p.st = 'idle'; p.act = 'idle'; p.ipath = [];
}
export function walkInside(sim, x, y) {
  const p = PL(sim); if (p.in == null) return false;
  const b = sim.world.bldgs[p.in];
  if (y > IH - 0.3 && Math.abs(x - 4.5) < 1.6) { exitBuilding(sim); return true; }
  if (!inteWalk(b.kind, x, y)) return false;
  p.ipath = ipath(b.kind, p.ix, p.iy, x, y); p.act = 'idle'; p.st = 'idle'; return true;
}
function ipath(kind, sx, sy, gx, gy) {
  const S = [Math.floor(sx), Math.floor(sy)], G = [Math.floor(gx), Math.floor(gy)], key = (x, y) => x + ',' + y;
  const q = [S], from = { [key(...S)]: null };
  while (q.length) {
    const [x, y] = q.shift(); if (x === G[0] && y === G[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inteWalk(kind, nx + .5, ny + .5) || key(nx, ny) in from) continue; from[key(nx, ny)] = [x, y]; q.push([nx, ny]); }
  }
  const out = []; let c = G; if (!(key(...G) in from)) return [{ x: gx, y: gy }];
  while (c && key(...c) !== key(...S)) { out.push({ x: c[0] + .5, y: c[1] + .5 }); c = from[key(...c)]; }
  return out.reverse();
}
export function interiorStep(sim) {
  const p = PL(sim); if (p.in == null || !p.ipath || !p.ipath.length) return;
  let budget = 0.7;
  while (budget > 0 && p.ipath.length) {
    const t = p.ipath[0], dx = t.x - p.ix, dy = t.y - p.iy, d = Math.hypot(dx, dy);
    if (d <= budget) { p.ix = t.x; p.iy = t.y; p.ipath.shift(); budget -= d; } else { p.ix += dx / d * budget; p.iy += dy / d * budget; budget = 0; }
    p.face = dx >= 0 ? 1 : -1;
  }
}

// ---- pending verbs (approach, then act when co-located) ----
export function pendingTick(sim) {
  const p = PL(sim), d = p.pending; if (!d || p.arrested) return;
  if (sim.t > d.deadline) { p.pending = null; log(sim, 'info', 'You lose track of them.', [], true); return; }
  const n = sim.byId[d.tid];
  if (!n || n.arrested && n.in == null) { p.pending = null; return; }
  if (colocated(sim, n)) { p.pending = null; p.path = []; p.dest = null; p.st = 'idle'; run(sim, d.verb, n, d.arg); return; }
  if (p.st !== 'moving' && sim.t % 3 === 0) approach(sim, n);
}
function approach(sim, n) {
  const p = PL(sim);
  if (n.in != null) { if (p.in === n.in) return; enterBuilding(sim, n.in, 'chase', true); }
  else { if (p.in != null) exitBuilding(sim); goTo(sim, p, Math.floor(n.x), Math.floor(n.y)); }
}
export function act(sim, verb, tid, arg) {
  const p = PL(sim), n = sim.byId[tid];
  if (p.arrested) return { text: 'You cannot do that from a cell.' };
  const d = { verb, tid, arg, deadline: sim.t + 150 };
  if (colocated(sim, n)) { return run(sim, verb, n, arg); }
  p.pending = d; approach(sim, n); p.pending = d;
  return { text: `Walking over to ${first(n.name)}...`, pending: true };
}

// ---- verbs ----
function run(sim, verb, n, arg) {
  const p = PL(sim), r = rel(p, n), tr = n.tr;
  p.st = 'doing'; p.act = 'chat'; p.until = sim.t + (verb === 'hangout' ? 60 : 10); p.actStart = sim.t;
  let res;
  switch (verb) {
    case 'talk': {
      res = converse(sim, p, n, 'small');
      const f = pickShare(sim, n, p, 0.35 + r.trust / 200);
      if (f) { const g = transmit(sim, n, p, f, { noDistort: false }); res.learned.push(g.id); res.lines.push({ who: n.id, text: `By the way: ${factText(sim, g)}.` }); }
      break;
    }
    case 'work': {
      res = converse(sim, p, n, 'work');
      const f = r.trust > 38 ? pickShare(sim, n, p, 0.55, true) : null;
      if (f) { const g = transmit(sim, n, p, f); res.learned.push(g.id); res.lines.push({ who: n.id, text: `Off the record, and between colleagues: ${factText(sim, g)}.` }); }
      break;
    }
    case 'flirt': res = converse(sim, p, n, 'flirt', { charm: p.tr.extra * 12 }); break;
    case 'help': res = converse(sim, p, n, 'help'); break;
    case 'hangout': {
      const accept = sim.rng.chance(clamp((r.aff + r.fam * 0.3 + 25) / 100, 0.05, 0.95));
      if (!accept) { res = { topic: 'hangout', lines: [{ who: p.id, text: 'Want to do something together?' }, { who: n.id, text: 'Not today. Rain check?' }], eff: { declined: true }, learned: [], text: 'declined' }; r.aff = clamp(r.aff - 1); break; }
      const diner = sim.world.bldgs.find(b => b.kind === 'diner'), venue = isOpen(sim, diner, sim.t + 20) && p.money > 20 ? diner : null;
      if (venue) p.money -= 12;
      res = converse(sim, p, n, 'hangout'); res.eff.cost = venue ? 12 : 0; res.eff.where = venue ? 'the diner' : 'a walk';
      if (venue) { sim.biz[venue.id].rev += 12; sim.biz[venue.id].today += 12; }
      p.needs.hunger = clamp(p.needs.hunger + (venue ? 35 : 0)); n.needs.hunger = clamp(n.needs.hunger + (venue ? 35 : 0));
      p.until = sim.t + 60; n.until = Math.max(n.until, sim.t + 60); n.st = 'doing'; n.act = 'chat'; n.plan = []; n.pi = 0;
      break;
    }
    case 'gossip': {
      const f = sim.facts[arg];
      if (!f || !p.know[f.id]) return push(sim, { npc: n.id, verb, res: { lines: [], text: 'You have nothing to tell.' } });
      if (f.subjects.includes(n.id)) { r.aff = clamp(r.aff - 12); r.trust = clamp(r.trust - 10); res = { topic: 'gossip', lines: [{ who: n.id, text: 'You are telling ME about me? Bold.' }], eff: { aff: -12 }, learned: [], text: '' }; break; }
      if (n.know[f.id]) { res = { topic: 'gossip', lines: [{ who: n.id, text: 'Yes, I had heard that already.' }], eff: {}, learned: [], text: '' }; break; }
      const g = transmit(sim, p, n, f, { noDistort: true }); r.aff = clamp(r.aff + 1);
      res = { topic: 'gossip', lines: [{ who: p.id, text: `Have you heard? ${factText(sim, g)}.` }, { who: n.id, text: 'Hm. I will keep that in mind.' }], eff: { shared: g.id }, learned: [], text: '' }; break;
    }
    case 'ask': {
      const f = sim.facts[arg]; const k = f && n.know[f.id];
      if (!f) { res = { lines: [], text: 'Nothing.' }; break; }
      if (f.subjects.includes(n.id)) {
        const admit = f.truth && r.trust > 50 && sim.rng.chance(0.5);
        res = { topic: 'ask', lines: [{ who: p.id, text: `I am hearing that ${factText(sim, f)}. Is it true?` }, { who: n.id, text: admit ? 'I will not deny it. Please be careful with it.' : (f.truth ? 'No comment.' : 'That is not true, and you know it.') }], eff: {}, learned: [], text: '' };
        if (admit) { const k2 = p.know[f.id]; if (k2) { k2.rel = Math.min(0.97, k2.rel + 0.35); k2.n += 2; } } else if (!f.truth) { const k2 = p.know[f.id]; if (k2) k2.rel = Math.max(0.1, k2.rel - 0.25); }
        r.trust = clamp(r.trust - 2); break;
      }
      if (k) { learn(sim, p, f, k.rel * 0.9, n.id); const pk = p.know[f.id]; pk.rel = Math.min(0.97, pk.rel + 0.12);
        res = { topic: 'ask', lines: [{ who: p.id, text: `Is it true that ${factText(sim, f)}?` }, { who: n.id, text: k.rel > 0.7 ? 'Yes. I know it first hand.' : 'I have heard something like it. I cannot swear to it.' }], eff: { corroborated: true }, learned: [], text: '' }; }
      else res = { topic: 'ask', lines: [{ who: p.id, text: `Do you know anything about ${factText(sim, f)}?` }, { who: n.id, text: 'No. First I am hearing it.' }], eff: {}, learned: [], text: '' };
      break;
    }
    case 'date': res = RM.date(sim, p, n, arg === 1 ? 'cafe' : arg === 2 ? 'park' : 'diner'); break;
    case 'gift': res = RM.gift(sim, p, n); break;
    case 'affection': res = RM.affection(sim, p, n); break;
    case 'official': res = RM.official(sim, p, n); break;
    case 'movein': res = RM.moveIn(sim, p, n); break;
    case 'propose': res = RM.propose(sim, p, n); break;
    case 'marry': res = RM.marry(sim, p, n); break;
    case 'breakup': res = RM.breakup(sim, p, n); break;
    default: res = { lines: [], text: '' };
  }
  res.verb = verb; res.npc = n.id;
  return push(sim, { npc: n.id, verb, res });
}
function pickShare(sim, n, to, prob, jobOnly) {
  if (!sim.rng.chance(prob)) return null;
  let best = null, bw = 0;
  for (const id in n.know) { const k = n.know[id], f = sim.facts[id]; if (k.rel < 0.3 || to.know[id] || f.subjects.includes(to.id)) continue; if (f.subjects[0] === n.id && !f.public) continue; const w = f.sev * k.rel + sim.rng.next() * 0.5; if (w > bw) { bw = w; best = f; } }
  return best;
}

// ---- places and chores ----
export function doHere(sim, what) {
  const p = PL(sim); if (p.arrested) return { text: 'Not from a cell.' };
  const b = p.in != null ? sim.world.bldgs[p.in] : null;
  const home = b && b === p.home;
  const say = (text, ok = true) => { log(sim, 'act', text, [], true); return { text, ok }; };
  switch (what) {
    case 'sleep': if (!home) return say('You need your own bed. Go home to sleep.', false); p.act = 'sleep'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + Math.min(540, Math.max(120, Math.round((100 - p.needs.energy) / 0.28))); return say('You turn in and sleep.');
    case 'eat': {
      if (!b) return say('Step inside somewhere to eat.', false);
      let cost = 0; if (b.kind === 'diner') cost = 11; else if (b.kind === 'market') cost = 9; else if (!home) return say('Nothing to eat here.', false);
      if (cost && p.money < cost) return say('Not enough cash.', false);
      p.money -= cost; if (cost) { sim.biz[b.id].rev += cost; sim.biz[b.id].today += cost; } p.act = 'eat'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 20; return say(cost ? `You eat at ${bname(sim, b.id)} ($${cost}).` : 'You cook something warm.');
    }
    case 'shower': if (!home) return say('Go home to freshen up.', false); p.act = 'shower'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 15; return say('You take a long, hot shower.');
    case 'relax': if (!home) return say('Home is better for this.', false); p.act = 'relax'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 45; return say('You put on a record and sink into the sofa.');
    case 'gig': {
      if (!home) return say('Your laptop is at home.', false);
      if (p.needs.energy < 20) return say('Too tired to write.', false);
      const day = Math.floor(sim.t / 1440); if (p.gigDay !== day) { p.gigDay = day; p.gigsToday = 0; }
      if (p.gigsToday >= 3) return say('You have written enough for one day. Your editor will not take more.', false);
      p.act = 'work'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 120; p.gig = true;
      const pay = Math.round((38 + p.level * 4) * Math.pow(0.7, p.gigsToday)); p.gigsToday++; p.money += pay; p.xp += 3; p.needs.energy = clamp(p.needs.energy - 10);
      return say(`Two hours of copy for a trade magazine: +$${pay}.`);
    }
    case 'workout': case 'doctor': return bodyAction(sim, what);
    case 'school': {
      if (!b || b.kind !== 'school') return say('Go to the school.', false); const h = hourOf(sim.t), wk = dowOf(sim.t) >= 1 && dowOf(sim.t) <= 5;
      if (p.age >= 18) return say('You are a bit old for the desks.', false); if (!wk || h < 7.2 || h >= 15) return say('School is out. Lessons run 7 to 3 on weekdays.', false);
      p.act = 'school'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + Math.round((15 - h) * 60); p.skills.writing = Math.min(100, (p.skills.writing || 0) + 0.3); return say('You sit through lessons until three. Somebody draws on your homework.');
    }
    case 'steal': {
      if (!b || !(b.kind === 'books' || b.kind === 'market')) return say('Nothing here worth taking.', false);
      p.needs.fun = clamp(p.needs.fun + 6);
      const r = theft(sim, p, b);
      p.act = 'idle'; p.st = 'idle'; p.money += 0; p.stolen = (p.stolen || 0) + 1; p.cred = clamp(p.cred - 2);
      sim.player.bubble = null;
      return say(`You slip it into your coat. ${r.occupants ? `${r.occupants} ${r.occupants === 1 ? 'person was' : 'people were'} in the shop.` : 'The shop is empty.'}`);
    }
  }
}

// ---- the Ledger and the Dispatch ----
export function storyValue(sim, f) { const k = sim.player.know[f.id]; if (!k) return null; const r = Math.min(1, k.rel * 0.85 + 0.13 * (k.n - 1)); return { r, pay: Math.round(Math.max(15, 30 * f.sev * r)), n: k.n }; }
export function publish(sim, fid, mode) {
  const p = PL(sim), f = sim.facts[fid], k = p.know[fid]; if (!f || !k) return { ok: false, text: 'You have no such lead.' };
  if (f.public) return { ok: false, text: 'It has already run.' };
  const v = storyValue(sim, f), walt = sim.npcs.find(n => n.name === 'Walt Brennan');
  if (mode === 'ledger') {
    const friend = f.subjects.some(id => rel(walt, sim.byId[id]).aff > 62);
    if (v.r < 0.55) return { ok: false, text: `Walt: "One source and a feeling is not a story. Come back with a second source." (reliability ${(v.r * 100) | 0}%)` };
    if (friend) return { ok: false, text: 'Walt: "I will not run this on a friend of mine. Take it somewhere else."' };
    if (p.cred < 20) return { ok: false, text: 'Walt: "Your credibility is shot. Earn it back."' };
  } else {
    if (!p.dispatch) return { ok: false, text: 'Launch your newsletter in the Business tab first.' };
  }
  const subj = f.subjects.map(id => nm(sim, id));
  const sf = newFact(sim, { kind: 'story', subjects: f.subjects.slice(), place: f.place, sev: f.sev, public: true, parent: f.id, headline: `${mode === 'ledger' ? 'LEDGER' : 'DISPATCH'}: ${factText(sim, f)}`, truth: f.truth });
  f.public = true; f.published = true;
  learn(sim, p, sf, 1, null, { direct: true });
  const out = { ok: true, mode, fact: f.id, subjects: f.subjects };
  p.xp += 12 * f.sev;
  if (f.truth) {
    const pay = mode === 'ledger' ? v.pay : Math.round(v.pay * 0.45);
    p.money += pay; p.cred = clamp(p.cred + 4 * f.sev * v.r + 2); out.pay = pay; out.text = `The story runs. ${factText(sim, f)}. +$${pay}, credibility up.`;
    for (const id of f.subjects) { const s = sim.byId[id]; if (!s || s.isPlayer) continue; const r = rel(s, p); const dmg = f.kind === 'romance' ? 3 : 10 * f.sev; r.aff = clamp(r.aff - dmg, -100, 100); r.trust = clamp(r.trust - dmg); s.mem.push({ t: sim.t, kind: 'exposed', with: p.id, place: null, val: -0.7, sig: 0.9, text: `${first(p.name)} put it in print` }); }
    if (f.kind === 'stake') sim.pending.push({ t: sim.t + 30 * 60, kind: 'follow', fact: f.id });
    if (mode === 'dispatch') p.subs += Math.round(8 * f.sev * v.r);
  } else {
    const fine = 50 * f.sev; p.money -= fine; p.cred = clamp(p.cred - 18); out.pay = -fine;
    out.text = `The story is WRONG. ${subj[0]} was never involved in that. Libel fine $${fine}, credibility down.`;
    for (const id of f.subjects) { const s = sim.byId[id]; if (!s) continue; const r = rel(s, p); r.aff = clamp(r.aff - 25); r.trust = clamp(r.trust - 25); }
    if (mode === 'dispatch') p.subs = Math.max(0, p.subs - 10);
    f.truth = false; sf.truth = false;
  }
  p.level = 4 + Math.floor(p.xp / 100);
  sim.stats.stories++; if (f.kind === 'mob') mobHeat(sim);
  log(sim, 'story', out.text, f.subjects, true);
  return out;
}
export function setLook(sim, look, name) {
  const p = PL(sim);
  p.look = { ...p.look, ...look }; if (look && look.muscle !== undefined) p.fit = 50 + 40 * (p.look.muscle || 0);
  if (name && name.trim()) p.name = name.trim().slice(0, 28);
  return { ok: true };
}
export function jobAction(sim, what, a, b) {
  if (sim.player.age < 16 && (what === 'apply' || what === 'shift')) return { ok: false, text: 'You are too young to work.' };
  if (what === 'apply') return CR.applyJob(sim, a, b);
  if (what === 'shift') return CR.startShift(sim);
  if (what === 'quit') return CR.quitJob(sim);
  if (what === 'study') return CR.study(sim, a);
  return { ok: false, text: '' };
}
export function launchDispatch(sim) { const p = PL(sim); if (p.dispatch) return { ok: false, text: 'Already running.' }; if (p.money < 150) return { ok: false, text: 'You need $150 for the hosting, a logo and a domain.' }; p.money -= 150; p.dispatch = true; p.subs = 12; log(sim, 'biz', 'You launch The Maple Dispatch, a newsletter with 12 subscribers (your mother, mostly).', [], true); return { ok: true, text: 'The Maple Dispatch is live with 12 subscribers.' }; }
