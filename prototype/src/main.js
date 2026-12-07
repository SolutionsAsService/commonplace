import { createSim, tick, snapshotHash } from './sim.js';
import { walkOutdoors, enterBuilding, exitBuilding, walkInside, act, doHere, publish, launchDispatch, setLook, jobAction } from './player.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { hourOf } from './state.js';
import { petAction } from './pets.js';
import { historyAction } from './history.js';
import { familyAction } from './family.js';
import { bizAction } from './business.js';
import { lifeAction } from './dynasty.js';
import { courtAction } from './court.js';
import { mafiaAction } from './mafia.js';
import { crimeAction } from './crime.js';
import { fightAction, gunAction, crewAction } from './guns.js';
import { shipAction } from './smuggle.js';
import { carAction } from './vehicle.js';
import { prisonAction } from './prison.js';
import { setMuted, setVolume, soundState } from './sound.js';
import { WorldFight } from './world_fight.js';
import { rescueAction } from './emergency.js';
import { Studio, loadLibrary } from './studio.js';
import { applyEdit, EDIT_PHASE } from './worldedit.js';
import { spriteSheet, spriteMetrics, optionSheet, facingSheet } from './spritelab.js';

import { Realm } from './realm.js';
import { invAction } from './inventory.js';
import { roadAction } from './road.js';
import { holidayAction } from './holidays.js';
import { milestoneAction } from './milestones.js';
import { cemAction } from './cemetery.js';
import { festivalAction } from './festivals.js';
import { staffAction } from './staff.js';
const MS = [0, 230, 110, 40];
const SAVE_KEY = 'commonplace.vslice.v1';

class Game {
  constructor() {
    this.seed = +(new URLSearchParams(location.search).get('seed')) || 1842; this.size = new URLSearchParams(location.search).get('size') || 'small'; this.theme = new URLSearchParams(location.search).get('theme') || 'river'; this.edits = []; this.mods = loadLibrary().filter(m => m.on).map(m => ({ name: m.name, src: m.src }));
    this.cmds = []; this.speed = 2; this.prevSpeed = 1; this.acc = 0; this.playing = false;
    this.cv = document.getElementById('cv');
    const cq = new URLSearchParams(location.search).get('county'); if (cq) this.bootCounty(cq); else this.boot(this.seed);
    this.ui = new UI(this); this.ui.state.title = true; this.studio = new Studio(this);
    this.bindInput();
    this.ui.renderNeeds(); this.ui.update(true);
    document.getElementById('tpop').textContent = this.sim.npcs.length; this.townCard();
    this.last = performance.now(); requestAnimationFrame(t => this.loop(t));
    window.game = this; window.__tick = n => { for (let i = 0; i < n; i++) tick(this.sim); };
    if (new URLSearchParams(location.search).has('play')) this.titleAction('play');
  }
  config() { return { seed: this.seed, size: this.size, theme: this.theme, edits: this.edits.slice(), mods: this.mods.slice() }; }
  // Rebuilds the world from a config, keeping the camera where it was (the editor works on the town you are looking at).
  applyConfig(c) {
    const r = this.renderer, cam = r ? { ...r.cam } : null; this.edits = (c.edits || []).slice(); this.mods = (c.mods || []).slice();
    this.boot(c.seed, [], null, c.size, c.theme); if (r && cam && !this.playing) Object.assign(r.cam, cam);
    if (this.ui.cr) Object.assign(this.ui.cr, { seed: c.seed, size: c.size, theme: c.theme });
    this.ui.state.selected = null; this.ui.renderNeeds(); this.ui.update(true); this.townCard();
  }
  // One edit, checked. Looks (paint, trees, names, colours) apply live; structure (use, floors, people, founding year) rebuilds the town.
  editWorld(op) {
    const r = applyEdit(this.sim.world, op); if (!r.ok) return r;
    const key = o => (['name', 'color', 'floors', 'kind'].includes(o.op) ? o.op + o.bid : ['pop', 'founded'].includes(o.op) ? o.op : o.op + ':' + o.x + ',' + o.y);
    this.edits = this.edits.filter(o => key(o) !== key(op)).concat([op]);
    if (EDIT_PHASE[op.op] === 'structure') this.applyConfig(this.config()); else { this.sim.world._rot = null; this.renderer.sim = this.sim; }
    return r;
  }
  undoEdit() { if (!this.edits.length) return 'Nothing to undo.'; this.edits.pop(); this.applyConfig(this.config()); return 'Undid the last edit.'; }
  boot(seed, cmds = [], upto = null, size = this.size, theme = this.theme) {
    this.seed = seed; this.size = size; this.theme = theme; this.realm = null; this.sim = createSim(seed, { size, theme, edits: this.edits, mods: this.mods }); this.sim.manualFights = true; this.cmds = [];
    this.finishBoot(cmds, upto);
  }
  // a county: connected towns from a SHADW Terrain realm map; you start in one and travel between them
  bootCounty(key, cmds = [], upto = null) {
    this.county = key; this.realm = new Realm(key, { mods: this.mods, manualFights: true }); this.sim = this.realm.open(); this.seed = this.sim.seed; this.size = this.sim.size; this.theme = this.sim.theme; this.cmds = [];
    this.finishBoot(cmds, upto);
  }
  finishBoot(cmds, upto) {
    if (upto != null) this.replay(cmds, upto);
    if (this.renderer) this.renderer.setSim(this.sim); else this.renderer = new Renderer(this.cv, this.sim);
    this.sim.results.length = 0; this.sim.alerts.length = 0;
    const r = this.renderer; r.sim = this.sim;
    if (!this.playing) { r.follow = false; const [x, y] = r.view.p(this.sim.world.W * 0.45, this.sim.world.H * 0.42); r.cam.x = x; r.cam.y = y + 30; r.cam.z = r.cam.tz = ({ large: 0.55, city: 0.42, metropolis: 0.32, region: 0.24 })[this.size] || 0.7; }
    else { r.follow = true; r.cam.z = r.cam.tz = 1.3; }
  }
  // every player input goes through exec(), so a save is just (seed, commands) and loading replays it
  exec(cmd) {
    const sim = this.sim; cmd.t = sim.t; this.cmds.push(cmd);
    if (this.speed === 0 && ['walk', 'enter', 'walkIn', 'act', 'exit'].includes(cmd.k)) this.setSpeed(1);
    return this.apply(cmd);
  }
  apply(cmd) {
    const sim = this.sim;
    switch (cmd.k) {
      case 'walk': return walkOutdoors(sim, cmd.x, cmd.y);
      case 'enter': return enterBuilding(sim, cmd.bid);
      case 'exit': return exitBuilding(sim);
      case 'walkIn': return walkInside(sim, cmd.x, cmd.y);
      case 'act': return act(sim, cmd.verb, cmd.tid, cmd.arg);
      case 'here': return doHere(sim, cmd.what);
      case 'publish': return publish(sim, cmd.fid, cmd.mode);
      case 'launch': return launchDispatch(sim);
      case 'look': return setLook(sim, cmd.look, cmd.name);
      case 'job': return jobAction(sim, cmd.what, cmd.a, cmd.b);
      case 'biz': return bizAction(sim, cmd.what, cmd.id, cmd.n);
      case 'prison': return prisonAction(sim, cmd.what, cmd.id);
      case 'car': return carAction(sim, cmd.what);
      case 'fight': return fightAction(sim, cmd.mode, cmd.result, cmd.pos);
      case 'gun': return gunAction(sim, cmd.what, cmd.id);
      case 'crew': return crewAction(sim, cmd.what, cmd.id);
      case 'ship': return shipAction(sim, cmd.route, cmd.escort);
      case 'crime': return crimeAction(sim, cmd.what, cmd.id, cmd.n);
      case 'rescue': return rescueAction(sim, cmd.id);
      case 'mob': return mafiaAction(sim, cmd.what);
      case 'court': return courtAction(sim, cmd.what, cmd.id, cmd.n);
      case 'life': return lifeAction(sim, cmd.what, cmd.id, cmd.n);
      case 'fam': return familyAction(sim, cmd.what, cmd.id, cmd.extra);
      case 'hist': return historyAction(sim, cmd.what);
      case 'pet': return petAction(sim, cmd.what, cmd.id, cmd.extra);
      case 'travel': return this.travel(cmd.to, cmd.mode);
      case 'inv': return invAction(sim, cmd.what, cmd.id);
      case 'road': return roadAction(sim, cmd.what);
      case 'cal': return holidayAction(sim, cmd.what, cmd.id);
      case 'mile': return milestoneAction(sim, cmd.what, cmd.id);
      case 'cem': return cemAction(sim, cmd.what, cmd.id, cmd.n);
      case 'fest': return festivalAction(sim, cmd.what);
      case 'staff': return staffAction(sim, cmd.what, cmd.id);
    }
  }
  travel(to, mode) {
    if (!this.realm) return { ok: false, text: 'There is no road out of this town.' };
    const r = this.realm.travel(to, mode); if (r.ok) { this.sim = this.realm.sim; this.seed = this.sim.seed; this.size = this.sim.size; this.theme = this.sim.theme; if (this.renderer) { this.renderer.setSim(this.sim); this.renderer.follow = true; } if (this.ui) { this.ui.state.selected = null; } this.townCard(); }
    return r;
  }
  replay(cmds, upto) {
    let i = 0; const sorted = cmds.slice();
    while (this.sim.t < upto) { while (i < sorted.length && sorted[i].t <= this.sim.t) { this.cmds.push(sorted[i]); this.apply(sorted[i]); i++; } tick(this.sim); }
    while (i < sorted.length) { this.cmds.push(sorted[i]); this.apply(sorted[i]); i++; }
  }
  hash() { if (!this.realm) return snapshotHash(this.sim); return [...this.realm.towns.keys()].sort().map(k => k + ':' + snapshotHash(this.realm.towns.get(k).sim)).join('|') + '@' + this.realm.current; }
  townCard() { const tb = document.querySelector('#town-card b'); if (tb) tb.textContent = this.sim.townName || 'Maplewood'; const e = document.getElementById('tsub'); if (e) e.textContent = ({ hamlet: 'Hamlet', small: 'Small Town', large: 'Large Town', city: 'City', metropolis: 'Metropolis', region: 'Region' })[this.size]; const p = document.getElementById('tpop'); if (p) p.textContent = this.sim.npcs.length; }
  setSpeed(s) { this.speed = s; this.acc = 0; }
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ county: this.realm ? this.county : undefined, seed: this.seed, size: this.size, theme: this.theme, edits: this.edits, mods: this.mods, t: this.sim.t, cmds: this.cmds })); this.ui.toast('Saved. Loading replays your commands on the same seed.'); } catch (e) { this.ui.toast('Could not save in this browser.'); } }
  load() {
    let s; try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { s = null; }
    if (!s) { this.ui.toast('No save found.'); return false; }
    this.edits = Array.isArray(s.edits) ? s.edits : []; this.mods = Array.isArray(s.mods) ? s.mods : []; if (s.county) this.bootCounty(s.county, s.cmds, s.t); else this.boot(s.seed, s.cmds, s.t, s.size || 'small', s.theme || 'river'); this.ui.state.selected = null; this.ui.renderNeeds(); this.ui.update(true); this.ui.toast('Loaded.'); return true;
  }
  spriteSheet() { const c = spriteSheet(this.sim); c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#fff'; document.body.appendChild(c); return c; }
  optionSheet() { const c = optionSheet(); c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#fff'; document.body.appendChild(c); return c; }
  facingSheet() { const c = facingSheet(this.sim); c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#fff'; document.body.appendChild(c); return c; }
  spriteMetrics() { return spriteMetrics(this.sim); }
  newWorld(seed) { this.edits = []; this.boot(seed || Math.floor(Math.random() * 9e5) + 100); this.ui.state.selected = null; this.ui.renderNeeds(); this.ui.update(true); this.townCard(); }
  titleAction(a) {
    if (a === 'play' && !this.styled && !new URLSearchParams(location.search).has('play')) { this.ui.openCreator(); return; }
    if (a === 'play') { this.playing = true; this.ui.state.title = false; document.body.classList.add('playing'); this.speed = 1; const r = this.renderer; r.follow = true; r.cam.tz = 1.3; this.ui.renderNeeds(); this.ui.update(true); }
    else if (a === 'studio') this.studio.show('worlds');
    else if (a === 'new') { const s = prompt('World seed (a number). Same seed, same town.', String(Math.floor(Math.random() * 9e5) + 100)); if (s) { this.newWorld(+s || 1); } }
    else if (a === 'load') { if (this.load()) this.titleAction('play'); }
    else if (a === 'about') this.ui.modal('Commonplace: vertical slice', 'One small town, 50+ autonomous people with needs, schedules, memory and rumours. You start as a freelance journalist, but you are not the main character: anyone in town can be played from their person card, and the world carries on without you. Nothing is scripted: an arrest, a romance or a distorted rumour may happen without you. Design docs: /design in this repository.');
  }
  startWithLook(cr) {
    if ((cr.seed && cr.seed !== this.seed) || (cr.size && cr.size !== this.size) || (cr.theme && cr.theme !== this.theme)) this.boot(cr.seed || this.seed, [], null, cr.size || this.size, cr.theme || this.theme);
    this.styled = true;
    this.exec({ k: 'look', look: cr.look, name: cr.name });
    if (cr.pet && cr.pet !== 'none') this.exec({ k: 'pet', what: 'starter', id: cr.pet, extra: cr.petName });
    this.titleAction('play');
  }
  camera(a) {
    const r = this.renderer, ui = this.ui;
    if (a === 'left') r.rotateBy(-1); else if (a === 'right') r.rotateBy(1);
    else if (a === 'xray') { ui.state.xrayMode = !ui.state.xrayMode; if (!ui.state.xrayMode) ui.state.xray = null; }
    const b = document.getElementById('xraybtn'); if (b) { b.classList.toggle('on', !!ui.state.xrayMode); b.setAttribute('aria-pressed', String(!!ui.state.xrayMode)); }
    ui.update(true);
  }
  focus(id) { const n = this.sim.byId[id]; if (!n) return; const r = this.renderer; r.follow = false; const x = n.x, y = n.y; r.cam.x = (x - y) * 32; r.cam.y = (x + y) * 16 - 20; }
  setting(s) {
    const r = this.renderer;
    if (s === 'save') this.save(); else if (s === 'load') this.load(); else if (s === 'new') this.newWorld();
    else if (s.startsWith('county:')) { this.edits = []; this.bootCounty(s.slice(7)); this.ui.state.selected = null; this.ui.cSel = null; this.ui.renderNeeds(); this.ui.update(true); this.townCard(); this.ui.toast('A county of connected towns. Open the City tab for the map.', 6000); }
    else if (s === 'cam-city') { r.cam.tz = 0.7; r.follow = false; const [x, y] = r.view.p(this.sim.world.W * 0.45, this.sim.world.H * 0.42); r.cam.x = x; r.cam.y = y + 20; }
    else if (s === 'cam-hood') { r.cam.tz = 1.2; r.follow = true; }
    else if (s === 'cam-street') { r.cam.tz = 1.9; r.follow = true; }
    else if (s === 'follow') r.follow = !r.follow;
    else if (s === 'mute') setMuted(!soundState().muted);
    else if (s === 'vol+') setVolume(soundState().vol + 0.1);
    else if (s === 'vol-') setVolume(soundState().vol - 0.1);
    else if (s === 'fs:large' || s === 'fs:normal') { const big = s === 'fs:large'; document.body.classList.toggle('fs-large', big); try { localStorage.setItem('cp.fs', big ? 'large' : 'normal'); } catch (e) {} }
    else if (s === 'keys') this.ui.toast('Keys: Space pause, 1/2/3 speed, +/- zoom, Q/E turn, X look inside, F follow, WASD or arrows to pan, Escape to close, ? for this help.', 10000);
    this.ui.renderPanel();
  }
  loop(now) {
    const dt = Math.min(250, now - this.last); this.last = now;
    const ms = MS[this.speed]; let alpha = 1;
    if (ms) { this.acc += dt; let n = 0; while (this.acc >= ms && n < 40) { this.acc -= ms; tick(this.sim); n++; } if (n >= 40) this.acc = 0; alpha = Math.min(1, this.acc / ms); }
    if (this.worldFight && this.worldFight.active) this.worldFight.step(dt / 1000);
    this.renderer.frame(now, alpha, this.ui.state); this.renderer.tune(dt, now);
    if (!this._u || now - this._u > 140) { this._u = now; this.ui.update(); }
    requestAnimationFrame(t => this.loop(t));
  }
  bindInput() {
    const cv = this.cv, r = this.renderer, ui = this.ui; let drag = null;
    const pos = e => { const b = cv.getBoundingClientRect(), s = r.dpr; return [(e.clientX - b.left) * s, (e.clientY - b.top) * s]; };
    const inFight = () => !!(this.worldFight && this.worldFight.active);
    cv.addEventListener('pointerdown', e => { if (inFight()) return; cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: false, btn: e.button }; });
    cv.addEventListener('pointermove', e => {
      if (inFight()) return;
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (drag.moved || Math.hypot(dx, dy) > 6) { drag.moved = true; if (!this.sim.player.in) r.pan(dx * r.dpr, dy * r.dpr); drag.x = e.clientX; drag.y = e.clientY; } return; }
      const [x, y] = pos(e), h = r.pick(x, y);
      ui.state.hoverCue = h.type === 'cue' ? h : null;
      ui.state.hover = h.type === 'npc' ? h.id : h.type === 'pet' ? 100000 + h.id : null; ui.state.hoverBld = h.type === 'bld' && (this.playing || (this.studio.open && this.studio.tool === 'select')) ? h.id : (this.studio.open && this.studio.sel != null ? this.studio.sel : null); ui.state.hoverExit = h.type === 'exit';
      cv.style.cursor = h.type === 'npc' || h.type === 'bld' || h.type === 'exit' || h.type === 'cue' ? 'pointer' : 'crosshair';
    });
    cv.addEventListener('pointerup', e => {
      if (inFight()) { drag = null; return; }
      const d = drag; drag = null; if (!d || d.moved || d.btn > 0) return;
      if (!this.playing && this.studio.open) { const [sx, sy] = pos(e); this.studio.canvasClick(r.pick(sx, sy)); return; }
      if (!this.playing) return;
      const [x, y] = pos(e), h = r.pick(x, y), p = this.sim.player;
      if (h.type === 'pet') { ui.state.selPet = h.id; ui.state.selected = null; ui.renderActions(true); }
      else if (h.type === 'npc') { ui.state.selPet = null; ui.state.selected = h.id; ui.person = ui.tab === 'people' ? h.id : null; ui.more = false; ui.renderActions(true); if (ui.tab === 'people') ui.renderPanel(); }
      else if (h.type === 'self') { ui.state.selected = null; ui.renderActions(true); }
      else if (h.type === 'bld' && ui.state.xrayMode) { ui.state.xray = ui.state.xray === h.id ? null : h.id; ui.update(true); }
      else if (h.type === 'bld') { r.follow = true; this.exec({ k: 'enter', bid: h.id }); ui.state.selected = null; }
      else if (h.type === 'ground') { r.follow = true; this.exec({ k: 'walk', x: h.x, y: h.y }); ui.state.selected = null; }
      else if (h.type === 'cue') ui.toast(`${h.name}: ${h.text}`, 6000);
      else if (h.type === 'exit') this.exec({ k: 'exit' });
      else if (h.type === 'floor') this.exec({ k: 'walkIn', x: h.x, y: h.y });
    });
    cv.addEventListener('wheel', e => { e.preventDefault(); r.zoomBy(e.deltaY < 0 ? 1.12 : 0.89); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => r.resize());
    document.addEventListener('click', e => { const s = e.target.closest('[data-set]'); if (s) this.setting(s.dataset.set); });
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key;
      if (k === '?') { this.setting('keys'); return; }
      if (k === ' ') { e.preventDefault(); this.setSpeed(this.speed ? 0 : 1); }
      else if (k === '1' || k === '2' || k === '3') this.setSpeed(+k);
      else if (k === '+' || k === '=') r.zoomBy(1.15); else if (k === '-') r.zoomBy(0.87);
      else if (k === 'Escape') { ui.state.xray = null; ui.state.selected = null; ui.closePanel(); document.getElementById('dialog').classList.add('hidden'); ui.renderActions(true); }
      else if (k === 'f' || k === 'F') r.follow = !r.follow;
      else if (k === 'q' || k === 'Q') this.camera('left'); else if (k === 'e' || k === 'E') this.camera('right'); else if (k === 'x' || k === 'X') this.camera('xray');
      else if (/^[wasd]$/i.test(k) || k.startsWith('Arrow')) { const m = 28; r.follow = false; if (/w|ArrowUp/i.test(k)) r.cam.y -= m; if (/s|ArrowDown/i.test(k)) r.cam.y += m; if (/a|ArrowLeft/i.test(k)) r.cam.x -= m; if (/d|ArrowRight/i.test(k)) r.cam.x += m; }
    });
    addEventListener('beforeunload', () => { try { if (this.playing) localStorage.setItem(SAVE_KEY, JSON.stringify({ seed: this.seed, size: this.size, theme: this.theme, edits: this.edits, mods: this.mods, t: this.sim.t, cmds: this.cmds })); } catch (e) { /* storage may be blocked */ } });
  }
}
try { if (localStorage.getItem('cp.fs') === 'large') document.body.classList.add('fs-large'); } catch (e) {}
new Game();
