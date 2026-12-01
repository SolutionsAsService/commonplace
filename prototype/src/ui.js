import { C } from './theme.js';
import { ZONES, KINDS } from './data.js';
import { drawPerson } from './draw_people.js';
import { hourOf, dayOf, dowOf, rel, factText, clamp, bname, nm, first } from './state.js';
import { isOpen } from './sim.js';
import { storyValue } from './player.js';
import { SKIN, HAIR, HAIR_COL, JACKET } from './data.js';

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
    this.g = game; this.state = { selected: null, hover: null, hoverBld: null, hoverExit: false }; this.tab = 'life'; this.person = null; this.more = false; this.sig = ''; this.lastEv = 0; this.lastPanel = -1; this.lastNeeds = 0;
    this.$ = id => document.getElementById(id);
    this.buildTabs(); this.bind();
  }
  get sim() { return this.g.sim; }
  buildTabs() {
    this.$('tabs').innerHTML = TABS.map(([id, label, svg]) => `<button class="tab" data-tab="${id}" aria-label="${label}">${svg}<span>${label}</span></button>`).join('');
  }
  bind() {
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-tab],[data-cmd],[data-speed],[data-title],[data-x],[data-person],[data-pub],[data-more],[data-close],[data-act],[data-cr],[data-crgo]'); if (!t) return;
      const d = t.dataset;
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
      case 'select': this.state.selected = null; this.person = null; this.renderActions(true); break;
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
  toast(text) { if (!text) return; const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; const f = this.$('feed'); f.appendChild(el); while (f.children.length > 3) f.firstChild.remove(); setTimeout(() => el.remove(), 6200); }

  // ----- per-frame update (cheap; rebuilds only on change) -----
  update(force) {
    const sim = this.sim, p = sim.player, t = sim.t;
    this.$('dt').textContent = `${fmtDate(t)} ${fmtTime(t)}`;
    const h = hourOf(t); this.$('sun').classList.toggle('moon', h < 6 || h >= 19.5);
    document.querySelectorAll('.speeds button').forEach(b => b.classList.toggle('on', +b.dataset.speed === this.g.speed));
    const b = p.in != null ? sim.world.bldgs[p.in] : null;
    const zone = b ? b.zone : this.nearZone(p);
    this.$('where').innerHTML = `<b>Maplewood</b><small>${esc(b ? (b === p.home ? `${b.name} ${p.unit}` : (b.name || b.title)) : (this.nearBuilding(p) || 'Out on the street'))}</small>`;
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x.dataset.tab === this.tab));
    const sig = [this.state.selected, p.in, p.pending && p.pending.tid, this.more, Math.floor(t / 30), p.arrested ? 1 : 0, p.st].join('|');
    if (sig !== this.sig || force) { this.sig = sig; this.renderActions(); }
    if (t !== this.lastNeeds) { this.lastNeeds = t; if (t % 4 === 0 || force) this.renderNeeds(); }
    // events -> toasts, results -> dialog, alerts -> modal
    const evs = sim.events; for (let i = this.lastEv; i < evs.length; i++) { const e = evs[i]; if (e.seen && ['arrest', 'theft', 'romance', 'story', 'consequence', 'rent', 'biz', 'interview', 'case', 'learn', 'closed', 'faint', 'cleared', 'news'].includes(e.kind)) this.toast(e.text); }
    this.lastEv = evs.length;
    if (sim.results.length) { this.showResult(sim.results.shift()); this.renderPanel(); }
    if (sim.alerts.length && this.$('modal').classList.contains('hidden')) { const a = sim.alerts.shift(); this.modal(a.kind === 'arrest' ? 'Taken in' : 'A word with the police', a.text); }
    if (!this.$('panel').classList.contains('hidden') && (t - this.lastPanel >= 20 || force)) this.renderPanel();
  }
  // ----- character customisation (Style Guide sheet) -----
  openCreator() {
    const p = this.sim.player;
    this.cr = this.cr || { name: p.name, look: { ...p.look }, glasses: false, seed: this.g.seed, size: this.g.size };
    this.$('creator').classList.remove('hidden'); this.renderCreator();
  }
  crSet(spec) {
    const [k, v] = [spec.slice(0, spec.indexOf(':')), spec.slice(spec.indexOf(':') + 1)], L = this.cr.look;
    if (k === 'skin') L.skin = v; else if (k === 'hair') L.hair = v; else if (k === 'hairCol') L.hairCol = v; else if (k === 'eyes') L.eyes = v;
    else if (k === 'jacket') L.jacket = v; else if (k === 'mouth') L.mouth = v; else if (k === 'beard') L.beard = v === 'none' ? null : v;
    else if (k === 'glasses') this.cr.glasses = v === '1';
    else if (k === 'body') { const [h, w] = v.split(','); L.h = +h; L.wide = +w; }
    else if (k === 'size') this.cr.size = v;
    else if (k === 'dice') this.cr.seed = Math.floor(Math.random() * 90000) + 1000;
    this.renderCreator(true);
  }
  crGo(w) {
    if (w === 'cancel') { this.$('creator').classList.add('hidden'); return; }
    const nm = this.$('crname'), sd = this.$('crseed'); if (nm) this.cr.name = nm.value; if (sd) this.cr.seed = Math.max(1, Math.floor(+sd.value) || this.g.seed);
    this.$('creator').classList.add('hidden'); this.g.startWithLook(this.cr);
  }
  renderCreator(keepText) {
    const c = this.cr, L = c.look, el = this.$('creator');
    if (keepText) { const nm = this.$('crname'), sd = this.$('crseed'); if (nm) c.name = nm.value; if (sd && sd.value) c.seed = Math.floor(+sd.value) || c.seed; }
    const sw = (k, val, label, bg, on) => `<button class="sw-b ${on ? 'on' : ''}" data-cr="${k}:${val}" aria-label="${k} ${label}" aria-pressed="${!!on}" ${bg ? `style="background:${bg}"` : ''}>${bg ? '' : label}</button>`;
    const BODIES = [['0.94,0.9', 'Slim'], ['1,1', 'Average'], ['1.05,1.14', 'Sturdy'], ['0.88,1', 'Petite']];
    const EYES = ['#6b3a1a', '#3f9a4a', '#3a78c8', '#8a3fb0'];
    const HC = ['#4a2c1a', '#d9702a', '#f0c840', '#3a6fd0', '#7a4ad0', '#2a1a21', '#e8e4dc'];
    const MOUTH = [['neutral', 'Neutral'], ['smile', 'Smile'], ['grin', 'Grin'], ['angry', 'Cross'], ['sleepy', 'Sleepy']];
    el.innerHTML = `<h2>Character customisation</h2><div class="cr"><div><canvas id="crprev" width="420" height="560" aria-label="Preview of your character"></canvas></div><div>
      <div class="opt"><span>NAME</span><input id="crname" type="text" maxlength="28" value="${esc(c.name)}" aria-label="Name"></div>
      <div class="opt"><span>BODY</span><div class="sw-row">${BODIES.map(([v, l]) => sw('body', v, l, null, +v.split(',')[0] === L.h)).join('')}</div></div>
      <div class="opt"><span>SKIN</span><div class="sw-row">${SKIN.map(s => sw('skin', s, s, s, L.skin === s)).join('')}</div></div>
      <div class="opt"><span>HAIR</span><div class="sw-row">${HAIR.map(h => sw('hair', h, h, null, L.hair === h)).join('')}</div></div>
      <div class="opt"><span>HAIR COLOR</span><div class="sw-row">${HC.map(s => sw('hairCol', s, s, s, L.hairCol === s)).join('')}</div></div>
      <div class="opt"><span>EYES</span><div class="sw-row">${EYES.map(s => sw('eyes', s, s, s, L.eyes === s)).join('')}</div></div>
      <div class="opt"><span>FACIAL HAIR</span><div class="sw-row">${['none', 'stache', 'beard'].map(b => sw('beard', b, b, null, (L.beard || 'none') === b)).join('')}</div></div>
      <div class="opt"><span>OUTFIT</span><div class="sw-row">${JACKET.map(s => sw('jacket', s, s, s, L.jacket === s)).join('')}${sw('glasses', c.glasses ? '0' : '1', 'Glasses', null, c.glasses)}</div></div>
      <div class="opt"><span>EXPRESSION</span><div class="sw-row">${MOUTH.map(([m, l]) => sw('mouth', m, l, null, (L.mouth || 'smile') === m)).join('')}</div></div>
      <div class="opt"><span>WORLD SIZE</span><div class="sw-row">${[['hamlet', 'Hamlet'], ['small', 'Small town'], ['large', 'Large town']].map(([v, l]) => sw('size', v, l, null, (c.size || 'small') === v)).join('')}</div></div>
      <div class="opt"><span>WORLD SEED</span><div class="sw-row" style="flex-wrap:nowrap"><input id="crseed" type="number" min="1" value="${c.seed}" aria-label="World seed"><button class="sw-b" data-cr="dice:1" aria-label="Random seed">🎲</button></div></div>
      <div class="btns"><button class="btn" data-crgo="go">Start in Maplewood</button><button class="btn dim" data-crgo="cancel">Back</button></div></div></div>`;
    this.drawCrPreview();
  }
  drawCrPreview() {
    const cv = this.$('crprev'); if (!cv) return; const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
    x.fillStyle = '#bfe6a8'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(210, 500, 120, 22, 0, 0, 7); x.fill();
    const n = { id: 1, face: 1, cast: true, glasses: this.cr.glasses, look: { ...this.cr.look, pants: this.sim.player.look.pants } };
    drawPerson(x, { zoom: 8.2, dpr: 1.5, ink: 4.2 }, n, 210, 500, { t: 0 });
  }
  nearZone() { return null; }
  nearBuilding(p) { const sim = this.sim; for (const b of sim.world.bldgs) if (Math.abs(p.x - (b.x + b.w / 2)) < b.w / 2 + 2 && Math.abs(p.y - (b.y + b.h / 2)) < b.h / 2 + 1.6 && b.kind !== 'light') return `Outside ${b.name || b.title}`; return null; }
  modal(title, text) { this.g.prevSpeed = this.g.speed; this.g.setSpeed(0); const m = this.$('modal'); m.querySelector('.plate').innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button class="btn" data-close="modal">Continue</button></div>`; m.classList.remove('hidden'); }

  // ----- left column -----
  renderNeeds() {
    const p = this.sim.player, N = p.needs, health = clamp(55 + (N.hunger + N.energy + N.hygiene) / 3 * 0.45 - (N.hunger < 15 ? 25 : 0), 0, 100);
    const rows = [['heart', 'Health', health, '#d6303a'], ['food', 'Food', N.hunger, '#e0b24a'], ['bolt', 'Energy', N.energy, '#8a7ad6'], ['smile', 'Mood', p.mood, '#c9d24a'], ['drop', 'Hygiene', N.hygiene, '#4aa0b8'], ['people', 'Social', N.social, '#ab554c']];
    this.$('needs').innerHTML = rows.map(([i, l, v, c]) => `<div class="need" title="${l} ${Math.round(v)}">${ICON[i]}<div class="bar ${v < 20 ? 'low' : ''}" role="meter" aria-label="${l}" aria-valuenow="${Math.round(v)}"><i style="width:${Math.round(v)}%;--c1:${c}"></i></div></div>`).join('');
    this.$('pname').textContent = p.name; this.$('prole').textContent = `Journalist · Lv. ${p.level}`; this.$('pmoney').textContent = `$${Math.round(p.money).toLocaleString()}`;
    this.portrait();
  }
  portrait() {
    const cv = this.$('portrait'), x = cv.getContext('2d'), p = this.sim.player;
    x.clearRect(0, 0, 96, 96); x.fillStyle = '#3d6b64'; x.fillRect(0, 0, 96, 96); x.fillStyle = '#e09e4d'; x.beginPath(); x.arc(70, 24, 20, 0, 7); x.fill();
    const view = { zoom: 3.1, dpr: 1, ink: 2.4 }; drawPerson(x, view, { ...p, face: 1, id: 0, look: { ...p.look, h: 1 } }, 48, 118, { t: 0 });
  }
  renderActions(force) {
    const sim = this.sim, p = sim.player, el = this.$('actions'), sel = this.state.selected != null ? sim.byId[this.state.selected] : null;
    const b = p.in != null ? sim.world.bldgs[p.in] : null;
    let h = '';
    const btn = (cmd, cls, ico, label, extra = '', dis = false, small = '') => `<button class="act" data-cmd="${cmd}" ${extra} ${dis ? 'disabled' : ''}><span aria-hidden="true">${ico}</span>${esc(label)}${small ? `<small>${esc(small)}</small>` : ''}</button>`;
    if (p.arrested) { el.innerHTML = '<h3>In custody</h3><p class="hint">You are being held at Maplewood PD. Time passes until release.</p>'; return; }
    if (sel && sel !== p) {
      const r = rel(p, sel, false);
      h += `<h3>Actions · ${esc(first(sel.name))}</h3><p class="hint">${esc(sel.role || '')} · ${esc(relLabel(r, sel))}</p>`;
      for (const [v, l, ico] of VERBS) h += btn('verb', '', ico, l, `data-verb="${v}" data-tid="${sel.id}"`);
      h += `<button class="act" data-more>…<span></span>More${this.more ? ' ▴' : ' ▾'}</button>`;
      if (this.more) {
        const leads = Object.keys(p.know).map(Number).map(i => sim.facts[i]).filter(f => f && !f.public && !f.subjects.includes(sel.id)).slice(-4);
        h += leads.length ? leads.map(f => btn('verb', '', '📣', 'Tell: ' + short(factText(sim, f)), `data-verb="gossip" data-tid="${sel.id}" data-arg="${f.id}"`)).join('') : '<p class="hint">You have no leads to share yet.</p>';
        const asks = Object.keys(p.know).map(Number).map(i => sim.facts[i]).filter(f => f && !f.public).slice(-4);
        h += asks.map(f => btn('verb', '', '🔍', 'Ask: ' + short(factText(sim, f)), `data-verb="ask" data-tid="${sel.id}" data-arg="${f.id}"`)).join('');
        if (sel.name === 'Walt Brennan') h += `<button class="act" data-tab="career">📰 Pitch a story</button>`;
      }
      h += `<button class="act" data-cmd="select">✕ Deselect</button>`;
    } else {
      h += '<h3>Actions</h3>';
      if (b) {
        const home = b === p.home, k = b.kind;
        if (home) { h += btn('here', '', '🛏', 'Sleep', 'data-what="sleep"') + btn('here', '', '🍳', 'Cook and eat', 'data-what="eat"') + btn('here', '', '🚿', 'Freshen up', 'data-what="shower"') + btn('here', '', '🎵', 'Relax', 'data-what="relax"') + btn('here', '', '⌨', 'Write copy', 'data-what="gig"', false, `$${38 + p.level * 4}`); }
        if (k === 'diner') h += btn('here', '', '🍽', 'Order a meal', 'data-what="eat"', false, '$11');
        if (k === 'market') h += btn('here', '', '🛒', 'Buy food', 'data-what="eat"', false, '$9') + btn('here', '', '🤫', 'Pocket something', 'data-what="steal"');
        if (k === 'books') h += btn('here', '', '🤫', 'Pocket a book', 'data-what="steal"');
        h += btn('leave', '', '🚪', 'Leave');
        if (!home && !['diner', 'market', 'books'].includes(k)) h += '<p class="hint">Click someone to talk. Click the EXIT mat to leave.</p>';
        else h += '<p class="hint">Click someone in the room to act on them.</p>';
      } else h += '<p class="hint">Click a person to talk, a building to go inside, or the ground to walk.</p>';
    }
    el.innerHTML = h;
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
    else if (T === 'property') body = this.property();
    else if (T === 'business') body = this.business();
    else if (T === 'city') body = this.city();
    else if (T === 'journal') body = this.journal();
    else if (T === 'settings') body = this.settings();
    el.innerHTML = `<div class="ph"><h2>${esc(title)}</h2><button class="x" data-x aria-label="Close panel">×</button></div><div class="body">${body}</div>`;
  }
  meter(label, v, c = '#e09e4d', lo = 0, hi = 100) { const pct = Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); return `<div class="meter"><span>${label}</span><div class="bar"><i style="width:${pct}%;--c1:${c}"></i></div><b>${Math.round(v)}</b></div>`; }
  peopleList() {
    const sim = this.sim, p = sim.player, rows = Object.keys(p.rel).map(Number).map(id => sim.byId[id]).filter(Boolean).sort((a, b) => (rel(p, b).fam + rel(p, b).aff) - (rel(p, a).fam + rel(p, a).aff));
    return `<p class="hint">${rows.length} people you know. Click one to see how it stands.</p>` + rows.map(n => { const r = rel(p, n); return `<button class="row" data-person="${n.id}"><span class="sw" style="background:${n.look.jacket}"></span><span><b>${esc(n.name)}</b><small>${esc(n.role || '')} · ${esc(relLabel(r, n))}</small></span><span class="r">${this.whereIs(n)}</span></button>`; }).join('');
  }
  whereIs(n) { const sim = this.sim; if (n.arrested) return 'in custody'; if (n.in != null) return esc(bname(sim, n.in)); return 'outside'; }
  personSheet(id) {
    const sim = this.sim, p = sim.player, n = sim.byId[id], r = rel(p, n, false) || { aff: 0, trust: 0, attr: 0, fam: 0 };
    const mems = n.mem.filter(m => m.with === p.id).slice(-3).reverse();
    const jobLine = n.job ? `${n.job.role} at ${bname(sim, n.job.bid)}` : (n.role || '');
    return `<button class="btn dim" data-person-back style="display:none"></button><div class="btns"><button class="btn dim" data-tab="people">← All people</button></div>
      <h3 style="margin:2px 0">${esc(n.name)}</h3><small>${n.age} · ${esc(n.stage)} · ${esc(jobLine)}</small>
      <div class="chips">${personality(n).map(([t, c]) => `<span class="chip ${c}">${t}</span>`).join('')}<span class="chip">${moodWord(n.mood)}</span></div>
      <div class="sec">Between you</div>${this.meter('Affinity', r.aff, '#e09e4d', -100, 100)}${this.meter('Trust', r.trust, '#3d6b64')}${this.meter('Attraction', r.attr, '#d6303a')}${this.meter('Familiarity', r.fam, '#8a7ad6')}
      <div class="kv"><span>Standing</span><b>${esc(relLabel(rel(p, n, false), n))}</b></div><div class="kv"><span>Home</span><b>${esc(bname(sim, n.home.id))}${n.unit ? ' ' + n.unit : ''}</b></div><div class="kv"><span>Right now</span><b>${esc(n.arrested ? 'in custody' : (n.label || n.act))}</b></div><div class="kv"><span>Where</span><b>${this.whereIs(n)}</b></div>
      <div class="sec">What they remember about you</div>${mems.length ? mems.map(m => `<div class="ev"><time>${fmtDate(m.t)} ${fmtTime(m.t)}</time>${esc(m.text)}</div>`).join('') : '<p class="hint">Nothing yet.</p>'}`;
  }
  career() {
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
  property() {
    const sim = this.sim, p = sim.player, t = sim.t, d = new Date(Date.UTC(2026, 9, 13 + dayOf(t))), next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)), days = Math.round((next - d) / 864e5);
    const nb = sim.npcs.filter(n => n.home === p.home && n !== p);
    return `<h3 style="margin:2px 0">${esc(p.home.name)} ${esc(p.unit)}</h3><small>Third floor, window onto the river and the lighthouse poster.</small>
      <div class="sec">Money</div><div class="kv"><span>Balance</span><b>$${Math.round(p.money).toLocaleString()}</b></div><div class="kv"><span>Rent</span><b>$850 / month</b></div><div class="kv"><span>Next rent</span><b>in ${days} days (Nov 1)</b></div>
      <div class="sec">Your building</div>${nb.map(n => `<button class="row" data-person="${n.id}"><span class="sw" style="background:${n.look.jacket}"></span><span><b>${esc(n.name)}</b><small>${esc(n.unit || '')} · ${esc(n.role || '')}</small></span></button>`).join('')}
      <p class="hint">At home you can sleep, cook, wash, relax or write copy. Renovating and buying property come in Milestone 2.</p>`;
  }
  business() {
    const sim = this.sim, p = sim.player;
    let h = `<div class="sec">The Maple Dispatch</div>` + (p.dispatch ? `<div class="kv"><span>Subscribers</span><b>${p.subs}</b></div><div class="kv"><span>Income</span><b>$${Math.round(p.subs * 0.4)} / day</b></div><p class="hint">Stories you publish here grow it if they are true and shrink it if they are wrong.</p>` : `<p class="hint">A newsletter of your own: no editor, lower pay, all the risk.</p><div class="btns"><button class="btn" data-act="launch" ${p.money < 150 ? 'disabled' : ''}>Launch for $150</button></div>`);
    h += '<div class="sec">Town businesses</div>';
    for (const b of sim.world.bldgs) { const k = sim.kinds[b.kind]; if (!k.hours) continue; const bz = sim.biz[b.id], open = isOpen(sim, b, sim.t), staff = sim.npcs.filter(n => n.job && n.job.bid === b.id).length, inside = sim.npcs.filter(n => n.in === b.id).length; h += `<div class="row" style="cursor:default"><span class="sw" style="background:${b.accent}"></span><span><b>${esc(b.name || b.title)}</b><small>${open ? 'Open' : 'Closed'} · ${staff} staff · ${inside} inside</small></span><span class="r">$${Math.round(bz.today)} today<br>${bz.visits} visits</span></div>`; }
    return h;
  }
  city() {
    const sim = this.sim, emp = sim.npcs.filter(n => n.job).length, adults = sim.npcs.filter(n => n.age >= 18 && n.age < 66).length;
    const mood = sim.npcs.reduce((s, n) => s + n.mood, 0) / sim.npcs.length, open = sim.cases.filter(c => c.open).length;
    const last = sim.news[sim.news.length - 1];
    let h = `<div class="kv"><span>Population</span><b>${sim.npcs.length}</b></div><div class="kv"><span>Employed (of working age)</span><b>${emp} of ${adults}</b></div><div class="kv"><span>Town mood</span><b>${moodWord(mood)}</b></div><div class="kv"><span>Open police cases</span><b>${open}</b></div><div class="kv"><span>Arrests this week</span><b>${sim.stats.arrests}</b></div>`;
    h += '<div class="sec">Latest edition of the Ledger</div>' + (last ? last.items.map(i => `<div class="ev">${esc(factText(sim, sim.facts[i]))}</div>`).join('') : '<p class="hint">No edition yet. The paper prints at 6 AM.</p>');
    h += '<div class="sec">Neighbourhoods</div>';
    for (const [id, z] of Object.entries(ZONES)) { const bs = sim.world.bldgs.filter(b => b.zone === id), res = sim.npcs.filter(n => n.home.zone === id).length; h += `<div class="row" style="cursor:default"><span class="sw" style="background:linear-gradient(${z.a} 50%,${z.b} 50%)"></span><span><b>${z.name}</b><small>${bs.length} buildings · ${res} residents</small></span></div>`; }
    return h;
  }
  journal() {
    const sim = this.sim, evs = sim.events.filter(e => e.seen).slice(-60).reverse();
    return evs.length ? evs.map(e => `<div class="ev k-${e.kind}"><time>${fmtDate(e.t)} ${fmtTime(e.t)}</time>${esc(e.text)}</div>`).join('') : '<p class="hint">Nothing yet. Walk around, talk to people, go inside the Diner.</p>';
  }
  settings() {
    const g = this.g;
    return `<div class="btns"><button class="btn" data-set="save">Save</button><button class="btn dim" data-set="load">Load</button><button class="btn alt" data-set="new">New world</button></div>
      <div class="sec">Camera</div><div class="btns"><button class="btn dim" data-set="cam-city">City</button><button class="btn dim" data-set="cam-hood">Neighbourhood</button><button class="btn dim" data-set="cam-street">Street</button><button class="btn dim" data-set="follow">${g.renderer.follow ? 'Following you' : 'Follow you'}</button></div>
      <div class="sec">World</div><div class="kv"><span>Seed</span><b>${g.seed}</b></div><div class="kv"><span>Replay hash</span><b>${g.hash()}</b></div>
      <p class="hint">The simulation is deterministic: the same seed and the same commands give the same town. Saving stores the seed and your commands, and loading replays them.</p>`;
  }
}
const short = s => (s.length > 42 ? s.slice(0, 40) + '…' : s);
