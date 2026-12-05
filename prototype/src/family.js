import { scheduleFuneral } from './milestones.js';
import { DAY, dayOf, clamp, rel, log, remember, first, chron } from './state.js';
import { RNG } from './rng.js';
import { newFact, learn } from './social.js';
import { makeNpc } from './people.js';
import { partnerNow } from './romance.js';
import * as D from './data.js';
import { runMods } from './mods.js';
import { ageFactor } from './body.js';

// Families, ageing, births, deaths, inheritance. Kinship is stored on each person (parents, children), so a tree is a walk,
// never a guess. Everything random here uses sim.rng after the opening, and the opening links use their own stream.
export const lastOf = n => n.name.split(' ').slice(-1)[0];
export const stageOf = a => (a < 3 ? 'infant' : a < 13 ? 'child' : a < 18 ? 'teen' : a < 30 ? 'young adult' : a < 50 ? 'adult' : a < 65 ? 'middle-aged' : 'senior');
const alive = (sim, id) => { const x = sim.byId[id]; return x && x.alive !== false ? x : null; };
export const parentsOf = (sim, n) => (n.parents || []).map(i => sim.byId[i]).filter(Boolean);
export const childrenOf = (sim, n) => (n.children || []).map(i => sim.byId[i]).filter(Boolean);
export const siblingsOf = (sim, n) => { const s = new Map(); for (const p of parentsOf(sim, n)) for (const c of childrenOf(sim, p)) if (c !== n) s.set(c.id, c); return [...s.values()]; };
export const grandparentsOf = (sim, n) => parentsOf(sim, n).flatMap(p => parentsOf(sim, p));
export const grandchildrenOf = (sim, n) => childrenOf(sim, n).flatMap(c => childrenOf(sim, c));

function kin(a, b) { const r = rel(a, b), r2 = rel(b, a); r.fam = r2.fam = Math.max(r.fam, 85); r.aff = Math.max(r.aff, 45); r2.aff = Math.max(r2.aff, 45); r.trust = Math.max(r.trust, 60); r2.trust = Math.max(r2.trust, 60); if (r.state === 'none' || r.state === 'neighbour' || r.state === 'acquaintance') r.state = r2.state = 'family'; }
function link(sim, parent, child) { if (!child.parents.includes(parent.id)) child.parents.push(parent.id); if (!parent.children.includes(child.id)) parent.children.push(child.id); kin(parent, child); }

// ---- the opening: link the households the generator made, and a few grown-up children living elsewhere ----
export function initFamily(sim) {
  const rng = new RNG((sim.seed ^ 0xfa11e5) >>> 0);
  sim.player.children = []; sim.dead = []; sim.preg = []; sim.estates = []; sim.stats.births = 0; sim.stats.deaths = 0;
  for (const n of sim.npcs) { n.parents = []; n.children = []; n.bday = rng.int(0, 364); n.alive = true; n.born = sim.t - n.age * 365 * DAY; }
  for (const k of sim.npcs) {
    if (k.age >= 18 || k.isPlayer || !k.hh) continue;
    const adults = k.hh.filter(m => m !== k && m.age >= k.age + 16 && m.age >= 18 && !m.isPlayer);
    const lead = adults.find(m => lastOf(m) === lastOf(k)) || adults[0]; if (!lead) continue;
    link(sim, lead, k); const sp = alive(sim, lead.spouse); if (sp && k.hh.includes(sp)) link(sim, sp, k);
  }
  for (const a of sim.npcs) {
    if (a.isPlayer || a.parents.length || a.age < 22 || a.age > 62) continue;
    const cand = sim.npcs.filter(e => e !== a && !e.isPlayer && e.home !== a.home && lastOf(e) === lastOf(a) && e.age >= a.age + 18 && e.age <= a.age + 40 && e.children.length < 3);
    if (cand.length && rng.chance(0.75)) { const e = cand[rng.int(0, cand.length - 1)]; link(sim, e, a); const sp = alive(sim, e.spouse); if (sp) link(sim, sp, a); }
  }
}

const OWNERISH = ['Owner', 'Mayor', 'Chief', 'Doctor', 'Principal', 'Editor'];
// An owner, mayor, chief, doctor, principal or editor who dies or retires is replaced: a grown child, else anyone free, else their deputy.
function refillKey(sim, job, from) {
  if (!job || !OWNERISH.includes(job.role)) return;
  const kids = childrenOf(sim, from).filter(k => k.alive !== false && k.age >= 22 && !k.isPlayer && !k.job);
  const free = sim.npcs.filter(x => !x.isPlayer && x !== from && x.alive !== false && x.age >= 25 && x.age < 62 && !x.job);
  const deputy = sim.npcs.find(x => !x.isPlayer && x.job && x.job.bid === job.bid && x !== from);
  const cand = kids[0] || (free.length ? free[sim.rng.int(0, free.length - 1)] : null) || deputy; if (!cand) return;
  cand.job = { bid: job.bid, slot: job.slot, role: job.role, wage: job.wage, shift: job.shift }; cand.role = job.role;
  chron(sim, `${cand.name} becomes ${job.role} at ${sim.world.bldgs[job.bid].name || sim.world.bldgs[job.bid].title}.`);
}

// ---- once a day ----
export function familyDaily(sim) {
  const rng = sim.rng, day = dayOf(sim.t);
  for (const n of sim.npcs.slice()) {
    if ((day % 365) === n.bday) birthday(sim, n);
  }
  for (const n of sim.npcs.slice()) {
    if (n.isPlayer || (n.cast && n.age < 80) || n.age < 65) continue;
    if (rng.chance(8e-5 * Math.exp((n.age - 70) / 8) * ageFactor(n))) die(sim, n);
  }
  conceive(sim);
  for (const pr of sim.preg.slice()) if (sim.t >= pr.due) { sim.preg.splice(sim.preg.indexOf(pr), 1); arriveChild(sim, pr); }
}

function birthday(sim, n) {
  n.age++; n.stage = stageOf(n.age);
  const L = n.look, mine = n.isPlayer;
  if (!mine) {
    if (n.age === 3 || n.age === 6) L.outfit = 'kid'; if (n.age === 13) L.outfit = 'student'; if (n.age === 18 && !n.job) L.outfit = 'casual'; if (n.age === 66) L.outfit = 'senior';
    if (n.age >= 58 && !['#e8e4dc', '#a8a8b0'].includes(L.hairCol) && sim.rng.chance(0.18)) L.hairCol = sim.rng.chance(0.5) ? '#a8a8b0' : '#e8e4dc';
  }
  if (!n.isPlayer) {
    if (n.age === 6 && !n.job) n.role = 'Student';
    if (n.age === 18 && !n.job) n.role = 'Between jobs';
    const key = n.job && OWNERISH.includes(n.job.role);
    if (n.job && n.age >= (key ? 72 : 66)) { const j = n.job; n.job = null; n.role = 'Retired'; refillKey(sim, j, n); }
  }
  const close = mine || sim.player.children?.includes?.(n.id) || sim.player.spouse === n.id;
  if (close || (n.age === 18 && sim.player.hh?.includes(n))) log(sim, 'family', `${mine ? 'You turn' : first(n.name) + ' turns'} ${n.age}.`, [n.id], true);
}

// ---- pregnancy and arrival ----
function conceive(sim) {
  const rng = sim.rng;
  for (const k in sim.couples) {
    const c = sim.couples[k]; if (c.stage !== 'married') continue;
    const a = sim.byId[c.a], b = sim.byId[c.b]; if (!a || !b || a.alive === false || b.alive === false || a.isPlayer || b.isPlayer) continue;
    const mom = a.sex === 'f' ? a : b.sex === 'f' ? b : null; if (!mom || mom.age < 20 || mom.age > 41) continue;
    if (sim.preg.some(p => p.mother === mom.id)) continue;
    const kids = childrenOf(sim, mom); if (kids.length >= 4 || kids.some(x => x.age < 2)) continue;
    const p = 0.0035 * (mom.age < 35 ? 1 : 0.5) * (kids.length < 2 ? 1 : 0.5) * (sim.housingFree === 0 ? 0.35 : 1);
    if (rng.chance(p)) sim.preg.push({ mother: mom.id, father: (mom === a ? b : a).id, due: sim.t + 270 * DAY });
  }
}

function inherit(rng, a, b, key) { const x = rng.chance(0.5) ? a : b; return (x && x.look[key]) || (a || b).look[key]; }
export function arriveChild(sim, pr) {
  const rng = sim.rng, mom = alive(sim, pr.mother), dad = alive(sim, pr.father), first_ = mom || dad; if (!first_) return null;
  const home = pr.home != null ? sim.world.bldgs[pr.home] : first_.home, unit = pr.home != null ? pr.unit : first_.unit, hh = pr.hh || first_.hh || (first_.hh = [first_]);
  const sex = rng.chance(0.5) ? 'f' : 'm', fam = (dad || mom).name.split(' ').slice(-1)[0];
  const name = pr.name && String(pr.name).trim() ? `${String(pr.name).trim().slice(0, 14)} ${fam}` : `${rng.pick(sex === 'f' ? D.FIRST_F : D.FIRST_M)} ${fam}`;
  const kid = makeNpc(sim, { name, sex, age: pr.age || 0 });
  const A = mom, B = dad;
  if (A || B) { kid.look.skin = inherit(rng, A, B, 'skin'); kid.look.hairCol = inherit(rng, A, B, 'hairCol'); kid.look.eyes = inherit(rng, A, B, 'eyes'); if (['#e8e4dc', '#a8a8b0'].includes(kid.look.hairCol)) kid.look.hairCol = '#6b4226'; }
  kid.look.outfit = 'kid'; kid.stage = stageOf(kid.age);
  kid.parents = []; kid.children = []; kid.alive = true; kid.bday = dayOf(sim.t) % 365; kid.born = sim.t - kid.age * 365 * DAY; kid.role = kid.age < 6 ? 'Toddler' : 'Student';
  kid.home = home; kid.unit = unit; kid.hh = hh; hh.push(kid);
  for (const m of hh) if (m !== kid) { const r = rel(m, kid), r2 = rel(kid, m); r.fam = r2.fam = 90; r.aff = r2.aff = 70; r.trust = r2.trust = 80; r.state = r2.state = 'family'; }
  for (const par of [mom, dad]) if (par) link(sim, par, kid);
  kid.favs = { eat: 'home', drink: 'bar', fun: 'park', social: 'park' }; kid.x = kid.px = home.front.x; kid.y = kid.py = home.front.y; kid.in = home.id; kid.st = 'idle'; kid.nextDecide = sim.t; kid.pix = kid.ix; kid.piy = kid.iy;
  sim.npcs.push(kid); sim.byId[kid.id] = kid;
  sim.stats.births++; sim.player.children = sim.player.children || [];
  const f = newFact(sim, { kind: 'birth', subjects: [kid.id, ...(mom ? [mom.id] : []), ...(dad ? [dad.id] : [])], place: home.id, sev: 1, public: true });
  for (const m of hh) learn(sim, m, f, 0.99, null, { direct: true });
  if (mom?.isPlayer || dad?.isPlayer) { sim.alerts.push({ kind: 'birth', text: `${kid.name} ${pr.age ? 'joins your family' : 'is born'}. ${first(kid.name)} is ${kid.age === 0 ? 'a newborn' : kid.age + ' years old'}.` }); log(sim, 'family', `${first(kid.name)} ${pr.age ? 'joins your family' : 'is born'}.`, [kid.id], true); }
  else log(sim, 'family', `${first(mom ? mom.name : dad.name)} and ${first(dad ? dad.name : mom.name)} welcome ${first(kid.name)}.`, [kid.id], false);
  chron(sim, `${kid.name} is born to ${[mom, dad].filter(Boolean).map(x => x.name).join(' and ')}.`);
  runMods(sim, 'birth', { child: kid, mother: mom, father: dad });
  return kid;
}

// ---- death and what it leaves ----
export function die(sim, n) {
  if (n.alive === false || n.isPlayer) return;
  n.alive = false; n.diedT = sim.t; sim.stats.deaths++; sim.dead.push(n.id);
  const i = sim.npcs.indexOf(n); if (i >= 0) sim.npcs.splice(i, 1);
  if (n.hh) { const j = n.hh.indexOf(n); if (j >= 0) n.hh.splice(j, 1); }
  const deadJob = n.job; n.job = null; n.in = null;
  for (const k of Object.keys(sim.couples)) { const c = sim.couples[k]; if (c.a === n.id || c.b === n.id) { delete sim.couples[k]; } }
  const spouse = alive(sim, n.spouse), kids = childrenOf(sim, n).filter(c => c.alive !== false), sibs = siblingsOf(sim, n).filter(c => c.alive !== false);
  if (spouse) { spouse.spouse = null; spouse.partner = null; const r = rel(spouse, n); r.state = 'widowed'; spouse.needs.social = clamp(spouse.needs.social - 25); remember(sim, spouse, { text: `${first(n.name)} died`, val: -9, sig: 9, with: n.id }); }
  const f = newFact(sim, { kind: 'death', subjects: [n.id], place: n.home.id, sev: 2, public: true });
  const near = new Set([...(n.hh || []), ...kids, ...sibs, ...(spouse ? [spouse] : [])]); for (const x of near) { if (x.alive !== false) { learn(sim, x, f, 1, null, { direct: true }); if (x !== spouse) x.needs.social = clamp(x.needs.social - 10); remember(sim, x, { text: `${first(n.name)} died`, val: -6, sig: 7, with: n.id }); } }
  // estate: money to the spouse, else the children, else siblings; the house to an adult child or sibling if nobody still lives there
  const heirs = spouse ? [spouse] : kids.length ? kids : sibs, rec = { who: n.id, t: sim.t, money: Math.round(n.money), to: [], house: null };
  if (heirs.length && n.money > 0) { const share = Math.round(n.money / heirs.length); for (const h of heirs) { h.money += share; rec.to.push({ id: h.id, amt: share }); if (h.isPlayer) log(sim, 'family', `You inherit $${share} from ${n.name}.`, [n.id], true); } }
  const stay = (n.hh || []).filter(m => m.alive !== false);
  if (n.home.kind === 'house' && !stay.length && n.home.landlord == null) {
    const heir = kids.filter(c => c.age >= 18).sort((a, b) => b.age - a.age)[0] || sibs.filter(c => c.age >= 18)[0];
    if (heir) { n.home.owner = heir.id; n.home.vacant = true; rec.house = n.home.id; if (heir.isPlayer) { sim.player.inherited = sim.player.inherited || []; sim.player.inherited.push(n.home.id); sim.alerts.push({ kind: 'inherit', text: `${n.name} leaves you ${n.home.name || 'a house'}. You can move in from the Property tab.` }); } }
  }
  for (const pet of sim.pets || []) if (pet.owner === n.id) { const h = heirs.find(x => x.alive !== false); if (h) pet.owner = h.id; else pet.away = true; }
  scheduleFuneral(sim, n, [...near].filter(x => x.alive !== false).map(x => x.id)); sim.estates.push(rec); chron(sim, `${n.name} dies, aged ${n.age}.`); refillKey(sim, deadJob, n); runMods(sim, 'death', { person: n });
  if (heirs.some(h => h.isPlayer) || near.has(sim.player)) log(sim, 'family', `${n.name} has died, aged ${n.age}.`, [n.id], true);
}

// ---- the player's own family ----
export function familyAction(sim, what, id, extra) {
  const p = sim.player;
  if (what === 'try') {
    const sp = alive(sim, p.spouse);
    if (!sp) return { ok: false, text: 'You need to be married first.' };
    if (sp.home !== p.home || sp.unit !== p.unit) return { ok: false, text: `${first(sp.name)} needs to live with you first (ask them to move in).` };
    if (sim.preg.some(x => x.mother === p.id || x.father === p.id || x.mother === sp.id || x.father === sp.id)) return { ok: false, text: 'A child is already on the way.' };
    if ((p.children || []).length >= 5) return { ok: false, text: 'Your household is full.' };
    const carrier = [p, sp].find(x => x.sex === 'f' && x.age >= 18 && x.age <= 44), other = carrier === p ? sp : p;
    if (carrier) { sim.preg.push({ mother: carrier.id, father: other.id, due: sim.t + 270 * DAY, home: p.home.id, unit: p.unit, hh: p.hh, name: extra }); log(sim, 'family', 'You are expecting a child.', [sp.id], true); return { ok: true, text: `${carrier.isPlayer ? 'You are' : first(carrier.name) + ' is'} expecting. About nine months to go.` }; }
    if (p.money < 400) return { ok: false, text: 'An adoption costs $400.' };
    p.money -= 400; sim.preg.push({ mother: p.id, father: sp.id, due: sim.t + 30 * DAY, age: 3, home: p.home.id, unit: p.unit, hh: p.hh, name: extra }); return { ok: true, text: 'The adoption papers are filed. A child will join you in about a month.' };
  }
  if (what === 'house') {
    const b = sim.world.bldgs[id]; if (!b || !(p.inherited || []).includes(b.id)) return { ok: false, text: 'That house is not yours.' };
    if (p.home === b) return { ok: false, text: 'You already live there.' };
    const old = p.hh || [p]; const j = old.indexOf(p); if (j >= 0) old.splice(j, 1);
    p.home = b; p.unit = null; p.hh = [p]; b.vacant = false;
    for (const x of [alive(sim, p.spouse), ...(p.children || []).map(i => alive(sim, i))].filter(Boolean)) { const oh = x.hh || []; const k = oh.indexOf(x); if (k >= 0) oh.splice(k, 1); x.home = b; x.unit = null; x.hh = p.hh; p.hh.push(x); }
    log(sim, 'family', `You move into ${b.name || 'the house'}.`, [], true); return { ok: true, text: `You live at ${b.name || 'the house'} now.` };
  }
  return { ok: false, text: 'Unknown family action.' };
}

// A walk of the tree for the UI: grandparents, parents, the person with partner and siblings, children, grandchildren.
export function treeOf(sim, n) {
  return { gp: grandparentsOf(sim, n), parents: parentsOf(sim, n), me: n, spouse: alive(sim, n.spouse) || partnerNow(sim, n), sibs: siblingsOf(sim, n), kids: childrenOf(sim, n), gk: grandchildrenOf(sim, n) };
}
