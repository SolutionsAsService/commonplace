// Slice 45: a repeatable UI and graphics audit that needs no browser. node tools/ui-audit.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const read = f => readFileSync(join(root, f), 'utf8');
const css = read('style.css'), html = read('index.html'), main = read('src/main.js'), ui = read('src/ui.js'), render = read('src/render.js'), iso = read('src/iso.js');

{ // text and touch floors
  const fontSizes = [...css.matchAll(/font-size:\s*([\d.]+)px/g)].map(m => +m[1]);
  ok(Math.min(...fontSizes) >= 12, `no text under 12 px (${fontSizes.length} declarations, min ${Math.min(...fontSizes)}px)`);
  const heights = [...css.matchAll(/(?:\.btn|\.act|\.row|\.tab|#title \.menu button)[^{]*\{[^}]*min-height:\s*([\d.]+)px/g)].map(m => +m[1]);
  ok(heights.length > 0 && Math.min(...heights) >= 44, `every button/row target is at least 44 px (min ${Math.min(...heights)}px)`);
  ok(/button:focus-visible,\s*\.row:focus-visible\s*\{\s*outline:/.test(css), 'a visible keyboard focus ring is defined');
  ok(/@media \(prefers-reduced-motion: reduce\)/.test(css), 'reduced motion is honoured');
  ok((html.match(/aria-live="polite"/g) || []).length >= 2, 'the town label, toasts and cutaway are live regions');
}

{ // keyboard path and a remembered display setting
  ok(/k === '\?'/.test(main) && /s === 'keys'/.test(main), '? opens keyboard help from anywhere outside a text field');
  for (const k of ['Space', '1/2/3', 'zoom', 'Q/E', 'F follow', 'WASD', 'Escape']) ok(main.includes(k === 'zoom' ? '+/- zoom' : k === 'Q/E' ? 'Q/E turn' : k === 'F follow' ? 'F follow' : k), `help names ${k}`);
  ok(/data-set="fs:large"/.test(ui) && /data-set="fs:normal"/.test(ui) && /data-set="keys"/.test(ui), 'Settings offers normal text, large text and keyboard help');
  ok(/classList.toggle\('fs-large', big\)/.test(main) && /localStorage.setItem\('cp.fs'/.test(main) && /localStorage.getItem\('cp.fs'/.test(main), 'large text is applied and remembered');
  ok(/body\.fs-large #panel \.body \{ font-size: 16px; \}/.test(css), 'large text really changes the panel body size');
}

{ // graphics quality settings from slice 41, kept honest
  ok(/QUALITY_FLOOR = 0\.7/.test(iso) && /SPRITE_ZOOM_STEP = 12/.test(iso), 'resolution floor 0.7 and 1/12 sprite zoom');
  ok(/imageSmoothingEnabled = true/.test(render) && /imageSmoothingQuality = 'high'/.test(render), 'the canvas asks for high-quality smoothing after every resize');
  ok(/Math\.min\(2, window\.devicePixelRatio \|\| 1\)/.test(render), 'device pixel ratio is capped at 2');
}

{ // site pages: relative links, favicon on every page
  const pages = ['index.html', '404.html', 'contribute/index.html'].map(f => read('../site/' + f));
  ok(pages.every(p => !/(?:href|src)="\//.test(p)), 'site pages use only relative links');
  ok(pages.every(p => /rel="icon"[^>]*favicon\.svg/.test(p)), 'every site page links the favicon');
  ok(/refocus\(el, html\)/.test(ui) && /this\.refocus\(el, h\)/.test(ui), 'panel rebuilds put keyboard focus back on the same command');
  ok(/keys = ds \?/.test(ui) && /setSelectionRange/.test(ui) && /const esc = v =>/.test(ui), 'focus restoration uses a stable multi-attribute key, escapes values and preserves inputs');

  const staff = read('src/staff.js');
  ok(/n\.iwalkTicks <= 2 \|\| left === 1/.test(staff) && /n\.isettle = 1/.test(staff) && /n\.facey = dy/.test(staff), 'interior walks ease in, settle for a frame and carry vertical facing');
  ok(/<html lang="en">/.test(html) && /<meta name="viewport"/.test(html), 'the game page declares language and viewport');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
