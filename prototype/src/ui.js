import { roleLabel, flavorOf, isRural } from './flavor.js';
import { skyOf, fairOf } from './weather.js';
import { todayHoliday, upcoming, birthdaysToday } from './holidays.js';
import { termBreak, saleOnDay, holidayOnDay } from './calendar.js';
import { funeralToday, anniversaryOf, PARADE_DAYS, PARADE_FLOATS } from './milestones.js';
import { festivalOf, festivalAction, festivalOdds, FEST_ENTRY, FEST_FEAST, FEST_DAYS } from './festivals.js';
import { insideWith, queueOf, SERVICES } from './staff.js';
import { SIZES } from './world.js';
import { cemGraves, cemAt, cemWeeds, cemDate, CEM_FLOWERS, CEM_STONE, CEM_FLOWER_DAYS, CEM_EPITAPHS, CEM_VISITS_PER_DAY } from './cemetery.js';
import { herdOf, auctionOn, harvestTime, CROPS, inSeason } from './road.js';
import { ITEMS, CONT, ensureInv, contOf, bulkOf, roomIn, looseProduct } from './inventory.js';
import { COUNTY_KEYS, drawCounty } from './county.js';
import { COUNTY_DATA } from './county_data.js';
import { MODES } from './realm.js';
import { C } from './theme.js';
import { ZONES, KINDS } from './data.js';
import { drawPerson } from './draw_people.js';
import { hourOf, dayOf, dowOf, rel, factText, clamp, bname, nm, first } from './state.js';
import { isOpen } from './sim.js';
import { storyValue } from './player.js';
import { SKILLS, vacancies, odds, canStartShift, JOB_REQ } from './career.js';
import { coupleOf, STAGES, STAGE_LABEL } from './romance.js';
import { PET_KINDS, petsOf, adoptionBuilding } from './pets.js';
import { plaqueOf } from './history.js';
import { sfx } from './sound.js';
import { treeOf } from './family.js';
import { healthOf, GYM_FEE, DOCTOR_FEE } from './body.js';
import { switchables } from './dynasty.js';
import { RANKS, RANK_AT, DRUG_COST, LAB_COST, SMUGGLE_COST, HIRE_COST, LAUNDER_COST, streetPrice, shareOf } from './crime.js';
import { BRIBE_COP, BRIBE_JUDGE, MEET_FEE, PUSH_COST, DEN_COST, SCAM_COST } from './crimes.js';
import { egoGraph, TIE_COLOR } from './network.js';
import { trappedIn } from './emergency.js';
import { WorldFight } from './world_fight.js';
import { WEAPONS } from './arena.js';
import { ROUTES, ESCORT_FEE, customsOdds, hijackOdds } from './smuggle.js';
import { AMMO_PACK, AMMO_COST, LICENCE_FEE, licenceValid } from './guns.js';
import { standing } from './hierarchy.js';
import { inPrison, PRISON_CREWS } from './prison.js';
import { CAR_PRICE, SCOOTER_PRICE, SCOOTER_MIN_AGE } from './vehicle.js';
import { sfxForEvent, engineSpeed, engineStop, soundState } from './sound.js';
import { courtBuilding, judgeOf, myHearing, whenText, CLAIMS, FILING_FEE, LAWYER_FEE } from './court.js';
import { OWNABLE, HOURS, RENTS, ownedBy, housesOf, bizPrice, investCost, dailyProfit, staffOf, hoursOf, creditLimit, housePrice, startOptions } from './business.js';
import { freeHomes } from './dynasty.js';
import { KEY, slotsOf } from './career.js';
import { heirCandidates, SKIP_CHOICES } from './dynasty.js';
import { encodeShare } from './worldedit.js';
import { WTHEMES, THEME_KEYS } from './themes.js';
import { SKINS, HAIR_COLS, EYE_COLS, CLOTH_COLS, HAIR_STYLES, FACE_SHAPES, EYE_SHAPES, BROWS, NOSES, MOUTHS, FACIAL, GLASSES, HATS, EARRINGS, NECK, BAGS, SHOES, BOTTOMS, SLEEVES, OUTFIT_LIST, BODIES, defaultLook, randomLook } from './looks.js';

const ICON = {
  heart: '<svg viewBox="0 0 20 20"><path fill="#d6303a" stroke="#120808" stroke-width="1.6" d="M10 17C2 11 3 4.5 7 4.5c1.5 0 2.5 1 3 2 .5-1 1.5-2 3-2 4 0 5 6.5-3 12.5z"/></svg>',
  food: '<svg viewBox="0 0 20 20"><path fill="#e0b24a" stroke="#120808" stroke-width="1.4" d="M5 2v6a2 2 0 004 0V2M7 8v10M14 2c-2 1-3 4-3 7h3v9"/></svg>',
  bolt: '<svg viewBox="0 0 20 20"><path fill="#8a7ad6" stroke="#120808" stroke-width="1.4" d="M11 1L4 11h5l-1 8 8-11h-5z"/></svg>',
  smile: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#e0c24a" stroke="#120808" stroke-width="1.5"/><circle cx="7" cy="8" r="1.2" fill="#120808"/><circle cx="13" cy="8" r="1.2" fill="#120808"/><path d="M6 12q4 4 8 0" fill="none" stroke="#120808" stroke-width="1.5"/></svg>',
  drop: '<svg viewBox="0 0 20 20"><path fill="#4aa0b8" stroke="#120808" stroke-width="1.4" d="M10 2C6 8 4 10 4 13a6 6 0 0012 0c0-3-2-5-6-11z"/></svg>',
  people: '<svg viewBox="0 0 20 20"><circle cx="7" cy="6" r="3" fill="#ab554c" stroke="#120808" stroke-width="1.3"/><circle cx="14" cy="7" r="2.5" fill="#e09e4d" stroke="#120808" stroke-width="1.3"/><path fill="#ab554c" stroke="#120808" stroke-width="1.3" d="M1 17c0-4 3-6 6-6s6 2 6 6zM12 12c3 0 6 1 6 5h-5"/></svg>',
};
const TABS = [
  ['life', 'Life', '<svg viewBox="0 0 28 28"><circle cx="9" cy="9" r="4"/><circle cx="20" cy="10" r="3.4"/><path d="M2 24c0-6 4-9 7-9s7 3 7 9zM16 17c4 0 9 2 9 7h-7z"/></svg>'],
  ['people', 'People', '<svg viewBox="0 0 28 28"><circle cx="14" cy="8" r="5"/><path d="M4 25c0-7 5-10 10-10s10 3 10 10z"/></svg>'],
  ['career', 'Career', '<svg viewBox="0 0 28 28"><path d="M3 9h22v15H3zM10 9V5h8v4h-2.5V7.5h-3V9z"/></svg>'],
  ['property', 'Property', '<svg viewBox="0 0 28 28"><path d="M14 3L2 14h4v11h6v-7h4v7h6V14h4z"/></svg>'],
  ['business', 'Business', '<svg viewBox="0 0 28 28"><path d="M3 12l3-7h16l3 7v2H3zM5 16h18v9H5z"/></svg>'],
  ['city', 'City', '<svg viewBox="0 0 28 28"><path d="M2 25V11h6V4h8v9h4v-4h6v16z"/></svg>'],
  ['journal', 'Journal', '<svg viewBox="0 0 28 28"><path d="M4 4h9l1 1 1-1h9v19h-9l-1 1-1-1H4z"/></svg>'],
  ['settings', 'Settings', '<svg viewBox="0 0 28 28"><path d="M12 2h4l1 4 3 1.5 3.5-2 3 3-2 3.5 1.5 3 4 1v4l-4 1-1.5 3 2 3.5-3 3-3.5-2-3 1.5-1 4h-4l-1-4-3-1.5-3.5 2-3-3 2-3.5L3 16l-4-1v-4l4-1 1.5-3-2-3.5 3-3 3.5 2L11 1.5zM14 10a4 4 0 100 8 4 4 0 000-8z" transform="translate(3 0) scale(.82)"/></svg>'],
];
const VERBS = [['talk', 'Talk', '💬'], ['flirt', 'Flirt', '♥'], ['hangout', 'Ask to Hang Out', '☕'], ['work', 'Discuss Work', '✎'], ['help', 'Ask for Help', '✋']];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function fmtTime(t) { const h = Math.floor(hourOf(t)), m = t % 60, ap = h >= 12 ? 'PM' : 'AM', hh = h % 12 || 12; return `${hh}:${String(Math.floor(m)).padStart(2, '0')} ${ap}`; }
export function fmtDate(t) { const d = new Date(Date.UTC(2026, 9, 13 + dayOf(t))); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]}, ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${d.getUTCDate()}`; }
const personality = n => { const t = n.tr, o = []; if (t.extra > .62) o.push(['Outgoing', 'warm']); else if (t.extra < .38) o.push(['Reserved', 'cool']); if (t.open > .64) o.push(['Curious', '']); if (t.consc > .64) o.push(['Methodical', 'cool']); else if (t.consc < .36) o.push(['Careless', 'warm']); if (t.agree > .64) o.push(['Warm-hearted', 'warm']); else if (t.agree < .36) o.push(['Prickly', '']); if (t.neuro > .64) o.push(['Anxious', '']); if (t.ambition > .68) o.push(['Driven', 'warm']); if (t.impulse > .66) o.push(['Impulsive', 'warm']); if (t.empathy > .68) o.push(['Empathic', 'cool']); return o.slice(0, 4); };
const moodWord = m => m > 78 ? 'Delighted' : m > 62 ? 'Content' : m > 45 ? 'Fine' : m > 30 ? 'Low' : 'Miserable';
function relLabel(r, n) { if (!r) return 'Stranger'; if (r.state === 'married') return 'Married'; if (r.state === 'dating') return 'Seeing each other'; if (r.state === 'family') return 'Family'; if (r.state === 'housemate') return 'Housemate'; if (r.aff < -25) return 'Rival'; if (r.fam < 10) return 'Stranger'; if (r.aff > 70) return 'Close friend'; if (r.aff > 42 && r.fam > 25) return 'Friend'; if (r.state === 'coworker') return 'Coworker'; if (r.state === 'neighbour') return 'Neighbour'; return 'Acquaintance'; }

export class UI {
  constructor(game) {
    this.g = game; this.state = { selected: null, selPet: null, hover: null, hoverBld: null, hoverExit: false }; this.tab = 'life'; this.person = null; this.more = false; this.sig = ''; this.lastEv = 0; this.lastPanel = -1; this.lastNeeds = 0;
    this.$ = id => document.getElementById(id);
    this.buildTabs(); this.bind();
  }
  get sim() { return this.g.sim; }
  buildTabs() {
    this.$('tabs').innerHTML = TABS.map(([id, label, svg]) => `<button class="tab" data-tab="${id}" aria-label="${label}">${svg}<span>${label}</span></button>`).join('');
  }
  bind() {
    document.addEventListener('change', e => { if (e.target && e.target.id === 'cemphrase') this.cemPhrase = +e.target.value; });
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-tab],[data-cmd],[data-speed],[data-title],[data-x],[data-person],[data-pub],[data-more],[data-close],[data-act],[data-cr],[data-crgo],[data-job],[data-cam],[data-pet],[data-hist],[data-fam],[data-life],[data-biz],[data-court],[data-mob],[data-crime],[data-rescue],[data-net],[data-ship],[data-gun],[data-crew],[data-car],[data-prison],[data-trav],[data-cty],[data-inv],[data-road],[data-cal],[data-mile],[data-cem],[data-fest],[data-staff]'); if (!t) return;
      const d = t.dataset;
      if (d.staff) { const [what, id] = d.staff.split(':'), r = this.g.exec({ k: 'staff', what, id }); this.toast(r && r.text, 6000); return; }
      if (d.fest) { const r = this.g.exec({ k: 'fest', what: d.fest }); this.toast(r && r.text, 7000); if (r && r.ok) sfx(d.fest === 'contest' ? 'coin' : 'blip'); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.cem) {
        const [what, id] = d.cem.split(':');
        if (what === 'walk') { const c = this.sim.world.cemetery, r = this.g.exec({ k: 'walk', x: Math.round(c.x), y: Math.round(c.y) }); this.toast(r ? 'Walking to the cemetery.' : 'No path to the cemetery right now.', 4000); if (r) { this.g.renderer.follow = true; sfx('blip'); this.closePanel(); } return; }
        const sel = this.$('cemphrase'), r = this.g.exec({ k: 'cem', what, id, n: sel ? +sel.value : this.cemPhrase });
        if (r && r.ok) sfx(what === 'flowers' ? 'coin' : 'blip');
        this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return;
      }
      if (d.mile) { const [what, ...rest] = d.mile.split(':'), r = this.g.exec({ k: 'mile', what, id: rest.join(':') }); if (what === 'parade' && r && r.ok) sfx('cheer'); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.cal) { const [what, ...rest] = d.cal.split(':'), r = this.g.exec({ k: 'cal', what, id: rest.join(':') }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.road) { const r = this.g.exec({ k: 'road', what: d.road }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); this.update(true); return; }
      if (d.inv) { const [what, ...rest] = d.inv.split(':'), r = this.g.exec({ k: 'inv', what, id: rest.join(':') }); this.toast(r && r.text, 5000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.cty) { this.cSel = d.cty; this.renderPanel(); return; }
      if (d.trav) { const [to, mode] = d.trav.split(':'), r = this.g.exec({ k: 'travel', to, mode }); this.toast(r && r.text, 7000); this.cSel = null; this.state.selected = null; this.renderPanel(); this.renderNeeds(true); this.update(true); return; }
      if (d.prison) { const [what, id] = d.prison.split(':'), r = this.g.exec({ k: 'prison', what, id }); this.toast(r && r.text, 6000); this.renderPanel(); this.renderNeeds(true); this.renderActions && this.renderActions(true); return; }
      if (d.car) { const r = this.g.exec({ k: 'car', what: d.car }); this.toast(r && r.text, 6000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.ship) { const [route, esc] = d.ship.split(':'), r = this.g.exec({ k: 'ship', route, escort: esc === '1' }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.gun) { const [what, id] = d.gun.split(':'), r = this.g.exec({ k: 'gun', what, id }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.crew) { const [what, ...rest] = d.crew.split(':'), id = rest.join(':'), r = this.g.exec({ k: 'crew', what, id }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); this.update(true); return; }
      if (d.net) { this.netMode = d.net === 'graph'; this.person = null; this.renderPanel(); return; }
      if (d.crime) { const [what, id, cid] = d.crime.split(':'), r = this.g.exec({ k: 'crime', what, id: what === 'bribe' && id === 'judge' ? 'judge' : what === 'stash' ? id + ':' + cid : id, n: what === 'bribe' && id === 'judge' ? +cid : d.n !== undefined ? +d.n : undefined }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.rescue !== undefined) { const r = this.g.exec({ k: 'rescue', id: +d.rescue }); this.toast(r && r.text, 7000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.mob) { const r = this.g.exec({ k: 'mob', what: d.mob }); this.toast(r && r.text, 6000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.court) { const [what, id] = d.court.split(':'), r = this.g.exec({ k: 'court', what, id: +id, n: d.n !== undefined ? +d.n : undefined }); this.toast(r && r.text, 6000); this.renderPanel(); this.renderNeeds(true); this.renderActions && this.renderActions(true); return; }
      if (d.biz) { const [what, id, bid] = d.biz.split(':'), r = this.g.exec({ k: 'biz', what, id: what === 'start' ? id : +id, n: bid !== undefined ? +bid : d.n !== undefined ? +d.n : undefined }); this.toast(r && r.text, 6000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.life) {
        const [what, id] = d.life.split(':'), r = this.g.exec({ k: 'life', what, id: id !== undefined ? +id : undefined, n: d.n !== undefined ? +d.n : undefined });
        if (what === 'succeed' || what === 'retire') { if (r && r.ok) { this.state.selected = null; this.state.selPet = null; this.person = null; this.$('modal').classList.add('hidden'); this.succKey = null; this.g.renderer.follow = true; this.g.setSpeed(1); this.sig = null; } }
        this.toast(r && r.text); this.renderPanel(); this.renderActions(true); this.renderNeeds(true); return;
      }
      if (d.fam) { const [what, id] = d.fam.split(':'), nmEl = this.$('babyname'), r = this.g.exec({ k: 'fam', what, id: id !== undefined ? +id : undefined, extra: nmEl ? nmEl.value : undefined }); this.toast(r && r.text, 6000); this.renderPanel(); this.renderNeeds(true); return; }
      if (d.hist) { const r = this.g.exec({ k: 'hist', what: d.hist }); this.toast(r && r.text, 7000); this.renderPanel(); return; }
      if (d.pet) { const [what, id] = d.pet.split(':'), r = this.g.exec({ k: 'pet', what, id: isNaN(+id) ? id : +id }); this.toast(r && r.text); this.renderPanel(); this.renderActions(true); this.renderNeeds(true); return; }
      if (d.cam) { this.g.camera(d.cam); return; }
      if (d.job) { const r = this.g.exec({ k: 'job', what: d.job, a: isNaN(+d.a) ? d.a : +d.a, b: d.b !== undefined ? +d.b : undefined }); this.toast(r && r.text); this.renderPanel(); this.renderNeeds(); return; }
      if (d.cr) { this.crSet(d.cr); return; }
      if (d.crgo) { this.crGo(d.crgo); return; }
      if (d.tab) this.openTab(d.tab);
      else if (d.speed !== undefined) this.g.setSpeed(+d.speed);
      else if (d.title) this.g.titleAction(d.title);
      else if (d.x !== undefined) { this.closePanel(); }
      else if (d.person !== undefined) { this.tab = 'people'; this.$('panel').classList.remove('hidden'); this.person = +d.person; this.state.selected = +d.person; this.g.focus(+d.person); this.renderPanel(); this.renderActions(true); }
      else if (d.pub) { const r = this.g.exec({ k: 'publish', fid: +d.fid, mode: d.pub }); this.toast(r.text || ''); this.renderPanel(); }
      else if (d.act === 'launch') { const r = this.g.exec({ k: 'launch' }); this.toast(r.text); this.renderPanel(); }
      else if (d.more !== undefined) { this.more = !this.more; this.renderActions(true); }
      else if (d.close === 'dialog') { this.$('dialog').classList.add('hidden'); }
      else if (d.close === 'modal') { this.$('modal').classList.add('hidden'); this.g.setSpeed(this.g.prevSpeed || 1); }
      else if (d.cmd) this.command(t);
    });
  }
  command(t) {
    const d = t.dataset, g = this.g;
    switch (d.cmd) {
      case 'verb': { const r = g.exec({ k: 'act', verb: d.verb, tid: +d.tid, arg: d.arg !== undefined ? +d.arg : undefined }); if (r && r.pending) this.toast(r.text); break; }
      case 'here': { const r = g.exec({ k: 'here', what: d.what }); if (r && r.text) this.toast(r.text); break; }
      case 'leave': g.exec({ k: 'exit' }); break;
      case 'xenter': { const id = this.state.xray; this.state.xray = null; this.state.xrayMode = false; g.camera('none'); g.renderer.follow = true; g.exec({ k: 'enter', bid: id }); break; }
      case 'xclose': this.state.xray = null; this.update(true); break;
      case 'select': this.state.selPet = null; this.state.selected = null; this.person = null; this.renderActions(true); break;
    }
    this.renderNeeds(true);
  }
  openTab(id) {
    if (id === 'settings') { this.tab = 'settings'; } else this.tab = id;
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    if (this.tab === 'life') { this.closePanel(true); return; }
    this.$('panel').classList.remove('hidden'); this.renderPanel();
  }
  closePanel(keep) { this.$('panel').classList.add('hidden'); this.tab = 'life'; document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === 'life')); this.person = null; }
  toast(text, ms = 6200) { if (!text) return; const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; el.style.animationDelay = `0s, ${Math.max(0, ms - 600) / 1000}s`; const f = this.$('feed'); f.appendChild(el); while (f.children.length > 3) f.firstChild.remove(); setTimeout(() => el.remove(), ms); }

  // ----- per-frame update (cheap; rebuilds only on change) -----
  update(force) {
    const sim = this.sim, p = sim.player, t = sim.t;
    const atCem = cemAt(sim);
    if (atCem && this.cemWasAt === false) { const opened = this.$('panel').classList.contains('hidden'); if (opened) this.openTab('city'); this.toast(opened ? 'You reach the cemetery. Its stones are open in the City tab.' : 'You reach the cemetery. Its stones are in the City tab.', 5000); sfx('blip'); }
    this.cemWasAt = atCem;
    if (sim.encounter && !(this.g.worldFight && this.g.worldFight.active) && !this.g.ui.state.title) { if (!this.g.worldFight) this.g.worldFight = new WorldFight(this.g); this.g.worldFight.start(sim.encounter); }
    if (p.driving && p.car) engineSpeed(p.st === 'moving' ? 1 : 0.15); else if (p.scooting) engineSpeed(p.st === 'moving' ? 0.35 : 0.12); else engineStop();
    this.$('dt').textContent = `${fmtDate(t)} ${fmtTime(t)}`;
    const h = hourOf(t); this.$('sun').classList.toggle('moon', h < 6 || h >= 19.5);
    document.querySelectorAll('.speeds button').forEach(b => b.classList.toggle('on', +b.dataset.speed === this.g.speed));
    const b = p.in != null ? sim.world.bldgs[p.in] : null;
    const zone = b ? b.zone : this.nearZone(p);
    this.$('where').innerHTML = `<b>${esc(this.sim.townName || "Maplewood")}</b><small>${esc(b ? (b === p.home ? `${b.name} ${p.unit}` : (b.name || b.title)) : (this.nearBuilding(p) || 'Out on the street'))}</small>`;
    const sky = skyOf(sim), ho = holidayOnDay(dayOf(t)), fo = festivalOf(sim);
    this.$('now').textContent = `${sky.name} - ${ho ? ho.name : fo.on ? fo.name : 'an ordinary day'} - $${Math.round(p.money)}${p.scooting ? ' - scooter' : p.driving ? ' - driving' : ''}`;
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x.dataset.tab === this.tab));
    this.renderXray();
    const sig = [this.state.selected, this.state.selPet, p.in, p.pending && p.pending.tid, this.more, Math.floor(t / 30), p.arrested ? 1 : 0, p.st, p.in != null ? insideWith(sim).map(n => n.id).join(',') : ''].join('|');
    if (sig !== this.sig || force) { this.sig = sig; this.renderActions(); }
    if (t !== this.lastNeeds) { this.lastNeeds = t; if (t % 4 === 0 || force) this.renderNeeds(); }
    // events -> toasts, results -> dialog, alerts -> modal
    const evs = sim.events; for (let i = this.lastEv; i < evs.length; i++) { const e = evs[i]; if (e.seen) sfxForEvent(e.kind); if (e.seen && ['arrest', 'theft', 'romance', 'story', 'consequence', 'rent', 'biz', 'interview', 'case', 'learn', 'closed', 'faint', 'cleared', 'news', 'job', 'court', 'fire', 'murder', 'festival'].includes(e.kind)) this.toast(e.kind === 'festival' ? e.text + ' Open the City tab.' : e.text); }
    this.lastEv = evs.length;
    if (sim.results.length) { this.showResult(sim.results.shift()); this.renderPanel(); }
    if (p.dead && sim.succession) { if (this.succKey !== sim.succession.t) { this.succKey = sim.succession.t; this.successionModal(); } return; }
    if (sim.alerts.length && this.$('modal').classList.contains('hidden')) { const a = sim.alerts.shift(); if (a.kind === 'succession') return; this.modal({ arrest: 'Taken in', interview: 'A word with the police', hired: 'You got the job', promo: 'Promotion', fired: 'Let go', cheat: 'Found out', breakup: 'It is over', wedding: 'Married' }[a.kind] || a.title || 'Notice', a.text); }
    if (!this.$('panel').classList.contains('hidden') && (t - this.lastPanel >= 20 || force)) this.renderPanel();
  }
  // ----- character customisation: tabs, swatches, colour pickers, saved looks -----
  openCreator() {
    const p = this.sim.player;
    this.cr = this.cr || { name: p.name, look: { ...defaultLook(), ...p.look }, seed: this.g.seed, size: this.g.size, theme: this.g.theme, tab: 'face', turn: 0, walk: true };
    this.$('creator').classList.remove('hidden'); this.renderCreator();
    clearInterval(this._crT); this._crT = setInterval(() => this.drawCrPreview(), 60);
  }
  crSet(spec) {
    const k = spec.slice(0, spec.indexOf(':')), v = spec.slice(spec.indexOf(':') + 1), c = this.cr, L = c.look;
    if (k === 'tab') c.tab = v;
    else if (k === 'turn') c.turn = (c.turn + 1) % 4;
    else if (k === 'walk') c.walk = !c.walk;
    else if (k === 'body') { const [h, w, m = '0'] = v.split(','); L.h = +h; L.muscle = +m; L.bw = +w - 0.12 * +m; L.wide = +w; }
    else if (k === 'size') c.size = v;
    else if (k === 'theme') c.theme = v;
    else if (k === 'pet') c.pet = v;
    else if (k === 'dice') c.seed = Math.floor(Math.random() * 90000) + 1000;
    else if (k === 'rand') { c.look = { ...c.look, ...randomLook({ next: Math.random }, Math.random() < 0.5 ? 'f' : 'm', 28), outfit: L.outfit, h: 1, wide: 1 }; }
    else if (k === 'reset') c.look = { ...defaultLook(), ...this.sim.player.look };
    else if (k === 'save') { const all = this.crSaved(); all.unshift({ n: c.name, look: { ...L } }); localStorage.setItem('commonplace.looks', JSON.stringify(all.slice(0, 8))); }
    else if (k === 'load') { const s = this.crSaved()[+v]; if (s) { c.look = { ...defaultLook(), ...s.look }; c.name = s.n || c.name; } }
    else if (v === '1' || v === '0') L[k] = v === '1';
    else L[k] = v === 'none' && (k === 'lip' || k === 'shadow' || k === 'beardCol') ? null : v;
    this.renderCreator(true);
  }
  crSaved() { try { return JSON.parse(localStorage.getItem('commonplace.looks') || '[]'); } catch (e) { return []; } }
  crGo(w) {
    if (w === 'cancel') { this.$('creator').classList.add('hidden'); clearInterval(this._crT); return; }
    const pn = this.$('crpet'); if (pn) this.cr.petName = pn.value;
    const nm = this.$('crname'), sd = this.$('crseed'); if (nm) this.cr.name = nm.value; if (sd && sd.value) this.cr.seed = Math.max(1, Math.floor(+sd.value) || this.g.seed);
    this.$('creator').classList.add('hidden'); clearInterval(this._crT); this.g.startWithLook(this.cr);
  }
  renderCreator(keep) {
    const c = this.cr, L = c.look, el = this.$('creator');
    if (keep) { const pn = this.$('crpet'); if (pn) c.petName = pn.value; const nm = this.$('crname'), sd = this.$('crseed'); if (nm) c.name = nm.value; if (sd && sd.value) c.seed = Math.floor(+sd.value) || c.seed; }
    const on = (a, b) => a === b;
    const choice = (key, list) => `<div class="sw-row">${list.map(([id, lab]) => `<button class="sw-b ${on(L[key] ?? list[0][0], id) ? 'on' : ''}" data-cr="${key}:${id}" aria-pressed="${on(L[key] ?? list[0][0], id)}">${lab}</button>`).join('')}</div>`;
    const color = (key, list, extra) => `<div class="sw-row">${extra === 'none' ? `<button class="sw-b ${!L[key] ? 'on' : ''}" data-cr="${key}:none">None</button>` : ''}${list.map(s => `<button class="sw-b sw-c ${L[key] === s ? 'on' : ''}" style="background:${s}" data-cr="${key}:${s}" aria-label="${key} ${s}"></button>`).join('')}<input class="crcolor" type="color" data-key="${key}" value="${/^#[0-9a-f]{6}$/i.test(L[key] || '') ? L[key] : '#888888'}" aria-label="Custom ${key} colour" title="Any colour"></div>`;
    const tog = (key) => `<div class="sw-row"><button class="sw-b ${L[key] ? 'on' : ''}" data-cr="${key}:${L[key] ? 0 : 1}" aria-pressed="${!!L[key]}">${L[key] ? 'On' : 'Off'}</button></div>`;
    const row = (lab, html) => `<div class="opt"><span>${lab}</span>${html}</div>`;
    const TABS = { face: 'Face', hair: 'Hair', body: 'Body', outfit: 'Outfit', extras: 'Extras', world: 'World' };
    const PAGES = {
      face: () => row('FACE SHAPE', choice('faceShape', FACE_SHAPES)) + row('EYES', choice('eyeShape', EYE_SHAPES)) + row('EYE COLOR', color('eyes', EYE_COLS)) + row('EYEBROWS', choice('brows', BROWS)) + row('NOSE', choice('nose', NOSES)) + row('MOUTH', choice('mouth', MOUTHS)) + row('LIP COLOR', color('lip', ['#d9402a', '#c0392b', '#e8788a', '#8a3b4e', '#7a4ad0'], 'none')) + row('EYESHADOW', color('shadow', ['#7a4ad0', '#3a78c8', '#3fa59a', '#e8788a', '#f6c91c'], 'none')) + row('FRECKLES', tog('freckles')) + row('BEAUTY MARK', tog('mole')) + row('SCAR', tog('scar')) + row('BLUSH', tog('blush')),
      hair: () => row('STYLE', choice('hair', HAIR_STYLES)) + row('HAIR COLOR', color('hairCol', HAIR_COLS)) + row('FACIAL HAIR', choice('beard', FACIAL)) + row('BEARD COLOR', color('beardCol', HAIR_COLS, 'none')),
      body: () => row('BUILD', `<div class="sw-row">${BODIES.map(([v, l]) => `<button class="sw-b ${+v.split(',')[0] === L.h && +(v.split(',')[2] || 0) === (L.muscle || 0) ? 'on' : ''}" data-cr="body:${v}">${l}</button>`).join('')}</div>`) + row('SKIN TONE', color('skin', SKINS)),
      outfit: () => row('OUTFIT', choice('outfit', OUTFIT_LIST)) + row('TOP / JACKET', color('jacket', CLOTH_COLS)) + row('SHIRT', color('shirt', CLOTH_COLS)) + row('BOTTOMS', choice('bottom', BOTTOMS)) + row('BOTTOM COLOR', color('pants', CLOTH_COLS)) + row('SLEEVES', choice('sleeve', SLEEVES)) + row('SHOES', choice('shoeStyle', SHOES)) + row('SHOE COLOR', color('shoeCol', CLOTH_COLS)),
      extras: () => row('HAT', choice('hat', HATS)) + row('HAT COLOR', color('hatCol', CLOTH_COLS)) + row('GLASSES', choice('glasses', GLASSES)) + row('EARRINGS', choice('ear', EARRINGS)) + row('NECKWEAR', choice('neck', NECK)) + row('NECK COLOR', color('neckCol', CLOTH_COLS)) + row('BAG', choice('bag', BAGS)),
      world: () => row('STARTER PET', `<div class="sw-row">${[['none', 'None'], ['dog', 'Dog'], ['cat', 'Cat'], ['rabbit', 'Rabbit'], ['bird', 'Bird'], ['fish', 'Fish']].map(([v, l]) => `<button class="sw-b ${(c.pet || 'none') === v ? 'on' : ''}" data-cr="pet:${v}">${l}</button>`).join('')}</div>`) + row('PET NAME', `<input id="crpet" type="text" maxlength="16" value="${esc(c.petName || '')}" placeholder="(random)" aria-label="Pet name">`) + row('NAME', `<input id="crname" type="text" maxlength="28" value="${esc(c.name)}" aria-label="Name">`) + row('WORLD THEME', `<div class="sw-row">${THEME_KEYS.map(v => `<button class="sw-b ${(c.theme || 'river') === v ? 'on' : ''}" data-cr="theme:${v}">${WTHEMES[v].name}</button>`).join('')}</div><small>${esc(WTHEMES[c.theme || 'river'].blurb)}</small>`) + row('WORLD SIZE', `<div class="sw-row">${[['hamlet', 'Hamlet'], ['small', 'Small town'], ['large', 'Large town'], ['city', 'City'], ['metropolis', 'Metropolis'], ['region', 'Region']].map(([v, l]) => `<button class="sw-b ${(c.size || 'small') === v ? 'on' : ''}" data-cr="size:${v}" aria-pressed="${(c.size || 'small') === v}">${l}</button>`).join('')}</div>`) + row('WORLD SEED', `<div class="sw-row" style="flex-wrap:nowrap"><input id="crseed" type="number" min="1" value="${c.seed}" aria-label="World seed"><button class="sw-b" data-cr="dice:1" aria-label="Random seed">🎲</button></div>`),
    };
    const saved = this.crSaved();
    el.innerHTML = `<h2>Character customisation</h2><div class="cr"><div class="crside"><canvas id="crprev" width="420" height="560" aria-label="Preview of your character"></canvas>
      <div class="sw-row" style="margin-top:8px"><button class="sw-b" data-cr="turn:1">↻ Turn</button><button class="sw-b ${c.walk ? 'on' : ''}" data-cr="walk:1" aria-pressed="${c.walk}">Walk</button><button class="sw-b" data-cr="rand:1">🎲 Random</button><button class="sw-b" data-cr="reset:1">Reset</button></div>
      <div class="sw-row" style="margin-top:6px"><button class="sw-b" data-cr="save:1">Save look</button>${saved.map((s, i) => `<button class="sw-b" data-cr="load:${i}" title="${esc(s.n)}">${esc((s.n || 'Look').split(' ')[0])} ${i + 1}</button>`).join('')}</div></div>
      <div class="crmain"><div class="crtabs" role="tablist">${Object.entries(TABS).map(([id, lab]) => `<button class="crtab ${c.tab === id ? 'on' : ''}" role="tab" aria-selected="${c.tab === id}" data-cr="tab:${id}">${lab}</button>`).join('')}</div><div class="crpage">${PAGES[c.tab]()}</div>
      <div class="btns"><button class="btn" data-crgo="go">Start in Maplewood</button><button class="btn dim" data-crgo="cancel">Back</button></div></div></div>`;
    el.querySelectorAll('input.crcolor').forEach(i => i.addEventListener('input', () => { this.cr.look[i.dataset.key] = i.value; this.drawCrPreview(); }));
    this.drawCrPreview();
  }
  drawCrPreview() {
    const cv = this.$('crprev'); if (!cv || !this.cr) return; const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
    x.fillStyle = '#bfe6a8'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(210, 506, 120, 22, 0, 0, 7); x.fill();
    const tt = performance.now(), turn = this.cr.turn, n = { id: 1, face: turn % 2 === 0 ? 1 : -1, back: turn >= 2, cast: true, age: 30, look: { ...defaultLook(), ...this.cr.look, outfit: this.cr.look.outfit } };
    drawPerson(x, { zoom: 7.4, dpr: 1.5, ink: 4.2 }, n, 210, 506, { t: tt, moving: this.cr.walk });
  }
  renderXray() {
    const el = this.$('xray'), id = this.state.xray, sim = this.sim, key = id == null ? '' : id + ':' + sim.npcs.filter(n => n.in === id).map(n => n.id).join(',') + ':' + Math.floor(sim.t / 5);
    if (key === this._xk) return; this._xk = key;
    if (id == null || p_in(sim)) { el.classList.add('hidden'); return; }
    const b = sim.world.bldgs[id], who = sim.npcs.filter(n => n.in === id && !n.isPlayer);
    const pq = plaqueOf(sim, b), plaque = pq ? `<div class="who2">Built ${pq.built}${pq.events.length ? ' · ' + pq.events.map(e => esc(e.title) + ' (' + e.year + ')').join(', ') : ''}</div>` : '';
    el.innerHTML = `<h3>${esc(b.name || b.title)}</h3>${plaque}<div class="who2">${b.floors} ${b.floors === 1 ? 'floor' : 'floors'} · ${who.length} inside${who.length ? ': ' + who.slice(0, 8).map(n => esc(first(n.name)) + ' <i>(' + esc((n.label || n.act || '').toLowerCase()) + ')</i>').join(', ') + (who.length > 8 ? '…' : '') : ''}</div><div class="btns"><button class="btn" data-cmd="xenter">Go in</button><button class="btn dim" data-cmd="xclose">Close</button></div>`;
    el.classList.remove('hidden');
  }
  nearZone() { return null; }
  nearBuilding(p) { const sim = this.sim; for (const b of sim.world.bldgs) if (Math.abs(p.x - (b.x + b.w / 2)) < b.w / 2 + 2 && Math.abs(p.y - (b.y + b.h / 2)) < b.h / 2 + 1.6 && b.kind !== 'light') return `Outside ${b.name || b.title}`; return null; }
  successionModal() {
    const sim = this.sim, p = sim.player, c = heirCandidates(sim, p), last = (sim.chronicle || []).slice(-3);
    this.g.prevSpeed = this.g.speed || 1; this.g.setSpeed(0);
    const row = x => { const n = x.n, inh = (n.age < 18 ? 'grows up first, ' : '') + 'carries $' + Math.max(0, Math.round(p.money)); return `<div class="row" style="cursor:default"><span><b>${esc(n.name)}</b><small>${x.label} · ${n.age} · ${esc(roleLabel(this.sim, n.role) || '')} · ${inh}</small></span><span class="r"><button class="btn" data-life="succeed:${n.id}">Play</button></span></div>`; };
    const m = this.$('modal'); m.querySelector('.plate').innerHTML = `<h2>${esc(p.name)} has died</h2><p>Aged ${p.age}. Generation ${sim.generation || 1} of the line ends. Choose who you are next; they keep your money, houses, pets and part of your skill and standing. The town goes on.</p>${c.map(row).join('')}${last.length ? '<div class="sec">The chronicle</div>' + last.map(e => `<div class="ev">${esc(e.text)}</div>`).join('') : ''}`;
    m.classList.remove('hidden');
  }
  dynastyBlock() {
    const sim = this.sim, p = sim.player, gen = sim.generation || 1, chr = (sim.chronicle || []).slice(-6).reverse();
    let h = `<div class="sec">Your line</div><div class="kv"><span>Generation</span><b>${gen}</b></div>`;
    h += (sim.line || []).map(l => `<div class="kv"><span>${esc(l.name)}</span><b>${l.how}, ${l.age}</b></div>`).join('');
    h += `<div class="kv"><span>Fitness</span><b>${Math.round(p.fit ?? 50)}</b></div><div class="kv"><span>Health</span><b>${healthOf(sim, p)}${p.ill > sim.t ? ' (a cold)' : ''}</b></div>`;
    const sw = switchables(sim);
    if (sw.length) h += '<div class="sec">Be someone else</div>' + sw.map(n => `<div class="row" style="cursor:default"><span><b>${esc(n.name)}</b><small>${n.age} · ${esc(roleLabel(sim, n.job ? n.job.role : n.role || ''))}${n.arrested ? ' · in a cell' : ''}${n.ill > sim.t ? ' · ill' : ''}</small></span><span class="r"><button class="btn dim" data-life="switch:${n.id}">Play</button></span></div>`).join('') + '<p class="hint">Switch to anyone in the family. The one you leave carries on as themselves: if they are in jail, they stay there.</p>';
    h += '<div class="sec">Let time pass</div><div class="btns">' + SKIP_CHOICES.map(([d, l]) => `<button class="btn dim" data-life="skip" data-n="${d}">${l}</button>`).join('') + '</div><p class="hint">The town lives on while you skip: jobs change, couples marry, children are born and grow, people grow old. You wake at 7 AM at home.</p>';
    const adult = (p.children || []).map(i => sim.byId[i]).filter(x => x && x.alive !== false && x.age >= 18);
    if (p.age >= 50 && adult.length) h += '<div class="sec">Hand over</div>' + adult.map(k => `<div class="row" style="cursor:default"><span><b>${esc(k.name)}</b><small>${k.age} · carries on from you</small></span><span class="r"><button class="btn dim" data-life="retire:${k.id}">Hand over</button></span></div>`).join('') + '<p class="hint">You stay in town, retired, with 40% of your money.</p>';
    const kin = heirCandidates(sim, p).filter(c => c.label !== 'Townsperson').slice(0, 6), w = (p.will && p.will.shares) || {};
    if (kin.length) h += '<div class="sec">Your will</div>' + kin.map(c => { const v = w[c.n.id] || 0; return `<div class="row" style="cursor:default"><span><b>${esc(c.n.name)}</b><small>${c.label} · ${v}% of your money</small></span><span class="r"><button class="btn dim" data-life="will:${c.n.id}" data-n="${Math.max(0, v - 10)}">-10</button><button class="btn dim" data-life="will:${c.n.id}" data-n="${Math.min(100, v + 10)}">+10</button></span></div>`; }).join('') + '<p class="hint">Shares left over go to whoever you play next. With no will, a quarter is split among other children and spouse. Anyone left short may contest in court: fees, a settlement and a lasting grudge.</p>';
    if (chr.length) h += '<div class="sec">Chronicle</div>' + chr.map(e => `<div class="ev"><time>${new Date(Date.UTC(2026, 9, 13 + Math.floor(e.t / 1440))).toISOString().slice(0, 10)}</time>${esc(e.text)}</div>`).join('');
    return h;
  }
  modal(title, text) { this.g.prevSpeed = this.g.speed; this.g.setSpeed(0); const m = this.$('modal'); m.querySelector('.plate').innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button class="btn" data-close="modal">Continue</button></div>`; m.classList.remove('hidden'); }

  // ----- left column -----
  renderNeeds() {
    const p = this.sim.player, N = p.needs, health = healthOf(this.sim, p);
    const rows = [['heart', 'Health', health, '#d6303a'], ['food', 'Food', N.hunger, '#e0b24a'], ['bolt', 'Energy', N.energy, '#8a7ad6'], ['smile', 'Mood', p.mood, '#c9d24a'], ['drop', 'Hygiene', N.hygiene, '#4aa0b8'], ['people', 'Social', N.social, '#ab554c']];
    this.$('needs').innerHTML = rows.map(([i, l, v, c]) => `<div class="need" title="${l} ${Math.round(v)}">${ICON[i]}<div class="bar ${v < 20 ? 'low' : ''}" role="meter" aria-label="${l}" aria-valuenow="${Math.round(v)}"><i style="width:${Math.round(v)}%;--c1:${c}"></i></div></div>`).join('');
    this.$('pname').textContent = p.name; this.$('prole').textContent = `${p.job ? roleLabel(this.sim, p.job.role) : p.age < 18 ? 'Student' : p.crime ? 'Freelance' : p.name === this.sim.line0 ? 'Journalist' : 'Freelance'}${p.ill > this.sim.t ? ' · under the weather' : ''}${p.hurt > this.sim.t ? ' · hurt' : ''} · Lv. ${p.level}`; this.$('pmoney').textContent = `$${Math.round(p.money).toLocaleString()}`;
    this.portrait();
  }
  portrait() {
    const cv = this.$('portrait'), x = cv.getContext('2d'), p = this.sim.player;
    x.clearRect(0, 0, 96, 96); x.fillStyle = '#3d6b64'; x.fillRect(0, 0, 96, 96); x.fillStyle = '#e09e4d'; x.beginPath(); x.arc(70, 24, 20, 0, 7); x.fill();
    const view = { zoom: 3.1, dpr: 1, ink: 2.4 }; drawPerson(x, view, { ...p, face: 1, id: 0, look: { ...p.look, h: 1 } }, 48, 118, { t: 0 });
  }
  // Slice 47: rebuilding a panel must not drop keyboard focus; put it back on the same command if it survives.
  refocus(el, html) {
    const a = document.activeElement, inside = !!(a && el.contains(a)), ds = inside ? a.dataset : null;
    const esc = v => String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const keys = ds ? ['cmd', 'what', 'verb', 'tid', 'person', 'staff', 'tab', 'biz', 'set'].filter(k => ds[k] !== undefined) : [];
    const sel = keys.length ? keys.map(k => '[data-' + k + '="' + esc(ds[k]) + '"]').join('') : null;
    const editable = inside && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    const val = editable && a.id ? { id: a.id, value: a.value, start: a.selectionStart, end: a.selectionEnd } : null;
    el.innerHTML = html;
    if (val) { const n = el.querySelector('#' + esc(val.id)); if (n) { n.value = val.value; try { n.setSelectionRange(val.start, val.end); } catch (e) {} n.focus(); return; } }
    if (sel) { try { const n = el.querySelector(sel); if (n) n.focus(); } catch (e) { /* a vanished control simply has no focus */ } }
  }
  renderActions(force) {
    const sim = this.sim, p = sim.player, el = this.$('actions'), sel = this.state.selected != null ? sim.byId[this.state.selected] : null;
    const b = p.in != null ? sim.world.bldgs[p.in] : null;
    let h = '';
    const btn = (cmd, cls, ico, label, extra = '', dis = false, small = '') => `<button class="act" data-cmd="${cmd}" ${extra} ${dis ? 'disabled' : ''}><span aria-hidden="true">${ico}</span>${esc(label)}${small ? `<small>${esc(small)}</small>` : ''}</button>`;
    const pe = this.state.selPet != null ? sim.pets[this.state.selPet] : null;
    if (pe && !pe.away) {
      const mine = pe.owner === p.id, own = pe.owner != null ? sim.byId[pe.owner] : null, at = p.in != null ? sim.world.bldgs[p.in] : null;
      el.innerHTML = `<h3>${esc(pe.name)}</h3><p class="hint">${esc(PET_KINDS[pe.kind].label)} · ${mine ? 'yours' : own ? esc(first(own.name)) + "'s" : 'stray'} · food ${Math.round(pe.needs.food)} · play ${Math.round(pe.needs.play)}</p>` +
        btn('pet', '', '🤚', 'Pet them', `data-pet="pet:${pe.id}"`) + btn('pet', '', '🎾', 'Play', `data-pet="play:${pe.id}"`) + (mine ? btn('pet', '', '🍖', 'Feed', `data-pet="feed:${pe.id}"`, false, '$3') + (at && at.kind === 'clinic' ? btn('pet', '', '💉', 'Vet check-up', `data-pet="vet:${pe.id}"`, false, '$40') : '') : '') + `<button class="act" data-cmd="select">✕ Deselect</button>`;
      return;
    }
    if (p.arrested) {
      const left = Math.max(0, Math.ceil((p.arrested - sim.t) / 1440)), S = p.sentence, I = p.inmate, serving = inPrison(sim, p);
      let h = `<h3>${serving ? 'Serving time' : 'In custody'}</h3><p class="hint">Held at ${esc(bname(sim, p.in))}${left > 1 ? ', about ' + left + ' days to go' : ''}. Time passes until release. You can switch to someone else from the Property tab.</p>`;
      if (serving && I) h += this.meter('Behaviour', I.behave, '#3fa59a') + this.meter('Respect inside', I.resp, '#7a4ad0', 0, 100) + `<div class="kv"><span>Crew</span><b>${I.crew ? PRISON_CREWS[I.crew - 1] : 'none'}${I.shiv ? ' · armed' : ''}</b></div><div class="kv"><span>Sentence</span><b>${S.days} days${S.credit ? ', ' + S.credit.toFixed(1) + ' off' : ''}</b></div>`;
      const pb = (w, ic, l, id = '', small = '', dis = false) => btn('', '', ic, l, `data-prison="${w}${id !== '' ? ':' + id : ''}"`, dis, small);
      if (serving) h += pb('work', '\u{1F9FA}', 'Work a shift', '', '$12') + pb('study', '\u{1F4D6}', 'Study') + pb('parole', '⚖', 'Ask for parole') + pb('lawyer', '\u{1F4BC}', 'Hire a lawyer', '', '$150', !!(I && I.lawyer)) + (I && !I.crew ? pb('join', '\u{1F91D}', 'Sit with the Brotherhood', 1) + pb('join', '\u{1F91D}', 'Sit with the Wolves', 2) : '') + pb('shiv', '\u{1F5E1}', 'Get a shiv', '', '$30', !!(I && I.shiv)) + (p.crime ? pb('trade', '\u{1F4B0}', 'Trade inside') : '');
      el.innerHTML = h + btn('crime', '', '\u{1F4AA}', 'Work out in the yard', 'data-crime="train"') + btn('crime', '', '\u{1F91D}', 'Make contacts', 'data-crime="contacts"') + btn('crime', '', '\u{1F6AA}', 'Try to escape', 'data-crime="escape"'); return;
    }
    if (sel && sel !== p) {
      const r = rel(p, sel, false);
      h += `<h3>Actions · ${esc(first(sel.name))}</h3><p class="hint">${esc(roleLabel(this.sim, sel.role) || '')} · ${esc(relLabel(r, sel))}</p>`;
      for (const [v, l, ico] of VERBS) h += btn('verb', '', ico, l, `data-verb="${v}" data-tid="${sel.id}"`);
      h += `<button class="act" data-more>…<span></span>More${this.more ? ' ▴' : ' ▾'}</button>`;
      if (this.more) {
        if (sel.age >= 18) { h += btn('verb', '', '♥', 'Ask on a date (park)', `data-verb="date" data-tid="${sel.id}" data-arg="2"`) + btn('verb', '', '🎁', 'Give a gift', `data-verb="gift" data-tid="${sel.id}"`, false, '$20'); }
        const leads = Object.keys(p.know).map(Number).map(i => sim.facts[i]).filter(f => f && !f.public && !f.subjects.includes(sel.id)).slice(-4);
        h += leads.length ? leads.map(f => btn('verb', '', '📣', 'Tell: ' + short(factText(sim, f)), `data-verb="gossip" data-tid="${sel.id}" data-arg="${f.id}"`)).join('') : '<p class="hint">You have no leads to share yet.</p>';
        const asks = Object.keys(p.know).map(Number).map(i => sim.facts[i]).filter(f => f && !f.public).slice(-4);
        h += asks.map(f => btn('verb', '', '🔍', 'Ask: ' + short(factText(sim, f)), `data-verb="ask" data-tid="${sel.id}" data-arg="${f.id}"`)).join('');
        if (sel.age >= 18 && sel !== p) h += CLAIMS.map(v => btn('verb', '', '⚖', `Take to court for $${v}`, `data-court="sue:${sel.id}" data-n="${v}"`, false, '$' + FILING_FEE)).join('');
        if (p.crime && sel.age >= 18 && sel !== p) h += `<button class="act" data-crime="sample:${sel.id}"><span aria-hidden="true">\u{1F48A}</span>Offer a sample</button><button class="act" data-crime="loan:${sel.id}" data-n="200"><span aria-hidden="true">\u{1F4B5}</span>Lend $200 (owed $250)</button>`;
        if (sel.age >= 6 && sel !== p) h += `<button class="act" data-life="switch:${sel.id}"><span aria-hidden="true">\u{1F3AD}</span>Play as ${esc(first(sel.name))}</button>`;
        if (sel.name === 'Walt Brennan') h += `<button class="act" data-tab="career">📰 Pitch a story</button>`;
      }
      h += `<button class="act" data-cmd="select">✕ Deselect</button>`;
    } else {
      h += '<h3>Actions</h3>';
      if (b) {
        const folk = insideWith(sim), Q = queueOf(sim), S = SERVICES[b.kind];
        if (S) h += `<div class="sec">At the counter</div><div class="btns"><button class="btn dim" data-staff="serve">${esc(S.name.charAt(0).toUpperCase() + S.name.slice(1))}${S.cost ? ' $' + S.cost : ''}</button>${Q.length ? '<button class="btn dim" data-staff="yield">Yield your place (10 min)</button>' : ''}</div><p class="hint">${esc(S.blurb)}. ${S.need ? `+${S.amount} ${esc(S.need)} (capped at 100); you are at ${Math.round(p.needs[S.need])}` : `+${S.amount} ${esc(S.skill)} skill`}. ${Q.length ? `${Q.length} in the queue; the first is served next.` : 'No queue right now.'} The Here verbs are the slower, cheaper counterpart.</p>`;
        if (folk.length) h += '<div class="sec">Who is inside</div>' + folk.map(n => `<button class="row" data-person="${n.id}"><span class="sw" style="background:${n.look.jacket}"></span><span><b>${esc(n.name)}</b><small>${esc(roleLabel(sim, n.role) || '')} · ${n.job && n.job.bid === b.id ? 'on shift' : n.staffWhy === 'covering' ? 'covering the counter' : 'in the room'}</small></span></button>`).join('') + `<div class="btns">${folk.map(n => `<button class="btn dim" data-staff="greet:${n.id}" aria-label="Say hello to ${esc(n.name)}">Say hello to ${esc(first(n.name))}</button>`).join('')}<button class="btn dim" data-staff="look">Look around</button></div>`;
        const home = b === p.home, k = b.kind;
        if (home) { h += btn('here', '', '🛏', 'Sleep', 'data-what="sleep"') + btn('here', '', '🍳', 'Cook and eat', 'data-what="eat"') + btn('here', '', '🚿', 'Freshen up', 'data-what="shower"') + btn('here', '', '🎵', 'Relax', 'data-what="relax"') + btn('here', '', '⌨', 'Write copy', 'data-what="gig"', false, `$${38 + p.level * 4}`); }
        if (k === 'gym') h += btn('here', '', '\u{1F3CB}', 'Work out', 'data-what="workout"', false, `$${GYM_FEE}`);
        if (k === 'clinic') h += btn('here', '', '\u2695', 'See the doctor', 'data-what="doctor"', false, `$${DOCTOR_FEE}`);
        if ((k === 'gunshop' || (k === 'hardware' && !sim.world.bldgs.some(b2 => b2.kind === 'gunshop'))) && p.age >= 18) h += Object.entries(WEAPONS).filter(([w, W]) => W.price && w !== 'smg').map(([w, W]) => btn('', '', '\u{1F52B}', 'Buy a ' + W.name.toLowerCase(), `data-gun="buylegal:${w}"`, false, '$' + Math.round(W.price * 1.15))).join('');
        if ((k === 'police' || k === 'hall') && p.age >= 21 && sim.laws.guns !== 'free') h += btn('', '', '\u{1F4DC}', 'Apply for a firearms licence', 'data-gun="licence"', licenceValid(sim, p), '$' + LICENCE_FEE);
        if (k === 'school' && p.age < 18) h += btn('here', '', '\u{1F392}', 'Go to class', 'data-what="school"');
        if (k === 'diner') h += btn('here', '', '🍽', 'Order a meal', 'data-what="eat"', false, '$11');
        if (k === 'market') h += btn('here', '', '🛒', 'Buy food', 'data-what="eat"', false, '$9') + btn('here', '', '🤫', 'Pocket something', 'data-what="steal"');
        if (k === 'books') h += btn('here', '', '🤫', 'Pocket a book', 'data-what="steal"');
        h += btn('leave', '', '🚪', 'Leave');
        if (!home && !['diner', 'market', 'books', 'gym', 'clinic', 'school', 'gunshop', 'hardware'].includes(k)) h += '<p class="hint">Click someone to talk. Click the EXIT mat to leave.</p>';
        else h += '<p class="hint">Click someone in the room to act on them.</p>';
      } else h += '<p class="hint">Click a person to talk, a building to go inside, or the ground to walk.</p>';
    }
    this.refocus(el, h);
  }

  // ----- dialog -----
  showResult({ npc, verb, res }) {
    const sim = this.sim, n = sim.byId[npc], el = this.$('dialog');
    const e = res.eff || {}, chips = [];
    if (e.aff) chips.push(`<span class="${e.aff < 0 ? 'neg' : ''}">Affinity ${e.aff > 0 ? '+' : ''}${e.aff.toFixed(0)}</span>`);
    if (e.fam) chips.push(`<span>Familiarity +${e.fam.toFixed(0)}</span>`);
    if (e.success === true && verb === 'flirt') chips.push('<span>They said yes</span>'); if (e.success === false && verb === 'flirt') chips.push(`<span class="neg">Turned down (${Math.round((e.p || 0) * 100)}% chance)</span>`);
    if (e.success === true && verb === 'help') chips.push(`<span>+$${e.money}</span>`); if (e.success === false && verb === 'help') chips.push('<span class="neg">Not this week</span>');
    if (e.declined) chips.push('<span class="neg">Declined</span>'); if (e.cost) chips.push(`<span class="neg">-$${e.cost} at ${e.where}</span>`); if (e.where && !e.cost) chips.push(`<span class="info">${e.where}</span>`);
    if (e.corroborated) chips.push('<span>Second source: reliability up</span>');
    if (e.need) chips.push(`<span class="neg">Needs: ${esc(e.need)}</span>`);
    if (e.stage) chips.push(`<span class="info">${e.stage === 'ended' ? 'Relationship ended' : 'Stage: ' + esc(e.stage)}</span>`);
    if (e.dates) chips.push(`<span>Dates together: ${e.dates}</span>`);
    if (e.cheating) chips.push('<span class="neg">Someone may find out</span>');
    if (e.guests) chips.push(`<span>${e.guests} guests</span>`);
    if (e.moved) chips.push('<span class="info">They moved in</span>');
    for (const id of res.learned || []) chips.push(`<span class="info">New lead: ${esc(short(factText(sim, sim.facts[id])))}${sim.facts[id].distorted ? '' : ''}</span>`);
    el.innerHTML = `<div class="ph" style="display:flex;justify-content:space-between;border-bottom:3px solid var(--ink);margin-bottom:6px"><b>${esc(n.name)}</b><button class="x" data-close="dialog" aria-label="Close">×</button></div>` +
      (res.lines || []).map(l => `<div class="line"><b>${esc(first(nm(sim, l.who)))}</b><p>${esc(l.text)}</p></div>`).join('') + (chips.length ? `<div class="eff">${chips.join('')}</div>` : '') + '<div class="btns"><button class="btn" data-close="dialog">Continue</button></div>';
    el.classList.remove('hidden');
  }

  // ----- right panel -----
  renderPanel() {
    this.lastPanel = this.sim.t;
    const el = this.$('panel'); if (el.classList.contains('hidden')) return;
    const sim = this.sim, p = sim.player, T = this.tab; let title = TABS.find(x => x[0] === T)[1], body = '';
    if (T === 'people') body = this.person != null ? this.personSheet(this.person) : this.peopleList();
    else if (T === 'career') body = this.career();
    else if (T === 'property') body = this.property() + this.packBlock() + this.garage();
    else if (T === 'business') body = this.business();
    else if (T === 'city') body = this.city();
    else if (T === 'journal') body = this.journal();
    else if (T === 'settings') body = this.settings();
    this.refocus(el, `<div class="ph"><h2>${esc(title)}</h2><button class="x" data-x aria-label="Close panel">×</button></div><div class="body">${body}</div>`);
    if (T === 'city') this.drawCountyMap();
  }
  meter(label, v, c = '#e09e4d', lo = 0, hi = 100) { const pct = Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); return `<div class="meter"><span>${label}</span><div class="bar"><i style="width:${pct}%;--c1:${c}"></i></div><b>${Math.round(v)}</b></div>`; }
  peopleList() {
    const sim = this.sim, p = sim.player, rows = Object.keys(p.rel).map(Number).map(id => sim.byId[id]).filter(Boolean).sort((a, b) => (rel(p, b).fam + rel(p, b).aff) - (rel(p, a).fam + rel(p, a).aff));
    if (this.netMode) return this.networkView();
    return `<div class="btns"><button class="btn" data-net="list">List</button><button class="btn dim" data-net="graph">Network</button></div><p class="hint">${rows.length} people you know. Click one to see how it stands.</p>` + rows.map(n => { const r = rel(p, n); return `<button class="row" data-person="${n.id}"><span class="sw" style="background:${n.look.jacket}"></span><span><b>${esc(n.name)}</b><small>${esc(roleLabel(this.sim, n.role) || '')} · ${esc(relLabel(r, n))}</small></span><span class="r">${this.whereIs(n)}</span></button>`; }).join('');
  }
  whereIs(n) { const sim = this.sim; if (n.arrested) return 'in custody'; if (n.in != null) return esc(bname(sim, n.in)); return 'outside'; }
  personSheet(id) {
    const sim = this.sim, p = sim.player, n = sim.byId[id], r = rel(p, n, false) || { aff: 0, trust: 0, attr: 0, fam: 0 };
    const mems = n.mem.filter(m => m.with === p.id).slice(-3).reverse();
    const jobLine = n.job ? `${roleLabel(sim, n.job.role)} at ${bname(sim, n.job.bid)}` : (roleLabel(sim, n.role) || '');
    return `<button class="btn dim" data-person-back style="display:none"></button><div class="btns"><button class="btn dim" data-tab="people">← All people</button></div>
      <h3 style="margin:2px 0">${esc(n.name)}</h3><small>${n.age} · ${esc(n.stage)} · ${esc(jobLine)}</small>
      <div class="chips">${personality(n).map(([t, c]) => `<span class="chip ${c}">${t}</span>`).join('')}<span class="chip">${moodWord(n.mood)}</span></div>
      <div class="sec">Between you</div>${this.meter('Affinity', r.aff, '#e09e4d', -100, 100)}${this.meter('Trust', r.trust, '#3d6b64')}${this.meter('Attraction', r.attr, '#d6303a')}${this.meter('Familiarity', r.fam, '#8a7ad6')}
      <div class="kv"><span>Standing</span><b>${esc(relLabel(rel(p, n, false), n))}</b></div><div class="kv"><span>Home</span><b>${esc(bname(sim, n.home.id))}${n.unit ? ' ' + n.unit : ''}</b></div><div class="kv"><span>Right now</span><b>${esc(n.arrested ? 'in custody' : (n.label || n.act))}</b></div><div class="kv"><span>Where</span><b>${this.whereIs(n)}</b></div>
      ${this.romanceBlock(n)}
      ${this.familyBlock(n)}
      <div class="sec">What they remember about you</div>${mems.length ? mems.map(m => `<div class="ev"><time>${fmtDate(m.t)} ${fmtTime(m.t)}</time>${esc(m.text)}</div>`).join('') : '<p class="hint">Nothing yet.</p>'}`;
  }
  familyBlock(n) {
    const sim = this.sim, t = treeOf(sim, n), chip = x => x.alive === false ? `<span class="chip" title="Died aged ${x.age}">† ${esc(x.name)}</span>` : `<button class="chip warm" data-person="${x.id}">${esc(x.name)} <small>${x.age}</small></button>`;
    const gen = (l, a) => (a && a.length ? `<div class="kv" style="align-items:flex-start"><span>${l}</span><span class="chips" style="justify-content:flex-end">${a.map(chip).join('')}</span></div>` : '');
    const html = gen('Grandparents', t.gp) + gen('Parents', t.parents) + gen('Partner', t.spouse ? [t.spouse] : []) + gen('Siblings', t.sibs) + gen('Children', t.kids) + gen('Grandchildren', t.gk);
    return html ? `<div class="sec">Family tree</div>${html}` : '';
  }
  familyPanel() {
    const sim = this.sim, p = sim.player, sp = p.spouse != null ? sim.byId[p.spouse] : null, kids = (p.children || []).map(i => sim.byId[i]).filter(Boolean), exp = sim.preg.find(x => x.mother === p.id || x.father === p.id || (sp && (x.mother === sp.id || x.father === sp.id)));
    const t = treeOf(sim, p), chip = x => x.alive === false ? `<span class="chip">† ${esc(x.name)}</span>` : `<button class="chip warm" data-person="${x.id}">${esc(x.name)} <small>${x.age}</small></button>`;
    let h = '<div class="sec">Your family</div>';
    h += sp && sp.alive !== false ? `<div class="kv"><span>Spouse</span><b>${esc(sp.name)}</b></div>` : '<p class="hint">No spouse yet. Romance leads to marriage; a marriage can lead to children.</p>';
    h += kids.length ? `<div class="chips">${kids.map(chip).join('')}</div>` : '';
    h += t.parents.length ? `<div class="kv"><span>Parents</span><span class="chips">${t.parents.map(chip).join('')}</span></div>` : '';
    if (exp) { const d = Math.max(0, Math.ceil((exp.due - sim.t) / 1440)); h += `<div class="kv"><span>${exp.age ? 'Adoption' : 'Expecting'}</span><b>about ${d} days</b></div>`; }
    else if (sp && sp.alive !== false) h += `<div class="chips"><input id="babyname" type="text" maxlength="14" placeholder="Baby's first name (optional)" aria-label="Baby's name" style="flex:1;min-width:0"></div><div class="btns"><button class="btn" data-fam="try">Start a family</button></div><p class="hint">Needs a spouse who lives with you. A child is born after nine months, or adopted for $400 when neither of you can carry one.</p>`;
    for (const bid of p.inherited || []) { const b = sim.world.bldgs[bid]; h += `<div class="row" style="cursor:default"><span class="sw" style="background:${b.accent}"></span><span><b>${esc(b.name || b.title)}</b><small>Inherited${p.home === b ? ' · you live here' : ''}</small></span><span class="r">${p.home === b ? '' : `<button class="btn" data-fam="house:${bid}">Move in</button>`}</span></div>`; }
    h += this.dynastyBlock();
    return h;
  }
  petsBlock() {
    const sim = this.sim, p = sim.player, mine = petsOf(sim, p), sh = adoptionBuilding(sim), here = p.in != null && sim.world.bldgs[p.in] === sh;
    const bar = (l, v, c) => `<div class="meter"><span>${l}</span><div class="bar"><i style="width:${Math.round(v)}%;--c1:${c}"></i></div><b>${Math.round(v)}</b></div>`;
    let h = '<div class="sec">Your pets</div>' + (mine.length ? mine.map(x => `<div class="lead"><p>${esc(x.name)} <small>(${esc(PET_KINDS[x.kind].label)})</small></p>${bar('Food', x.needs.food, '#e0b24a')}${bar('Play', x.needs.play, '#3fa59a')}${bar('Rest', x.needs.rest, '#8a7ad6')}<div class="btns"><button class="btn" data-pet="feed:${x.id}">Feed $3</button><button class="btn dim" data-pet="play:${x.id}">Play</button><button class="btn dim" data-pet="pet:${x.id}">Pet</button></div></div>`).join('') : '<p class="hint">No pets yet. A pet gives you something to talk about with strangers and a reason to walk. Forget to feed one for two days and it runs away.</p>');
    h += `<div class="sec">${esc(sh ? (sh.name || sh.title) : 'Adoption')} (${sim.shelter.length} animals)</div>` + sim.shelter.map((a, i) => `<div class="row" style="cursor:default"><span class="sw" style="background:${a.look.coat}"></span><span><b>${esc(a.name)}</b><small>${esc(PET_KINDS[a.kind].label)}</small></span><span class="r"><button class="btn" data-pet="adopt:${i}" ${here ? '' : 'disabled title="Go to the shelter first"'}>Adopt $${a.fee}</button></span></div>`).join('') + (here ? '' : '<p class="hint">Visit the shelter to adopt (the clinic is used where a town has no shelter).</p>');
    return h;
  }
  romanceBlock(n) {
    const sim = this.sim, p = sim.player;
    if (n.age < 18 || n === p) return '';
    const c = coupleOf(sim, p, n), idx = c ? STAGES.indexOf(c.stage) : -1, r = rel(p, n, false) || { attr: 0 };
    const pills = ['Crush', ...STAGES.map(s => STAGE_LABEL[s])].map((l, i) => `<span class="chip ${i <= idx + 1 && (i > 0 || r.attr > 40 || c) ? 'warm' : ''}">${l}</span>`).join('');
    const v = (verb, label, arg, dis, small) => `<button class="btn ${dis ? 'dim' : ''}" data-cmd="verb" data-verb="${verb}" data-tid="${n.id}" ${arg !== undefined ? `data-arg="${arg}"` : ''}>${label}${small ? ` <small>${small}</small>` : ''}</button>`;
    let b = v('flirt', 'Flirt') + v('date', 'Date: diner', 0, false, '$24') + v('date', 'Date: cafe', 1, false, '$12') + v('date', 'Date: park', 2) + v('gift', 'Gift', undefined, false, '$20');
    if (c) { b += v('affection', 'Affection'); if (c.stage === 'dating') b += v('official', 'Make it official'); if (idx >= 1) b += v('movein', 'Move in'); if (c.stage === 'official') b += v('propose', 'Propose', undefined, false, '$200'); if (c.stage === 'engaged') b += v('marry', 'Marry', undefined, false, '$500'); b += v('breakup', 'Break up'); }
    const info = c ? `${STAGE_LABEL[c.stage]} for ${Math.max(0, Math.floor((sim.t - c.stageSince) / 1440))} days · ${c.dates} dates` : 'Not together';
    return `<div class="sec">Romance</div><div class="chips">${pills}</div><div class="kv"><span>Status</span><b>${esc(info)}</b></div><div class="btns">${b}</div>`;
  }
  career() {
    const sim = this.sim, p = sim.player, j = p.job, why = canStartShift(sim), hh = x => `${Math.floor(x) % 24}:${String(Math.round((x % 1) * 60)).padStart(2, '0')}`;
    let h = '<div class="sec">Day job</div>';
    if (j) h += `<div class="lead"><p>${esc(roleLabel(sim, j.role))} at ${esc(bname(sim, j.bid))}</p><div class="meta"><span>$${j.wage}/h</span><span>${hh(j.shift[0])} to ${hh(j.shift[1])}</span><span>Shifts ${j.shifts}</span><span>Strikes ${j.strikes}/3</span></div>${this.meter('Performance', j.perf, '#3fa59a')}<div class="btns"><button class="btn" data-job="shift" ${why ? 'disabled' : ''}>Start shift</button><button class="btn dim" data-job="quit">Quit</button></div>${why ? `<p class="hint">${esc(why)}</p>` : ''}</div>`;
    else h += '<p class="hint">No day job: you freelance. Apply below. A promotion comes after five good shifts; three missed or abandoned shifts get you fired.</p>';
    if (p.apps.length) h += p.apps.map(a => `<div class="ev">Waiting to hear: ${esc(a.role)} at ${esc(bname(sim, a.bid))} (${Math.round(a.odds * 100)}% odds)</div>`).join('');
    h += '<div class="sec">Skills</div>' + SKILLS.map(([k, l]) => `<div class="meter"><span>${l}</span><div class="bar"><i style="width:${p.skills[k]}%;--c1:#8a7ad6"></i></div><b>${Math.round(p.skills[k])}</b></div>`).join('');
    h += `<div class="btns">${SKILLS.map(([k, l]) => `<button class="btn dim" data-job="study" data-a="${k}">Study ${l}</button>`).join('')}</div><p class="hint">Study at home for +2 (free) or at the school for +7 ($30). Each takes two hours.</p>`;
    const vs = vacancies(sim);
    h += `<div class="sec">Vacancies (${vs.length})</div>` + (vs.length ? vs.map(s => { const o = odds(sim, s), [sk, min] = JOB_REQ[s.role] || ['service', 0], applied = p.apps.some(a => a.bid === s.bid && a.slot === s.slot); return `<div class="lead"><p>${esc(roleLabel(sim, s.role))} at ${esc(bname(sim, s.bid))}</p><div class="meta"><span>$${s.wage}/h</span><span>${hh(s.shift[0])} to ${hh(s.shift[1])}</span><span>wants ${sk} ${min}+</span><span>${Math.round(o * 100)}% odds</span></div><div class="btns"><button class="btn" data-job="apply" data-a="${s.bid}" data-b="${s.slot}" ${j || applied ? 'disabled' : ''}>${applied ? 'Applied' : 'Apply'}</button></div></div>`; }).join('') : '<p class="hint">Nothing open right now. People quit and get hired every few days.</p>');
    return h + '<div class="sec">Freelance journalism</div>' + this.journalism();
  }
  journalism() {
    const sim = this.sim, p = sim.player, walt = sim.npcs.find(n => n.name === 'Walt Brennan');
    const leads = Object.keys(p.know).map(Number).map(i => sim.facts[i]).filter(f => f && !f.public && f.kind !== 'story' && f.kind !== 'cleared').sort((a, b) => b.sev - a.sev);
    const lvl = p.level, xp = p.xp - (lvl - 4) * 100;
    let h = `<div class="kv"><span>Freelance journalist</span><b>Level ${lvl}</b></div>${this.meter('Experience', xp, '#8a7ad6', 0, 100)}${this.meter('Credibility', p.cred, '#3d6b64')}
      <p class="hint">Walt Brennan runs the Ledger (${walt.in != null ? 'at ' + esc(bname(sim, walt.in)) : 'out'}). He wants two sources and will not print a friend. Libel costs money and credibility.</p>
      <div class="sec">Leads you hold (${leads.length})</div>`;
    if (!leads.length) h += '<p class="hint">Talk to people. Ask about work. Rumours are leads, but a rumour is not a source.</p>';
    for (const f of leads) {
      const k = p.know[f.id], v = storyValue(sim, f), src = k.src != null ? nm(sim, k.src) : (k.direct ? 'you saw it' : 'unknown');
      h += `<div class="lead"><p>${esc(factText(sim, f))}</p><div class="meta"><span>Reliability ${(v.r * 100) | 0}%</span><span>Sources ${v.n}</span><span>From: ${esc(src)}</span><span>Pays ~$${v.pay}</span></div>
        <div class="bar" style="margin-bottom:6px"><i style="width:${v.r * 100}%;--c1:${v.r > .6 ? '#3d6b64' : '#bb4d24'}"></i></div>
        <div class="btns"><button class="btn" data-pub="ledger" data-fid="${f.id}">Pitch to Walt</button><button class="btn alt" data-pub="dispatch" data-fid="${f.id}" ${p.dispatch ? '' : 'disabled title="Launch the newsletter in Business"'}>Publish on Dispatch</button></div></div>`;
    }
    h += `<div class="sec">Stories filed</div><div class="kv"><span>Published</span><b>${sim.stats.stories}</b></div><div class="kv"><span>Freelance copy</span><b>at home, $${38 + lvl * 4} / 2 h</b></div>`;
    return h;
  }
  // what you carry: pockets, waistband, bag, suitcase; where the product and the gun are kept
  packBlock() {
    const sim = this.sim, p = sim.player; if (p.age < 6) return ''; const I = ensureInv(p), here = sim.world.bldgs[p.in], shop = here && ['market', 'hardware', 'gunshop', 'general'].includes(here.kind), home = p.home && p.in === p.home.id;
    const body = I.c.filter(c => c.at === 'body');
    let h = '<div class="sec">What you carry</div>';
    h += I.c.map(c => {
      const d = CONT[c.k], used = bulkOf(p, c.k), items = Object.entries(c.items), others = I.c.filter(o => o.k !== c.k && (o.at === 'body' || (o.at === 'barn' && p.in == null && p.barn)));
      let r = `<div class="kv"><span><b>${d.name}</b>${c.at === 'home' ? ' (at home)' : c.at === 'barn' ? ' (out of town)' : ''}</span><b>${used}/${d.cap}</b></div>`;
      if (I.hide === c.k && p.crime && p.crime.stock) r += `<div class="ev">Product: ${p.crime.stock} units${looseProduct(p) ? ` (${looseProduct(p)} loose)` : ''}</div>`;
      if (I.gunAt === c.k && p.gun) r += `<div class="ev">Gun: ${WEAPONS[p.gun.kind].name}</div>`;
      r += items.map(([k, n]) => `<div class="kv"><span>${ITEMS[k].name}${n > 1 ? ' x' + n : ''} <small>${ITEMS[k].blurb || ''}</small></span><span>${c.at === 'body' || (c.at === 'barn' && p.in == null) ? (ITEMS[k].use ? `<button class="btn dim" data-inv="use:${k}:${c.k}">Use</button>` : '') + others.filter(o => roomIn(p, o.k) >= ITEMS[k].bulk).map(o => `<button class="btn dim" data-inv="move:${k}:${c.k}:${o.k}" title="Move to ${CONT[o.k].name}">→ ${CONT[o.k].name}</button>`).join('') : ''}<button class="btn dim" data-inv="drop:${k}:${c.k}">Drop</button></span></div>`).join('');
      if (!d.fixed) r += `<div class="btns">${c.at === 'body' ? `<button class="btn dim" data-inv="leave:${c.k}" ${home ? '' : 'disabled'}>Leave at home</button>` : `<button class="btn dim" data-inv="take:${c.k}" ${home ? '' : 'disabled'}>Take it</button>`}</div>`;
      return r;
    }).join('');
    if (p.crime) h += `<div class="sec">Where you hide the product</div><div class="btns">${body.map(c => `<button class="btn ${I.hide === c.k ? '' : 'dim'}" data-inv="hide:${c.k}">${CONT[c.k].name}</button>`).join('')}</div><p class="hint">Chosen well, a search can miss it. Product that does not fit is in plain sight. A suitcase is searched least, a waistband and pockets most.</p>`;
    if (p.gun) h += `<div class="sec">Where you keep the gun</div><div class="btns">${body.map(c => `<button class="btn ${I.gunAt === c.k ? '' : 'dim'}" data-inv="gunat:${c.k}">${CONT[c.k].name}</button>`).join('')}</div>`;
    if (isRural(sim) && p.age >= 16) h += `<div class="sec">Country work</div><div class="btns"><button class="btn dim" data-road="rustle">Rustle a calf</button><button class="btn dim" data-road="sell">Sell calves</button><button class="btn dim" data-road="rjoin">Join the ring $100</button></div><div class="sec">Honest country work</div><div class="btns"><button class="btn dim" data-road="farmwork">Farm work</button><button class="btn dim" data-road="atend">Tend your calves</button>${auctionOn(sim) ? '<button class="btn dim" data-road="abuy">Auction: buy a calf $210</button><button class="btn dim" data-road="asell">Auction: sell calves</button>' : ''}${fairOf(sim).on ? '<button class="btn dim" data-road="showcalf">Enter the livestock show $25</button>' : ''}</div><p class="hint">${this.ownLine()}</p>${this.fieldBlock()}<p class="hint">${this.rusticLine()}</p>${fairOf(sim).on ? '<div class="btns"><button class="btn dim" data-road="fairgame">Ring toss $20</button><button class="btn dim" data-road="fairfood">Funnel cake $8</button></div>' : ''}<div class="btns">${p.still ? `<button class="btn dim" data-road="brew">Brew a batch $30</button><button class="btn dim" data-road="bottle">Bottle it</button>` : `<button class="btn dim" data-road="still">Buy a still $120</button>`}<button class="btn dim" data-road="sellshine">Sell moonshine</button></div>${this.barnBlock()}<p class="hint">Needs a car with room in the trunk. Best at night. Calves cannot be hidden: sell them in another town, and watch for checkpoints.</p>`;
    h += `<div class="sec">Shop</div>` + (shop || (here && ['diner', 'cafe', 'bakery'].includes(here.kind)) ? `<div class="btns">${Object.entries(ITEMS).map(([k, it]) => `<button class="btn dim" data-inv="buy:${k}" title="${it.blurb || ''}">${it.name} $${it.price}</button>`).join('')}${Object.entries(CONT).filter(([k, d]) => !d.fixed && !contOf(p, k)).map(([k, d]) => `<button class="btn dim" data-inv="buyc:${k}">${d.name} $${d.price}</button>`).join('')}</div>` : '<p class="hint">Bags, a suitcase, food and tools are sold in the general store and the hardware store.</p>');
    return h;
  }
  fieldBlock() {
    const sim = this.sim, p = sim.player, F = p.field, d = Math.floor(sim.t / 1440), M = auctionOn(sim);
    let h = '<div class="sec">Your field</div>';
    if (!F) h += `<div class="btns"><button class="btn dim" data-road="fieldrent">Rent a field $150</button></div>`;
    else {
      h += `<div class="kv"><span>${F.crop ? esc(CROPS[F.crop].name) + (F.ready ? ': ready' : ': day ' + (d - F.planted) + ' of ' + CROPS[F.crop].days) : 'Fallow'}</span><b>${F.crop && !F.ready ? 'moisture ' + F.moist.toFixed(1) : F.ready ? F.yield + ' loads' : ''}</b></div>`;
      h += '<div class="btns">' + Object.keys(CROPS).map(k => `<button class="btn dim" data-road="plant${k}" ${F.crop || !inSeason(sim, k) ? 'disabled' : ''} title="${esc(CROPS[k].name)}, sown in ${CROPS[k].months.map(m => ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m]).join(', ')}">Sow ${esc(CROPS[k].name.toLowerCase())} $40</button>`).join('') + `<button class="btn dim" data-road="water">Water</button><button class="btn dim" data-road="harvest">Harvest</button></div>`;
    }
    if (F) h += `<div class="btns">${F.owned ? '<button class="btn dim" data-road="sellfield">Sell the land $1760</button>' : `<button class="btn dim" data-road="buyfield">Buy the land $2200</button><button class="btn dim" data-road="renewlease">Renew lease $100</button>`}${F.crop && !F.ready && !F.insured ? '<button class="btn dim" data-road="insure">Insure the crop $30</button>' : ''}</div><p class="hint">${F.owned ? 'You own the land.' : 'Leased: ' + Math.max(0, F.leaseEnd - d) + ' days left.'}${F.insured ? ' Insured.' : ''}${p.tractor ? ' <button class="btn dim" data-road="selltractor">Sell the tractor $540</button>' : ''}</p>`;
    h += `<div class="btns"><button class="btn dim" data-road="sellcrop">Sell crops${M ? ' (market day)' : ''}</button>${p.tractor ? '' : '<button class="btn dim" data-road="tractor">Buy a tractor $900</button>'}${p.hand ? '<button class="btn dim" data-road="fire">Let the hand go</button>' : '<button class="btn dim" data-road="hire">Hire a hand $12/day</button>'}${fairOf(sim).on ? '<button class="btn dim" data-road="rodeo">Rodeo $30</button>' : ''}</div><p class="hint">Sow by the season; rain helps and dry days stress a crop. Snow kills anything but winter wheat. ${p.tractor ? 'You have a tractor. ' : ''}${p.hand ? 'A hand tends the calves and waters the field. ' : ''}</p>`;
    return h;
  }
  ownLine() { const sim = this.sim, O = sim.player.owned || [], d = Math.floor(sim.t / 1440); return (harvestTime(sim) ? 'Harvest: farm work pays time and a half. ' : '') + (auctionOn(sim) ? 'The cattle auction is on today. ' : 'The cattle auction is on Saturdays. ') + (O.length ? `You are raising ${O.length}: ${O.map(c => (d - c.day >= 6 ? 'grown' : 'day ' + (d - c.day)) + ', care ' + c.care.toFixed(1) + (c.ribbon ? ', ribbon' : '')).join('; ')}.` : 'You are not raising any calves.'); }
  rusticLine() { const sim = this.sim, H = isRural(sim) ? herdOf(sim) : null, k = skyOf(sim); return `${esc(k.name)}. Farms about: ${sim.setting && sim.setting.farms != null ? sim.setting.farms : '?'}${H ? `, ${H.n} of ${H.max} calves in the pastures` : ''}. ${sim.ring ? 'Rustling ring heat ' + Math.round(sim.ring.heat) + '.' : ''}`; }
  // the barn, the big still and the other shiners in the county
  barnBlock() {
    const sim = this.sim, p = sim.player, B = p.bstill, R = sim.rivals ? sim.rivals.list : [];
    let h = '<div class="btns">' + (p.barn ? (B ? `<button class="btn dim" data-road="bbrew">Brew at the barn $60</button><button class="btn dim" data-road="bbottle">Bottle at the barn</button>` : `<button class="btn dim" data-road="bstill">Barn still $350</button>`) : `<button class="btn dim" data-road="barn">Rent a barn $200</button>`) + '</div>';
    if (p.barn) h += `<p class="hint">The barn is out of town, so be outdoors. Its loft holds 30 bulk and is searched least. ${B && B.batch ? `A batch is running (${Math.round(Math.max(0, B.ready - sim.t) / 1440 * 10) / 10} days).` : ''}</p>`;
    h += '<div class="sec">The other shiners</div><div class="btns"><button class="btn dim" data-road="rscout">Scout them</button><button class="btn dim" data-road="rtruce">Buy a truce</button><button class="btn dim" data-road="rsabotage">Smash a still</button><button class="btn dim" data-road="rtip">Tip the sheriff</button></div>';
    h += R.filter(r => r.known).map(r => `<div class="kv"><span>${esc(r.name)} <small>strength ${Math.round(r.strength * 100)}%</small></span><b>${r.truce > sim.t ? 'truce' : r.until > sim.t ? 'out of business' : r.grudge > 0 ? 'holds a grudge' : 'selling'}</b></div>`).join('') || '<p class="hint">Scout to learn who is selling in this county. Rivals undercut your price until you deal with them.</p>';
    return h;
  }
  garage() {
    const sim = this.sim, p = sim.player, free = sim.laws.guns === 'free', gn = p.gun; let h = '';
    if (p.age < 18) { h += p.age >= SCOOTER_MIN_AGE ? this.scooterBlock() : `<div class="sec">Cheap transport</div><p class="hint">At ${SCOOTER_MIN_AGE}: a $${SCOOTER_PRICE} scooter, about twice walking speed, outdoors only. Until then, walk or take the county bus.</p>`; return h; }
    h = '<div class="sec">Arms</div>';
    h += free ? '<p class="hint">Farm country: no licence, no questions. Anyone can buy a gun and carry it.</p>' : `<div class="kv"><span>Firearms licence</span><b>${licenceValid(sim, p) ? 'valid' : 'none'}</b></div><p class="hint">Apply at the police station or Town Hall ($${LICENCE_FEE}; a record or recent trouble means a refusal). Buy at the gun shop with a licence; anything else is the black market.</p>`;
    h += `<div class="kv"><span>You carry</span><b>${gn ? WEAPONS[gn.kind].name + ', ' + gn.ammo + ' rounds' + (gn.legal ? '' : ' (illegal)') : 'nothing'}</b></div>`;
    if (free) h += '<div class="btns">' + Object.entries(WEAPONS).filter(([, W]) => W.price).map(([w, W]) => `<button class="btn dim" data-gun="buylegal:${w}">${W.name} $${Math.round(W.price * 1.15)}</button>`).join('') + `<button class="btn dim" data-gun="ammo" ${!gn ? 'disabled' : ''}>Ammo $${AMMO_COST}</button><button class="btn dim" data-gun="drop" ${!gn ? 'disabled' : ''}>Put it away</button></div>`;
    else h += `<div class="btns"><button class="btn dim" data-gun="ammo" ${!gn ? 'disabled' : ''}>Ammo $${AMMO_COST}</button><button class="btn dim" data-gun="drop" ${!gn ? 'disabled' : ''}>Put it away</button></div>`;
    if (p.age >= 16) {
      const c = p.car; h += '<div class="sec">Garage</div>' + (c ? `<div class="kv"><span>Your car</span><b><span class="sw" style="display:inline-block;width:12px;height:12px;border:2px solid #2a1a21;background:${c.color};vertical-align:middle"></span> ${c.stolen ? 'stolen' : 'yours'}</b></div>` : '<p class="hint">No car. A used one is $' + CAR_PRICE + '; or take one that is not yours.</p>');
      h += '<div class="btns">' + (c ? `<button class="btn" data-car="drive">${p.driving ? 'Park' : 'Drive'}</button><button class="btn dim" data-car="sell">Sell</button>` : `<button class="btn dim" data-car="buy">Buy $${CAR_PRICE}</button><button class="btn dim" data-car="steal">Steal one</button>`) + '</div><p class="hint">Driving is about four times walking speed, outdoors. Park to go inside. A stolen car is hot for three days.</p>';
    }
    h += this.scooterBlock();
    return h;
  }
  scooterBlock() {
    const p = this.sim.player;
    if (p.age < SCOOTER_MIN_AGE) return '';
    const ride = p.scooter ? `<button class="btn" data-car="scoot" ${p.in != null ? 'disabled title="Go outside first; scooters stay on the street."' : ''}>${p.scooting ? 'Park scooter' : 'Ride scooter'}</button><button class="btn dim" data-car="sellscooter">Sell scooter $${Math.round(SCOOTER_PRICE * 0.6)}</button>` : `<button class="btn dim" data-car="buyscooter">Buy scooter $${SCOOTER_PRICE}</button>`;
    return `<div class="sec">Cheap transport</div><div class="btns">${ride}</div><p class="hint">A scooter is $${SCOOTER_PRICE} from age ${SCOOTER_MIN_AGE}, about twice walking speed, outdoors only, and uses a little energy as you ride. People wait at the kerb for cars; you choose for yourself.</p>`;
  }
  property() {
    const sim = this.sim, p = sim.player, t = sim.t, d = new Date(Date.UTC(2026, 9, 13 + dayOf(t))), next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)), days = Math.round((next - d) / 864e5);
    const nb = sim.npcs.filter(n => n.home === p.home && n !== p);
    return `<h3 style="margin:2px 0">${esc(p.home.name)} ${esc(p.unit)}</h3><small>Third floor, a window onto ${esc(sim.world.waterName || 'the river')} and a poster of ${esc(sim.world.landmarkName || 'the lighthouse')}.</small>
      <div class="sec">Money</div><div class="kv"><span>Balance</span><b>$${Math.round(p.money).toLocaleString()}</b></div><div class="kv"><span>Rent</span><b>$850 / month</b></div><div class="kv"><span>Next rent</span><b>in ${days} days (Nov 1)</b></div>
      <div class="sec">Your building</div>${nb.map(n => `<button class="row" data-person="${n.id}"><span class="sw" style="background:${n.look.jacket}"></span><span><b>${esc(n.name)}</b><small>${esc(n.unit || '')} · ${esc(roleLabel(sim, n.role) || '')}</small></span></button>`).join('')}
      ${this.familyPanel()}
      ${this.petsBlock()}
      <p class="hint">At home you can sleep, cook, wash, relax or write copy. Renovating and buying property come in Milestone 2.</p>`;
  }
  business() {
    const sim = this.sim, p = sim.player, cl = creditLimit(sim, p), btn = (cls, data, label, dis, title) => `<button class="btn ${cls}" data-biz="${data}" ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`;
    let h = `<div class="sec">The Maple Dispatch</div>` + (p.dispatch ? `<div class="kv"><span>Subscribers</span><b>${p.subs}</b></div><div class="kv"><span>Income</span><b>$${Math.round(p.subs * 0.4)} / day</b></div><p class="hint">Stories you publish here grow it if they are true and shrink it if they are wrong.</p>` : `<p class="hint">A newsletter of your own: no editor, lower pay, all the risk.</p><div class="btns"><button class="btn" data-act="launch" ${p.money < 150 ? 'disabled' : ''}>Launch for $150</button></div>`);
    h += '<div class="sec">Money and loans</div>' + `<div class="kv"><span>Cash</span><b>$${Math.round(p.money)}</b></div><div class="kv"><span>Owed to the bank</span><b>$${Math.round(p.debt || 0)} of $${cl}</b></div><div class="btns">${[500, 2000].map(v => `<button class="btn dim" data-biz="borrow:0" data-n="${v}" ${(p.debt || 0) + v > cl ? 'disabled' : ''}>Borrow $${v}</button>`).join('')}${[500, 2000].map(v => `<button class="btn dim" data-biz="repay:0" data-n="${v}" ${!(p.debt > 0) ? 'disabled' : ''}>Repay $${v}</button>`).join('')}</div><p class="hint">About 18% a year. Stay below zero for two weeks with a debt and the bank sells your businesses and rentals.</p>`;
    const mine = ownedBy(sim, p);
    if (mine.length) {
      h += '<div class="sec">Your businesses</div>';
      for (const id of mine) {
        const b = sim.world.bldgs[id], z = sim.biz[id], k = sim.kinds[b.kind], ic = investCost(sim, b), hr = hoursOf(sim, b), staff = staffOf(sim, id), vac = slotsOf(sim).filter(s => s.bid === id && s.holder == null && !KEY.has(s.role)).length;
        const hi = z.hshift ? (z.hshift[0] > 0 ? 0 : 2) : 1, fmt = x => (x % 24) + ':00';
        h += `<div class="lead"><p><b>${esc(b.name || b.title)}</b> <small>level ${z.level || 1} · $${Math.round(z.today)} today · about $${Math.round(dailyProfit(sim, id, z.avg == null ? 300 : z.avg))} a day · $${Math.round(z.profit || 0)} so far</small></p>
          <div class="kv"><span>Prices</span><span>${btn('dim', 'price:' + id + '" data-n="-1', '−')} <b>${Math.round((z.priceMul || 1) * 100)}%</b> ${btn('dim', 'price:' + id + '" data-n="1', '+')}</span></div>
          <div class="kv"><span>Hours ${fmt(hr[0])} to ${fmt(hr[1])}</span><span>${HOURS.map(([l], i) => `<button class="btn ${hi === i ? '' : 'dim'}" data-biz="hours:${id}" data-n="${i}">${l}</button>`).join(' ')}</span></div>
          <div class="kv"><span>Wages</span><span>${btn('dim', 'wage:' + id + '" data-n="-1', '−')} <b>${Math.round((z.wageMul || 1) * 100)}%</b> ${btn('dim', 'wage:' + id + '" data-n="1', '+')}</span></div>
          ${staff.map(n => `<div class="kv"><span>${esc(n.name)} <small>${esc(roleLabel(sim, n.job.role))} · $${n.job.wage}/h</small></span>${KEY.has(n.job.role) ? '<small>manager</small>' : btn('dim', 'fire:' + n.id, 'Let go')}</div>`).join('')}
          <div class="btns">${vac ? btn('', 'hire:' + id, `Hire (${vac} open)`) : ''}${btn('', 'invest:' + id, `Improve $${ic}`, (z.level || 1) >= 3 || p.money < ic)}${btn('dim', 'sell:' + id, 'Sell')}</div></div>`;
      }
      h += '<p class="hint">Customers pick between shops by price, quality, staffing and distance, so a dear or understaffed shop loses trade to its rivals. You keep takings less 30% for stock, wages and $40 upkeep.</p>';
    }
    h += this.underworld();
    if (sim.mafia && sim.mafia.demand) { const d = sim.mafia.demand; h += `<div class="sec">A visitor</div><div class="lead"><p><b>${esc(bname(sim, d.bid))}</b> <small>protection, $${d.amt} a month, answer by day ${Math.floor(d.until / 1440) - Math.floor(sim.t / 1440)} from now</small></p><div class="btns"><button class="btn" data-mob="pay" ${p.money < d.amt ? 'disabled' : ''}>Pay $${d.amt}</button><button class="btn dim" data-mob="refuse">Refuse</button></div><p class="hint">A man in a good coat says it would be a shame if anything happened to your shop.</p></div>`; }
    const opts = startOptions(sim), full = mine.length >= MAX_OWNED;
    h += '<div class="sec">Start a business</div><p class="hint">Choose the trade you want to open. The lease goes on the first vacant shop of that kind in this town; its staff stay on, and the till takes a little more than a bought shop.</p><div class="btns">'
      + opts.flatMap(o => o.places.length ? o.places.map(bid => { const b = sim.world.bldgs[bid]; return `<button class="btn dim" data-biz="start:${o.key}:${bid}" aria-disabled="${full || p.money < o.cost || p.age < 18}" title="${esc(o.blurb)}; up to ${Math.round((o.perk - 1) * 100)}% more takings with ${esc(o.skill)} skill">${esc(o.name)} $${o.cost} - ${esc(b.street || 'the street')}</button>`; }) : [`<button class="btn dim" data-biz="start:${o.key}">${esc(o.name)} $${o.cost} (no vacancy)</button>`]).join('') + '</div>';
    h += `<p class="hint">${opts.map(o => `${esc(o.name)}: ${esc(o.blurb)}, up to ${Math.round((o.perk - 1) * 100)}% more takings with your ${esc(o.skill)} skill (${o.places.length} vacant)`).join('; ')}. Lease prices follow how busy the shop is; a bank loan is in Money and loans.</p>`;
    if (full) h += '<p class="hint">You already run ' + MAX_OWNED + ' businesses. Sell one first.</p>';
    h += '<div class="sec">Town businesses</div>';
    for (const b of sim.world.bldgs) {
      const k = sim.kinds[b.kind]; if (!k.hours) continue; const bz = sim.biz[b.id], open = isOpen(sim, b, sim.t), staff = sim.npcs.filter(n => n.job && n.job.bid === b.id).length, inside = sim.npcs.filter(n => n.in === b.id).length;
      const est = b.kind in OWNABLE && bz.owner == null && !bz.closed ? Math.round(dailyProfit(sim, b.id, bz.avg == null ? 300 : bz.avg)) : null;
      const buy = est != null ? btn('dim', 'buy:' + b.id, `Buy $${bizPrice(sim, b)}`, p.money < bizPrice(sim, b), `Expected ${est >= 0 ? 'profit' : 'loss'}: $${Math.abs(est)} a day`) + `<br><small>${est >= 0 ? '+' : '−'}$${Math.abs(est)}/day</small>` : bz.owner === p.id ? '<small>yours</small>' : '';
      h += `<div class="row" style="cursor:default"><span class="sw" style="background:${b.accent}"></span><span><b>${esc(b.name || b.title)}</b><small>${bz.closed ? 'Closed down' : (open ? 'Open' : 'Closed') + ` · ${staff} staff · ${inside} inside`}${bz.priceMul && bz.priceMul !== 1 ? ` · prices ${Math.round(bz.priceMul * 100)}%` : ''}</small></span><span class="r">$${Math.round(bz.today)} today<br>${bz.visits} visits<br>${buy}</span></div>`;
    }
    const mineH = housesOf(sim, p), vacant = freeHomes(sim).filter(f => f.b.kind === 'house' && f.b.landlord == null && !f.unit).slice(0, 6);
    h += '<div class="sec">Your properties</div>';
    h += mineH.length ? mineH.map(b => { const res = sim.npcs.filter(n => n.home === b && !n.isPlayer), live = p.home === b; return `<div class="lead"><p><b>${esc(b.name || b.title || 'House')}</b> <small>${live ? 'you live here' : res.length ? 'let to ' + esc(res[0].name.split(' ').slice(1).join(' ') || res[0].name) + ' (' + res.length + ')' : b.rent ? 'listed, empty' : 'empty'}${b.income ? ' · $' + b.income + ' collected' : ''}</small></p><div class="kv"><span>Rent a month</span><span>${RENTS.map(r => `<button class="btn ${b.rent === r ? '' : 'dim'}" data-biz="rent:${b.id}" data-n="${r}">${r}</button>`).join(' ')}${b.rent ? `<button class="btn dim" data-biz="rent:${b.id}" data-n="0">Unlist</button>` : ''}</span></div><div class="btns">${live || res.length ? '' : btn('dim', 'sellhouse:' + b.id, 'Sell')}</div></div>`; }).join('') : '<p class="hint">No houses of your own yet. Buy an empty one below, then set a rent: a household that can afford it moves in and pays on the 1st. Two months behind and they are evicted.</p>';
    if (vacant.length) h += vacant.map(f => `<div class="row" style="cursor:default"><span class="sw" style="background:${f.b.accent}"></span><span><b>${esc(f.b.name || f.b.title || 'House')}</b><small>Empty house</small></span><span class="r">${btn('dim', 'buyhouse:' + f.b.id, `Buy $${housePrice(f.b)}`, p.money < housePrice(f.b))}</span></div>`).join('');
    return h;
  }
  // the calendar: today's date, the holiday if there is one, what you can do, and what comes next
  holidayBlock() {
    const sim = this.sim, p = sim.player, day = Math.floor(sim.t / 1440), h = todayHoliday(sim), nx = upcoming(sim), sale = saleOnDay(day);
    let out = `<div class="sec">${h ? esc(h.name) : 'The calendar'}</div>`; if (sale) out += `<div class="kv"><span>${esc(sale.name)}</span><b>${Math.round(sale.off * 100)}% off in the shops</b></div>`;
    if (h) {
      out += `<p class="hint">${esc(h.blurb)}${h.major ? ' The shops, offices and schools are closed.' : ''}</p><div class="btns"><button class="btn" data-cal="celebrate">Celebrate</button>`;
      if (h.id === 'thanksgiving' || h.id === 'xmas') out += '<button class="btn dim" data-cal="dinner">Host dinner $40</button>';
      if (h.id === 'halloween' || h.id === 'easter') out += (p.age >= 4 && p.age <= 13 ? `<button class="btn dim" data-cal="trickortreat">${h.id === 'easter' ? 'Egg hunt' : 'Trick or treat'}</button>` : `<button class="btn dim" data-cal="candy">Buy sweets $8</button><button class="btn dim" data-cal="handout">${h.id === 'easter' ? 'Hide eggs for the children' : 'Hand out sweets'}</button>`);
      out += '</div>';
      if (h.gift) { const rows = Object.keys(p.rel).map(Number).map(id => sim.byId[id]).filter(n => n && n.alive !== false && n !== p).sort((a, b) => (rel(p, b).fam + rel(p, b).aff) - (rel(p, a).fam + rel(p, a).aff)).slice(0, 6); out += '<div class="sec">Give a gift ($25)</div><div class="btns">' + rows.map(n => `<button class="btn dim" data-cal="gift:${n.id}">${esc(first(n.name))}</button>`).join('') + '</div>'; }
    } else if (nx) out += `<div class="kv"><span>Next: ${esc(nx.name)}</span><b>in ${nx.inDays} day${nx.inDays > 1 ? 's' : ''}</b></div>`;
    const br = termBreak(day); if (br) out += `<div class="kv"><span>School</span><b>${esc(br.name)}</b></div>`;
    out += this.milestoneBlock();
    const bd = birthdaysToday(sim); if (bd.length) { out += '<div class="sec">Birthdays today</div>'; out += bd.includes(p) ? '<p class="hint">It is your birthday.</p><div class="btns"><button class="btn dim" data-cal="bparty">Throw a party $60</button></div>' : ''; out += '<div class="btns">' + bd.filter(n => n !== p && rel(p, n, false)).slice(0, 6).map(n => `<button class="btn dim" data-cal="bgift:${n.id}">${esc(first(n.name))} turns ${n.age + 1}: $20</button>`).join('') + '</div>'; }
    return out;
  }
  milestoneBlock() {
    const sim = this.sim, p = sim.player, day = Math.floor(sim.t / 1440), ho = todayHoliday(sim); let o = '';
    const f = funeralToday(sim); if (f) o += `<div class="sec">Funeral today</div><p class="hint">${esc(f.name)}, ${f.age}. The service is between ten and two.</p><div class="btns"><button class="btn dim" data-mile="funeral">Attend</button><button class="btn dim" data-mile="flowers">Send flowers $15</button><button class="btn dim" data-mile="eulogy">Speak</button></div>`;
    const a = anniversaryOf(sim); if (a) o += `<div class="sec">Anniversary</div><p class="hint">Year ${a.years} with ${esc(first(a.spouse.name))}.</p><div class="btns"><button class="btn dim" data-mile="anniversary">Dinner out $30</button></div>`;
    const b = termBreak(day); if (b && b.id === 'summer' && p.age >= 14 && p.age <= 21 && !p.job) o += '<div class="btns"><button class="btn dim" data-mile="summerjob">Summer job $35</button></div>';
    if (ho && PARADE_DAYS.has(ho.id)) {
      const open = hourOf(sim.t) >= 11 && hourOf(sim.t) < 13;
      o += `<p class="hint">Parade on Main Street, eleven to one: ${esc(PARADE_FLOATS[ho.id].join(', '))}.${open ? ' The floats are on the street now.' : ' Watch for it at noon.'}</p>`;
      o += `<div class="btns"><button class="btn dim" data-mile="parade" ${open ? '' : 'disabled title="The parade is at noon, eleven to one."'}>Watch the parade</button></div>`;
    }
    return o;
  }
  // the cemetery: stones from the town's funerals, flowers that wilt, and four small things to do there
  cemeteryBlock() {
    const sim = this.sim, p = sim.player, c = sim.world.cemetery, graves = cemGraves(sim);
    if (!c) return '';
    const day = Math.floor(sim.t / 1440), weeds = cemWeeds(sim), at = cemAt(sim), fresh = g => (g.flowers || []).filter(f => day - f.day < CEM_FLOWER_DAYS);
    const blk = sim.world.blocks.find(b => c.x >= b.x0 && c.x <= b.x1 && c.y >= b.y0 && c.y <= b.y1);
    const zone = blk ? (ZONES[blk.zone] || {}).name || blk.zone : 'the park';
    const dist = Math.round(Math.hypot(c.x - p.x, c.y - p.y)), tip = 'Walk to the cemetery first (City tab)';
    let o = `<div class="sec">The cemetery</div><p class="hint">${graves.length} stone${graves.length === 1 ? '' : 's'} in ${esc(zone)}'s quiet corner, about ${dist} tile${dist === 1 ? '' : 's'} from you. ${at ? 'You are standing among them.' : 'Walk out to the plot to visit one.'} ${weeds > 7 ? `Weeds are taking hold (${weeds} days untended).` : 'The plot is tidy.'}</p>`;
    const cc = sim.cemetery, left = cc.visitDay === day ? Math.max(0, CEM_VISITS_PER_DAY - cc.visitCount) : CEM_VISITS_PER_DAY;
    o += `<p class="hint">${left} of ${CEM_VISITS_PER_DAY} visits left today: a stranger's lifts your mood, a family stone is quieter but the family notices. After 14 days untended the weeds halve what a family makes of a visit or flowers.</p>`;
    o += `<div class="btns"><button class="btn dim" data-cem="walk">Walk to the cemetery</button><button class="btn dim" data-cem="tend" ${at ? '' : `disabled title="${tip}"`}>Tend the plot</button></div>`;
    const mine = g => g.kin.includes(p.id) || (p.rel[g.id] && p.rel[g.id].fam > 0);
    if (graves.some(g => mine(g) && !g.inscribed)) o += `<div class="sec">Words for a stone ($${CEM_STONE}, family only, permanent)</div><p class="hint">Choose the words, then cut them on the stone you want. Once cut, they cannot be changed.</p><select id="cemphrase" aria-label="Epitaph" style="min-height:44px;border:2.5px solid var(--ink);border-radius:3px;background:#fff;padding:2px 6px;font:inherit">${CEM_EPITAPHS.map((e, i) => `<option value="${i}" ${i === (this.cemPhrase || 0) ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>`;
    const recent = graves.slice().sort((a, b) => (mine(b) - mine(a)) || b.day - a.day).slice(0, 8);
    for (const g of recent) {
      const fl = fresh(g);
      o += `<div class="row" style="cursor:default"><span class="sw" style="background:${g.founder ? '#c9c2ae' : '#e8dfc8'}"></span><span><b>${esc(g.name)}</b><small>${mine(g) ? 'family stone' : g.founder ? 'founding stone' : 'town stone'} · ${g.age} · ${esc(cemDate(g.day))} · "${esc(g.epitaph)}"${fl.length ? ` · ${fl.length} bunch${fl.length === 1 ? '' : 'es'} of flowers` : ''}${g.visits ? ` · visited ${g.visits} time${g.visits === 1 ? '' : 's'}` : ''}</small></span></div>`;
      o += `<div class="btns"><button class="btn dim" data-cem="visit:${g.plot}" ${at && left ? '' : `disabled title="${at ? 'No visits left today. Come back tomorrow.' : tip}"`}>Visit</button><button class="btn dim" data-cem="flowers:${g.plot}" ${at ? '' : `disabled title="${tip}"`}>Flowers $${CEM_FLOWERS}</button>`;
      if (mine(g) && !g.inscribed) o += `<button class="btn dim" data-cem="stone:${g.plot}" ${at ? '' : `disabled title="${tip}"`}>Cut the words $${CEM_STONE}</button>`;
      o += '</div>';
    }
    if (graves.length > recent.length) o += `<p class="hint">... and ${graves.length - recent.length} older stone${graves.length - recent.length === 1 ? '' : 's'} among the plots.</p>`;
    return o;
  }
  // the town's own festival: three days a year, chosen by the land around it
  festivalBlock() {
    const f = festivalOf(this.sim); if (!f.id) return '';
    let o = `<div class="sec">${f.on ? esc(f.name) : `${esc(f.name)} (in ${f.startsIn} day${f.startsIn === 1 ? '' : 's'})`}</div>`;
    o += `<p class="hint">${esc(f.blurb)}. ${f.on ? `Day ${f.day + 1} of ${FEST_DAYS}; one occasion a year, nine in the morning to nine at night. Be out in the town.` : `The county fair still comes round every four weeks.`}</p>`;
    if (f.on) {
      const M = this.sim.player.fest || {}, day = Math.floor(this.sim.t / 1440), used = what => M[f.start + ':' + what + ':' + day];
      const odds = Math.round(festivalOdds(this.sim, f) * 100), prize = this.sim.player.festHelp === f.start ? Math.round(f.prize * 1.1) : f.prize;
      const btn = (what, label, title) => `<button class="btn dim" data-fest="${what}" ${used(what) ? 'disabled title="Done today. Come back tomorrow."' : `title="${title}"`}>${label}</button>`;
      o += `<div class="btns">${btn('join', 'Join in', 'Free; lifts fun and social, once a day')}${btn('feast', `Eat $${FEST_FEAST}`, `$${FEST_FEAST}; fills hunger, once a day`)}${btn('contest', `Enter ${esc(f.contest)} $${FEST_ENTRY}`, `$${FEST_ENTRY} entry, ${odds}% odds from your ${f.skill} skill, $${prize} prize`)}${btn('help', 'Help set up', '15 energy for affection and a better draw in the contest')}</div>`;
      o += `<p class="hint">The contest uses your ${esc(f.skill)} skill: ${odds}% odds, $${prize} if you win. ${this.sim.player.festHelp === f.start ? 'The organisers remember your help: +10% odds and prize.' : 'Help set up for a better draw.'} Each verb is once a day.</p>`;
    }
    return o;
  }
  weatherLine() { const sim = this.sim, k = skyOf(sim), f = fairOf(sim); return `<div class="kv"><span>Weather</span><b>${esc(k.name)}</b></div>` + (f.on ? `<div class="kv"><span>${esc(f.name)}</span><b>open, ${f.daysLeft} day${f.daysLeft > 1 ? 's' : ''} left</b></div>` : isRural(sim) ? `<div class="kv"><span>The fair</span><b>in ${f.startsIn} days</b></div>` : ''); }
  // the county map: the SHADW Terrain realm this town sits in, its other towns, and the ways to get there
  countyBlock() {
    const g = this.g, R = g.realm; if (!R) return ''; const c = R.county, here = R.current, sel = this.cSel && this.cSel !== here ? c.town(this.cSel) : null, p = this.sim.player;
    let h = this.weatherLine() + `<div class="sec">${esc(R.town.name)} · ${esc(c.phrase)}</div><canvas id="cmap" width="420" height="420" style="width:100%;max-width:420px;image-rendering:pixelated;border:2px solid #2a1a21;border-radius:8px;display:block;margin:0 auto" aria-label="Map of ${esc(c.phrase)}"></canvas>`;
    h += `<p class="hint">Terrain from SHADW: genome ${esc(c.genome.hash.slice(0, 12))}. Pale dots are towns you have reached. Roads are brown.</p>`;
    h += c.towns.map(t => { const seen = R.visited.has(t.id), r = t.id === here ? null : c.route(here, t.id); return `<button class="row" data-cty="${t.id}"><span class="sw" style="background:${t.id === here ? '#f6c91c' : seen ? '#fcf3df' : '#e0e0e8'}"></span><span><b>${esc(t.name)}</b><small>${t.size === 'large' ? 'Large town' : t.size === 'small' ? 'Small town' : 'Hamlet'} · ${t.setting ? t.setting.kind : ''}${seen ? '' : ' · not visited'}${r ? ' · ' + r.km + ' km' : ' · you are here'}</small></span></button>`; }).join('');
    const others = COUNTY_KEYS.filter(k => k !== c.key).map(k => R.getCounty(k).hub());
    h += `<div class="sec">Beyond the county line</div>` + others.map(t => { const q = R.plan(t.id, 'coach'); return `<button class="row" data-trav="${t.id}:coach" ${q.ok ? '' : 'disabled'} title="${esc(q.ok ? '' : q.text)}"><span class="sw" style="background:${R.visited.has(t.id) ? '#fcf3df' : '#e0e0e8'}"></span><span><b>${esc(t.name)}</b><small>${esc(COUNTY_DATA[t.county].phrase)} · ${t.setting ? t.setting.kind : ''} · coach, about 5 hours, $70${R.visited.has(t.id) ? '' : ' · not visited'}</small></span></button>`; }).join('') + '<p class="hint">The coach runs to the biggest town of each other county. The county line inspects what you carry.</p>';
    if (sel) { const pl = m => R.plan(sel.id, m); h += `<div class="sec">To ${esc(sel.name)}</div><p class="hint">${esc(skyOf(this.sim).name)} today: ${esc(skyOf(this.sim).blurb)}</p><div class="btns">` + Object.entries(MODES).filter(([m]) => m !== 'coach').map(([m, lab]) => { const q = pl(m), tr = R.quote(sel.id, m); const when = tr ? (tr.minutes < 90 ? tr.minutes + ' min' : (tr.minutes / 60).toFixed(1) + ' h') : ''; return `<button class="btn ${q.ok ? '' : 'dim'}" data-trav="${sel.id}:${m}" ${q.ok ? '' : 'disabled'} title="${esc(q.ok ? '' : q.text)}">${lab} · ${when}${tr && tr.cost ? ' · $' + Math.round(tr.cost) : ''}</button>`; }).join('') + '</div><p class="hint">Your money, skills and car come with you. Your job, crew and stash stay where they are; the town carries on without you.</p>'; }
    return h;
  }
  drawCountyMap() {
    const cv = this.$('cmap'), R = this.g.realm; if (!cv || !R) return; const sel = this.cSel && this.cSel !== R.current ? R.county.route(R.current, this.cSel) : null;
    this.cpts = drawCounty(cv.getContext('2d'), R.county, { w: cv.width, h: cv.height, here: R.current, visited: R.visited, route: sel });
    cv.onclick = e => { const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * cv.width / b.width, y = (e.clientY - b.top) * cv.height / b.height, hit = this.cpts.find(q => Math.hypot(q.x - x, q.y - y) <= q.r); if (hit) { this.cSel = hit.id; this.renderPanel(); } };
  }
  city() {
    const sim = this.sim, emp = sim.npcs.filter(n => n.job).length, adults = sim.npcs.filter(n => n.age >= 18 && n.age < 66).length;
    const mood = sim.npcs.reduce((s, n) => s + n.mood, 0) / sim.npcs.length, open = sim.cases.filter(c => c.open).length;
    const last = sim.news[sim.news.length - 1];
    let h = `<div class="kv"><span>World</span><b>${esc((SIZES[sim.size] || {}).label || sim.size)} · ${esc(sim.world.water || 'river')} · ${sim.world.W}x${sim.world.H}</b></div><div class="kv"><span>Population</span><b>${sim.npcs.length}</b></div><div class="kv"><span>Employed (of working age)</span><b>${emp} of ${adults}</b></div><div class="kv"><span>Town mood</span><b>${moodWord(mood)}</b></div><div class="kv"><span>Open police cases</span><b>${open}</b></div><div class="kv"><span>Arrests this week</span><b>${sim.stats.arrests}</b></div>`;
    h += '<div class="sec">Latest edition of the Ledger</div>' + (last ? last.items.map(i => `<div class="ev">${esc(factText(sim, sim.facts[i]))}</div>`).join('') : '<p class="hint">No edition yet. The paper prints at 6 AM.</p>');
    h = this.holidayBlock() + this.festivalBlock() + this.cemeteryBlock() + this.countyBlock() + h; h += this.courtBlock();
    const fires = trappedIn(sim); if (fires.length) h += '<div class="sec">Emergency</div>' + fires.map(b => `<div class="lead"><p><b>${esc(bname(sim, b.id))} is on fire</b> <small>${esc(fires.length ? sim.byId[b.fire.trapped[0]].name : '')} is trapped inside</small></p><div class="btns"><button class="btn" data-rescue="${b.id}">Rush in</button></div><p class="hint">Get close first. A fit player, and a firefighter, has better odds. Failing burns you.</p></div>`).join('');
    h += this.historyBlock();
    h += '<div class="sec">Neighbourhoods</div>';
    for (const [id, z] of Object.entries(ZONES)) { const bs = sim.world.bldgs.filter(b => b.zone === id), res = sim.npcs.filter(n => n.home.zone === id).length; h += `<div class="row" style="cursor:default"><span class="sw" style="background:linear-gradient(${z.a} 50%,${z.b} 50%)"></span><span><b>${z.name}</b><small>${bs.length} buildings · ${res} residents</small></span></div>`; }
    return h;
  }
  underworld() {
    const sim = this.sim, p = sim.player, U = sim.under, C = p.crime; if (!U) return '';
    if (p.age < 16) return '';
    if (!C) return `<div class="sec">Easy money</div><p class="hint">There is a trade in this town nobody talks about. Carrying for it pays well, until it does not. High risk of early death.</p><div class="btns"><button class="btn dim" data-crime="start">Ask around</button></div>`;
    const ch = sim.chase, bt = (w, l, extra = '', dis = false, id = '') => `<button class="btn dim" data-crime="${w}${id !== '' ? ':' + id : ''}" ${extra} ${dis ? 'disabled' : ''}>${l}</button>`, next = RANK_AT[Math.min(5, C.rank + 1)];
    const nm2 = id => { const n = sim.byId[id]; return n ? esc(n.name) : 'someone'; }, zn = z => esc((ZONES[z] || { name: z }).name), FAC = { fam: 'the Family', rival: 'the rival mob', player: 'you' };
    let h = `<div class="sec">The trade: ${RANKS[C.rank]}</div>`;
    if (ch) h += `<div class="lead"><p><b>The police are on you</b> <small>choose now</small></p><div class="btns"><button class="btn" data-crime="run">Run</button><button class="btn dim" data-crime="surrender">Surrender</button>${p.gun && p.gun.ammo > 0 ? '<button class="btn dim" data-crime="fight">Draw</button>' : ''}</div></div>`;
    if (C.sting && sim.t >= C.sting.t && sim.t <= C.sting.until) h += `<div class="lead"><p><b>A new buyer</b> <small>30 units, cash, at the gym</small></p><div class="btns"><button class="btn" data-crime="meetbuyer">Meet him</button><button class="btn dim" data-crime="declinebuyer">Walk away</button></div><p class="hint">He could be a trap.</p></div>`;
    if (U.contract) { const t = sim.byId[U.contract.target]; h += `<div class="lead"><p><b>A job from the Family</b> <small>${t ? esc(t.name) : 'someone'}, $${U.contract.pay}</small></p><div class="btns"><button class="btn" data-crime="hit">Do it</button><button class="btn dim" data-crime="declinehit">Say no</button></div><p class="hint">It is a killing. Odds depend on your fitness and heat.</p></div>`; }
    h += `<div class="kv"><span>Stock</span><b>${C.stock} units</b></div><div class="kv"><span>Street price (quality ${C.q || 1})</span><b>$${streetPrice(sim, C)}</b></div><div class="kv"><span>Share of the market</span><b>${Math.round(shareOf(sim, C) * 100)}%</b></div><div class="kv"><span>Heat</span><b>${Math.round(C.heat)}${C.heat > 45 ? ' (raids likely)' : ''}${C.bribe > sim.t ? ' · cop paid' : ''}</b></div><div class="kv"><span>Earned</span><b>$${Math.round(C.rev)}${C.rank < 5 ? ' of $' + next : ''}</b></div>`;
    h += this.meter('The Family', C.stand.fam, '#7a4ad0', -100, 100) + this.meter('Police (bought)', C.stand.police, '#3a78c8', -100, 100) + this.meter('The town', C.stand.town, '#3fa59a', -100, 100);
    h += '<div class="btns">' + bt('buy', `Buy 10 ($${Math.round(DRUG_COST * (1 - C.sup.fixer / 250) * 10)})`, 'data-n="10"') + bt('sell', 'Sell on the street') + bt('cook', 'Cook at home', '', !C.lab) + '</div>';
    h += '<div class="btns">' + bt('lab', C.lab >= 3 ? 'Lab: best' : C.lab ? `Upgrade lab ($${LAB_COST[C.lab + 1]})` : `Build a lab ($${LAB_COST[1]})`, '', C.rank < 2 || C.lab >= 3) + bt('smuggle', `Smuggle run ($${SMUGGLE_COST})`, '', C.rank < 2 || !!C.job) + bt('hire', `Hire a runner ($${HIRE_COST})`, '', C.rank < 2) + bt('launder', `Launder ($${LAUNDER_COST})`) + bt('quit', 'Walk away', '', C.rank >= 4) + '</div>';
    const gn = p.gun, WS = Object.entries(WEAPONS).filter(([, W]) => W.price);
    h += `<div class="sec">Armoury</div><div class="kv"><span>You carry</span><b>${gn ? WEAPONS[gn.kind].name + ', ' + gn.ammo + ' rounds' : 'nothing'}</b></div><div class="btns">` + WS.map(([k, w]) => `<button class="btn dim" data-gun="buy:${k}" ${(gn && gn.kind === k) || C.sup.fixer < w.need ? 'disabled' : ''}>${w.name} $${Math.round(w.price * (1 - C.sup.fixer / 300) * (p.gang ? 0.85 : 1))}${C.sup.fixer < w.need ? ' (fixer ' + w.need + ')' : ''}</button>`).join('') + `<button class="btn dim" data-gun="ammo" ${!gn ? 'disabled' : ''}>Ammo +${AMMO_PACK} $${AMMO_COST}</button></div><p class="hint">Carrying a gun when you are caught adds days to a sentence. Gunfights happen in the streets, and you can play them or leave them to chance.</p>`;
    h += '<div class="sec">Shipments</div>' + (C.ships && C.ships.length ? C.ships.map(s => `<div class="ev">${ROUTES[s.route].name}: ${s.units} units, in ${Math.max(0, Math.ceil((s.eta - sim.t) / 1440))} days${s.esc ? ', escorted' : ''}</div>`).join('') : '') + '<div class="btns">' + Object.entries(ROUTES).map(([k, R]) => `<button class="btn dim" data-ship="${k}:0" ${C.rank < R.rank || (C.ships || []).length >= 2 ? 'disabled' : ''} title="customs ${Math.round(customsOdds(sim, C, R) * 100)}%, hijack ${Math.round(hijackOdds(sim, C, R, 0) * 100)}%">${R.name} $${R.cost}</button>`).join('') + '</div><div class="btns">' + Object.entries(ROUTES).map(([k, R]) => `<button class="btn dim" data-ship="${k}:1" ${C.rank < R.rank || (C.ships || []).length >= 2 || !C.crew.length ? 'disabled' : ''}>+ escort $${R.cost + ESCORT_FEE}</button>`).join('') + `</div><p class="hint">Customs looks for it and rivals hijack it. A paid cop, a good smuggler and an escort all help. Scarcity pushes the street price up.</p>`;
    const st = standing(sim, p), bt2 = (w, l, dis = false, id = '') => `<button class="btn dim" data-crew="${w}${id ? ':' + id : ''}" ${dis ? 'disabled' : ''}>${l}</button>`;
    h += '<div class="sec">Belonging</div>';
    if (st) {
      const nxt = st.at[Math.min(st.at.length - 1, st.tier + 1)], top = st.tier >= st.names.length - 1;
      h += `<div class="kv"><span>${st.kind === 'family' ? 'The Family' : esc(st.g.name)}</span><b>${st.name}${st.leader ? ' (you lead it)' : ''}</b></div>` + (top ? '' : this.meter('Respect', st.resp, '#7a4ad0', 0, nxt)) + (st.leader ? '<p class="hint">Everyone below you pays you each day.</p>' : '');
      const need = st.kind === 'gang' ? 2 : 1;
      h += '<div class="btns">' + bt2('order', 'Recruit ($60)', st.tier < need, 'recruit') + bt2('order', 'Strike the rival ($100)', st.tier < need, 'strike') + bt2('order', 'Collect', st.tier < need, 'collect') + (st.leader || st.tier < (st.kind === 'gang' ? 3 : 2) ? '' : bt2('order', st.kind === 'gang' ? 'Challenge the boss' : 'Move on the don', false, 'challenge')) + (st.kind === 'family' && st.leader ? bt2('order', 'Peace', U.policy === 'peace', 'policy:peace') + bt2('order', 'War', U.policy === 'war', 'policy:war') : '') + '</div>';
      h += '<div class="btns">' + (!p.mob && C.rank >= 3 && C.stand.fam >= 40 ? '<button class="btn" data-crew="joinfamily">Join the Family</button>' : '') + '<button class="btn dim" data-crew="leave">Leave (it costs)</button></div>';
    } else h += '<div class="btns">' + U.gangs.map((g, i) => `<button class="btn dim" data-crew="joingang:${i + 1}">Join ${esc(g.name)}</button>`).join('') + (C.rank >= 3 && C.stand.fam >= 40 ? '<button class="btn" data-crew="joinfamily">Join the Family</button>' : '') + '</div>';
    const homes = [p.home, ...(p.inherited || []).map(id => sim.world.bldgs[id]).filter(b => b && b.kind === 'house')];
    h += '<div class="sec">Stash houses</div>' + homes.map(b => `<div class="row" style="cursor:default"><span><b>${esc(b.name || b.title || 'Home')}</b><small>${(C.stash && C.stash[b.id]) || 0} of 150 units</small></span><span class="r"><button class="btn dim" data-crime="stash:deposit:${b.id}" data-n="20" ${C.stock <= 0 ? 'disabled' : ''}>+20</button><button class="btn dim" data-crime="stash:withdraw:${b.id}" data-n="20" ${!(C.stash && C.stash[b.id]) ? 'disabled' : ''}>-20</button></span></div>`).join('') + '<p class="hint">A stash lets you hold more than you carry. Police and rivals both look for them: the bigger the heat and the stash, the likelier.</p>';
    h += '<div class="sec">Your contacts</div>' + [['fixer', 'The fixer', 'cheaper stock, bigger loads'], ['smuggler', 'The smuggler', 'safer runs'], ['chemist', 'The chemist', 'better product from a full lab']].map(([k, l, d]) => `<div class="row" style="cursor:default"><span><b>${l}</b><small>${d} · ${Math.round(C.sup[k])}/100</small></span><span class="r">${bt('meet', 'Meet $' + MEET_FEE, '', false, k)}</span></div>`).join('');
    const dl = C.crew.map(id => sim.byId[id]).filter(Boolean);
    if (dl.length) h += '<div class="sec">Your people</div>' + dl.map(n => { const d = C.dealers[n.id] || { zone: '', loyalty: 50, cut: 0.3 }; return `<div class="row" style="cursor:default"><span><b>${esc(n.name)}</b><small>${zn(d.zone)} · loyalty ${Math.round(d.loyalty)} · keeps ${Math.round(d.cut * 100)}%</small></span><span class="r">${bt('assign', 'Move', '', false, n.id)}${bt('pay', 'Raise', '', false, n.id)}</span></div>`; }).join('');
    h += '<div class="sec">Districts</div>' + Object.entries(U.turf).map(([z, T]) => `<div class="row" style="cursor:default"><span><b>${zn(z)}</b><small>${T.owner ? 'held by ' + FAC[T.owner] : 'contested'} · you ${Math.round(T.inf.player)} · Family ${Math.round(T.inf.fam)} · rival ${Math.round(T.inf.rival)}</small></span><span class="r">${bt('push', 'Push $' + PUSH_COST, '', C.rank < 2, z)}${bt('raid', 'Raid', '', !(p.gun && p.gun.ammo >= 6), z)}</span></div>`).join('');
    const mine = Object.values(U.cust || {}).filter(c => c.sup === 'player').sort((a, b) => b.loyalty - a.loyalty);
    h += `<div class="sec">Your customers (${mine.length} of ${Object.keys(U.cust || {}).length})</div>` + (mine.length ? mine.slice(0, 8).map(c => `<button class="row" data-person="${c.id}"><span><b>${nm2(c.id)}</b><small>needs ${Math.round(c.addict)} · loyalty ${Math.round(c.loyalty)} · wants quality ${c.taste}</small></span></button>`).join('') : '<p class="hint">None yet. Open a person card, More, Offer a sample. Happy customers tell their friends.</p>');
    h += '<div class="sec">Other work</div><div class="btns">' + bt('pickpocket', 'Pick a pocket') + bt('burgle', 'Burgle a house') + bt('scam', `Run a scam ($${SCAM_COST})`) + bt('heist', 'Plan a heist', '', C.rank < 3 || C.crew.length < 2) + bt('collect', 'Collect from shops') + bt('den', C.den ? 'Den: running' : `Open a den ($${DEN_COST})`, '', C.rank < 3 || C.den) + bt('bribe', `Pay off a cop ($${BRIBE_COP})`, '', false, 'cop') + '</div>';
    const pend = (sim.docket || []).filter(c => c.status === 'pending' && c.def === p.id);
    if (pend.length) h += '<div class="btns">' + pend.map(c => bt('bribe', `Fix hearing: ${esc(c.title)} ($${BRIBE_JUDGE})`, '', !!c.bribe, 'judge:' + c.id)).join('') + '</div>';
    if (C.loans.length) h += '<div class="sec">Out on loan</div>' + C.loans.map(l => `<div class="ev">${nm2(l.id)} owes $${l.owed}, due in ${Math.max(0, Math.ceil((l.due - sim.t) / 1440))} days</div>`).join('');
    h += `<p class="hint">${C.crew.length} runner${C.crew.length === 1 ? '' : 's'}${C.job ? ', a run is out' : ''}${C.lab ? ', lab level ' + C.lab : ''}. Runners keep their cut, the Family takes 15% until you are a boss, and the death risk climbs with every rank (a kingpin is shot at about 2% a day). Shots are fired where two sides both hold ground.</p>`;
    return h;
  }
  networkView() {
    const sim = this.sim, p = sim.player, g = egoGraph(sim, p, 22), W = 340, H = 340, cx = W / 2, cy = H / 2, order = ['family', 'romance', 'work', 'friend', 'crew', 'customer', 'crew2', 'enemy', 'known'];
    const nodes = g.nodes.slice().sort((a, b) => order.indexOf(a.t) - order.indexOf(b.t) || b.s - a.s), mx = Math.max(1, ...nodes.map(n => n.s)), pos = new Map();
    nodes.forEach((n, i) => { const a = -Math.PI / 2 + 2 * Math.PI * i / Math.max(1, nodes.length), r = 150 - 70 * Math.min(1, n.s / mx); pos.set(n.id, [cx + r * Math.cos(a), cy + r * Math.sin(a)]); });
    const col = t => TIE_COLOR[t] || '#8a8a8a', LAB = { family: 'Family', romance: 'Partner', work: 'Work', friend: 'Friend', crew: 'Your crew', customer: 'Customer', crew2: 'Linked (secret)', enemy: 'Enemy', known: 'Know' };
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Your network of people" style="max-width:420px;display:block;margin:0 auto"><circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="#00000014"/><circle cx="${cx}" cy="${cy}" r="80" fill="none" stroke="#00000014"/>`;
    for (const e of g.edges) { const a = pos.get(e.a), b = pos.get(e.b); if (a && b) svg += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col(e.t)}" stroke-width="1" opacity=".55" ${e.t === 'crew2' ? 'stroke-dasharray="4 3"' : ''}/>`; }
    for (const n of nodes) { const q = pos.get(n.id); svg += `<line x1="${cx}" y1="${cy}" x2="${q[0]}" y2="${q[1]}" stroke="${col(n.t)}" stroke-width="${n.t === 'known' ? 0.6 : 1.8}" opacity=".7"/>`; }
    for (const n of nodes) { const q = pos.get(n.id), ini = n.name.split(' ').map(w => w[0]).join('').slice(0, 2); svg += `<g data-person="${n.id}" style="cursor:pointer" tabindex="0" role="button" aria-label="${esc(n.name)}, ${LAB[n.t]}"><circle cx="${q[0]}" cy="${q[1]}" r="13" fill="${col(n.t)}" stroke="#2a1a21" stroke-width="2"/><text x="${q[0]}" y="${q[1] + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" style="pointer-events:none">${esc(ini)}</text><title>${esc(n.name)} (${LAB[n.t]})</title></g>`; }
    svg += `<circle cx="${cx}" cy="${cy}" r="17" fill="#f6c91c" stroke="#2a1a21" stroke-width="2.5"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#2a1a21">YOU</text></svg>`;
    const counts = {}; for (const n of nodes) counts[n.t] = (counts[n.t] || 0) + 1;
    const legend = order.filter(t => counts[t]).map(t => `<span class="chip" style="border-left:6px solid ${col(t)}">${LAB[t]} ${counts[t]}</span>`).join('');
    return `<div class="btns"><button class="btn dim" data-net="list">List</button><button class="btn" data-net="graph">Network</button></div>${svg}<div class="chips" style="margin-top:6px">${legend}</div><p class="hint">Lines between people are ties you can see: family, work, friendship, and anything you have learned about who answers to whom. Click a circle for their page.</p>` + nodes.slice(0, 8).map(n => `<button class="row" data-person="${n.id}"><span class="sw" style="background:${col(n.t)}"></span><span><b>${esc(n.name)}</b><small>${LAB[n.t]}${n.role ? ' · ' + esc(n.role) : ''}</small></span></button>`).join('');
  }
  courtBlock() {
    const sim = this.sim, p = sim.player, ct = courtBuilding(sim), dk = sim.docket || []; if (!ct) return '';
    const judge = judgeOf(sim), here = p.in === ct.id, mine = dk.filter(c => c.status === 'pending' && (c.def === p.id || c.plaintiff === p.id));
    let h = `<div class="sec">${esc(ct.name || ct.title)}</div><div class="kv"><span>On the bench</span><b>${judge ? esc(judge.name) : 'nobody'}</b></div><div class="kv"><span>Cases heard</span><b>${dk.filter(c => c.status === 'decided').length}</b></div>`;
    for (const c of mine) {
      const crim = c.kind === 'criminal' && c.def === p.id;
      h += `<div class="lead"><p><b>${esc(c.title)}</b> <small>${c.kind === 'criminal' ? 'charged' : 'claim $' + c.claim} · ${whenText(c.t)}</small></p>` +
        (crim ? `<div class="btns"><button class="btn ${c.plea === 'guilty' ? '' : 'dim'}" data-court="plea:${c.id}" data-n="0">Plead guilty</button><button class="btn ${c.plea === 'fight' ? '' : 'dim'}" data-court="plea:${c.id}" data-n="1">Fight it</button></div>` : '') +
        `<div class="btns"><button class="btn dim" data-court="lawyer:${c.id}" ${c.lawyer || p.money < LAWYER_FEE ? 'disabled' : ''}>${c.lawyer ? 'Lawyer hired' : 'Hire a lawyer $' + LAWYER_FEE}</button>${c.kind === 'smallclaims' ? `<button class="btn dim" data-court="withdraw:${c.id}">Withdraw</button>` : ''}</div><p class="hint">${here ? 'You are at the courthouse.' : 'Be at the courthouse when it is called, or the judge decides without you.'}</p></div>`;
    }
    const up = dk.filter(c => c.status === 'pending' && !mine.includes(c)).slice(0, 4), done = dk.filter(c => c.status === 'decided').slice(-5).reverse();
    if (up.length) h += '<div class="sec">On the docket</div>' + up.map(c => `<div class="ev"><time>${whenText(c.t)}</time>${esc(c.title)}${c.ground ? ' (' + esc(c.ground) + ')' : ''}</div>`).join('');
    if (done.length) h += '<div class="sec">Recent verdicts</div>' + done.map(c => `<div class="ev"><time>${esc(c.kind)}</time>${esc(c.title)}: ${esc(c.text || c.verdict || '')}</div>`).join('');
    return h + '<p class="hint">Hearings are public. Go to the courthouse to watch: the parties, witnesses and family come in, and the verdict is in the next Ledger. To sue someone, open their page, More, Take to court.</p>';
  }
  historyBlock() {
    const sim = this.sim, H = sim.history, p = sim.player, hall = sim.world.bldgs.find(b => b.kind === 'hall'), here = hall && p.in === hall.id, th = WTHEMES[sim.theme || 'river'];
    let h = `<div class="sec">${esc(th.name)} town · founded ${H.founded}</div><p class="hint">${esc(H.events[0].text)}</p>`;
    h += H.events.slice(1).map(e => { const known = H.read.includes(e.id); return `<div class="ev"><time>${e.year}</time>${known ? `<b>${esc(e.title)}</b> ${esc(e.text)}` : `<b>${esc(e.title)}</b> <i>(read the archive at the hall to learn more)</i>`}</div>`; }).join('');
    h += `<div class="btns"><button class="btn" data-hist="archive" ${here ? '' : 'disabled title="Go to the town hall first"'}>Read the archive (${H.read.length}/${H.events.length})</button></div>`;
    return h;
  }
  journal() {
    const sim = this.sim, evs = sim.events.filter(e => e.seen).slice(-60).reverse();
    return evs.length ? evs.map(e => `<div class="ev k-${e.kind}"><time>${fmtDate(e.t)} ${fmtTime(e.t)}</time>${esc(e.text)}</div>`).join('') : '<p class="hint">Nothing yet. Walk around, talk to people, go inside the Diner.</p>';
  }
  settings() {
    const g = this.g;
    let h = `<div class="sec">Display and keys</div><div class="btns"><button class="btn dim" data-set="fs:normal">Normal text</button><button class="btn dim" data-set="fs:large">Large text</button><button class="btn dim" data-set="keys">Keyboard help</button></div><p class="hint">Large text is remembered in this browser. Press ? for the keys; every panel control works with Tab, Enter and Space.</p>`;
    return h + `<div class="btns"><button class="btn" data-set="save">Save</button><button class="btn dim" data-set="load">Load</button><button class="btn alt" data-set="new">New world</button></div>
      <div class="sec">County (connected towns, sheriff version)</div><div class="btns">${COUNTY_KEYS.map(k => `<button class="btn ${g.realm && g.county === k ? '' : 'dim'}" data-set="county:${k}">${esc(COUNTY_DATA[k].phrase)}</button>`).join('')}</div><p class="hint">A county is a SHADW Terrain world: its towns are built when you first reach them and you can travel between. Your People and Career tabs read as the sheriff's county.</p>
      <div class="sec">Camera</div><div class="btns"><button class="btn dim" data-set="cam-city">City</button><button class="btn dim" data-set="cam-hood">Neighbourhood</button><button class="btn dim" data-set="cam-street">Street</button><button class="btn dim" data-set="follow">${g.renderer.follow ? 'Following you' : 'Follow you'}</button></div>
      <div class="sec">Share this world</div><textarea class="stbox" rows="3" readonly aria-label="Share code" onfocus="this.select()">${encodeShare(g.config())}</textarea>
      <div class="sec">Sound</div><div class="btns"><button class="btn dim" data-set="mute">${soundState().muted ? 'Unmute' : 'Mute'}</button><button class="btn dim" data-set="vol-">Quieter</button><button class="btn dim" data-set="vol+">Louder</button></div><p class="hint">Volume ${Math.round(soundState().vol * 100)}%. All sounds are made in your browser.</p>
      <div class="sec">World</div><div class="kv"><span>Seed</span><b>${g.seed}</b></div><div class="kv"><span>Replay hash</span><b>${g.hash()}</b></div>
      <p class="hint">The simulation is deterministic: the same seed and the same commands give the same town. Saving stores the seed and your commands, and loading replays them.</p>`;
  }
}
const short = s => (s.length > 42 ? s.slice(0, 40) + '…' : s);

const p_in = sim => sim.player.in != null;
