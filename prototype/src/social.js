import { makeCouple, cheat } from './romance.js';
import { copWord } from './flavor.js';
import { fileCase, whenText } from './court.js';
import { rel, clamp, remember, log, nm, first, bname, bld, onShift, hourOf, factText, roomOf } from './state.js';

// ---------- facts and knowledge ----------
export function newFact(sim, o) {
  const f = { id: sim.nextFact++, kind: o.kind, subjects: o.subjects, place: o.place ?? null, t: sim.t, sev: o.sev ?? 1, public: !!o.public, parent: o.parent ?? null, distorted: !!o.distorted, present: o.present || [], headline: o.headline, note: o.note, published: false, truth: o.truth !== false };
  sim.facts.push(f); return f;
}
export function learn(sim, n, f, relv, from, o = {}) {
  const k = n.know[f.id];
  if (k) { k.n++; k.rel = Math.min(0.97, Math.max(k.rel, relv) + 0.08); if (o.direct) k.direct = true; return k; }
  const nk = n.know[f.id] = { rel: Math.min(0.97, relv), from, t: sim.t, n: 1, direct: !!o.direct, suspect: o.suspect ?? f.subjects[0] };
  if (n.isPlayer) log(sim, 'learn', `You learned: ${factText(sim, f)}${f.distorted ? '' : ''}`, f.subjects, true);
  return nk;
}
function distort(sim, f, speaker, listener) {
  const nf = newFact(sim, { kind: f.kind, subjects: f.subjects.slice(), place: f.place, sev: f.sev, public: false, parent: f.id, distorted: true });
  nf.t = f.t; nf.present = f.present; nf.truth = false;
  if (f.kind === 'theft' || f.kind === 'argument') {
    const pool = Object.keys(speaker.rel).map(Number).filter(i => !f.subjects.includes(i) && i !== listener.id);
    if (pool.length && sim.rng.chance(0.6)) nf.subjects[0] = sim.rng.pick(pool); else nf.sev = Math.min(3, f.sev + 1);
  } else nf.sev = Math.min(3, f.sev + 1);
  sim.stats.distorted++;
  return nf;
}

function sharable(sim, a, b) {
  const out = [];
  for (const id in a.know) {
    const k = a.know[id], f = sim.facts[id];
    if (k.rel < 0.25 || b.know[id] || f.subjects.includes(b.id)) continue;
    if (f.subjects[0] === a.id && !f.public) continue;
    if (a.told[b.id + ':' + id]) continue;
    out.push({ f, w: f.sev * k.rel * (f.public ? 0.5 : 1.3) });
  }
  return out.sort((x, y) => y.w - x.w);
}

export function transmit(sim, a, b, f, opts = {}) {
  const k = a.know[f.id], trustB = rel(b, a).trust / 100;
  let give = f;
  const pc = 0.08 + 0.12 * (1 - a.tr.consc);
  if (!opts.noDistort && sim.rng.chance(pc) && f.kind !== 'story' && f.kind !== 'arrest') give = distort(sim, f, a, b);
  a.told[b.id + ':' + f.id] = true;
  learn(sim, b, give, k.rel * 0.86 * (0.55 + 0.45 * trustB), a.id, { suspect: give.subjects[0] });
  if (b.isPlayer) b.know[give.id].src = a.id;
  sim.stats.gossip++;
  return give;
}

// ---------- conversation ----------
const compat = (a, b) => 1 - (Math.abs(a.tr.open - b.tr.open) + 0.7 * Math.abs(a.tr.agree - b.tr.agree) + 0.5 * Math.abs(a.tr.extra - b.tr.extra)) / 2.2;
const partnerOf = (sim, n) => n.spouse != null ? sim.byId[n.spouse] : n.partner != null ? sim.byId[n.partner] : null;

function chooseTopic(sim, a, b) {
  const r = rel(a, b), adult = a.age >= 18 && b.age >= 18, rng = sim.rng;
  const pa = partnerOf(sim, a), pb = partnerOf(sim, b);
  if (adult && r.attr > 42 && r.aff > 30 && r.state !== 'dating' && r.state !== 'married' && !(pa && pa === b)) {
    const free = !pa && !pb, cheat = (pa || pb) && a.tr.impulse > 0.68 && rng.chance(0.1);
    if ((free && rng.chance(0.45)) || cheat) return 'flirt';
  }
  if (r.aff < 8 && a.tr.neuro > 0.5 && rng.chance(0.2)) return 'argue';
  if (sharable(sim, a, b).length && rng.chance(0.25 + 0.55 * a.tr.extra)) return 'gossip';
  if (a.money < 25 && r.trust > 45 && rng.chance(0.15)) return 'help';
  return 'small';
}

const LINES = {
  small: {
    warm: ['Good to run into you. How are the kids, the job, the knees?', 'You know what this town needs? More afternoons like this.', 'I was just thinking about you, funny enough.'],
    dry: ['Another day in Maplewood. The sky is trying its best.', 'Nothing to report. That is the report.', "Don't tell anyone I said this, but I like the quiet."],
    edgy: ['Do you ever feel like the town is watching?', 'I have been up since four. Ask me anything.', 'Everyone has an opinion. I have two.'],
  },
  work: ['Between us, the schedule is a mess this week.', 'Business has been slow. People are saving.', 'I might be up for a raise. Might.'],
  flirt: { yes: ['You have a way of making a Tuesday feel unlicensed.', 'Dinner sometime. Say yes before I lose my nerve.'], no: ['That is... kind. I think we are better as friends.', 'I like you. Not like that, though.'] },
  argue: ['You owe me an apology and you know it.', 'I am not doing this here. Actually, yes I am.'],
  help: ['Could you spot me twenty until Friday? I will be good for it.'],
  gossip: ['Keep this between us, but', 'You did not hear it from me:', 'I should not say this, but'],
};
const OPEN = ['Mind if I sit a minute? How is your day going?', 'Quiet evening, or is it only quiet from where I am standing?', 'I am new enough here to ask: what should I know about Maplewood?'];
const tone = n => n.tr.agree > 0.6 ? 'warm' : n.tr.neuro > 0.6 ? 'edgy' : 'dry';

export function converse(sim, a, b, topic, o = {}) {
  const rng = sim.rng, rab = rel(a, b), rba = rel(b, a), res = { topic, lines: [], eff: {}, learned: [] };
  topic = topic || chooseTopic(sim, a, b); res.topic = topic;
  const c = compat(a, b), mood = (b.mood - 50) / 50;
  rab.last = rba.last = sim.t;
  rab.fam = Math.min(100, rab.fam + 2.2); rba.fam = Math.min(100, rba.fam + 2.2);
  a.needs.social = clamp(a.needs.social + 9); b.needs.social = clamp(b.needs.social + 9); a.needs.fun = clamp(a.needs.fun + 2); b.needs.fun = clamp(b.needs.fun + 2);
  let val = 0.1, text = '';
  const say = (who, t) => res.lines.push({ who, text: t });
  const where = a.in != null ? a.in : null;
  const witnesses = () => sim.npcs.filter(n => n !== a && n !== b && !n.arrested && ((where != null && n.in === where) || (where == null && n.in == null && Math.hypot(n.x - a.x, n.y - a.y) < 4)));
  switch (topic) {
    case 'small': {
      const d = (c * 6 - 2.4) + mood * 1.5 + rng.range(-1, 1);
      rab.aff = clamp(rab.aff + d, -100, 100); rba.aff = clamp(rba.aff + d * 0.9, -100, 100);
      rab.trust = clamp(rab.trust + 0.7); rba.trust = clamp(rba.trust + 0.7);
      res.eff = { aff: d, fam: 2.2 }; val = d > 0 ? 0.25 : -0.1;
      say(a.id, a.isPlayer ? rng.pick(OPEN) : rng.pick(LINES.small[tone(a)])); say(b.id, rng.pick(LINES.small[tone(b)]));
      text = `${first(a.name)} chatted with ${first(b.name)}`; break;
    }
    case 'work': {
      rab.fam += 1; res.eff = { fam: 3 }; say(a.id, rng.pick(LINES.work));
      if (b.job) { const bb = bld(sim, b.job.bid); say(b.id, `Working at ${bname(sim, bb.id)} as ${b.job.role.toLowerCase()}. ${rng.pick(LINES.work)}`); }
      else say(b.id, 'Between jobs, honestly. Ask me again next month.');
      rab.aff = clamp(rab.aff + 1.5 * c); text = `${first(a.name)} talked work with ${first(b.name)}`; break;
    }
    case 'gossip': {
      const list = sharable(sim, a, b); if (!list.length) return converse(sim, a, b, 'small', o);
      const f = list[0].f, give = transmit(sim, a, b, f, { noDistort: o.noDistort });
      say(a.id, `${rng.pick(LINES.gossip)} ${factText(sim, give).replace(/^./, ch => ch.toLowerCase())}.`);
      say(b.id, b.tr.agree > 0.55 ? 'Really? That is a lot to take in.' : 'Is that so. I will think about that.');
      rab.trust = clamp(rab.trust + 1); res.learned.push(give.id); rba.aff = clamp(rba.aff + 1);
      if (give.id !== f.id) res.eff.distorted = true;
      val = 0.05; text = `${first(a.name)} passed a rumour to ${first(b.name)}`;
      // a listener who is close to the subject feels it
      for (const sid of give.subjects) { const rr = b.rel[sid]; if (rr && rr.aff > 45 && give.sev >= 2) remember(sim, b, { kind: 'worry', with: sid, place: where, val: -0.4, sig: 0.5, text: `Heard something troubling about ${nm(sim, sid)}` }); }
      break;
    }
    case 'flirt': {
      const p = clamp((rab.attr * 0.6 + rba.attr * 0.4 + rba.aff * 0.4 + (b.tr.open - 0.5) * 20 + (rng.next() - 0.5) * 30 + (o.charm || 0)) / 100, 0.02, 0.92);
      const ok = rng.chance(p);
      res.eff.success = ok; res.eff.p = p;
      if (ok) {
        say(a.id, rng.pick(LINES.flirt.yes)); say(b.id, 'Yes. I would like that. Quietly, for now.');
        const pa0 = partnerOf(sim, a), pb0 = partnerOf(sim, b);
        rab.aff = clamp(rab.aff + 10); rba.aff = clamp(rba.aff + 10); rab.attr = clamp(rab.attr + 12); rba.attr = clamp(rba.attr + 12);
        if ((pa0 && pa0 !== b) || (pb0 && pb0 !== a)) {           // someone is already taken: a secret, until it is not
          const cheater = pa0 && pa0 !== b ? a : b; cheat(sim, cheater, cheater === a ? b : a, witnesses());
          val = 0.5; text = `${first(a.name)} and ${first(b.name)} were a little too close`;
          if (a.isPlayer || b.isPlayer) log(sim, 'romance', `You and ${first((a.isPlayer ? b : a).name)} share a secret. It may not stay one.`, [a.id, b.id], true);
        } else {
          makeCouple(sim, a, b, 'dating'); val = 0.9;
          const f = newFact(sim, { kind: 'romance', subjects: [a.id, b.id], place: where, sev: 1 });
          for (const w of [a, b]) learn(sim, w, f, 0.97, w.id, { direct: true });
          for (const w of witnesses()) if (rng.chance(0.55)) learn(sim, w, f, 0.78, null, { direct: true });
          text = `${first(a.name)} and ${first(b.name)} started seeing each other`;
          if (a.isPlayer || b.isPlayer) log(sim, 'romance', `You and ${first((a.isPlayer ? b : a).name)} are seeing each other.`, [a.id, b.id], true);
        }
        a.bubble = { k: 'heart', until: sim.t + 40 }; b.bubble = { k: 'heart', until: sim.t + 40 };
      } else {
        say(a.id, rng.pick(LINES.flirt.yes)); say(b.id, rng.pick(LINES.flirt.no));
        rab.aff = clamp(rab.aff - 1.5); rab.attr = clamp(rab.attr - 4); val = -0.35; text = `${first(a.name)} was turned down by ${first(b.name)}`;
      }
      break;
    }
    case 'argue': {
      rab.aff = clamp(rab.aff - 8); rba.aff = clamp(rba.aff - 8); rab.trust = clamp(rab.trust - 4); rba.trust = clamp(rba.trust - 4);
      say(a.id, rng.pick(LINES.argue)); say(b.id, 'Keep your voice down. People are listening.');
      val = -0.6; sim.stats.arguments++; res.eff = { aff: -8 };
      const ws = witnesses(), f = newFact(sim, { kind: 'argument', subjects: [a.id, b.id], place: where, sev: 1 });
      for (const w of [a, b]) learn(sim, w, f, 0.97, w.id, { direct: true });
      for (const w of ws) if (rng.chance(0.7)) learn(sim, w, f, 0.8, null, { direct: true });
      a.bubble = { k: 'angry', until: sim.t + 30 }; b.bubble = { k: 'angry', until: sim.t + 30 };
      text = `${first(a.name)} and ${first(b.name)} argued`; break;
    }
    case 'help': {
      const amt = 20, ok = b.money > 120 && rba.trust + rba.aff * 0.5 > 40;
      say(a.id, LINES.help[0]);
      if (ok) { b.money -= amt; a.money += amt; say(b.id, 'Here. Pay me back when you can.'); rba.trust = clamp(rba.trust + 2); rab.trust = clamp(rab.trust + 6); rab.aff = clamp(rab.aff + 5); val = 0.4; res.eff = { money: amt, success: true };
        remember(sim, a, { kind: 'helped', with: b.id, place: where, val: 0.6, sig: 0.6, text: `${nm(sim, b.id)} lent me money` }); }
      else { say(b.id, 'I wish I could. Not this week.'); rab.aff = clamp(rab.aff - 1); val = -0.1; res.eff = { success: false }; }
      text = `${first(a.name)} asked ${first(b.name)} for help`; break;
    }
    case 'hangout': {
      const d = 5 + c * 6; rab.aff = clamp(rab.aff + d); rba.aff = clamp(rba.aff + d); rab.fam = Math.min(100, rab.fam + 6); rba.fam = Math.min(100, rba.fam + 6);
      a.needs.fun = clamp(a.needs.fun + 20); b.needs.fun = clamp(b.needs.fun + 20); a.needs.social = clamp(a.needs.social + 20); b.needs.social = clamp(b.needs.social + 20);
      res.eff = { aff: d, fam: 6 }; val = 0.7; text = `${first(a.name)} and ${first(b.name)} hung out`;
      say(a.id, 'Come on, a drink, a walk, anything. I am buying.'); say(b.id, 'Fine. But you owe me a good story.'); break;
    }
  }
  remember(sim, a, { kind: topic, with: b.id, place: where, val, sig: Math.abs(val) + 0.1, text });
  remember(sim, b, { kind: topic, with: a.id, place: where, val: val * (topic === 'flirt' && !res.eff.success ? 0.6 : 1), sig: Math.abs(val) + 0.1, text });
  if (!a.bubble || a.bubble.until < sim.t) { a.bubble = { k: 'chat', until: sim.t + 8 }; b.bubble = { k: 'chat', until: sim.t + 8 }; }
  sim.stats.talks++;
  res.text = text;
  if (!a.isPlayer && !b.isPlayer) { const near = nearPlayer(sim, a); if (near) { log(sim, topic, text, [a.id, b.id], true); sim.feed.push({ t: sim.t, text, ids: [a.id, b.id] }); if (sim.feed.length > 8) sim.feed.shift(); } }
  return res;
}
export function nearPlayer(sim, n) {
  const p = sim.player;
  if (n.in != null) return p.in === n.in && roomOf(sim, p) === roomOf(sim, n);
  return p.in == null && Math.hypot(p.x - n.x, p.y - n.y) < 7;
}

// ---------- crime and police ----------
export function theft(sim, culprit, b) {
  const rng = sim.rng, occ = sim.npcs.filter(n => n.in === b.id && n !== culprit && !n.arrested);
  const present = occ.map(n => n.id).concat([culprit.id]);
  const f = newFact(sim, { kind: 'theft', subjects: [culprit.id], place: b.id, sev: 1, present });
  sim.stats.thefts++;
  const seen = [];
  for (const w of occ) {
    const worker = w.job && w.job.bid === b.id && onShift(sim, w), p = worker ? 0.85 : 0.4;
    if (!rng.chance(p)) continue;
    let suspect = culprit.id, rl = rng.range(0.7, 0.92);
    if (rng.chance(0.18) && occ.length > 1) { suspect = rng.pick(occ.filter(o => o !== w)).id; rl = rng.range(0.5, 0.75); }
    learn(sim, w, f, rl, null, { direct: true, suspect }); seen.push(w);
    remember(sim, w, { kind: 'witness', with: suspect, place: b.id, val: -0.4, sig: 0.7, text: `Saw ${nm(sim, suspect)} take something` });
  }
  learn(sim, culprit, f, 0.99, culprit.id, { direct: true });
  const reporter = seen.find(w => w.job && w.job.bid === b.id) || seen.find(w => w.tr.consc > 0.6 && rng.chance(0.5));
  if (reporter) sim.pending.push({ t: sim.t + rng.int(20, 90), kind: 'report', fact: f.id, by: reporter.id });
  if (nearPlayer(sim, culprit) && !culprit.isPlayer) { log(sim, 'theft', `${first(culprit.name)} pocketed something at ${bname(sim, b.id)}.`, [culprit.id], true); }
  return { f, witnesses: seen.length, occupants: occ.length };
}

export function policeTick(sim) {
  const rng = sim.rng;
  // reports become cases
  for (const p of sim.pending.slice()) if (p.t <= sim.t && p.kind === 'report') {
    sim.pending.splice(sim.pending.indexOf(p), 1);
    const f = sim.facts[p.fact]; if (sim.cases.some(c => c.fact === f.id)) continue;
    const c = { id: sim.cases.length, fact: f.id, open: true, ev: {}, interviewed: [], leads: f.present.filter(i => i !== sim.facts[p.fact].subjects[0] || true), opened: sim.t, arrested: null, reporter: p.by };
    sim.cases.push(c);
    log(sim, 'case', `Police opened a case: ${factText(sim, f)}.`, f.subjects, false);
    const rep = sim.byId[p.by]; if (rep) { for (const o of sim.npcs) if (o.job && sim.world.bldgs[o.job.bid].kind === 'police') learn(sim, o, f, 0.9, p.by, { direct: false }); }
  }
  const officers = sim.npcs.filter(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && !o.arrested && onShift(sim, o));
  for (const c of sim.cases) {
    if (!c.open) continue;
    if (sim.t - c.opened > (c.murder ? 10 : 3) * 1440) { c.open = false; log(sim, 'case', c.murder ? 'A murder case has gone cold.' : `The ${bname(sim, sim.facts[c.fact].place)} case went cold.`, [], false); continue; }
    const next = c.leads.find(i => !c.interviewed.includes(i) && !(c.pendingInt === i));
    if (next == null) continue;
    const off = officers.find(o => o.act !== 'interview' && o.st !== 'moving' && (!o.plan.length || o.pi >= o.plan.length));
    if (!off) continue;
    c.pendingInt = next; off.plan = [{ k: 'visit', tid: next, cid: c.id, mins: 10, act: 'interview' }]; off.pi = 0; off.st = 'idle'; off.startNow = true;
  }
}
export function interview(sim, off, t, c) {
  c.pendingInt = null;
  const f = sim.facts[c.fact];
  if (c.interviewed.includes(t.id)) return;
  c.interviewed.push(t.id);
  const k = t.know[f.id];
  sim.stats.interviews = (sim.stats.interviews || 0) + 1;
  const culprit = f.killer ?? f.subjects[0], what = f.kind === 'murder' ? 'the murder' : f.kind === 'fire' ? 'the fire' : f.kind === 'assault' ? 'the assault' : `the ${bname(sim, f.place)} theft`;
  if (t.id === culprit) { /* the culprit says nothing useful */ }
  else if (k) {
    let w = k.rel * 0.9 * (k.direct ? 1 : 0.5);
    if (k.suspect != null) {
      const prior = sim.facts.filter(x => x.kind === 'theft' && x.id !== f.id && x.subjects[0] === k.suspect && !x.distorted).length;
      c.ev[k.suspect] = (c.ev[k.suspect] || 0) + w + (c.ev[k.suspect] ? 0 : Math.min(0.5, prior * 0.25) * (w > 0.3 ? 1 : 0));
    }
    off.bubble = t.bubble = { k: 'ask', until: sim.t + 10 };
  }
  if (t.isPlayer) sim.alerts.push({ kind: 'interview', text: `${copWord(sim)} ${off.name.split(' ')[1]} stops you and asks what you saw at ${bname(sim, f.place)}${t.id === culprit ? '. You keep your answers short.' : '.'}` });
  if (nearPlayer(sim, t)) log(sim, 'interview', `${copWord(sim)} ${off.name.split(' ')[1]} questioned ${first(t.name)} about ${what}.`, [off.id, t.id], true);
  let top = null; for (const id in c.ev) if (!top || c.ev[id] > c.ev[top]) top = id;
  if (top != null && c.ev[top] >= 0.85 && c.open) arrest(sim, off, sim.byId[top], c);
}
export function arrest(sim, off, s, c) {
  c.open = false; c.arrested = s.id; sim.stats.arrests++;
  const f = sim.facts[c.fact], murder = f.kind === 'murder', guilty = (f.killer ?? f.subjects[0]) === s.id, what = murder ? 'the murder' : f.kind === 'fire' ? 'the fire' : f.kind === 'assault' ? 'the assault' : `the ${bname(sim, f.place)} theft`, charge = murder ? 'murder' : f.kind === 'fire' ? 'arson' : f.kind === 'assault' ? 'assault' : 'theft';
  if (guilty && !s.isPlayer && !c.chased && sim.rng.chance(clamp(0.08 + ((s.fit ?? 50) - (off.fit ?? 50)) / 220 + (s.gang || s.crew || s.mob ? 0.1 : 0), 0, 0.5))) {
    c.chased = true; c.ev[s.id] = 0.6; c.open = true; c.arrested = null; sim.stats.arrests--;
    log(sim, 'chase', `${first(s.name)} bolts when ${copWord(sim)} ${off.name.split(' ').slice(1).join(' ')} turns up, and gets away over a wall.`, [s.id, off.id], nearPlayer(sim, s)); return;
  }
  if (guilty && !s.isPlayer && c.chased) log(sim, 'chase', `${copWord(sim)} ${off.name.split(' ').slice(1).join(' ')} finally runs ${first(s.name)} down.`, [s.id, off.id], nearPlayer(sim, s));
  s.arrested = sim.t + 180; s.in = sim.world.bldgs.find(b => b.kind === 'police').id; s.path = []; s.st = 'doing'; s.act = 'held'; s.plan = []; s.pi = 0; s.until = s.arrested;
  s.money = Math.max(0, s.money - 40); s.needs.fun = clamp(s.needs.fun - 25);
  remember(sim, s, { kind: 'arrested', with: off.id, place: s.in, val: -0.9, sig: 1, text: guilty ? (murder ? 'Arrested over the murder' : 'Arrested over the theft') : 'Arrested for something I did not do' });
  const af = newFact(sim, { kind: 'arrest', subjects: [s.id], place: f.place, sev: 2, public: true, truth: guilty });
  for (const o of sim.npcs) if (o.job && sim.world.bldgs[o.job.bid].kind === 'police') learn(sim, o, af, 0.95, null, { direct: true });
  learn(sim, s, af, 0.99, s.id, { direct: true });
  log(sim, 'arrest', `${s.name} was taken in over ${what}${guilty ? '' : ' (they did not do it)'}.`, [s.id], s.isPlayer || nearPlayer(sim, s));
  if (s.isPlayer) sim.alerts.push({ kind: 'arrest', text: `${copWord(sim)} ${off.name} has taken you in for questioning over ${what}. A witness named you. Fine: $40. You can switch to someone else in the family from the Property tab while you wait.` });
  s.wrongful = !guilty;
  const wit = sim.npcs.filter(o => o !== s && o.know[f.id] && o.know[f.id].direct && o.know[f.id].suspect === s.id && o.alive !== false).map(o => o.id);
  const hc = fileCase(sim, { kind: 'criminal', title: `State v. ${s.name.split(' ').slice(1).join(' ') || s.name}${charge !== 'theft' ? ' (' + charge + ')' : ''}`, charge, def: s.id, ev: c.ev[s.id] || 0.85, truth: guilty, place: f.place, witnesses: wit, officer: off.id });
  if (s.isPlayer) sim.alerts.push({ kind: 'arrest', text: `Your hearing is set for ${whenText(hc.t)} at the courthouse. Plead or fight it from the City tab.` });
}
export function release(sim, s) {
  s.arrested = 0; s.sentence = null; s.in = null; const pd = sim.world.bldgs.find(b => b.kind === 'police'); s.x = s.px = pd.front.x; s.y = s.py = pd.front.y; s.st = 'idle'; s.act = 'idle';
  if (s.wrongful) { const f = newFact(sim, { kind: 'cleared', subjects: [s.id], place: null, sev: 1, public: true }); learn(sim, s, f, 1, null, { direct: true }); s.wrongful = false; log(sim, 'cleared', `${s.name} was released on bail to await a hearing.`, [s.id], nearPlayer(sim, s)); }
}

// ---------- the Ledger ----------
export function dailyNews(sim) {
  const items = sim.facts.filter(f => f.public && !f.published);
  if (!items.length) return;
  const rng = sim.rng; for (const f of items) f.published = true;
  sim.news.push({ day: Math.floor(sim.t / 1440), items: items.map(f => f.id) });
  for (const n of sim.npcs) {
    if (n.age < 14 || n.arrested) continue;
    if (!rng.chance(0.3 + 0.4 * n.tr.consc)) continue;
    for (const f of items) learn(sim, n, f, 0.92, null, { direct: false });
  }
  const heads = items.map(f => factText(sim, f));
  log(sim, 'news', `Morning edition of the Ledger: ${heads.join('; ')}.`, [], true);
}
