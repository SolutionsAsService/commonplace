import { DAY, clamp, rel, log, remember, first, nm, bname, bld, hourOf, chron } from './state.js';
import { newFact, learn, nearPlayer } from './social.js';
import { isOpen } from './sim.js';
import { runMods } from './mods.js';

// Romance as a stage ladder with a record per couple: dating -> official -> engaged -> married, and the ways down: neglect, jealousy, breakup.
export const STAGES = ['dating', 'official', 'engaged', 'married'];
export const STAGE_LABEL = { dating: 'Dating', official: 'Official', engaged: 'Engaged', married: 'Married' };
const key = (a, b) => (a.id < b.id ? a.id + '-' + b.id : b.id + '-' + a.id);
export const coupleOf = (sim, a, b) => sim.couples[key(a, b)] || null;
export const partnerNow = (sim, n) => { for (const k in sim.couples) { const c = sim.couples[k]; if (c.a === n.id || c.b === n.id) return sim.byId[c.a === n.id ? c.b : c.a]; } return null; };
export const couplesOf = (sim, n) => Object.values(sim.couples).filter(c => c.a === n.id || c.b === n.id);

export function makeCouple(sim, a, b, stage = 'dating', quiet = false) {
  const c = sim.couples[key(a, b)] = { a: Math.min(a.id, b.id), b: Math.max(a.id, b.id), stage, since: sim.t, stageSince: sim.t, dates: 0, lastGift: -1e9, lastAff: -1e9 };
  for (const [x, y] of [[a, b], [b, a]]) { const r = rel(x, y); r.state = stage === 'married' ? 'married' : 'dating'; r.attr = Math.max(r.attr, 50); if (stage === 'married') x.spouse = y.id; x.partner = y.id; }
  if (!quiet) sim.stats.romances++;
  return c;
}
export function breakUp(sim, a, b, why = 'split', by = null) {
  const k = key(a, b), c = sim.couples[k]; if (!c) return;
  const was = c.stage; delete sim.couples[k];
  for (const [x, y] of [[a, b], [b, a]]) { const r = rel(x, y); r.state = 'acquaintance'; r.aff = clamp(r.aff - (by === y.id ? 30 : 18), -100, 100); r.attr = Math.max(0, r.attr - 30); if (x.partner === y.id) x.partner = null; if (x.spouse === y.id) x.spouse = null; remember(sim, x, { kind: 'breakup', with: y.id, place: null, val: -0.9, sig: 1, text: `${was === 'married' ? 'Divorced' : 'Split up with'} ${nm(sim, y.id)}${why !== 'split' ? ` (${why})` : ''}` }); }
  let note = null;
  if (was === 'married' && why === 'divorce') {        // settlement: the savings are split evenly; children stay with the parent they live with
    const rich = a.money >= b.money ? a : b, poor = rich === a ? b : a, pay = Math.round((rich.money - poor.money) / 2);
    if (pay > 0) { rich.money -= pay; poor.money += pay; note = `${first(rich.name)} pays $${pay} in the settlement`; }
    sim.stats.divorces = (sim.stats.divorces || 0) + 1; chron(sim, `${a.name} and ${b.name} divorce.`);
    for (const kid of sim.npcs) if (kid.age < 18 && kid.parents && kid.parents.includes(a.id) && kid.parents.includes(b.id)) kid.custody = kid.hh && kid.hh.includes(a) ? a.id : b.id;
    if (a.isPlayer || b.isPlayer) log(sim, 'romance', note || 'The divorce is settled.', [], true);
  }
  const f = newFact(sim, { kind: 'breakup', subjects: [a.id, b.id], sev: was === 'married' ? 2 : 1, public: was === 'married' || was === 'engaged', note });
  for (const x of [a, b]) learn(sim, x, f, 0.97, null, { direct: true });
  sim.stats.breakups = (sim.stats.breakups || 0) + 1; runMods(sim, 'breakup', { a, b });
  if (a.isPlayer || b.isPlayer) log(sim, 'romance', `You and ${first((a.isPlayer ? b : a).name)} are no longer together.`, [a.id, b.id], true);
  return f;
}

// ---- NPC and neglect progression, once a day ----
export function dailyRomance(sim) {
  const rng = sim.rng;
  for (const k of Object.keys(sim.couples)) {
    const c = sim.couples[k], a = sim.byId[c.a], b = sim.byId[c.b]; if (!a || !b) continue;
    const ra = rel(a, b), rb = rel(b, a), days = (sim.t - c.stageSince) / DAY, withPlayer = a.isPlayer || b.isPlayer;
    const aff = (ra.aff + rb.aff) / 2;
    if (withPlayer) {
      const npc = a.isPlayer ? b : a, r = rel(npc, a.isPlayer ? a : b), gap = (sim.t - Math.max(ra.last, rb.last)) / DAY;
      if (gap > 3 && c.stage !== 'married') { r.aff = clamp(r.aff - 2); rel(a.isPlayer ? a : b, npc).aff = clamp(rel(a.isPlayer ? a : b, npc).aff - 1); if (Math.floor(gap) === 4) log(sim, 'romance', `${first(npc.name)} has not heard from you in days.`, [npc.id], true); }
      if (r.aff < 18 && c.stage !== 'married') { breakUp(sim, a, b, 'neglect', npc.id); sim.alerts.push({ kind: 'breakup', text: `${npc.name} ends things. "I feel like I'm dating a story you haven't written yet."` }); }
      continue;
    }
    if (c.stage === 'dating' && aff > 60 && days >= 3 && rng.chance(0.25)) { c.stage = 'official'; c.stageSince = sim.t; }
    else if (c.stage === 'official' && aff > 72 && days >= 8 && rng.chance(0.1)) { c.stage = 'engaged'; c.stageSince = sim.t; const f = newFact(sim, { kind: 'engaged', subjects: [a.id, b.id], sev: 1, public: true }); for (const x of [a, b]) learn(sim, x, f, 0.99, null, { direct: true }); a.bubble = b.bubble = { k: 'ring', until: sim.t + 120 }; }
    else if (c.stage === 'engaged' && days >= 4 && rng.chance(0.2)) { c.stage = 'married'; chron(sim, `${a.name} and ${b.name} marry.`); runMods(sim, 'wedding', { a, b }); c.stageSince = sim.t; a.spouse = b.id; b.spouse = a.id; ra.state = rb.state = 'married'; const hall = sim.world.bldgs.find(x => x.kind === 'hall'); const f = newFact(sim, { kind: 'wedding', subjects: [a.id, b.id], place: hall && hall.id, sev: 1, public: true }); for (const x of [a, b]) learn(sim, x, f, 0.99, null, { direct: true }); sim.stats.weddings = (sim.stats.weddings || 0) + 1; for (const g of sim.npcs) { const rr = g.rel[a.id]; if (rr && rr.aff > 35 && !g.isPlayer) remember(sim, g, { kind: 'wedding', with: a.id, place: hall && hall.id, val: 0.6, sig: 0.6, text: `Went to ${nm(sim, a.id)}'s wedding` }); } }
    else if (c.stage !== 'married' && (aff < 22 || (c.stage === 'dating' && rng.chance(0.006)))) breakUp(sim, a, b, 'drifted apart');
    else if (c.stage === 'married' && aff < 8 && rng.chance(0.05)) breakUp(sim, a, b, 'divorce');
    // couples keep each other company: affinity drifts up when both are content
    if (aff < 90 && (a.mood + b.mood) / 2 > 55) { ra.aff = clamp(ra.aff + 0.3); rb.aff = clamp(rb.aff + 0.3); }
  }
}

// ---- cheating: kept secret until someone finds out ----
export function cheat(sim, a, b, witnesses) {
  const pa = partnerNow(sim, a), f = newFact(sim, { kind: 'cheating', subjects: [a.id, b.id, pa.id], sev: 2 });
  for (const w of [a, b]) learn(sim, w, f, 0.99, null, { direct: true });
  for (const w of witnesses) if (sim.rng.chance(0.6)) learn(sim, w, f, 0.78, null, { direct: true });
  sim.pending.push({ t: sim.t + sim.rng.int(1, 3) * DAY, kind: 'discover', fact: f.id, betrayed: pa.id, culprit: a.id });
  return f;
}
export function discover(sim, p) {
  const betrayed = sim.byId[p.betrayed], culprit = sim.byId[p.culprit], f = sim.facts[p.fact], c = coupleOf(sim, betrayed, culprit); if (!c) return;
  learn(sim, betrayed, f, 0.95, null, { direct: false });
  const r = rel(betrayed, culprit); r.aff = clamp(r.aff - 30); r.trust = clamp(r.trust - 35);
  if (culprit.isPlayer) sim.alerts.push({ kind: 'cheat', text: `${betrayed.name} found out about ${nm(sim, f.subjects[1])}. "I would rather have heard it from you."` });
  if (c.stage !== 'married' ? sim.rng.chance(0.75) : sim.rng.chance(0.35)) breakUp(sim, betrayed, culprit, 'cheating', betrayed.id);
}

// ---- the player's verbs ----
const R = (lines, eff = {}, extra = {}) => ({ topic: 'romance', lines, eff, learned: [], text: '', ...extra });
export function date(sim, p, n, venueId) {
  const r = rel(p, n), rb = rel(n, p), partner = partnerNow(sim, n), mine = partnerNow(sim, p);
  if (n.age < 18) return R([{ who: n.id, text: 'I am not old enough for that.' }]);
  if (partner && partner !== p) return R([{ who: p.id, text: 'Would you like to get dinner some time?' }, { who: n.id, text: `I'm seeing ${first(partner.name)}. Sorry.` }]);
  if (rb.attr < 25 || rb.aff < 12) return R([{ who: p.id, text: 'Would you like to do something, just us?' }, { who: n.id, text: 'I like you fine. I am just not feeling it yet.' }], { declined: true });
  const venue = venueId === 'cafe' ? sim.world.bldgs.find(b => b.kind === 'cafe') : venueId === 'diner' ? sim.world.bldgs.find(b => b.kind === 'diner') : null, cost = venue ? (venueId === 'diner' ? 24 : 12) : 0;
  if (venue && !isOpen(sim, venue, sim.t + 10)) return R([{ who: n.id, text: `${bname(sim, venue.id)} is closed. Somewhere else?` }], { declined: true });
  if (p.money < cost) return R([{ who: p.id, text: 'I am a bit short this week...' }], { declined: true });
  const first1 = !coupleOf(sim, p, n);
  if (first1 && !sim.rng.chance(clamp((rb.aff + rb.attr) / 130 + 0.15, 0.1, 0.95))) { r.attr = clamp(r.attr - 3); return R([{ who: p.id, text: 'Dinner? Or a walk, if you prefer.' }, { who: n.id, text: 'Maybe another time.' }], { declined: true }); }
  p.money -= cost; if (venue && cost) { sim.biz[venue.id].rev += cost; sim.biz[venue.id].today += cost; }
  let c = coupleOf(sim, p, n); let cheating = false;
  if (!c) { if (mine) { cheating = true; } else c = makeCouple(sim, p, n, 'dating'); }
  if (cheating) cheat(sim, p, n, sim.npcs.filter(x => x.in === n.in && x !== p && x !== n)); else c.dates++;
  const d = 6 + sim.rng.range(0, 5); for (const [x, y] of [[r, rb], [rb, r]]) { x.aff = clamp(x.aff + d); x.attr = clamp(x.attr + 7); x.fam = Math.min(100, x.fam + 6); }
  p.needs.fun = clamp(p.needs.fun + 25); n.needs.fun = clamp(n.needs.fun + 25); p.needs.social = clamp(p.needs.social + 20); n.needs.social = clamp(n.needs.social + 20);
  p.until = sim.t + 90; n.until = Math.max(n.until, sim.t + 90); n.st = 'doing'; n.act = 'chat'; n.plan = []; n.pi = 0; p.bubble = n.bubble = { k: 'heart', until: sim.t + 60 };
  remember(sim, n, { kind: 'date', with: p.id, place: venue && venue.id, val: 0.8, sig: 0.8, text: `A date with ${p.name}` });
  log(sim, 'romance', `You and ${first(n.name)} spend the evening ${venue ? 'at ' + bname(sim, venue.id) : 'walking by the river'}.${cheating ? ' (Someone may talk.)' : ''}`, [n.id], true);
  return R([{ who: p.id, text: 'I had a really good time.' }, { who: n.id, text: cheating ? 'So did I. This stays between us?' : sim.rng.pick(['Me too. Do it again soon?', 'You are easy to talk to. I like that.', 'Walk me home next time.']) }], { aff: d, cost, where: venue ? bname(sim, venue.id) : 'a walk', dates: c ? c.dates : 0, cheating });
}
export function gift(sim, p, n) {
  const c = coupleOf(sim, p, n), r = rel(n, p);
  if (p.money < 20) return R([{ who: p.id, text: 'I wanted to bring you something, but...' }], { declined: true });
  if (sim.t - ((c && c.lastGift) || -1e9) < 12 * 60) return R([{ who: n.id, text: 'You already spoiled me today.' }]);
  p.money -= 20; if (c) c.lastGift = sim.t;
  const liking = 0.5 + 0.5 * (n.tr.open * 0.5 + n.tr.agree * 0.5), d = 3 + liking * 5;
  r.aff = clamp(r.aff + d); r.trust = clamp(r.trust + 2); rel(p, n).aff = clamp(rel(p, n).aff + 1); n.bubble = { k: 'heart', until: sim.t + 30 };
  remember(sim, n, { kind: 'gift', with: p.id, place: null, val: 0.5, sig: 0.5, text: `${p.name} brought me a gift` });
  return R([{ who: p.id, text: 'I saw this and thought of you.' }, { who: n.id, text: liking > 0.8 ? 'That is lovely. How did you know?' : 'Oh! Thank you. You did not have to.' }], { aff: d, cost: 20 });
}
export function affection(sim, p, n) {
  const c = coupleOf(sim, p, n); if (!c) return R([{ who: n.id, text: 'Let us take our time.' }], { declined: true });
  if (sim.t - c.lastAff < 3 * 60) return R([{ who: n.id, text: 'Easy, we only just did.' }]);
  c.lastAff = sim.t; const r = rel(n, p), r2 = rel(p, n); r.aff = clamp(r.aff + 3); r.attr = clamp(r.attr + 4); r2.attr = clamp(r2.attr + 3); p.needs.social = clamp(p.needs.social + 15); n.needs.social = clamp(n.needs.social + 15);
  p.bubble = n.bubble = { k: 'heart', until: sim.t + 40 }; return R([{ who: p.id, text: 'Come here.' }, { who: n.id, text: sim.rng.pick(['Mm. Stay a minute.', 'People are looking. I do not mind.']) }], { aff: 3 });
}
const NEED = { official: { aff: 55, dates: 2, days: 0 }, propose: { aff: 78, trust: 65, dates: 4, days: 2 }, marry: { days: 1 } };
export function official(sim, p, n) {
  const c = coupleOf(sim, p, n), r = rel(n, p); if (!c || c.stage !== 'dating') return R([{ who: n.id, text: 'We are not there yet.' }], { declined: true });
  if (c.dates < NEED.official.dates || r.aff < NEED.official.aff) return R([{ who: p.id, text: 'Should we make this official?' }, { who: n.id, text: 'I want that too, but not yet. A couple more dates.' }], { declined: true, need: `${NEED.official.dates} dates, affinity ${NEED.official.aff}` });
  c.stage = 'official'; c.stageSince = sim.t; r.aff = clamp(r.aff + 6); n.bubble = p.bubble = { k: 'heart', until: sim.t + 60 };
  log(sim, 'romance', `You and ${first(n.name)} are official.`, [n.id], true); return R([{ who: p.id, text: 'I do not want to see anyone else. Do you?' }, { who: n.id, text: 'No. Yes. I mean: official. Let us do it.' }], { aff: 6, stage: 'official' });
}
export function moveIn(sim, p, n) {
  const c = coupleOf(sim, p, n), r = rel(n, p); if (!c || STAGES.indexOf(c.stage) < 1) return R([{ who: n.id, text: 'Too soon. Ask me when we are official.' }], { declined: true });
  if (n.home === p.home && n.unit === p.unit) return R([{ who: n.id, text: 'I already live here, silly.' }]);
  if (r.aff < 70) return R([{ who: n.id, text: 'I need a little more time.' }], { declined: true });
  n.home = p.home; n.unit = p.unit; n.hh = p.hh = [...new Set([...(p.hh || [p]), n])]; r.aff = clamp(r.aff + 5);
  log(sim, 'romance', `${first(n.name)} moves in with you.`, [n.id], true); return R([{ who: p.id, text: 'Move in with me?' }, { who: n.id, text: 'I will bring the records.' }], { aff: 5, moved: true });
}
export function propose(sim, p, n) {
  const c = coupleOf(sim, p, n), r = rel(n, p); if (!c || c.stage !== 'official') return R([{ who: n.id, text: 'Where is this coming from? We are not even official.' }], { declined: true });
  const days = (sim.t - c.stageSince) / DAY, N = NEED.propose;
  if (p.money < 200) return R([{ who: p.id, text: 'I wanted to ask you something, but I need a ring first.' }], { declined: true, need: '$200 for a ring' });
  if (c.dates < N.dates || r.aff < N.aff || r.trust < N.trust || days < N.days) return R([{ who: p.id, text: 'Will you marry me?' }, { who: n.id, text: 'I love that you asked. But I am not ready.' }], { declined: true, need: `${N.dates} dates, affinity ${N.aff}, trust ${N.trust}, ${N.days} days official` });
  p.money -= 200; c.stage = 'engaged'; c.stageSince = sim.t; n.bubble = p.bubble = { k: 'ring', until: sim.t + 120 };
  const f = newFact(sim, { kind: 'engaged', subjects: [p.id, n.id], sev: 1, public: true }); learn(sim, p, f, 1, null, { direct: true }); learn(sim, n, f, 1, null, { direct: true });
  log(sim, 'romance', `${first(n.name)} says yes. You are engaged.`, [n.id], true); return R([{ who: p.id, text: 'Will you marry me?' }, { who: n.id, text: 'Yes. Yes!' }], { aff: 0, cost: 200, stage: 'engaged' });
}
export function marry(sim, p, n) {
  const c = coupleOf(sim, p, n); if (!c || c.stage !== 'engaged') return R([{ who: n.id, text: 'We are not engaged.' }], { declined: true });
  if (p.money < 500) return R([{ who: n.id, text: 'A wedding costs money. Town Hall and a cake: $500.' }], { declined: true, need: '$500 for the wedding' });
  if ((sim.t - c.stageSince) / DAY < NEED.marry.days) return R([{ who: n.id, text: 'Give me a day to tell people.' }], { declined: true });
  p.money -= 500; c.stage = 'married'; c.stageSince = sim.t; p.spouse = n.id; n.spouse = p.id; rel(p, n).state = rel(n, p).state = 'married'; rel(n, p).aff = clamp(rel(n, p).aff + 10);
  runMods(sim, 'wedding', { a: p, b: n }); chron(sim, `${p.name} and ${n.name} marry.`); const hall = sim.world.bldgs.find(b => b.kind === 'hall'), f = newFact(sim, { kind: 'wedding', subjects: [p.id, n.id], place: hall && hall.id, sev: 1, public: true }); learn(sim, p, f, 1, null, { direct: true }); learn(sim, n, f, 1, null, { direct: true });
  let guests = 0; for (const g of sim.npcs) { if (g.isPlayer || g === n) continue; const a = g.rel[p.id], b = g.rel[n.id]; if ((a && a.aff > 35) || (b && b.aff > 35)) { guests++; g.mood = Math.min(100, g.mood + 8); remember(sim, g, { kind: 'wedding', with: p.id, place: hall && hall.id, val: 0.6, sig: 0.6, text: `Danced at ${p.name}'s wedding` }); } }
  n.bubble = p.bubble = { k: 'heart', until: sim.t + 180 }; sim.stats.weddings = (sim.stats.weddings || 0) + 1;
  sim.alerts.push({ kind: 'wedding', text: `You and ${n.name} are married at Town Hall. ${guests} guests came. It will be in tomorrow's Ledger.` });
  log(sim, 'romance', `You married ${n.name}.`, [n.id], true); return R([{ who: p.id, text: 'I do.' }, { who: n.id, text: 'I do. Obviously.' }], { cost: 500, stage: 'married', guests });
}
export function breakup(sim, p, n) {
  const c = coupleOf(sim, p, n); if (!c) return R([{ who: n.id, text: 'We were not together.' }]);
  breakUp(sim, p, n, 'split', p.id); return R([{ who: p.id, text: 'I think we should stop.' }, { who: n.id, text: 'I... okay. I will remember you were kind about it.' }], { aff: -30, stage: 'ended' });
}
export function initCouples(sim) { for (const n of sim.npcs) if (n.spouse != null && n.id < n.spouse && !coupleOf(sim, n, sim.byId[n.spouse])) makeCouple(sim, n, sim.byId[n.spouse], 'married', true); for (const n of sim.npcs) if (n.partner != null && n.spouse == null && n.id < n.partner && !coupleOf(sim, n, sim.byId[n.partner])) makeCouple(sim, n, sim.byId[n.partner], 'official', true); }
