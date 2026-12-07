// Slice 50: Region prop culling and a one-line Now strip. node tools/scenario42.mjs
import { readFileSync } from 'node:fs';
import { visibleAt } from '../src/viewcull.js';
import { genWorld, validate } from '../src/world.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

{ // the cull is pure and generous enough to avoid popping
  ok(visibleAt([600, 400], 1200, 800) && !visibleAt([-2000, 400], 1200, 800) && !visibleAt([600, 2000], 1200, 800), 'on-screen points pass and far ones are culled');
  ok(visibleAt([-100, 400], 1200, 800) && !visibleAt([-300, 400], 1200, 800), 'a 140 px margin keeps just-off-screen props until they are clear');
  ok(visibleAt([600, 400], 375, 812, 0) === false, 'the same predicate works at phone width');
  const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  ok(/visibleAt\(/.test(render) && /lod = sim\.size === 'region'/.test(render), 'the renderer culls props only on the Region size');
  for (const k of ['rw.trees', 'rw.lamps', 'rw.benches', 'rw.gravePlots']) ok(new RegExp('for \\(const \\w+ of ' + k.replace('.', '\\.') + '\\) if \\(onView\\(').test(render), `${k} respects the cull`);
  ok(readFileSync(new URL('../tools/build.mjs', import.meta.url), 'utf8').includes("'viewcull'"), 'the cull module is in the bundle order');
  const w = genWorld(1842, 'region'); ok(validate(w).ok, 'a Region still generates and validates with the cull available');
}

{ // the Now strip is wired and readable
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8'), css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  ok(/id="now"/.test(html) && /aria-live="polite"/.test(html) && /\$\('now'\)\.textContent/.test(ui), 'the Now strip is a live region updated every frame');
  ok(/skyOf\(sim\)/.test(ui) && /holidayOnDay\(dayOf\(t\)\)/.test(ui) && /festivalOf\(sim\)/.test(ui), 'it reads the sky, the holiday and the festival from the sim');
  ok(/#now \{/.test(css) && /body:not\(\.playing\) #now/.test(css) && /@media \(max-width: 820px\) \{ #now/.test(css), 'the strip is styled, hidden on the title screen and hidden at phone width');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
