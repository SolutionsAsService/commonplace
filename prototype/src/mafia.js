// The family. A small crew in every town, hidden among the neighbours, who now and then have someone killed and are
// usually not caught: witnesses are few and unsure, the police case goes cold, and now and then the wrong person is
// charged. A journalist who prints what the town whispers gets a visit; a shop owner gets offered protection.
import { DAY, dayOf, clamp, log, rel, remember, first, chron, bname } from './state.js';
import { newFact, learn, arrest } from './social.js';
import { die } from './family.js';
import { startFire } from './emergency.js';

export const SAFE = new Set(['Officer', 'Chief', 'Judge', 'Clerk', 'Bailiff', 'Firefighter', 'Fire chief', 'Doctor', 'Mayor']);
export const mobsters = sim => (sim.mafia ? sim.mafia.ids.map(i => sim.byId[i]).filter(n => n && n.alive !== false) : []);

export function initMafia(sim) {
  const rng = sim.rng, pool = sim.npcs.filter(n => !n.isPlayer && !n.cast && n.age >= 22 && n.age < 66 && !(n.job && SAFE.has(n.job.role)) && n.home !== sim.player.home);
  if (pool.length < 8) { sim.mafia = null; return; }
  const boss = pool.filter(n => n.age >= 38).sort((a, b) => a.tr.agree - b.tr.agree || a.id - b.id)[0] || pool[0];
  const crew = pool.filter(n => n !== boss && n.home !== boss.home).sort((a, b) => a.tr.consc - b.tr.consc || a.id - b.id).slice(0, clamp(Math.round(sim.world.pop / 35), 2, 6));
  boss.mob = 'boss'; for (const n of crew) n.mob = 'soldier';
  const M = sim.mafia = { ids: [boss.id, ...crew.map(n => n.id)], boss: boss.id, family: boss.name.split(' ').slice(1).join(' '), kills: [], heat: 0, demand: null, protect: {}, warnAt: 0 };
  const f = newFact(sim, { kind: 'mob', subjects: [boss.id], place: null, sev: 2, public: false });
  const gossips = pool.filter(n => !M.ids.includes(n.id)); for (let i = 0; i < 4 && gossips.length; i++) learn(sim, gossips.splice(rng.int(0, gossips.length - 1), 1)[0], f, 0.32, null, {});
}

function pickVictim(sim, M) {
  const p = sim.player, cands = sim.npcs.filter(n => !n.isPlayer && n.age >= 19 && !n.arrested && !M.ids.includes(n.id)); if (!cands.length) return null;
  const w = cands.map(n => 0.15 + (n.informant ? 4 : 0) + (Object.keys(n.know).some(i => sim.facts[i] && (sim.facts[i].kind === 'mob' || sim.facts[i].kind === 'ties' || sim.facts[i].kind === 'murder')) ? 3 : 0) + (n.job && (n.job.role === 'Reporter' || n.job.role === 'Editor') ? 1.5 : 0)
    - (p.hh && p.hh.includes(n) ? 0.1 : 0)), tot = w.reduce((a, b) => a + b, 0); let r = sim.rng.next() * tot;
  for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) return cands[i]; } return cands[cands.length - 1];
}

function hit(sim, M, live) {
  const v = pickVictim(sim, M); if (!v) return;
  killOne(sim, M, v, sim.rng.pick(live), 'hit');
}
// one killing, from either side of the war: witnesses, a police case, and a body
export function killOne(sim, M, v, killer, how = 'hit') {
  const rng = sim.rng, place = v.in != null ? v.in : null;
  const wit = sim.npcs.filter(n => n !== v && n !== killer && !n.arrested && !n.mob && !n.crew && ((place != null && n.in === place) || (place == null && n.in == null && Math.hypot(n.x - v.x, n.y - v.y) < 5)));
  const f = newFact(sim, { kind: 'murder', subjects: [v.id], place: place ?? v.home.id, sev: 3, public: true, present: wit.map(w => w.id) }); f.killer = killer.id;
  for (const w of wit) if (rng.chance(0.45)) {
    const others = sim.npcs.filter(o => o !== w && o !== v && o.age >= 16), suspect = rng.chance(0.55) ? killer.id : rng.pick(others).id;
    learn(sim, w, f, rng.range(0.2, 0.45), null, { direct: true, suspect }); remember(sim, w, { kind: 'witness', with: suspect, place: f.place, val: -0.8, sig: 0.9, text: `Saw something I should not have seen` });
  }
  M.kills.push({ victim: v.id, t: sim.t, killer: killer.id, caught: false, how });
  const name = v.name; die(sim, v); v.cause = 'murder';
  for (const x of sim.facts) if (x.kind === 'death' && x.subjects[0] === v.id) x.published = true;        // the Ledger runs the murder, not both
  sim.cases.push({ id: sim.cases.length, fact: f.id, open: true, ev: {}, interviewed: [], leads: wit.map(w => w.id), opened: sim.t, arrested: null, reporter: null, murder: true });
  log(sim, 'murder', `${name} was found dead. The police are treating it as suspicious.`, [v.id], true); chron(sim, how === 'war' ? `${name} is found dead; the town says the gangs are at it again.` : `${name} is found dead in suspicious circumstances.`);
}
function arsonCase(sim, b) {
  const M = sim.mafia, live = mobsters(sim); if (!M || !live.length || !b.fire || b.fire.fact == null) return;
  const f = sim.facts[b.fire.fact], rng = sim.rng, killer = rng.pick(live); f.killer = killer.id;
  const wit = sim.npcs.filter(n => n.in == null && !n.mob && n.age >= 12 && Math.hypot(n.x - b.front.x, n.y - b.front.y) < 9).slice(0, 3);
  for (const w of wit) if (rng.chance(0.4)) learn(sim, w, f, rng.range(0.25, 0.5), null, { direct: true, suspect: rng.chance(0.6) ? killer.id : rng.pick(sim.npcs.filter(o => o.age >= 16)).id });
  sim.cases.push({ id: sim.cases.length, fact: f.id, open: true, ev: {}, interviewed: [], leads: wit.map(w => w.id), opened: sim.t, arrested: null, reporter: null, murder: true, arson: true });
}

export function mafiaDaily(sim, day) {
  const M = sim.mafia; if (!M) return; const rng = sim.rng, p = sim.player;
  if (mobsters(sim).length < 2 && rng.chance(0.02)) { const c = sim.npcs.find(n => !n.isPlayer && !n.cast && !n.mob && n.age >= 22 && n.age < 60 && !(n.job && SAFE.has(n.job.role)) && n.tr.consc < 0.5); if (c) { c.mob = 'soldier'; M.ids.push(c.id); } }
  const live = mobsters(sim).filter(n => !n.arrested); if (!live.length) return;
  if (M.heat > 0 && day % 15 === 0) M.heat--;
  const gate = clamp((sim.npcs.length / Math.max(1, sim.world.pop) - 0.7) / 0.3, 0, 1.5);                   // a thinned town is left alone
  if (rng.chance(0.0003 * gate)) hit(sim, M, live);
  // old murder cases: a rare break, and sometimes the wrong person
  for (const c of sim.cases) if (c.murder && c.open && sim.t - c.opened > 10 * DAY) { c.open = false; log(sim, 'case', 'A murder case has gone cold.', [], false); }
  for (const c of sim.cases) if (c.murder && c.open && sim.t - c.opened > DAY && rng.chance(0.012)) {
    const f = sim.facts[c.fact], off = sim.npcs.find(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && !o.arrested); if (!off) continue;
    const framed = rng.chance(0.2), s = framed ? rng.pick(sim.npcs.filter(n => !n.isPlayer && n.age >= 18 && !M.ids.includes(n.id))) : sim.byId[f.killer];
    if (!s || s.alive === false || s.arrested) continue; c.ev[s.id] = 0.9; arrest(sim, off, s, c); const k = f.kind === 'murder' ? M.kills.find(x => x.victim === f.subjects[0]) : null; if (k && !framed) k.caught = true;
  }
  // the player: protection, warnings, and a bad end for the stubborn
  if (M.demand && sim.t > M.demand.until) refuse(sim);
  const owned = Object.entries(sim.biz).filter(([, z]) => z.owner === p.id).map(([id]) => +id).filter(id => !(M.protect[id] > sim.t));
  if (!M.demand && owned.length && rng.chance(0.012 * owned.length)) {
    const bid = rng.pick(owned), amt = 120 + 40 * ((sim.biz[bid].level || 1) - 1) + rng.int(0, 60); M.demand = { bid, amt, until: sim.t + 5 * DAY };
    sim.alerts.push({ kind: 'mob', title: 'A visitor', text: `A man in a very good coat admires ${bname(sim, bid)}. "A lovely shop. It would be a shame if anything happened to it. $${amt} a month keeps it lovely." Decide in the Business tab.` });
  }
  if (M.heat >= 2 && !p.dead && rng.chance(0.03)) {
    p.dead = true; sim.succession = { t: sim.t }; chron(sim, `${p.name} is found dead after writing about the wrong people.`);
    sim.alerts.push({ kind: 'succession', title: 'A life ends', text: `${p.name} has died. The police say there is nothing to suggest foul play, which is what they always say.` });
  }
}
export function mafiaTick(sim) {
  const M = sim.mafia; if (M && M.warnAt && sim.t >= M.warnAt) { M.warnAt = 0; sim.alerts.push({ kind: 'mob', title: 'An envelope', text: 'Under your door: a photo of you outside your own front step, and the words "Be careful what you print." Nothing else.' }); }
}
export function mobHeat(sim) { const M = sim.mafia; if (M) { M.heat++; M.warnAt = sim.t + 8 * 60; } }

function refuse(sim) {
  const M = sim.mafia, d = M.demand; M.demand = null; if (!d) return;
  if (sim.rng.chance(0.65)) { const b = sim.world.bldgs[d.bid]; startFire(sim, b, 'arson'); arsonCase(sim, b); chron(sim, `${bname(sim, d.bid)} burns in what the police call suspicious circumstances.`); }
}
export function mafiaAction(sim, what) {
  const M = sim.mafia, p = sim.player; if (!M || !M.demand) return { ok: false, text: 'Nobody is asking you for anything.' };
  const d = M.demand;
  if (what === 'pay') { if (p.money < d.amt) return { ok: false, text: `You do not have $${d.amt}.` }; p.money -= d.amt; M.protect[d.bid] = sim.t + 30 * DAY; M.demand = null; return { ok: true, text: `Paid. The man in the coat says it is a pleasure doing business, and that he never came.` }; }
  if (what === 'refuse') { refuse(sim); return { ok: true, text: 'You refuse. The man in the coat nods slowly, as people do in films.' }; }
  return { ok: false, text: 'Unknown action.' };
}
