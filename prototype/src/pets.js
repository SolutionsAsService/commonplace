import { findPath, walkable } from './world.js';
import { clamp, log, first, nm, bname, hourOf, roomOf } from './state.js';
import { layout } from './interiors.js';
import { newFact, learn } from './social.js';
import { isOpen } from './sim.js';

// Pets are entities with an owner, needs and behaviour: dogs go where their person goes, cats roam near home, rabbits, birds and fish stay in.
export const PET_KINDS = { dog: { label: 'Dog', fee: 90, speed: 0.8 }, cat: { label: 'Cat', fee: 60, speed: 0.6 }, rabbit: { label: 'Rabbit', fee: 35, speed: 0.4 }, bird: { label: 'Bird', fee: 30, speed: 0 }, fish: { label: 'Fish', fee: 15, speed: 0 } };
const NAMES = { dog: ['Biscuit', 'Pepper', 'Mochi', 'Rex', 'Juno', 'Waffles', 'Bruno', 'Pickle', 'Maple', 'Otis'], cat: ['Miso', 'Luna', 'Smudge', 'Pumpkin', 'Soot', 'Clementine', 'Basil', 'Ziggy'], rabbit: ['Clover', 'Nutmeg', 'Thumper', 'Bun'], bird: ['Pip', 'Sunny', 'Kiwi', 'Echo'], fish: ['Bubbles', 'Fin', 'Goldie', 'Wanda'] };
const COATS = { dog: ['#c98a52', '#2a1a21', '#e8d8c0', '#8a5a3c', '#d8b070', '#a8a8b0'], cat: ['#d9702a', '#2a1a21', '#e8e4dc', '#a8a8b0', '#c98a52'], rabbit: ['#e8e4dc', '#a8a8b0', '#c98a52'], bird: ['#f6c91c', '#3fa59a', '#e0525a', '#3a78c8'], fish: ['#fb9045', '#e0525a', '#f6c91c'] };
export function randomPetLook(rng, kind) {
  const coats = COATS[kind];
  return { coat: rng.pick(coats), coat2: rng.pick(coats.concat(['#fcf3df'])), ears: rng.chance(0.5) ? 'floppy' : 'pointy', tail: rng.pick(['curl', 'long', 'short']), size: kind === 'dog' ? rng.range(0.8, 1.3) : kind === 'cat' ? rng.range(0.85, 1.05) : 0.8, pattern: rng.pick(['plain', 'patch', 'tabby']), collar: rng.pick(['#e0525a', '#3a78c8', '#f6c91c', '#3fa59a']) };
}
export function makePet(sim, kind, owner, o = {}) {
  const rng = sim.rng, home = owner ? owner.home : o.home, pet = { id: sim.pets.length, kind, name: o.name || rng.pick(NAMES[kind]), owner: owner ? owner.id : null, home: home ? home.id : null, unit: owner ? owner.unit : null,
    x: 0, y: 0, px: 0, py: 0, in: null, ix: 4.5, iy: 3.5, pix: 4.5, piy: 3.5, st: 'idle', path: [], needs: { food: 85, play: 70, rest: 70 }, hungry: 0, look: o.look || randomPetLook(rng, kind), face: 1, mood: 60, away: false, born: sim.t };
  if (home) { pet.in = home.id; pet.x = pet.px = home.front.x + 0.5; pet.y = pet.py = home.front.y + 0.5; }
  sim.pets.push(pet); return pet;
}
export function genPets(sim) {
  const rng = sim.rng; sim.pets = []; sim.shelter = []; const seen = new Set();
  for (const n of sim.npcs) {
    if (n.isPlayer || n.age < 18) continue; const key = n.home.id + ':' + (n.unit || ''); if (seen.has(key)) continue; seen.add(key);
    const kids = sim.npcs.some(k => k.home === n.home && k.unit === n.unit && k.age < 14), p = (n.home.kind === 'apts' ? 0.22 : 0.4) + (kids ? 0.14 : 0);
    if (!rng.chance(p)) continue;
    const kind = rng.pick(['dog', 'dog', 'dog', 'dog', 'cat', 'cat', 'cat', 'rabbit', 'bird', 'fish']); makePet(sim, kind, n);
  }
  refreshShelter(sim);
}
export function refreshShelter(sim) {
  const rng = sim.rng; sim.shelter = []; for (let i = 0; i < 5; i++) { const kind = rng.pick(['dog', 'dog', 'cat', 'cat', 'rabbit', 'bird']); sim.shelter.push({ kind, name: rng.pick(NAMES[kind]), fee: PET_KINDS[kind].fee, look: randomPetLook(rng, kind) }); }
}
export const adoptionBuilding = sim => sim.world.bldgs.find(b => b.kind === 'shelter') || sim.world.bldgs.find(b => b.kind === 'clinic');

export function petTick(sim) {
  const rng = sim.rng, t = sim.t, h = hourOf(t);
  if (t % 10080 === 0 && t > 0) refreshShelter(sim);
  for (const pet of sim.pets) {
    if (pet.away) continue;
    pet.px = pet.x; pet.py = pet.y; pet.pix = pet.ix; pet.piy = pet.iy;
    const owner = pet.owner != null ? sim.byId[pet.owner] : null, home = pet.home != null ? sim.world.bldgs[pet.home] : null;
    // needs
    const N = pet.needs; N.food = clamp(N.food - 0.035); N.play = clamp(N.play - 0.03); N.rest = clamp(N.rest + (pet.in != null ? 0.02 : -0.02));
    if (owner && !owner.isPlayer && t % 60 === 0 && pet.in === pet.home && (N.food < 60)) N.food = 100;     // NPC owners feed their pets
    if (owner && !owner.isPlayer && t % 90 === 0 && N.play < 50 && pet.in != null) N.play = clamp(N.play + 30);
    pet.mood = clamp((N.food + N.play + N.rest) / 3);
    if (owner && owner.isPlayer) {                                                                              // a neglected pet leaves
      pet.hungry = N.food < 8 ? pet.hungry + 1 : 0;
      if (pet.hungry > 2 * 1440) { pet.away = true; pet.in = null; log(sim, 'pet', `${pet.name} has run away. You forgot to feed them.`, [], true); sim.alerts.push({ kind: 'pet', text: `${pet.name} has run away after days without food. People will talk.` }); const f = newFact(sim, { kind: 'lostpet', subjects: [owner.id], sev: 1, public: true, headline: `${pet.name} the ${pet.kind} was lost after neglect` }); f.pet = pet.id; learn(sim, owner, f, 1, null, { direct: true }); sim.stats.petsLost = (sim.stats.petsLost || 0) + 1; continue; }
    }
    // behaviour by kind
    if (pet.kind === 'dog' && owner && !owner.arrested) {
      if (owner.in !== pet.in && !(owner.in == null && pet.in == null)) {              // follow the owner through a door
        if (owner.in != null) { pet.in = owner.in; const b = sim.world.bldgs[owner.in]; pet.ix = owner.ix + 0.6; pet.iy = owner.iy + 0.4; pet.x = b.front.x + 0.5; pet.y = b.front.y + 0.5; pet.path = []; }
        else { const b = sim.world.bldgs[pet.in]; pet.in = null; pet.x = pet.px = b.front.x + 0.5; pet.y = pet.py = b.front.y + 0.5; pet.path = []; }
      }
      if (pet.in != null) { if (t % 13 === 0) { pet.ix = clamp(owner.ix + rng.range(-1.5, 1.5), 0.5, 8.5); pet.iy = clamp(owner.iy + rng.range(-1.2, 1.2), 0.5, 6.5); } }
      else if (owner.in == null) followOutside(sim, pet, owner);
    } else if (pet.kind === 'cat') {
      if (pet.in === pet.home && home && h > 8 && h < 18 && rng.chance(0.0015)) { pet.in = null; pet.x = pet.px = home.front.x + 0.5; pet.y = pet.py = home.front.y + 0.5; pet.st = 'roam'; pet.until = t + rng.int(40, 140); }
      else if (pet.in == null && home) {
        if (t > pet.until || h > 19) { if (Math.hypot(pet.x - (home.front.x + 0.5), pet.y - (home.front.y + 0.5)) < 1.2) { pet.in = pet.home; pet.st = 'idle'; } else walkTo(sim, pet, home.front.x, home.front.y, 0.6); }
        else if (!pet.path.length && rng.chance(0.1)) { const gx = Math.round(home.front.x + rng.int(-4, 4)), gy = Math.round(home.front.y + rng.int(-3, 3)); if (walkable(sim.world, gx, gy)) walkTo(sim, pet, gx, gy, 0.6); }
        else stepAlong(pet, 0.6);
      }
    } else if (pet.in === pet.home && t % 29 === 0) { const L = layout('home'), s = rng.pick(L.free); pet.ix = s.x; pet.iy = s.y; }
    if (pet.in != null && pet.kind !== 'dog' && t % 31 === 0 && pet.kind !== 'fish') { const L = layout('home'), s = rng.pick(L.free); if (Math.hypot(s.x - pet.ix, s.y - pet.iy) < 3.5) { pet.ix = s.x; pet.iy = s.y; } }
  }
}
function walkTo(sim, pet, gx, gy, sp) { const p = findPath(sim.world, pet.x, pet.y, gx, gy); pet.path = p || []; stepAlong(pet, sp); }
function stepAlong(pet, speed) {
  let budget = speed;
  while (budget > 0 && pet.path.length) { const tx = pet.path[0].x + 0.5, ty = pet.path[0].y + 0.5, dx = tx - pet.x, dy = ty - pet.y, d = Math.hypot(dx, dy); if (d <= budget) { pet.x = tx; pet.y = ty; pet.path.shift(); budget -= d; } else { pet.x += dx / d * budget; pet.y += dy / d * budget; budget = 0; } if (Math.abs(dx) + Math.abs(dy) > 0.01) { pet.fx = dx; pet.fy = dy; } }
}
function followOutside(sim, pet, owner) {
  const d = Math.hypot(owner.x - pet.x, owner.y - pet.y);
  if (d > 2.2) { if (!pet.path.length || sim.t % 5 === 0) { const p = findPath(sim.world, pet.x, pet.y, owner.x, owner.y); pet.path = p ? p.slice(0, Math.max(0, p.length - 1)) : []; } stepAlong(pet, PET_KINDS.dog.speed); }
  else if (d < 1.2 && pet.path.length) pet.path = [];
}

// ---- the player's verbs ----
const near = (sim, pet) => { const p = sim.player; if (pet.in != null || p.in != null) return pet.in === p.in; return Math.hypot(pet.x - p.x, pet.y - p.y) < 3.4; };
export const petsOf = (sim, n) => sim.pets.filter(p => p.owner === n.id && !p.away);
export function petAction(sim, what, id, extra) {
  const p = sim.player;
  if (what === 'starter') { const k = PET_KINDS[id] ? id : 'dog', pet = makePet(sim, k, p, { name: extra && String(extra).trim() ? String(extra).trim().slice(0, 16) : undefined }); return { ok: true, text: `${pet.name} the ${k} is yours.` }; }
  if (what === 'adopt') {
    const sh = adoptionBuilding(sim), here = p.in != null ? sim.world.bldgs[p.in] : null, a = sim.shelter[id];
    if (!a || !sh || here !== sh) return { ok: false, text: `Go to ${sh ? sh.name || sh.title : 'the shelter'} to adopt.` };
    if (p.money < a.fee) return { ok: false, text: `The adoption fee is $${a.fee}.` };
    if (petsOf(sim, p).length >= 3) return { ok: false, text: 'Three pets is plenty for one flat.' };
    p.money -= a.fee; sim.shelter.splice(id, 1); const pet = makePet(sim, a.kind, p, { name: a.name, look: a.look }); pet.in = p.in; pet.ix = p.ix; pet.iy = p.iy;
    log(sim, 'pet', `You adopt ${pet.name}, a ${a.kind}. $${a.fee}.`, [], true); return { ok: true, text: `${pet.name} comes home with you.` };
  }
  const pet = sim.pets[id]; if (!pet || pet.away) return { ok: false, text: 'That pet is gone.' };
  if (what === 'rename') { pet.name = String(extra || pet.name).slice(0, 16); return { ok: true, text: 'Renamed.' }; }
  if (what === 'vet') { const b = p.in != null ? sim.world.bldgs[p.in] : null; if (!b || b.kind !== 'clinic') return { ok: false, text: 'The vet visit is at the clinic.' }; if (p.money < 40) return { ok: false, text: 'A check-up costs $40.' }; if (!near(sim, pet)) return { ok: false, text: `${pet.name} needs to be with you.` }; p.money -= 40; pet.needs = { food: 100, play: 90, rest: 100 }; pet.hungry = 0; return { ok: true, text: `${pet.name} gets a clean bill of health.` }; }
  if (!near(sim, pet)) return { ok: false, text: `${pet.name} is not here.` };
  if (what === 'feed') { if (p.money < 3) return { ok: false, text: 'Food costs $3.' }; p.money -= 3; pet.needs.food = 100; pet.hungry = 0; pet.bubble = { k: 'heart', until: sim.t + 20 }; return { ok: true, text: `${pet.name} wolfs it down.` }; }
  if (what === 'pet') { pet.needs.play = clamp(pet.needs.play + 10); p.needs.fun = clamp(p.needs.fun + 6); p.needs.social = clamp(p.needs.social + 4); pet.bubble = { k: 'heart', until: sim.t + 20 }; return { ok: true, text: `${pet.name} leans into your hand.` }; }
  if (what === 'play') { pet.needs.play = 100; p.needs.fun = clamp(p.needs.fun + 20); p.needs.energy = clamp(p.needs.energy - 4); p.act = 'relax'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 20; pet.bubble = { k: 'heart', until: sim.t + 30 }; return { ok: true, text: `You play with ${pet.name} for a while.` }; }
  return { ok: false, text: '' };
}
