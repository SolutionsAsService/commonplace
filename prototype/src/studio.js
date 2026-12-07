import { WTHEMES, THEME_KEYS } from './themes.js';
import { SIZES } from './world.js';
import { WORLD_PRESETS, EDIT_TILES, SHOP_KINDS, encodeShare, decodeShare } from './worldedit.js';
import { compileMod, MOD_EXAMPLES } from './mods.js';

const escS = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LIB_KEY = 'commonplace.mods.v1';
const SIZE_LIST = [['hamlet', 'Hamlet'], ['small', 'Small town'], ['large', 'Large town'], ['city', 'City'], ['metropolis', 'Metropolis'], ['region', 'Region']];
const TOOLS = [['paint', 'Paint ground'], ['plant', 'Plant tree'], ['clear', 'Clear tree'], ['select', 'Edit building']];

export function loadLibrary() { try { const a = JSON.parse(localStorage.getItem(LIB_KEY) || '[]'); return Array.isArray(a) ? a.filter(m => m && typeof m.src === 'string').slice(0, 30) : []; } catch (e) { return []; } }
export function saveLibrary(lib) { try { localStorage.setItem(LIB_KEY, JSON.stringify(lib)); } catch (e) { /* storage may be blocked: mods then last for this visit only */ } }

// The Studio: worlds (presets, seed, size, theme), the world editor, mods and sharing. Opens from the title screen; the town stays
// visible behind it, so the editor edits the real thing and every change goes through game.editWorld (one list, one replay).
export class Studio {
  constructor(game) {
    this.g = game; this.open = false; this.tab = 'worlds'; this.tool = 'paint'; this.tile = 'grass'; this.sel = null; this.msg = ''; this.draft = ''; this.draftErr = ''; this.import = '';
    this.lib = loadLibrary(); this.el = document.createElement('section'); this.el.id = 'studio'; this.el.className = 'plate hidden'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Studio');
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => { const t = e.target.closest('[data-st]'); if (t) this.act(t.dataset.st, t.dataset); });
    this.el.addEventListener('change', e => { const t = e.target.closest('[data-stin]'); if (t) this.input(t.dataset.stin, t); });
    this.el.addEventListener('input', e => { const t = e.target.closest('[data-stdraft]'); if (t) this.draft = t.value; const u = e.target.closest('[data-stimport]'); if (u) this.import = u.value; });
  }
  get cfg() { return this.g.config(); }
  show(tab = 'worlds') { this.open = true; this.tab = tab; this.el.classList.remove('hidden'); document.body.classList.add('studio-open'); this.render(); }
  hide() { this.open = false; this.el.classList.add('hidden'); document.body.classList.remove('studio-open'); this.sel = null; this.g.ui.state.hoverBld = null; }
  say(m) { this.msg = m; this.render(); }
  enabledMods() { return this.lib.filter(m => m.on).map(m => ({ name: m.name, src: m.src })); }

  // ---- canvas clicks while the editor is open ----
  canvasClick(h) {
    if (this.tab !== 'editor') return;
    if (this.tool === 'select') { if (h.type === 'bld') { this.sel = h.id; this.g.ui.state.hoverBld = h.id; this.render(); } return; }
    if (h.type !== 'ground' && h.type !== 'bld') return;
    if (h.type === 'bld') { this.say('Pick open ground, not a building.'); return; }
    const x = Math.floor(h.x), y = Math.floor(h.y);
    const op = this.tool === 'paint' ? { op: 'tile', x, y, t: this.tile } : this.tool === 'plant' ? { op: 'tree', x, y } : { op: 'tree', x, y, on: false };
    const r = this.g.editWorld(op); this.say(r.text);
  }

  act(a, d) {
    const g = this.g;
    if (a === 'close') return this.hide();
    if (a === 'tab') { this.tab = d.v; this.msg = ''; return this.render(); }
    if (a === 'tool') { this.tool = d.v; this.sel = null; return this.render(); }
    if (a === 'tile') { this.tile = d.v; this.tool = 'paint'; return this.render(); }
    if (a === 'preset') { const p = WORLD_PRESETS.find(x => x.id === d.v); g.applyConfig({ seed: p.seed, size: p.size, theme: p.theme, edits: [], mods: this.enabledMods() }); return this.say(`${p.name} loaded.`); }
    if (a === 'theme' || a === 'size') { const c = this.cfg; c[a] = d.v; g.applyConfig({ ...c, edits: c.edits }); return this.say(a === 'theme' ? WTHEMES[d.v].blurb : 'Size changed. Edits were kept where they still fit.'); }
    if (a === 'dice') { const c = this.cfg; g.applyConfig({ ...c, seed: Math.floor(Math.random() * 9e5) + 100, edits: [] }); return this.say('A new random town. Edits were cleared.'); }
    if (a === 'undo') { const r = g.undoEdit(); return this.say(r); }
    if (a === 'clearedits') { g.applyConfig({ ...this.cfg, edits: [] }); return this.say('All edits cleared.'); }
    if (a === 'play') { this.hide(); return g.titleAction('play'); }
    if (a === 'applymods') { g.applyConfig({ ...this.cfg, mods: this.enabledMods() }); return this.say(`World restarted with ${this.enabledMods().length} mod${this.enabledMods().length === 1 ? '' : 's'}.`); }
    if (a === 'modon') { const m = this.lib[+d.v]; m.on = !m.on; saveLibrary(this.lib); return this.render(); }
    if (a === 'moddel') { this.lib.splice(+d.v, 1); saveLibrary(this.lib); return this.render(); }
    if (a === 'modedit') { this.draft = this.lib[+d.v].src; this.draftErr = ''; return this.render(); }
    if (a === 'modexample') { const m = MOD_EXAMPLES[+d.v]; this.draft = m.src; this.draftErr = ''; return this.render(); }
    if (a === 'modsave') {
      try { const c = compileMod(this.draft), i = this.lib.findIndex(m => m.name === c.name); if (i >= 0) this.lib[i] = { name: c.name, src: this.draft, on: this.lib[i].on }; else { if (this.lib.length >= 30) throw new Error('The library is full (30 mods).'); this.lib.push({ name: c.name, src: this.draft, on: true }); } saveLibrary(this.lib); this.draftErr = ''; this.msg = `Saved "${c.name}" and switched it on. Press "Restart world with mods" to try it.`; }
      catch (e) { this.draftErr = e.message; }
      return this.render();
    }
    if (a === 'copy') { const t = this.el.querySelector('#stcode'); try { t.select(); navigator.clipboard && navigator.clipboard.writeText(t.value); } catch (e) { /* the text stays selected for a manual copy */ } return this.say('Code selected. Paste it anywhere to share this world.'); }
    if (a === 'import') {
      const r = decodeShare(this.import); if (!r.ok) return this.say(r.text);
      for (const m of r.config.mods) { try { compileMod(m.src); } catch (e) { return this.say(`The code carries a mod that does not compile (${m.name}: ${e.message}).`); } }
      for (const m of r.config.mods) { const i = this.lib.findIndex(x => x.name === m.name); if (i >= 0) this.lib[i] = { ...m, on: true }; else this.lib.push({ ...m, on: true }); } saveLibrary(this.lib);
      g.applyConfig({ ...r.config, mods: r.config.mods }); this.import = ''; return this.say('World loaded from the code. Press Play to enter it.');
    }
  }
  input(k, el) {
    const g = this.g, v = el.value;
    if (k === 'pop') return this.say(g.editWorld({ op: 'pop', n: +v }).text);
    if (k === 'founded') return this.say(g.editWorld({ op: 'founded', year: +v }).text);
    if (this.sel == null) return;
    if (k === 'name') return this.say(g.editWorld({ op: 'name', bid: this.sel, name: v }).text);
    if (k === 'wall') return this.say(g.editWorld({ op: 'color', bid: this.sel, wall: v }).text);
    if (k === 'accent') return this.say(g.editWorld({ op: 'color', bid: this.sel, accent: v }).text);
    if (k === 'floors') return this.say(g.editWorld({ op: 'floors', bid: this.sel, n: +v }).text);
    if (k === 'kind') return this.say(g.editWorld({ op: 'kind', bid: this.sel, kind: v }).text);
  }

  // ---- drawing ----
  render() {
    const g = this.g, c = this.cfg, sim = g.sim, tab = (id, l) => `<button class="crtab ${this.tab === id ? 'on' : ''}" data-st="tab" data-v="${id}">${l}</button>`;
    let body = '';
    if (this.tab === 'worlds') {
      body = `<div class="sec">Presets</div>` + WORLD_PRESETS.map(p => `<button class="row" data-st="preset" data-v="${p.id}"><span class="sw" style="background:linear-gradient(${WTHEMES[p.theme].ground[0]} 50%,${WTHEMES[p.theme].water} 50%)"></span><span><b>${escS(p.name)}</b><small>${escS(p.blurb)} · ${escS(SIZES[p.size].label)} · seed ${p.seed}</small></span></button>`).join('') +
        `<div class="sec">Theme</div><div class="sw-row">${THEME_KEYS.map(v => `<button class="sw-b ${c.theme === v ? 'on' : ''}" data-st="theme" data-v="${v}">${escS(WTHEMES[v].name)}</button>`).join('')}</div>` +
        `<div class="sec">Size</div><div class="sw-row">${SIZE_LIST.map(([v, l]) => `<button class="sw-b ${c.size === v ? 'on' : ''}" data-st="size" data-v="${v}">${l}</button>`).join('')}</div>` +
        `<div class="sec">Seed</div><div class="kv"><span>Seed</span><b>${c.seed}</b></div><div class="btns"><button class="btn dim" data-st="dice">🎲 Random town</button></div>`;
    } else if (this.tab === 'editor') {
      const b = this.sel != null ? sim.world.bldgs[this.sel] : null;
      body = `<p class="hint">Edit the town behind this panel. Click the ground to paint or plant; choose "Edit building" and click a building to rename, recolour, resize or change its use. Every edit is checked, so the town always still works.</p>` +
        `<div class="sw-row">${TOOLS.map(([v, l]) => `<button class="sw-b ${this.tool === v ? 'on' : ''}" data-st="tool" data-v="${v}">${l}</button>`).join('')}</div>` +
        (this.tool === 'paint' ? `<div class="sw-row" style="margin-top:6px">${EDIT_TILES.map(t => `<button class="sw-b ${this.tile === t ? 'on' : ''}" data-st="tile" data-v="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>` : '') +
        (this.tool === 'select' ? (b ? `<div class="sec">${escS(b.name || b.title)}</div><div class="kv"><span>Name</span><input data-stin="name" type="text" maxlength="24" value="${escS(b.name || b.title)}" aria-label="Building name"></div>
          <div class="kv"><span>Wall</span><input data-stin="wall" type="color" value="${escS(b.wall)}" aria-label="Wall colour"></div><div class="kv"><span>Accent</span><input data-stin="accent" type="color" value="${escS(b.accent)}" aria-label="Accent colour"></div>` +
          (SHOP_KINDS.includes(b.kind) ? `<div class="kv"><span>Floors</span><select data-stin="floors" aria-label="Floors">${[1, 2, 3].map(n => `<option ${b.floors === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="kv"><span>Use</span><select data-stin="kind" aria-label="Use">${SHOP_KINDS.map(k => `<option ${b.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>` : '<p class="hint">Civic and tall buildings can be renamed and recoloured, not reshaped.</p>') : '<p class="hint">Click a building.</p>') : '') +
        `<div class="sec">The whole town</div><div class="kv"><span>Population</span><input data-stin="pop" type="number" min="12" max="${Math.round(SIZES[c.size].pop * 1.6)}" value="${sim.world.pop}" aria-label="Population"></div><div class="kv"><span>Founded</span><input data-stin="founded" type="number" min="1500" max="1990" value="${sim.history.founded}" aria-label="Founding year"></div>` +
        `<div class="btns"><button class="btn dim" data-st="undo">Undo last</button><button class="btn dim" data-st="clearedits">Clear all edits</button></div><div class="kv"><span>Edits in this world</span><b>${c.edits.length}</b></div>`;
    } else if (this.tab === 'mods') {
      const log = (sim.modLog || []).slice(-4).reverse();
      body = `<p class="hint">A mod is a small script that reacts to the town: <code>(on daily ...)</code>, <code>(on birth ...)</code>. It can read facts and post news or nudge moods and money, nothing else, and it can never freeze or break the game. Mods run inside the simulation and travel in saves and share codes.</p>` +
        `<div class="sec">Your mods</div>` + (this.lib.length ? this.lib.map((m, i) => `<div class="row" style="cursor:default"><span><b>${escS(m.name)}</b><small>${m.on ? 'On' : 'Off'}</small></span><span class="r"><button class="btn dim" data-st="modon" data-v="${i}">${m.on ? 'Turn off' : 'Turn on'}</button><button class="btn dim" data-st="modedit" data-v="${i}">Edit</button><button class="btn dim" data-st="moddel" data-v="${i}" aria-label="Delete ${escS(m.name)}">✕</button></span></div>`).join('') : '<p class="hint">None yet. Start from an example below.</p>') +
        `<div class="sw-row" style="margin-top:6px">${MOD_EXAMPLES.map((m, i) => `<button class="sw-b" data-st="modexample" data-v="${i}">${escS(m.name)}</button>`).join('')}</div>` +
        `<textarea data-stdraft class="stbox" rows="9" spellcheck="false" aria-label="Mod script" placeholder="(mod &quot;My mod&quot; (on daily ...))">${escS(this.draft)}</textarea>${this.draftErr ? `<p class="hint" style="color:#b03a2e" role="alert">${escS(this.draftErr)}</p>` : ''}` +
        `<div class="btns"><button class="btn" data-st="modsave">Save mod</button><button class="btn alt" data-st="applymods">Restart world with mods</button></div>` +
        (log.length ? `<div class="sec">Mod messages</div>${log.map(l => `<div class="ev"><b>${escS(l.mod)}</b> ${escS(l.text)}</div>`).join('')}` : '');
    } else {
      body = `<p class="hint">One line that holds this world: seed, size, theme, every edit and the enabled mods. Paste it to a friend, or paste theirs below.</p><textarea id="stcode" class="stbox" rows="5" readonly aria-label="Share code">${escS(encodeShare(c))}</textarea><div class="btns"><button class="btn" data-st="copy">Copy code</button></div>` +
        `<div class="sec">Load a code</div><textarea data-stimport class="stbox" rows="3" spellcheck="false" aria-label="Paste a share code" placeholder="CP1....">${escS(this.import)}</textarea><div class="btns"><button class="btn alt" data-st="import">Load world</button></div>`;
    }
    this.el.innerHTML = `<div class="ph"><h2>Studio</h2><button class="btn dim" data-st="close" aria-label="Close studio" style="min-height:34px">✕</button></div>
      <div class="crtabs" role="tablist">${tab('worlds', 'Worlds')}${tab('editor', 'Editor')}${tab('mods', 'Mods')}${tab('share', 'Share')}</div>
      <div class="body">${this.msg ? `<p class="hint" role="status" style="font-weight:800">${escS(this.msg)}</p>` : ''}${body}</div>
      <div class="btns" style="margin-top:8px"><button class="btn" data-st="play">▶ Play this world</button></div>`;
  }
}
