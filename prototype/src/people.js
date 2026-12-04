import * as D from './data.js';
import { randomLook, defaultLook } from './looks.js';
import { rel, hourOf } from './state.js';

let NEXT = 0;
function trait(rng) { return rng.trait(); }
export function makeNpc(sim, o) {
  const rng = sim.rng, f = o.sex === 'f';
  const n = {
    id: NEXT++, name: o.name, sex: o.sex, age: o.age, isPlayer: !!o.player,
    stage: o.age < 13 ? 'child' : o.age < 18 ? 'teen' : o.age < 30 ? 'young adult' : o.age < 50 ? 'adult' : o.age < 65 ? 'middle-aged' : 'senior',
    tr: { extra: trait(rng), agree: trait(rng), consc: trait(rng), open: trait(rng), neuro: trait(rng), ambition: trait(rng), impulse: trait(rng), empathy: trait(rng) },
    look: { ...randomLook(rng, o.sex, o.age), f, ...(o.hair ? { hair: o.hair } : {}), ...(o.hairCol ? { hairCol: o.hairCol } : {}), ...(o.jacket ? { jacket: o.jacket } : {}) },
    home: null, hh: null, job: null, role: o.role || null, money: o.money ?? rng.int(40, 600),
    needs: { hunger: rng.range(45, 90), energy: rng.range(45, 90), social: rng.range(35, 85), fun: rng.range(35, 85), hygiene: rng.range(50, 95) },
    mood: 60, x: 0, y: 0, px: 0, py: 0, in: null, ix: 4, iy: 3, pix: 4, piy: 3,
    path: [], st: 'idle', act: 'idle', until: 0, plan: [], pi: 0, label: '', arrested: 0,
    rel: {}, mem: [], know: {}, goals: [], spouse: null, bubble: null, favs: {}, told: {},
  };
  if (n.tr.extra < 0.15) n.tr.extra += 0.1;
  if (n.age < 18) { n.money = rng.int(0, 25); }
  return n;
}
export function resetIds() { NEXT = 0; }
export const getNextId = () => NEXT;
export const setNextId = n => { NEXT = n; };

const CAST = [
  { name: 'Theo Marsh', sex: 'm', age: 34, home: 'apts', role: ['books', 'Clerk'], hair: 'curls', hairCol: '#4a2c1a', jacket: '#8a6b3a', unit: 'B' },
  { name: 'Rosa Delgado', sex: 'f', age: 52, home: 'house', role: ['diner', 'Owner'], hair: 'bun', hairCol: '#2a1a21', jacket: '#bb4d24' },
  { name: 'Hank Okafor', sex: 'm', age: 55, home: 'house', role: ['police', 'Chief'], hair: 'bald', hairCol: '#2a1a21', jacket: '#2f4a5a' },
  { name: 'Priya Nair', sex: 'f', age: 41, home: 'house', role: ['clinic', 'Doctor'], hair: 'long', hairCol: '#2a1a21', jacket: '#3d6b64' },
  { name: 'Constance Whitlock', sex: 'f', age: 58, home: 'house', role: ['hall', 'Mayor'], hair: 'bob', hairCol: '#d8d0c0', jacket: '#8a3b4e' },
  { name: 'Walt Brennan', sex: 'm', age: 61, home: 'house', role: ['ledger', 'Editor'], hair: 'short', hairCol: '#d8d0c0', jacket: '#574d4b' },
  { name: 'Dani Kowalski', sex: 'f', age: 38, home: 'house', role: ['books', 'Owner'], hair: 'pony', hairCol: '#a1362b', jacket: '#4e3041' },
  { name: 'Marcus Bell', sex: 'm', age: 36, home: 'house', role: ['bar', 'Owner'], hair: 'short', hairCol: '#2a1a21', jacket: '#5b6378' },
];

export function shiftFor(kind, role, idx) {
  const ownerish = ['Owner', 'Editor', 'Mayor', 'Chief', 'Fire chief', 'Doctor', 'Principal', 'Manager', 'Foreman'].includes(role);
  switch (kind) {
    case 'diner': return ownerish ? [6, 15] : idx % 2 ? [13, 21] : [6, 14];
    case 'bar': return [16, 24];
    case 'police': return role === 'Chief' ? [8, 17] : idx % 2 ? [14, 22] : [6, 14];
    case 'market': return idx % 2 ? [13, 21] : [7, 15];
    case 'mill': return [6, 14];
    case 'fire': return role === 'Fire chief' ? [8, 17] : idx % 2 ? [14, 22] : [6, 14];
    case 'gym': return idx % 2 ? [14, 22] : [6, 14];
    case 'school': return [8, 15];
    case 'ledger': return ownerish ? [8, 17] : [9, 18];
    case 'books': return ownerish ? [9, 17] : [11, 19];
    default: return sim_hours(kind);
  }
}
const HRS = { hall: [8, 17], clinic: [8, 17] };
const sim_hours = k => HRS[k] || [9, 17];

export function genPeople(sim) {
  const rng = sim.rng, world = sim.world, people = [];
  resetIds();
  // homes: houses get street names; apartments get 12 units
  const homes = [];
  let hn = 100;
  for (const b of world.bldgs) {
    if (b.kind === 'house') { b.street = `${rng.pick(['Elm', 'Birch', 'Alder', 'Larch', 'Cedar', 'Rowan', 'Aspen'])} ${hn += rng.int(3, 11)}`; b.name = b.street; homes.push({ b, unit: null }); }
    if (b.kind === 'apts') { for (let fl = 1; fl <= b.floors; fl++) for (const L of ['A', 'B', 'C', 'D']) { const u = { label: `#${fl}${L}`, floor: fl }; b.units.push(u); homes.push({ b, unit: u }); } }
  }
  const take = (pred) => { const i = homes.findIndex(pred); return i < 0 ? null : homes.splice(i, 1)[0]; };
  // player
  const ev = makeNpc(sim, { name: 'Evelyn Carter', sex: 'f', age: 31, player: true, hair: 'bun', hairCol: '#2a1a21', jacket: '#8a6b3a', money: 640 });
  ev.look = { ...ev.look, hair: 'bun', hairCol: '#2a1a21', skin: '#c68a62', eyes: '#6b3a1a', jacket: '#8a6b3a', shirt: '#fcf3df', pants: '#2a1a21', outfit: 'casual', hat: 'none', glasses: 'none', beard: 'none', mouth: 'smile', brows: 'thin', h: 1, wide: 1, f: true };
  ev.tr = { extra: .55, agree: .6, consc: .7, open: .85, neuro: .45, ambition: .75, impulse: .4, empathy: .7 };
  ev.job = null; ev.role = 'Freelance Journalist'; ev.level = 4; ev.cred = 52; ev.xp = 40;
  const h3b = take(h => h.b.name === 'Riverside Apts' && h.unit && h.unit.label === '#3B'); place(ev, h3b, [ev]); people.push(ev);
  sim.player = ev;
  // cast
  for (const c of CAST) {
    const n = makeNpc(sim, c); n.cast = true; n.role = c.role[1];
    const h = c.home === 'apts' ? h3b : (take(x => x.b.kind === 'house') || take(x => x.b.kind === 'apts'));
    place(n, h, c.home === 'apts' ? [ev, n] : [n]); people.push(n);
    if (c.home === 'apts') ev.hh = [ev, n];
    if (h.unit === null && c.home === 'house' && n.name !== 'Dani Kowalski' && n.name !== 'Marcus Bell' && rng.chance(0.75) && n.age < 60) { // a spouse and children
      const sp = makeNpc(sim, { name: `${rng.pick(c.sex === 'm' ? D.FIRST_F : D.FIRST_M)} ${n.name.split(' ')[1]}`, sex: c.sex === 'm' ? 'f' : 'm', age: n.age + rng.int(-4, 4) });
      marry(n, sp); const fam = [n, sp];
      for (let k = rng.int(0, 2); k > 0; k--) fam.push(makeNpc(sim, { name: `${rng.pick(D.FIRST_F.concat(D.FIRST_M))} ${n.name.split(' ')[1]}`, sex: rng.pick(['f', 'm']), age: rng.int(4, 16) }));
      for (const m of fam.slice(1)) { place(m, h, fam); people.push(m); }
      n.hh = fam;
    }
  }
  // fill remaining homes until ~64 people
  const order = rng.shuffle(homes.slice());
  for (const h of order) {
    if (people.length >= sim.world.pop + 8) break;
    const mem = [];
    const lastName = rng.pick(D.LAST);
    const mk = (sex, age) => makeNpc(sim, { name: `${rng.pick(sex === 'f' ? D.FIRST_F : D.FIRST_M)} ${lastName}`, sex, age });
    const roll = rng.next();
    if (h.unit) {
      if (roll < 0.4) mem.push(mk(rng.pick(['f', 'm']), rng.int(22, 64)));
      else if (roll < 0.7) { const a = mk('f', rng.int(24, 58)), b = mk('m', a.age + rng.int(-4, 4)); marry(a, b); mem.push(a, b); }
      else if (roll < 0.9) { mem.push(mk('f', rng.int(21, 32)), mk('m', rng.int(21, 32))); mem[1].name = mem[1].name.split(' ')[0] + ' ' + rng.pick(D.LAST); }
      else { mem.push(mk('f', rng.int(28, 42)), mk(rng.pick(['f', 'm']), rng.int(5, 12))); }
    } else {
      if (roll < 0.55) { const a = mk('f', rng.int(28, 52)), b = mk('m', a.age + rng.int(-5, 5)); marry(a, b); mem.push(a, b); for (let k = rng.int(1, 3); k > 0; k--) mem.push(mk(rng.pick(['f', 'm']), rng.int(3, 17))); }
      else if (roll < 0.7) { const a = mk('f', rng.int(26, 62)), b = mk('m', a.age + rng.int(-3, 6)); marry(a, b); mem.push(a, b); }
      else if (roll < 0.85) { const a = mk('f', rng.int(66, 84)), b = mk('m', a.age + rng.int(-3, 5)); marry(a, b); mem.push(a, b); }
      else { mem.push(mk(rng.pick(['f', 'm']), rng.int(30, 48)), mk(rng.pick(['f', 'm']), rng.int(6, 15))); }
    }
    for (const m of mem) { place(m, h, mem); people.push(m); }
  }
  // keep the town at 50+ even on a thin seed: add children to family houses
  const famHouses = people.filter(x => x.hh && x.hh.length >= 2 && x.home.kind === 'house' && x.age >= 25);
  for (let guard = 0; people.length < sim.world.pop - 4 && guard < 80; guard++) {
    const par = rng.pick(famHouses); if (!par) break;
    const kid = makeNpc(sim, { name: `${rng.pick(D.FIRST_F.concat(D.FIRST_M))} ${par.name.split(' ')[1]}`, sex: rng.pick(['f', 'm']), age: rng.int(3, 16) });
    kid.home = par.home; kid.unit = null; kid.hh = par.hh; par.hh.push(kid); people.push(kid);
  }
  // jobs
  const used = new Set();
  const workplaces = [];
  for (const kind of Object.keys(D.JOBS)) for (const b of world.bldgs.filter(x => x.kind === kind)) workplaces.push([kind, b]);
  for (const [kind, b] of workplaces) {
    D.JOBS[kind].forEach(([role, wage], idx) => {
      let who = people.find(p => p.role === role && p.cast && !p.job && CAST.find(c => c.name === p.name)?.role[0] === kind);
      if (!who) {
        if (!['Owner', 'Mayor', 'Chief', 'Doctor', 'Principal', 'Editor', 'Judge', 'Fire chief', 'Foreman'].includes(role) && rng.chance(0.28)) return;           // left open: a vacancy
        const pool = people.filter(p => !p.job && !p.isPlayer && !p.cast && p.age >= 19 && p.age < 66 && !used.has(p.id));
        if (!pool.length) return;
        who = rng.pick(pool);
        who.role = role;
      }
      who.job = { bid: b.id, slot: idx, role, wage, shift: shiftFor(kind, role, idx) }; used.add(who.id);
    });
  }
  // outfits say what a person does
  const SUIT = ['#3a3f52', '#5a4a6a', '#4a5a6a'], APRON = ['#e0525a', '#3fa59a', '#f6c91c', '#fb9045'];
  for (const p of people) {
    const r = p.role || '', k = p.job ? sim.world.bldgs[p.job.bid].kind : '', L = p.look;
    let o = 'casual';
    if (p.isPlayer) o = L.outfit || 'casual';
    else if (p.age < 13) o = 'kid';
    else if (p.age < 18) o = 'student';
    else if (r === 'Officer' || r === 'Chief') { o = 'uniform'; L.jacket = '#2f4a7a'; }
    else if (r === 'Firefighter' || r === 'Fire chief') { o = 'fire'; L.jacket = '#c8362a'; L.muscle = r === 'Firefighter' ? 1 : 0.6; L.bw = L.wide; L.wide = L.wide + 0.12 * L.muscle; L.sleeve = 'short'; }
    else if (r === 'Doctor') { o = 'coat'; L.jacket = '#f4f1ea'; L.shirt = '#7fc6c0'; }
    else if (r === 'Nurse') { o = 'scrubs'; L.jacket = '#3fa59a'; }
    else if (['diner', 'cafe', 'bakery'].includes(k) && r !== 'Owner' || ['diner', 'cafe', 'bakery'].includes(k)) { o = 'apron'; L.jacket = sim.rng.pick(APRON); L.shirt = '#fff4e0'; }
    else if (k === 'mill') { o = 'overall'; L.jacket = '#f08a24'; L.shirt = '#fff4e0'; }
    else if (['Mayor', 'Editor', 'Principal', 'Manager'].includes(r)) { o = 'suit'; L.jacket = sim.rng.pick(SUIT); }
    else if (p.age >= 66) o = 'senior';
    else if (L.f && sim.rng.chance(0.38)) o = 'dress';
    else if (!L.f && sim.rng.chance(0.3)) o = 'hoodie';
    L.outfit = o;
  }
  for (const p of people) {
    if (p.age >= 66) p.role = 'Retired'; else if (!p.job && !p.isPlayer) p.role = p.age < 6 ? 'Toddler' : p.age < 18 ? 'Student' : 'Between jobs';
  }
  // relationships: family, neighbours, coworkers, acquaintances
  for (const a of people) for (const b of people) {
    if (a === b) continue;
    const same = a.home === b.home && (a.unit === b.unit);
    if (same) { const r = rel(a, b); r.fam = 90; r.aff = rng.int(35, 85); r.trust = rng.int(55, 90); r.state = a.spouse === b.id ? 'married' : (a.age >= 18 && b.age >= 18 && a.home.kind === 'apts' ? 'housemate' : 'family'); }
    else if (a.job && b.job && a.job.bid === b.job.bid) { const r = rel(a, b); r.fam = 40; r.aff = rng.int(-5, 50); r.trust = rng.int(25, 65); r.state = 'coworker'; }
    else if (a.home === b.home) { const r = rel(a, b); r.fam = 22; r.aff = rng.int(-5, 40); r.trust = rng.int(20, 50); r.state = 'neighbour'; }
  }
  for (const a of people) for (let k = 0; k < 7; k++) {
    const b = rng.pick(people); if (a === b || a.rel[b.id]) continue;
    const r = rel(a, b), r2 = rel(b, a); r.fam = r2.fam = rng.int(5, 25); r.aff = r2.aff = rng.int(-10, 45); r.trust = r2.trust = rng.int(15, 50); r.state = r2.state = 'acquaintance';
  }
  // attraction
  for (const a of people) for (const k in a.rel) {
    const b = people.find(p => p.id === +k), r = a.rel[k];
    r.attr = (a.age >= 18 && b.age >= 18 && Math.abs(a.age - b.age) < 12 && a.state !== 'family') ? Math.round(rng.range(10, 85) * (0.6 + 0.4 * b.tr.extra)) : 0;
    if (r.state === 'family' || r.state === 'married') r.attr = r.state === 'married' ? 70 : 0;
  }
  for (const p of people) if (!p.cast && !p.isPlayer && p.age >= 19 && p.age < 66 && rng.chance(0.2)) { p.money = rng.int(2, 20); p.tr.consc = Math.min(p.tr.consc, 0.4); p.tr.impulse = Math.max(p.tr.impulse, 0.55); }
  // favourite spots
  for (const p of people) {
    p.favs = { eat: rng.chance(0.55) ? 'diner' : 'home', drink: 'bar', fun: rng.pick(['books', 'park', 'bar', 'park']), social: rng.pick(['diner', 'park', 'bar']) };
    p.x = p.px = p.home.front.x; p.y = p.py = p.home.front.y;
    p.in = p.home.id; p.st = 'idle';
  }
  sim.npcs = people; sim.byId = Object.fromEntries(people.map(p => [p.id, p]));
  return people;

  function place(n, h, group) { n.home = h.b; n.unit = h.unit ? h.unit.label : null; if (h.unit) h.unit.hh = true; n.hh = group; }
  function marry(a, b) { a.spouse = b.id; b.spouse = a.id; }
}
