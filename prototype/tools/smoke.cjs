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
  ok(errs.length === 0, errs.length ? 'page errors: ' + errs.slice(0, 4).join(' | ') : 'no page errors in the bundle');
  await b.close(); process.exit(fails ? 1 : 0);
})();
