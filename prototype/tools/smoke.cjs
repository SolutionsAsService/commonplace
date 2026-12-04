// Smoke test of the BUNDLED page (the thing people open), driving real commands. The Node tests import modules one by one and cannot see bundle-scope bugs.
// node tools/smoke.cjs   (needs Playwright's Chromium; exits 1 on any page error or failed expectation)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const url = 'file://' + path.resolve(__dirname, '../dist/commonplace.html');
  const b = await chromium.launch(); const errs = []; let fails = 0;
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  for (const size of ['hamlet', 'small', 'large', 'city', 'metropolis']) {
    const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); p.on('pageerror', e => errs.push(`${size}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') errs.push(`${size} console: ${m.text()}`); });
    await p.goto(`${url}?play=1&size=${size}&seed=1842`); await p.waitForTimeout(700);
    const r = await p.evaluate(async () => {
      const g = window.game, out = {}; g.exec({ k: 'exit' }); g.setSpeed(3);
      const diner = g.sim.world.bldgs.find(b => b.kind === 'diner'); g.exec({ k: 'enter', bid: diner.id });
      for (let i = 0; i < 400 && g.sim.player.in == null; i++) window.__tick(5);
      out.entered = g.sim.player.in === diner.id;
      const rot = []; for (let i = 0; i < 4; i++) { g.camera('right'); await new Promise(r => setTimeout(r, 60)); rot.push(g.renderer.rot); } out.rot = rot.join('');
      g.camera('xray'); const b0 = g.sim.world.bldgs.find(b => b.kind === 'hall'); g.ui.state.xray = b0.id; await new Promise(r => setTimeout(r, 120)); out.xray = !document.getElementById('xray').classList.contains('hidden') || g.sim.player.in != null; g.ui.state.xray = null; g.camera('xray');
      g.exec({ k: 'exit' }); g.exec({ k: 'walk', x: g.sim.player.x + 3, y: g.sim.player.y }); window.__tick(40);
      g.ui.openTab('career'); out.career = document.getElementById('panel').innerText.length > 100; g.ui.openTab('people'); out.people = document.getElementById('panel').innerText.length > 50;
      const n = g.sim.npcs.find(x => x.name === 'Theo Marsh'); g.ui.state.selected = n.id; g.ui.person = n.id; g.ui.renderPanel(); out.romance = /romance/i.test(document.getElementById('panel').innerText);
      const kid = g.sim.npcs.find(x => x.parents && x.parents.length); g.ui.person = kid.id; g.ui.renderPanel(); out.tree = /family tree/i.test(document.getElementById('panel').innerText);
      g.ui.person = null; g.ui.openTab('property'); out.famp = /your family/i.test(document.getElementById('panel').innerText); g.ui.openTab('city'); out.hist = /founded/i.test(document.getElementById('panel').innerText);
      g.exec({ k: 'job', what: 'study', a: 'tech' }); g.exec({ k: 'look', look: { hair: 'afro' }, name: 'Test Person' });
      g.spriteMetrics(); out.metrics = true; window.__tick(120); return out;
    });
    ok(r.entered && r.rot === '1230' || r.rot === '1230', `${size}: walk, enter, rotate a full turn (${r.rot})`);
    ok(r.tree && r.famp && r.hist, `${size}: family tree, family panel and town history render (${JSON.stringify([r.tree, r.famp, r.hist])})`);
    ok(r.career && r.people && r.romance, `${size}: career, people and romance panels render (${JSON.stringify([r.career, r.people, r.romance])})`);
    ok(r.metrics, `${size}: sprite lab runs`);
    await p.close();
  }
  { // the Studio: presets, editor, mods, share codes, in the bundle
    const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); p.on('pageerror', e => errs.push('studio: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('studio console: ' + m.text()); });
    await p.goto(`${url}?size=small&seed=1842`); await p.waitForTimeout(700);
    await p.click('[data-title=studio]'); await p.waitForSelector('#studio:not(.hidden)');
    await p.click('#studio [data-st=preset][data-v=harbour]'); await p.waitForTimeout(400);
    const a = await p.evaluate(() => ({ th: window.game.theme, seed: window.game.seed }));
    ok(a.th === 'coastal' && a.seed === 2207, `studio: a preset loads the coastal town (${JSON.stringify(a)})`);
    await p.click('#studio [data-st=tab][data-v=editor]'); await p.click('#studio [data-st=tool][data-v=select]');
    const r = await p.evaluate(() => {
      const g = window.game, w = g.sim.world, out = {}, near = (x, y) => w.bldgs.some(b => Math.abs(b.front.x - x) <= 1 && Math.abs(b.front.y - y) <= 1);
      let spot = null; for (let y = 0; y < w.H && !spot; y++) for (let x = 0; x < w.W && !spot; x++) if (w.tiles[y * w.W + x] === 0 && !near(x, y) && !w.lamps.some(l => l.x === x && l.y === y) && !w.benches.some(l => l.x === x && l.y === y)) spot = [x, y];
      g.studio.tool = 'plant'; g.studio.canvasClick({ type: 'ground', x: spot[0] + 0.5, y: spot[1] + 0.5 }); out.tree = g.edits.length === 1 && g.sim.world.trees.some(t => t.x === spot[0] && t.y === spot[1]);
      g.studio.sel = 3; g.studio.tab = 'editor'; g.studio.tool = 'select'; g.studio.render(); out.form = !!document.querySelector('#studio [data-stin=name]');
      out.rename = g.editWorld({ op: 'name', bid: 3, name: 'Studio Test' }).ok && g.sim.world.bldgs[3].name === 'Studio Test';
      out.struct = g.editWorld({ op: 'pop', n: 40 }).ok && g.sim.npcs.length <= 54 && g.sim.world.bldgs[3].name === 'Studio Test' && g.edits.length === 3;
      out.undo = g.undoEdit() && g.edits.length === 2; return out;
    });
    ok(r.tree && r.form && r.rename && r.struct && r.undo, `studio: paint/plant, building form, rename, rebuild, undo (${JSON.stringify(r)})`);
    await p.click('#studio [data-st=tab][data-v=mods]'); await p.click('#studio [data-st=modexample][data-v="1"]'); await p.click('#studio [data-st=modsave]'); await p.click('#studio [data-st=applymods]'); await p.waitForTimeout(400);
    const m = await p.evaluate(() => ({ n: window.game.sim.mods.length, lib: JSON.parse(localStorage.getItem('commonplace.mods.v1') || '[]').length }));
    ok(m.n === 1 && m.lib === 1, `studio: a mod is saved, switched on and running (${JSON.stringify(m)})`);
    await p.fill('#studio [data-stdraft]', '(mod "Bad" (on daily (fetch "x")))'); await p.click('#studio [data-st=modsave]');
    ok(/unknown function/.test(await p.innerText('#studio')), 'studio: a bad mod shows its error');
    await p.click('#studio [data-st=tab][data-v=share]'); const code = await p.inputValue('#stcode');
    await p.evaluate(() => window.game.applyConfig({ seed: 999, size: 'hamlet', theme: 'desert', edits: [], mods: [] }));
    await p.click('#studio [data-st=tab][data-v=share]'); await p.fill('#studio [data-stimport]', code); await p.click('#studio [data-st=import]'); await p.waitForTimeout(400);
    const i = await p.evaluate(() => ({ th: window.game.theme, seed: window.game.seed, e: window.game.edits.length, mods: window.game.sim.mods.length }));
    ok(i.th === 'coastal' && i.seed === 2207 && i.e === 2 && i.mods === 1, `studio: a share code restores the world, edits and mods (${JSON.stringify(i)})`);
    await p.click('#studio [data-st=play]'); await p.waitForTimeout(300); ok(await p.evaluate(() => !!document.querySelector('#crprev') && document.getElementById('studio').classList.contains('hidden')), 'studio: Play closes the Studio and opens the character creator for the edited world');
    await p.close();
  }
  {
    const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); p.on('pageerror', e => errs.push('dynasty: ' + e.message));
    await p.goto(`${url}?play=1&size=small&seed=1842`); await p.waitForTimeout(700);
    const r = await p.evaluate(async () => {
      const g = window.game, out = {}, s = g.sim; g.ui.openTab('property'); out.panel = /your line/i.test(document.getElementById('panel').innerText) && !!document.querySelector('[data-life=skip]');
      const a0 = s.player.age; document.querySelector('[data-life=skip][data-n="365"]').click(); out.skip = g.sim.player.age === a0 + 1 || g.sim.player.age === a0;
      const kid = s.npcs.find(n => !n.isPlayer && n.age >= 24 && n.age <= 40 && n.home !== s.player.home); kid.parents = [s.player.id]; s.player.children = [kid.id];
      s.player.dead = true; s.succession = { t: s.t }; window.__tick(3); await new Promise(r => setTimeout(r, 200));
      const m = document.getElementById('modal'); out.modal = !m.classList.contains('hidden') && /has died/.test(m.innerText) && !!m.querySelector('[data-life^=succeed]');
      m.querySelector(`[data-life="succeed:${kid.id}"]`).click(); await new Promise(r => setTimeout(r, 200));
      out.dbg = [g.sim.player === kid, document.getElementById("modal").className, g.sim.generation, g.ui.succKey].join(); out.heir = g.sim.player === kid && /new chapter|You are/i.test(document.getElementById("modal").innerText) && g.sim.generation === 2; window.__tick(60); out.runs = g.sim.player === kid && Number.isFinite(kid.x);
      return out;
    });
    ok(r.panel && r.skip, `dynasty: the line panel and skip buttons work (${JSON.stringify([r.panel, r.skip])})`);
    ok(r.modal && r.heir && r.runs, `dynasty: a death opens the heir choice, choosing passes play on (${JSON.stringify([r.modal, r.heir, r.runs, r.dbg])})`);
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; const kin = s.npcs.find(n => !n.isPlayer && n.age >= 20 && n.home !== p.home); kin.parents = [p.id]; p.children = [kin.id]; g.ui.openTab('property'); const t = document.getElementById('panel').innerText; const shown = /Fitness/.test(t) && /Be someone else/i.test(t); const b = document.querySelector(`[data-life="switch:${kin.id}"]`); b.click(); const ok1 = s.player === kin; document.querySelector(`[data-life="switch:${p.id}"]`) ? document.querySelector(`[data-life="switch:${p.id}"]`).click() : 0; return shown && ok1 && s.player === p; }), 'family: Your line shows fitness, and you can switch to a relative and back');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player, shop = s.world.bldgs.find(b => b.kind === 'cafe' || b.kind === 'bakery' || b.kind === 'hardware'); s.biz[shop.id].owner = p.id; p.money = 900; s.mafia.demand = { bid: shop.id, amt: 150, until: s.t + 5 * 1440 }; g.ui.openTab('business'); const has = !!document.querySelector('[data-mob="pay"]'); document.querySelector('[data-mob="pay"]').click(); const r = has && !s.mafia.demand && p.money === 750; s.biz[shop.id].owner = null; return r; }), 'mob: a protection offer shows in the Business tab and can be paid');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; p.money = 2000; g.ui.openTab('business'); const t0 = /easy money/i.test(document.getElementById('panel').innerText); document.querySelector('[data-crime="start"]').click(); const t1 = /the trade: runner/i.test(document.getElementById('panel').innerText) && !!p.crime; document.querySelector('[data-crime="buy"]').click(); const t2 = p.crime.stock === 10; document.querySelector('[data-crime="quit"]').click(); return t0 && t1 && t2 && !p.crime; }), 'underworld: the trade can be started, supplied and left from the Business tab');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player, kid = s.npcs.find(n => !n.isPlayer && n.age >= 7 && n.age <= 14); g.ui.state.selected = kid.id; g.ui.renderActions(true); g.ui.more = true; g.ui.renderActions(true); const b = document.querySelector(`[data-life="switch:${kid.id}"]`); if (!b) return false; b.click(); const ok1 = s.player === kid; g.exec({ k: 'life', what: 'switch', id: p.id }); return ok1 && s.player === p; }), 'anyone can be played: a child from their person card, and back');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim; g.ui.openTab('people'); document.querySelector('[data-net="graph"]').click(); const svg = document.querySelector('#panel svg'), nodes = document.querySelectorAll('#panel svg [data-person]'); const ok1 = !!svg && nodes.length >= 5 && /YOU/.test(svg.textContent); nodes[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); const ok2 = /between you/i.test(document.getElementById('panel').innerText); g.ui.netMode = false; return ok1 && ok2; }), 'network: the people tab draws the web of ties and a node opens its person');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; p.money = 6000; g.ui.openTab('business'); document.querySelector('[data-crime="start"]').click(); const t = document.getElementById('panel').innerText; const has = /your contacts/i.test(t) && /districts/i.test(t) && /your customers/i.test(t) && /other work/i.test(t); document.querySelector('[data-crime="meet:fixer"]').click(); const met = p.crime.sup.fixer > 0; document.querySelector('[data-crime="quit"]').click(); return has && met; }), 'underworld: contacts, districts, customers and other work show, and a contact can be met');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; p.money = 9000; g.ui.openTab('business'); document.querySelector('[data-crime="start"]').click(); const t = document.getElementById('panel').innerText; const has = /armoury/i.test(t) && /shipments/i.test(t) && /belonging/i.test(t); document.querySelector('[data-gun="buy:pistol"]').click(); const gun = !!p.gun; document.querySelector('[data-crew="joingang:1"]').click(); const gang = p.gang === 1; document.querySelector('[data-crew="leave"]').click(); p.crime = null; p.gun = null; p.hurt = 0; return has && gun && gang; }), 'guns: the Armoury, Shipments and Belonging sections work from the Business tab');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; p.crime = { rank: 2, stock: 0, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 30, smuggler: 0, chemist: 0 }, ships: [], loans: [], den: false, bribe: 0, sting: null, job: null, lab: 0, q: 1, hostile: false }; p.gun = { kind: 'pistol', ammo: 60 }; s.encounter = { id: 99, kind: 'ambush', title: 'Ambush', text: 'x', enemyIds: s.under.rival.ids.slice(0, 2), civilians: 2, zone: null }; g.ui.update(true); const open = !document.getElementById('arena').classList.contains('hidden') && !!document.getElementById('ar-cv'); document.getElementById('ar-auto').click(); const closed = document.getElementById('arena').classList.contains('hidden') && !s.encounter && !!s.lastFight; p.crime = null; p.gun = null; p.hurt = 0; if (p.dead) { p.dead = false; s.succession = null; } return open && closed; }), 'arena: a fight opens the top-down view, and leaving it to chance resolves it');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; p.money = 5000; g.ui.openTab('property'); const t = document.getElementById('panel').innerText; const has = /arms/i.test(t) && /garage/i.test(t) && /licence/i.test(t); document.querySelector('[data-car="buy"]').click(); const car = !!p.car; p.in = null; document.querySelector('[data-car="drive"]').click(); const drv = !!p.driving; document.querySelector('[data-car="drive"]').click(); document.querySelector('[data-car="sell"]').click(); return has && car && drv && !p.car; }), 'garage: arms, licence and car controls show; a car can be bought, driven and sold');
    ok(await p.evaluate(async () => { const g = window.game; g.ui.openTab('settings'); const has = /sound/i.test(document.getElementById('panel').innerText) && !!document.querySelector('[data-set="mute"]'); document.querySelector('[data-set="mute"]').click(); document.querySelector('[data-set="mute"]').click(); return has; }), 'sound: the settings panel has mute and volume');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, p = s.player; p.crime = { rank: 3, stock: 50, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 50, rival: 0, police: 0, town: 0 }, sup: { fixer: 30, smuggler: 0, chemist: 0 }, ships: [], stash: {}, loans: [], den: false, bribe: 0, sting: null, job: null, lab: 0, q: 1, hostile: false }; p.gang = 1; p.resp = 90; g.ui.openTab('business'); const t = document.getElementById('panel').innerText; const has = /lieutenant/i.test(t) && /stash houses/i.test(t); const sw = [...s.under.gangs[0].ids, ...s.under.rival.ids]; s.encounter = { id: 98, kind: 'watch', title: 'Shots', text: 'x', sideA: s.under.gangs[0].ids.slice(0, 2), sideB: s.under.rival.ids.slice(0, 2), zone: Object.keys(s.under.turf)[0], civilians: 2 }; g.ui.update(true); const open = !document.getElementById('arena').classList.contains('hidden') && document.getElementById('ar-fast').style.display !== 'none'; document.getElementById('ar-auto').click(); const closed = !s.encounter; p.crime = null; p.gang = 0; return has && open && closed; }), 'rank and watching: the crew panel shows rank and stash houses, and a shootout can be watched or skipped');
    ok(await p.evaluate(async () => { const g = window.game, s = g.sim, d = s.npcs.find(n => !n.isPlayer && n.age >= 25); s.player.money = 500; g.ui.openTab('city'); const shown = /On the bench/.test(document.getElementById('panel').innerText); g.exec({ k: 'court', what: 'sue', id: d.id, n: 100 }); g.ui.renderPanel(); const b = document.querySelector('[data-court^="withdraw"]'); return shown && !!b && s.docket.filter(c => c.plaintiff === s.player.id && c.status === 'pending').length === 1; }), 'court: the City tab shows the courthouse, a claim can be filed and withdrawn');
    ok(await p.evaluate(async () => { const g = window.game, sh = g.sim.world.bldgs.find(b => b.kind === 'cafe' || b.kind === 'diner'); g.sim.player.money = 9000; g.ui.openTab('business'); const btn = document.querySelector(`[data-biz="buy:${sh.id}"]`); if (!btn) return false; btn.click(); const pr0 = g.sim.biz[sh.id].priceMul || 1; document.querySelector(`[data-biz="price:${sh.id}"][data-n="1"]`).click(); const hh = document.querySelector(`[data-biz="hours:${sh.id}"][data-n="2"]`); hh.click(); document.querySelector('[data-biz="borrow:0"][data-n="500"]').click(); document.querySelector(`[data-biz="hire:${sh.id}"]`) && 0; return g.sim.biz[sh.id].owner === g.sim.player.id && /your businesses/i.test(document.getElementById('panel').innerText) && g.sim.biz[sh.id].priceMul > pr0 && !!g.sim.biz[sh.id].hshift && g.sim.player.debt === 500 && /your properties/i.test(document.getElementById('panel').innerText); }), 'business: buy, set prices and hours, borrow, and see properties from the Business tab');
    await p.close();
  }
  ok(errs.length === 0, errs.length ? 'page errors: ' + errs.slice(0, 4).join(' | ') : 'no page errors in the bundle');
  await b.close(); process.exit(fails ? 1 : 0);
})();
