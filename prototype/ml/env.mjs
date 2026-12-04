// Macro-action environment over the real Commonplace sim, for machine learning. One step = one chosen action, played out in the game
// (walk there, do it, wait for it to finish), so the agent plays the same rules a person does: no shortcuts into the state.
import { createSim, tick } from '../src/sim.js';
import { enterBuilding, exitBuilding, doHere, jobAction, act } from '../src/player.js';
import { canStartShift, vacancies, odds, slotsOf, KEY } from '../src/career.js';
import { bizAction, bizPrice, ownedBy, dailyProfit, creditLimit, investCost, staffOf, OWNABLE, PRICE_STEPS } from '../src/business.js';
import { hourOf, dowOf, DAY, dayOf } from '../src/state.js';

export const ACTIONS = ['wait', 'sleep', 'eat', 'shower', 'work', 'apply', 'study_home', 'study_school', 'gig', 'socialise', 'buy_shop', 'price_up', 'price_down', 'hire', 'improve', 'borrow', 'repay', 'sell_shop', 'relax'];
export const OBS_PLAYER = 36, OBS_WORLD = 14, OBS_DIM = OBS_PLAYER + OBS_WORLD;
const SKILLS = ['writing', 'social', 'tech', 'service', 'trades', 'management'];
const sgn = x => Math.sign(x) * Math.log1p(Math.abs(x) / 100) / 4;

export class MacroEnv {
  constructor(o = {}) { this.size = o.size || 'small'; this.days = o.days || 30; this.theme = o.theme || 'river'; this.money = o.money ?? 250; }
  reset(seed) {
    this.sim = createSim(seed, { size: this.size, theme: this.theme, warm: 60 }); this.t0 = this.sim.t; this.steps = 0; this.nw0 = this.worth();
    this.sim.player.money = this.money; this.nw0 = this.worth(); this.last = this.nw0; return this.out(0, false);
  }
  worth() {
    const s = this.sim, p = s.player; let w = p.money - (p.debt || 0);
    for (const id of ownedBy(s, p)) w += 1.0 * bizPrice(s, s.world.bldgs[id]);
    return w;
  }
  wellbeing() { const n = this.sim.player.needs; return (n.energy + n.hunger + n.hygiene + n.social + n.fun) / 5; }
  adv(min) { const s = this.sim; for (let i = 0; i < min; i++) { tick(s); if (s.player.dead) break; } s.alerts.length = 0; return min; }
  goto(bid, cap = 300) { const s = this.sim, p = s.player; if (p.in === bid) return 0; enterBuilding(s, bid); let m = 0; while (p.in !== bid && m < cap) { tick(s); m++; } s.alerts.length = 0; return m; }
  until(cond, cap) { let m = 0; while (!cond() && m < cap) { tick(this.sim); m++; } this.sim.alerts.length = 0; return m; }
  best(kind) { const s = this.sim, p = s.player; return s.world.bldgs.filter(b => b.kind === kind); }
  mask() {
    const s = this.sim, p = s.player, N = p.needs, own = ownedBy(s, p), m = new Array(ACTIONS.length).fill(0), h = hourOf(s.t);
    const vac = vacancies(s), buyable = this.buyable();
    m[0] = 1; m[1] = N.energy < 88 ? 1 : 0; m[2] = N.hunger < 85 ? 1 : 0; m[3] = N.hygiene < 85 ? 1 : 0;
    m[4] = p.job && p.job.doneDay !== dayOf(s.t) && N.energy > 25 ? 1 : 0; m[5] = !p.job && !p.apps.length && vac.length ? 1 : 0;
    m[6] = N.energy > 25 ? 1 : 0; m[7] = N.energy > 25 && p.money >= 30 ? 1 : 0; m[8] = N.energy >= 30 && (p.gigDay !== dayOf(s.t) || (p.gigsToday || 0) < 3) ? 1 : 0; m[9] = N.social < 90 ? 1 : 0;
    m[10] = buyable ? 1 : 0; m[11] = own.some(id => (s.biz[id].priceMul || 1) < 2) ? 1 : 0; m[12] = own.some(id => (s.biz[id].priceMul || 1) > 0.6) ? 1 : 0;
    const pool = s.npcs.some(n => !n.isPlayer && !n.job && n.role === 'Between jobs' && n.age >= 19 && n.age < 66); m[13] = pool && own.some(id => slotsOf(s).some(sl => sl.bid === id && sl.holder == null && !KEY.has(sl.role))) ? 1 : 0;
    m[14] = own.some(id => (s.biz[id].level || 1) < 3 && p.money >= investCost(s, s.world.bldgs[id])) ? 1 : 0;
    m[15] = (p.debt || 0) + 500 <= creditLimit(s, p) ? 1 : 0; m[16] = (p.debt || 0) > 0 && p.money >= 100 ? 1 : 0; m[17] = own.length ? 1 : 0; m[18] = N.fun < 88 ? 1 : 0;
    return m;
  }
  buyable() {
    const s = this.sim, p = s.player; if (ownedBy(s, p).length >= 3) return null; let best = null;
    for (const b of s.world.bldgs) { if (!(b.kind in OWNABLE)) continue; const z = s.biz[b.id]; if (z.owner != null || z.closed) continue; const cost = bizPrice(s, b); if (p.money < cost) continue; const e = dailyProfit(s, b.id, z.avg == null ? 300 : z.avg); if (!best || e > best.e) best = { b, e, cost }; }
    return best && best.e > 0 ? best : null;
  }
  doAction(a) {
    const s = this.sim, p = s.player, name = ACTIONS[a], home = p.home; let used = 0, ok = true;
    const homeBid = home.id;
    switch (name) {
      case 'wait': used = this.adv(30); break;
      case 'sleep': used += this.goto(homeBid); { const r = doHere(s, 'sleep'); ok = r.ok !== false; used += this.until(() => p.act !== 'sleep' || p.st !== 'doing', 600); } break;
      case 'eat': { const d = this.best('diner')[0]; if (d && p.money >= 14) { used += this.goto(d.id); } else used += this.goto(homeBid); const r = doHere(s, 'eat'); ok = r.ok !== false; used += this.until(() => p.act !== 'eat' || p.st !== 'doing', 60); } break;
      case 'shower': used += this.goto(homeBid); { const r = doHere(s, 'shower'); ok = r.ok !== false; used += this.until(() => p.st !== 'doing', 40); } break;
      case 'work': {
        const j = p.job; used += this.goto(j.bid); let tries = 0;
        while (canStartShift(s) && tries++ < 14) { const why = canStartShift(s); if (/already|closed|too tired/i.test(why)) break; used += this.adv(30); }
        const r = jobAction(s, 'shift'); ok = !!r.ok; if (ok) used += this.until(() => !p.shiftOn && p.act !== 'work', 700); break;
      }
      case 'apply': { const v = vacancies(s).filter(x => !p.apps.some(a => a.bid === x.bid && a.slot === x.slot)).map(x => ({ x, o: odds(s, x) })).sort((a, b) => b.o - a.o)[0]; if (!v) { ok = false; break; } const r = jobAction(s, 'apply', v.x.bid, v.x.slot); ok = !!r.ok; used += this.until(() => !p.apps.length || p.job, 2200); break; }
      case 'study_home': { used += this.goto(homeBid); const sk = this.studySkill(); const r = jobAction(s, 'study', sk); ok = !!r.ok; used += this.until(() => p.st !== 'doing', 130); break; }
      case 'study_school': { const sc = this.best('school')[0]; used += this.goto(sc.id); const sk = this.studySkill(); const r = jobAction(s, 'study', sk); ok = !!r.ok; used += this.until(() => p.st !== 'doing', 130); break; }
      case 'gig': used += this.goto(homeBid); { const r = doHere(s, 'gig'); ok = r.ok !== false; used += this.until(() => p.st !== 'doing', 130); } break;
      case 'socialise': {
        const spot = this.best('diner')[0] || this.best('cafe')[0]; used += this.goto(spot.id); used += this.adv(10);
        const other = s.npcs.find(n => !n.isPlayer && n.in === p.in && !n.arrested); if (!other) { ok = false; used += this.adv(10); break; }
        const r = act(s, 'talk', other.id); ok = !!(r && r.ok !== false); used += this.until(() => p.st !== 'doing', 40); break;
      }
      case 'buy_shop': { const b = this.buyable(); const r = bizAction(s, 'buy', b.b.id); ok = r.ok; used += this.adv(5); break; }
      case 'price_up': case 'price_down': {
        const dir = name === 'price_up' ? 1 : -1; const id = ownedBy(s, p).find(i => dir > 0 ? (s.biz[i].priceMul || 1) < 2 : (s.biz[i].priceMul || 1) > 0.6); ok = bizAction(s, 'price', id, dir).ok; used += this.adv(5); break;
      }
      case 'hire': { const id = ownedBy(s, p).find(i => slotsOf(s).some(sl => sl.bid === i && sl.holder == null && !KEY.has(sl.role))); ok = bizAction(s, 'hire', id).ok; used += this.adv(5); break; }
      case 'improve': { const id = ownedBy(s, p).find(i => (s.biz[i].level || 1) < 3 && p.money >= investCost(s, s.world.bldgs[i])); ok = bizAction(s, 'invest', id).ok; used += this.adv(5); break; }
      case 'borrow': ok = bizAction(s, 'borrow', 0, 500).ok; used += this.adv(5); break;
      case 'repay': ok = bizAction(s, 'repay', 0, 500).ok; used += this.adv(5); break;
      case 'relax': used += this.goto(homeBid); { const r = doHere(s, 'relax'); ok = r.ok !== false; used += this.until(() => p.st !== 'doing', 60); } break;
      case 'sell_shop': { const id = ownedBy(s, p).sort((a, b) => (s.biz[a].profit || 0) - (s.biz[b].profit || 0))[0]; ok = bizAction(s, 'sell', id).ok; used += this.adv(5); break; }
    }
    return { used: Math.max(used, 5), ok };
  }
  studySkill() { const p = this.sim.player, v = vacancies(this.sim); const want = v.length ? ['service', 'trades', 'writing', 'social', 'tech', 'management'] : SKILLS; return want.sort((a, b) => (p.skills[a] || 0) - (p.skills[b] || 0))[0]; }
  step(a) {
    const s = this.sim, mask = this.mask(); let ok = !!mask[a], used = 10, wb0 = this.wellbeing();
    if (ok) { const r = this.doAction(a); used = r.used; ok = r.ok; } else this.adv(10);
    if (!ok) this.adv(5);
    this.steps++; const nw = this.worth(), wb = (wb0 + this.wellbeing()) / 2, N = s.player.needs, starving = Math.min(N.energy, N.hunger, N.hygiene) < 8 ? 1 : 0;
    const low = Math.min(N.energy, N.hunger, N.hygiene, N.social, N.fun), reward = (nw - this.last) / 200 + 0.0016 * used * ((wb - 55) / 45) - (ok ? 0 : 0.02) - starving * 0.01 * used / 10 - (low < 12 ? 0.004 * used / 10 : 0);
    this.last = nw; const done = (s.t - this.t0) >= this.days * DAY || !!s.player.dead;
    return this.out(reward, done, ok);
  }
  out(reward, done, ok = true) { return { obs: this.obs(), mask: this.mask(), reward, done, ok, shops: ownedBy(this.sim, this.sim.player).length, worth: this.worth() - this.nw0, minutes: this.sim.t - this.t0 }; }
  obs() {
    const s = this.sim, p = s.player, N = p.needs, h = hourOf(s.t), own = ownedBy(s, p), j = p.job, b = p.in != null ? s.world.bldgs[p.in] : null;
    const vac = vacancies(s), bestOdds = vac.length ? Math.max(...vac.map(v => odds(s, v))) : 0, buy = this.buyable();
    const z0 = own.length ? s.biz[own[0]] : null, estOwn = own.reduce((t, id) => t + dailyProfit(s, id, s.biz[id].avg == null ? 300 : s.biz[id].avg), 0);
    const f = [Math.sin(h / 24 * 6.2832), Math.cos(h / 24 * 6.2832), dowOf(s.t) / 6, N.energy / 100, N.hunger / 100, N.hygiene / 100, N.social / 100, N.fun / 100,
      sgn(p.money), sgn(p.debt || 0), j ? 1 : 0, j ? j.wage / 20 : 0, j && j.doneDay === dayOf(s.t) ? 1 : 0, j ? (j.shift[0] - h) / 12 : 0, j ? (j.shift[1] - h) / 12 : 0,
      b && b === p.home ? 1 : 0, j && p.in === j.bid ? 1 : 0, p.apps.length ? 1 : 0, ...SKILLS.map(k => (p.skills[k] || 0) / 100), (p.level || 1) / 10, (p.cred || 40) / 100, Math.min(vac.length, 10) / 10, bestOdds,
      own.length / 3, sgn(estOwn), z0 ? (z0.priceMul || 1) / 2 : 0, z0 ? (z0.level || 1) / 3 : 0, z0 ? Math.log1p(z0.avg || 0) / 8 : 0, buy ? Math.min(1, buy.e / 200) : 0, (p.age || 30) / 100, sgn(this.worth())];
    const emp = s.npcs.filter(n => n.job).length / s.npcs.length, shops = s.world.bldgs.filter(x => x.kind in OWNABLE);
    const w = [s.npcs.length / 100, emp, s.npcs.reduce((t, n) => t + n.mood, 0) / s.npcs.length / 100, sgn(s.npcs.reduce((t, n) => t + n.money, 0) / s.npcs.length),
      shops.reduce((t, x) => t + (s.biz[x.id].avg || 0), 0) / 3000, shops.filter(x => s.biz[x.id].closed).length / Math.max(1, shops.length), shops.filter(x => s.biz[x.id].owner == null).length / Math.max(1, shops.length),
      s.npcs.filter(n => n.role === 'Between jobs').length / s.npcs.length, Math.min(1, s.stats.meals / 3000), s.facts.length / 2000, Math.min(1, s.stats.talks / 3000), s.cases.filter(c => c.open).length / 10, s.npcs.filter(n => n.act === 'sleep').length / s.npcs.length, s.npcs.filter(n => n.in == null).length / s.npcs.length];
    const o = f.concat(w); for (let i = 0; i < o.length; i++) if (!Number.isFinite(o[i])) o[i] = 0; return o;
  }
}
