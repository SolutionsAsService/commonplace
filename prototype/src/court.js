// The courthouse: criminal trials after arrests, civil disputes between townspeople, small claims the player can file,
// and estate contests. Hearings are held in person: parties, witnesses and the gallery walk to the courthouse,
// the judge decides on the evidence, and the verdict becomes a public fact the town talks about.
import { DAY, dayOf, dowOf, hourOf, clamp, log, rel, remember, first, chron } from './state.js';
import { newFact, learn } from './social.js';
import { startSentence } from './prison.js';

export const courtBuilding = sim => sim.world.bldgs.find(b => b.kind === 'court') || sim.world.bldgs.find(b => b.kind === 'hall');
export const judgeOf = sim => sim.npcs.find(n => n.job && n.job.role === 'Judge' && n.alive !== false) || sim.npcs.find(n => n.job && n.job.role === 'Mayor' && n.alive !== false);
export const FILING_FEE = 30, LAWYER_FEE = 150, CLAIMS = [100, 300, 600];
const docket = sim => (sim.docket = sim.docket || []);
const sur = n => (n ? n.name.split(' ').slice(1).join(' ') || n.name : 'the town');
const when = t => new Date(Date.UTC(2026, 9, 13 + dayOf(t))).toISOString().slice(5, 10) + ' ' + String(Math.floor(hourOf(t))).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
export const whenText = when;

// the next free hearing slot: a weekday, from 10:00, forty minutes apart
function nextSlot(sim, minDays = 1) {
  let d = dayOf(sim.t) + minDays;
  for (;;) {
    if (dowOf(d * DAY) >= 1 && dowOf(d * DAY) <= 5) {
      const taken = docket(sim).filter(c => c.status === 'pending' && dayOf(c.t) === d).length;
      if (taken < 8) return d * DAY + 10 * 60 + taken * 40;
    }
    d++;
  }
}

export function fileCase(sim, o) {
  const c = { id: docket(sim).length, kind: o.kind, title: o.title, def: o.def ?? null, plaintiff: o.plaintiff ?? null, ev: o.ev || 0, truth: o.truth !== false, claim: o.claim || 0, ground: o.ground || '', charge: o.charge || '', rank: o.rank || 0, armed: !!o.armed, witnesses: (o.witnesses || []).slice(0, 3), officer: o.officer ?? null, place: o.place ?? null,
    filed: sim.t, t: o.t ?? nextSlot(sim, o.minDays ?? 1), status: o.status || 'pending', plea: null, lawyer: false, summoned: false, verdict: null, text: o.text || '', gallery: [] };
  docket(sim).push(c); return c;
}

// An estate contest was settled at the reading of the will: kept on the docket as a decided case.
export function recordEstate(sim, o) {
  const c = fileCase(sim, { kind: 'estate', title: `Estate of ${o.dead}`, def: o.heir, plaintiff: o.kin, claim: o.settle, status: 'decided', t: sim.t, minDays: 0 });
  c.verdict = 'settled'; c.text = `${o.kinName} contested the will: fees $${o.fee}, settlement $${o.settle}.`; c.decided = sim.t; return c;
}

// ---- each day ----
export function courtDaily(sim, day) {
  const rng = sim.rng, adults = sim.npcs.filter(n => n.age >= 18 && n.alive !== false && !n.isPlayer && !n.arrested);
  if (adults.length < 6 || !rng.chance(0.16)) return;
  const busy = new Set(docket(sim).filter(c => c.status === 'pending').flatMap(c => [c.def, c.plaintiff]));
  const start = rng.int(0, adults.length - 1);
  for (let i = 0; i < adults.length; i++) {
    const a = adults[(start + i) % adults.length]; if (busy.has(a.id)) continue;
    let pick = null, low = -5;
    for (const k in a.rel) { const r = a.rel[k], b = sim.byId[k]; if (r.aff < low && b && !b.isPlayer && b.age >= 18 && b.alive !== false && !busy.has(b.id)) { low = r.aff; pick = b; } }
    if (!pick) continue;
    const claim = rng.pick([80, 120, 200, 350]), why = rng.pick(['a fence and a boundary', 'a broken promise over a repair', 'a debt after a falling-out', 'noise and a ruined garden', 'a spoiled rumour']);
    fileCase(sim, { kind: 'civil', title: `${sur(a)} v. ${sur(pick)}`, plaintiff: a.id, def: pick.id, claim, ground: why, ev: clamp(0.3 + (a.tr.consc - pick.tr.consc) * 0.4, 0.05, 0.9) });
    return;
  }
}

// ---- hearings ----
export function courtTick(sim) {
  const ct = courtBuilding(sim); if (!ct) return;
  for (const c of docket(sim)) {
    if (c.status !== 'pending') continue;
    if (!c.summoned && sim.t >= c.t - 90) summon(sim, c, ct);
    if (sim.t >= c.t) hearCase(sim, c, ct);
  }
}
// time skipped or a hearing missed: decide everything due now without anyone walking
export function courtResolve(sim) { const ct = courtBuilding(sim); if (ct) for (const c of docket(sim)) if (c.status === 'pending' && sim.t >= c.t) hearCase(sim, c, ct); }

function summon(sim, c, ct) {
  c.summoned = true;
  const ids = [c.def, c.plaintiff, ...c.witnesses, c.officer].filter(i => i != null);
  const def = sim.byId[c.def]; if (def && def.hh) for (const m of def.hh) if (m !== def && m.age >= 18 && m.alive !== false && c.gallery.length < 2 && sim.rng.chance(0.5)) { c.gallery.push(m.id); ids.push(m.id); }
  for (const id of ids) {
    const n = sim.byId[id]; if (!n || n.alive === false) continue;
    if (n.isPlayer) { if (id === c.def || id === c.plaintiff) sim.alerts.push({ kind: 'hearing', title: 'A hearing today', text: `${c.title} is heard at ${when(c.t)} at ${ct.name || ct.title}. Be there, or the judge will decide without you.` }); continue; }
    if (n.arrested || n.job && sim.world.bldgs[n.job.bid] === ct) continue;
    n.plan = [{ k: 'goto', bid: ct.id, act: 'chat', until: c.t + 70, label: 'At the courthouse', force: true }]; n.pi = 0; n.st = 'idle'; n.startNow = true;
  }
  log(sim, 'court', `${c.title} is called at the courthouse at ${when(c.t)}.`, ids.slice(0, 2), false);
}

const surname = n => sur(n);
function hearCase(sim, c, ct) {
  const rng = sim.rng, def = sim.byId[c.def], pl = sim.byId[c.plaintiff], judge = judgeOf(sim), here = n => !!n && n.in === ct.id;
  c.status = 'decided'; c.decided = sim.t; c.judge = judge ? judge.id : null; sim.stats.trials = (sim.stats.trials || 0) + 1;
  const seated = c.witnesses.filter(i => here(sim.byId[i])).length, absent = def && def.isPlayer && !here(def), bench = judge ? `Judge ${surname(judge)}` : 'The bench';
  let text = '', convicted = false;
  if (c.kind === 'criminal') {
    const ev = Math.min(1, c.ev); let p = c.truth ? 0.62 + 0.18 * ev : 0.12 + 0.35 * ev; p += seated * 0.05;
    p -= c.lawyer ? 0.18 : 0.06; const dd = sim.byId[c.def]; if (dd && dd.mob) p -= 0.3; if (c.bribe) p -= 0.5; if (sim.under && sim.under.police.corrupt > 20 && dd && (dd.mob || dd.gang)) p -= sim.under.police.corrupt / 300; if (c.plea === 'guilty') p = 1; if (absent) p = 0.95;
    convicted = rng.chance(clamp(p, 0.03, 0.99));
    if (convicted && def) {
      const rec = def.record || 0; def.record = rec + 1;
      const murder = c.charge === 'murder', drugs = c.charge === 'drugs', jail = murder || drugs || ['arson', 'robbery', 'burglary', 'fraud', 'bribery', 'extortion'].includes(c.charge) || c.charge === 'assault' && rng.chance(0.5) || rec >= 2 || rng.chance(0.18) && !c.plea, fine = Math.round(rng.range(60, 180) * (1 + 0.5 * rec) * (c.plea === 'guilty' ? 0.6 : 1));
      if (jail) { const days = murder ? rng.int(20, 40) : (c.armed ? 3 : 0) + (c.charge === 'arson' ? rng.int(10, 20) : c.charge === 'robbery' ? rng.int(8, 15) : c.charge === 'burglary' ? rng.int(4, 9) : c.charge === 'fraud' || c.charge === 'bribery' ? rng.int(3, 7) : c.charge === 'extortion' ? rng.int(5, 10) : drugs ? rng.int(3, 8) + 3 * (c.rank || 1) : c.charge === 'assault' ? rng.int(3, 7) : rng.int(1, 3)); c.sentence = `${days} day${days > 1 ? 's' : ''} in the cells`; def.arrested = sim.t + days * DAY; def.in = sim.world.bldgs.find(b => b.kind === 'police').id; def.path = []; def.st = 'doing'; def.act = 'held'; def.plan = []; def.pi = 0; def.until = def.arrested; startSentence(sim, def, days); }
      else { const pay = Math.min(fine, Math.max(0, Math.round(def.money))); def.money -= pay; c.sentence = `a fine of $${pay}`; }
      if (def.job) def.job.perf = Math.max(0, def.job.perf - 25);
      remember(sim, def, { kind: 'convicted', with: c.judge, place: ct.id, val: -0.9, sig: 1, text: c.truth ? 'Convicted at trial' : 'Convicted of something I did not do' });
      text = `${bench} finds ${def.name} guilty${c.plea === 'guilty' ? ' on a plea' : absent ? ' in absence' : ''}: ${c.sentence}.`; if (!c.truth) c.wrongful = true;
    } else {
      if (def) { remember(sim, def, { kind: 'acquitted', with: c.judge, place: ct.id, val: c.truth ? 0.3 : 0.6, sig: 0.8, text: 'Found not guilty' }); def.wrongful = false; }
      text = `${bench} finds ${def ? def.name : 'the accused'} not guilty${c.truth ? ' (the evidence fell short)' : ''}.`; if (c.truth) c.walked = true;
    }
    c.verdict = convicted ? 'guilty' : 'not guilty';
  } else if (c.kind === 'civil' || c.kind === 'smallclaims') {
    let p = 0.3 + c.ev * 0.5 + seated * 0.04 + (c.lawyer ? 0.15 : 0); if (def && def.isPlayer && absent) p = 0.95; if (pl && pl.isPlayer && !here(pl)) p = 0.05;
    const win = rng.chance(clamp(p, 0.04, 0.95)); c.verdict = win ? 'for the plaintiff' : 'for the defendant';
    if (win && def && pl) { const pay = Math.min(c.claim, Math.max(0, Math.round(def.money))); def.money -= pay; pl.money += pay; c.paid = pay; text = `${bench} finds for ${pl.name}: ${def.name} pays $${pay}${pay < c.claim ? ' (all they have)' : ''}.`; }
    else text = `${bench} finds for ${def ? def.name : 'the defendant'}; ${pl ? first(pl.name) : 'the plaintiff'} recovers nothing.`;
    if (pl && pl.isPlayer && !win) pl.money = Math.max(-1000, pl.money - 20);
    if (def && pl) for (const [a, b] of [[def, pl], [pl, def]]) { const r = rel(a, b); r.aff = Math.max(-100, r.aff - 12); r.trust = Math.max(0, r.trust - 8); }
  }
  c.text = text;
  const f = newFact(sim, { kind: 'verdict', subjects: [c.def ?? c.plaintiff].filter(x => x != null), place: ct.id, sev: c.kind === 'criminal' ? 2 : 1, public: true, truth: !c.wrongful, headline: text });
  for (const id of [c.def, c.plaintiff, c.judge, ...c.witnesses, ...c.gallery]) { const n = sim.byId[id]; if (n && n.alive !== false) learn(sim, n, f, 0.95, null, { direct: here(n) || n.isPlayer }); }
  const near = [def, pl].some(n => n && n.isPlayer) || sim.player.in === ct.id;
  log(sim, 'court', `${c.title}: ${text}`, [c.def, c.plaintiff].filter(x => x != null), near);
  if (def && def.isPlayer || pl && pl.isPlayer) sim.alerts.push({ kind: 'verdict', title: 'The verdict', text });
  if (c.kind === 'criminal' && convicted) chron(sim, `${def.name} is convicted at the courthouse.`);
  if (c.wrongful) chron(sim, `${def.name} is convicted of a theft they did not commit.`);
}

// ---- the player's side ----
export function courtAction(sim, what, id, n) {
  const p = sim.player, c = docket(sim)[+id];
  if (what === 'sue') {
    if (p.age < 18) return { ok: false, text: 'You are too young to sue anyone.' };
    const d = sim.byId[+id], claim = +n; if (!CLAIMS.includes(claim)) return { ok: false, text: 'Choose a claim.' };
    if (!d || d === p || d.alive === false || d.age < 18) return { ok: false, text: 'You cannot sue them.' };
    if (p.arrested) return { ok: false, text: 'Not from a cell.' };
    if (docket(sim).some(x => x.status === 'pending' && x.plaintiff === p.id)) return { ok: false, text: 'You already have a claim waiting to be heard.' };
    if (p.money < FILING_FEE) return { ok: false, text: `Filing costs $${FILING_FEE}.` };
    let ev = 0.1, ground = 'a grievance with little to show for it';
    for (const fid in p.know) { const f = sim.facts[fid], k = p.know[fid]; if (f && f.kind === 'theft' && f.subjects[0] === d.id && !f.distorted) { const s = k.direct ? 0.55 : 0.35; if (s > ev) { ev = s; ground = `a theft at ${sim.world.bldgs[f.place].name || sim.world.bldgs[f.place].title}`; } } }
    if (ev < 0.3) { const r = rel(p, d, false); if (r && r.aff < -20) { ev = 0.25; ground = 'a falling-out and a debt'; } }
    p.money -= FILING_FEE; const k = fileCase(sim, { kind: 'smallclaims', title: `${sur(p)} v. ${sur(d)}`, plaintiff: p.id, def: d.id, claim, ground, ev });
    return { ok: true, text: `Filed: ${k.title} for $${claim}, heard ${when(k.t)}. The grounds are ${ground}.` };
  }
  if (!c || c.status !== 'pending') return { ok: false, text: 'That case is not waiting.' };
  if (what === 'plea') {
    if (c.def !== p.id || c.kind !== 'criminal') return { ok: false, text: 'Only the accused can plead.' };
    if (n === 0) { c.plea = 'guilty'; return { ok: true, text: 'You will plead guilty: a lighter fine, no trial.' }; }
    c.plea = 'fight'; return { ok: true, text: 'You will contest the charge.' };
  }
  if (what === 'lawyer') {
    if (c.lawyer) return { ok: false, text: 'You already have a lawyer.' }; if (c.def !== p.id && c.plaintiff !== p.id) return { ok: false, text: 'It is not your case.' };
    if (p.money < LAWYER_FEE) return { ok: false, text: `A lawyer costs $${LAWYER_FEE}.` };
    p.money -= LAWYER_FEE; c.lawyer = true; return { ok: true, text: 'A lawyer will speak for you.' };
  }
  if (what === 'withdraw') { if (c.plaintiff !== p.id || c.kind !== 'smallclaims') return { ok: false, text: 'You can only withdraw your own claim.' }; c.status = 'decided'; c.verdict = 'withdrawn'; c.text = 'You withdrew the claim.'; c.decided = sim.t; p.money += Math.round(FILING_FEE / 2); return { ok: true, text: 'The claim is withdrawn; half the fee comes back.' }; }
  return { ok: false, text: 'Unknown action.' };
}

export function myHearing(sim, within = 1e9) { const p = sim.player; return docket(sim).filter(c => c.status === 'pending' && (c.def === p.id || c.plaintiff === p.id) && c.t - sim.t <= within).sort((a, b) => a.t - b.t)[0] || null; }
