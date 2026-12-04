import { DAY, dayOf, dowOf, hourOf, clamp, log, remember, first } from './state.js';

// Mods are small scripts in a Lisp-style language. It is deliberately NOT general JavaScript or Lua: a mod can read a fixed
// list of facts about the town and call a fixed list of actions, with a step budget, so a shared mod can never touch the
// page, the network or the save, and can never hang the game. Mods run inside the simulation with sim.rng, so a save that
// records the mod text replays exactly.
class Sym { constructor(n) { this.n = n; } }
class ModError extends Error {}
const MAX_STEPS = 3000, MAX_NEWS = 4, MAX_SRC = 6000;

function tokenizeMod(src) {
  const out = []; let i = 0, line = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; } else if (/\s/.test(c)) i++;
    else if (c === ';') { while (i < src.length && src[i] !== '\n') i++; }
    else if (c === '(' || c === ')') { out.push({ t: c, line }); i++; }
    else if (c === '"') { let j = i + 1, s = ''; while (j < src.length && src[j] !== '"') { if (src[j] === '\\' && j + 1 < src.length) { j++; s += src[j] === 'n' ? '\n' : src[j]; } else s += src[j]; if (src[j] === '\n') line++; j++; } if (j >= src.length) throw new ModError(`line ${line}: a string is not closed`); out.push({ t: 's', v: s.slice(0, 240), line }); i = j + 1; }
    else { let j = i; while (j < src.length && !/[\s()";]/.test(src[j])) j++; const w = src.slice(i, j); out.push(/^-?\d+(\.\d+)?$/.test(w) ? { t: 'n', v: +w, line } : { t: 'y', v: w, line }); i = j; }
  }
  return out;
}
function readForms(tokens) {
  let p = 0;
  const read = () => {
    const k = tokens[p++]; if (!k) throw new ModError('the script ends too early (a bracket is not closed)');
    if (k.t === '(') { const a = []; a.line = k.line; while (tokens[p] && tokens[p].t !== ')') a.push(read()); if (!tokens[p]) throw new ModError(`line ${k.line}: a bracket is not closed`); p++; return a; }
    if (k.t === ')') throw new ModError(`line ${k.line}: an extra closing bracket`);
    return k.t === 's' ? k.v : k.t === 'n' ? k.v : new Sym(k.v);
  };
  const forms = []; while (p < tokens.length) forms.push(read()); return forms;
}

export const MOD_EVENTS = ['daily', 'hourly', 'birth', 'death', 'wedding', 'breakup'];
export function compileMod(src) {
  if (typeof src !== 'string' || !src.trim()) throw new ModError('the mod is empty');
  if (src.length > MAX_SRC) throw new ModError(`the mod is too long (${MAX_SRC} characters at most)`);
  const forms = readForms(tokenizeMod(src));
  if (forms.length !== 1 || !Array.isArray(forms[0]) || !(forms[0][0] instanceof Sym) || forms[0][0].n !== 'mod' || typeof forms[0][1] !== 'string') throw new ModError('a mod is one form: (mod "Name" (on daily ...) ...)');
  const m = { name: forms[0][1].slice(0, 40), on: {} };
  for (const f of forms[0].slice(2)) {
    if (!Array.isArray(f) || !(f[0] instanceof Sym) || f[0].n !== 'on' || !(f[1] instanceof Sym)) throw new ModError(`line ${f.line || '?'}: inside a mod, use (on daily|hourly|birth|death|wedding|breakup ...)`);
    if (!MOD_EVENTS.includes(f[1].n)) throw new ModError(`line ${f.line}: unknown event "${f[1].n}"`);
    (m.on[f[1].n] = m.on[f[1].n] || []).push(...f.slice(2));
  }
  checkNames(forms[0]); return m;
}
function checkNames(x) {                                        // unknown function names fail when the mod is added, not at 3 AM
  if (!Array.isArray(x) || !x.length) return;
  const h = x[0];
  if (h instanceof Sym && !['mod', 'on'].includes(h.n) && !SPECIAL[h.n] && !FN[h.n]) throw new ModError(`line ${x.line || '?'}: unknown function "${h.n}"`);
  for (const a of x.slice(h instanceof Sym ? 1 : 0)) checkNames(a);
}

const SPECIAL = {
  if: (x, e, c) => (truthy(ev(x[1], e, c)) ? ev(x[2], e, c) : x.length > 3 ? ev(x[3], e, c) : null),
  when: (x, e, c) => { if (truthy(ev(x[1], e, c))) { let r = null; for (const f of x.slice(2)) r = ev(f, e, c); return r; } return null; },
  and: (x, e, c) => { let r = true; for (const f of x.slice(1)) { r = ev(f, e, c); if (!truthy(r)) return false; } return r; },
  or: (x, e, c) => { for (const f of x.slice(1)) { const r = ev(f, e, c); if (truthy(r)) return r; } return false; },
  do: (x, e, c) => { let r = null; for (const f of x.slice(1)) r = ev(f, e, c); return r; },
  let: (x, e, c) => { if (!(x[1] instanceof Sym)) throw new ModError('(let name value)'); e.vars.set(x[1].n, ev(x[2], e, c)); return null; },
  each: (x, e, c) => { const l = ev(x[2], e, c); if (!Array.isArray(l)) throw new ModError('each needs a list'); const s = { vars: new Map(), up: e }; for (const it of l.slice(0, 200)) { s.vars.set(x[1].n, it); for (const f of x.slice(3)) ev(f, s, c); } return null; },
  where: (x, e, c) => { const l = ev(x[2], e, c); if (!Array.isArray(l)) throw new ModError('where needs a list'); const s = { vars: new Map(), up: e }, out = []; for (const it of l) { s.vars.set(x[1].n, it); if (truthy(ev(x[3], s, c))) out.push(it); } return out; },
};
const truthy = v => v !== false && v !== null && v !== undefined && v !== 0;
const num = (v, w) => { if (typeof v !== 'number' || Number.isNaN(v)) throw new ModError(`${w} needs a number`); return v; };
const person = (v, w) => { if (!v || typeof v !== 'object' || v.age === undefined) throw new ModError(`${w} needs a person`); return v; };
const txt = v => (typeof v === 'number' ? String(Math.round(v * 100) / 100) : v && v.name ? v.name : String(v ?? '')).slice(0, 120);
const FN = {
  '+': (c, ...a) => a.reduce((s, v) => s + num(v, '+'), 0), '-': (c, a, ...b) => (b.length ? b.reduce((s, v) => s - num(v, '-'), num(a, '-')) : -num(a, '-')),
  '*': (c, ...a) => a.reduce((s, v) => s * num(v, '*'), 1), '/': (c, a, b) => (num(b, '/') === 0 ? 0 : num(a, '/') / b), '%': (c, a, b) => (num(b, '%') === 0 ? 0 : num(a, '%') % b),
  '=': (c, a, b) => a === b, '!=': (c, a, b) => a !== b, '<': (c, a, b) => num(a, '<') < num(b, '<'), '>': (c, a, b) => num(a, '>') > num(b, '>'), '<=': (c, a, b) => num(a, '<=') <= num(b, '<='), '>=': (c, a, b) => num(a, '>=') >= num(b, '>='),
  not: (c, a) => !truthy(a), min: (c, ...a) => Math.min(...a.map(v => num(v, 'min'))), max: (c, ...a) => Math.max(...a.map(v => num(v, 'max'))), abs: (c, a) => Math.abs(num(a, 'abs')), round: (c, a) => Math.round(num(a, 'round')), floor: (c, a) => Math.floor(num(a, 'floor')),
  str: (c, ...a) => a.map(txt).join('').slice(0, 240),
  format: (c, f, ...a) => String(f).replace(/\{(\d)\}/g, (m, i) => txt(a[+i])).slice(0, 240),
  count: (c, l) => (Array.isArray(l) ? l.length : 0), nth: (c, l, i) => (Array.isArray(l) ? l[num(i, 'nth')] ?? null : null),
  day: c => dayOf(c.sim.t), hour: c => Math.floor(hourOf(c.sim.t)), weekday: c => dowOf(c.sim.t), month: c => new Date(Date.UTC(2026, 9, 13 + dayOf(c.sim.t))).getUTCMonth() + 1,
  population: c => c.sim.npcs.length, 'town-mood': c => Math.round(c.sim.npcs.reduce((s, n) => s + n.mood, 0) / Math.max(1, c.sim.npcs.length)),
  chance: (c, p) => c.sim.rng.chance(clamp(num(p, 'chance'), 0, 1)), random: (c, n) => c.sim.rng.int(0, Math.max(0, Math.floor(num(n, 'random')) - 1)),
  people: c => c.sim.npcs.slice(), player: c => c.sim.player, 'random-person': c => c.sim.npcs[c.sim.rng.int(0, c.sim.npcs.length - 1)],
  name: (c, p) => person(p, 'name').name, 'first-name': (c, p) => first(person(p, 'first-name').name), age: (c, p) => person(p, 'age').age, mood: (c, p) => Math.round(person(p, 'mood').mood), money: (c, p) => Math.round(person(p, 'money').money),
  stage: (c, p) => person(p, 'stage').stage, job: (c, p) => (person(p, 'job').job ? p.job.role : ''), 'is-player': (c, p) => !!person(p, 'is-player').isPlayer,
  'add-money': (c, p, n) => { person(p, 'add-money').money += clamp(num(n, 'add-money'), -500, 500); return null; },
  'add-mood': (c, p, n) => { const d = clamp(num(n, 'add-mood'), -30, 30); remember(c.sim, person(p, 'add-mood'), { text: `(${c.mod}) ${d > 0 ? 'a lift' : 'a blow'}`, val: d / 8, sig: 4 }); return null; },
  'add-need': (c, p, k, n) => { const N = person(p, 'add-need').needs; if (!(k in N)) throw new ModError(`unknown need "${k}"`); N[k] = clamp(N[k] + clamp(num(n, 'add-need'), -40, 40)); return null; },
  news: (c, t) => { if (c.news++ >= MAX_NEWS) return null; log(c.sim, 'mod', txt(t), [], true); return null; },
  log: (c, t) => { log(c.sim, 'mod', txt(t), [], false); return null; },
  alert: (c, t, b) => { c.sim.alerts.push({ kind: 'mod', title: txt(t).slice(0, 40), text: txt(b) }); return null; },
};
const lookup = (e, n) => { for (let s = e; s; s = s.up) if (s.vars.has(n)) return s.vars.get(n); throw new ModError(`unknown name "${n}"`); };
function ev(x, e, c) {
  if (++c.steps > MAX_STEPS) throw new ModError('step budget used up (a loop or a very long script)');
  if (typeof x === 'number' || typeof x === 'string') return x;
  if (x instanceof Sym) { if (x.n === 'true') return true; if (x.n === 'false') return false; if (x.n === 'nil') return null; return lookup(e, x.n); }
  if (!Array.isArray(x) || !x.length) return null;
  const h = x[0]; if (!(h instanceof Sym)) throw new ModError('a form must start with a name');
  if (SPECIAL[h.n]) return SPECIAL[h.n](x, e, c);
  const f = FN[h.n]; if (!f) throw new ModError(`unknown function "${h.n}"`);
  return f(c, ...x.slice(1).map(a => ev(a, e, c)));
}

// ---- running ----
export function loadMods(sim, list) {
  sim.mods = []; sim.modLog = [];
  for (const m of list || []) { try { const c = compileMod(m.src); c.faults = 0; sim.mods.push(c); } catch (err) { sim.modLog.push({ t: sim.t, mod: m.name || '?', text: 'Not loaded: ' + err.message }); } }
}
export function runMods(sim, event, vars = {}) {
  if (!sim.mods || !sim.mods.length) return;
  for (const m of sim.mods) {
    const body = m.on[event]; if (!body || m.faults >= 3) continue;
    const ctx = { sim, steps: 0, news: 0, mod: m.name }, env = { vars: new Map(Object.entries(vars)), up: null };
    try { for (const f of body) ev(f, env, ctx); }
    catch (err) { if (!(err instanceof ModError)) throw err; m.faults++; sim.modLog.push({ t: sim.t, mod: m.name, text: err.message + (m.faults >= 3 ? ' (switched off after 3 errors)' : '') }); if (sim.modLog.length > 40) sim.modLog.shift(); }
  }
}

export const MOD_EXAMPLES = [
  { name: 'Lantern Night', src: `(mod "Lantern Night"\n  ; every Friday at 6 PM the town hangs lanterns\n  (on hourly\n    (when (and (= (weekday) 5) (= (hour) 18))\n      (news "Lanterns go up along the streets tonight.")\n      (each p (people) (add-mood p 6)))))` },
  { name: 'Landlord\'s Gift', src: `(mod "Landlord's Gift"\n  (on daily\n    (when (and (< (money (player)) 60) (chance 0.15))\n      (add-money (player) 40)\n      (news "An envelope with $40 arrives. No name on it."))))` },
  { name: 'Baby Gifts', src: `(mod "Baby Gifts"\n  (on birth\n    (add-money child 25)\n    (news (format "The town leaves a basket for {0}." child))))` },
  { name: 'Remembering', src: `(mod "Remembering"\n  (on death\n    (news (format "The town gathers to remember {0}, aged {1}." person (age person)))\n    (each p (people) (when (< (mood p) 70) (add-mood p 3)))))` },
  { name: 'Bad Monday', src: `(mod "Bad Monday"\n  (on daily\n    (when (and (= (weekday) 1) (< (town-mood) 70))\n      (news "Monday again. The town drags itself to work.")\n      (each p (where p (people) (> (age p) 17)) (add-need p "energy" -8)))))` },
];
