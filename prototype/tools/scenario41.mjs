// Slice 49: landmark silhouettes and pickable water cues. node tools/scenario41.mjs
import { readFileSync } from 'node:fs';
import { genWorld, validate, rotWorld, waterPattern, WATER_CUES, CUE_INFO } from '../src/world.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const seedFor = p => { for (let s = 1; s < 500; s++) if (waterPattern(s) === p) return s; return -1; };

{ // every cue kind has a readable name and a sentence
  const kinds = [...new Set(Object.values(WATER_CUES).flat())];
  ok(kinds.length === 8 && kinds.every(k => CUE_INFO[k] && CUE_INFO[k].name && CUE_INFO[k].text.length > 20), `${kinds.length} cue kinds are named and described`);
  const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  ok(/type: 'cue'/.test(render) && /ui\.hoverCue\)/.test(render) && /hoverCue = h\.type === 'cue'/.test(main), 'cues are pickable, show a hover chip and a pointer cursor');
  ok(/h\.type === 'cue'\) ui\.toast/.test(main), 'clicking a cue reads its description aloud');
  const art = readFileSync(new URL('../src/draw_world.js', import.meta.url), 'utf8');
  ok(/water === 'meadow'\)/.test(art) && /water === 'canal' \?/.test(art), 'the landmark has a dry-land beacon and a canal palette');
}

{ // still valid at every pattern, and rotation keeps cues mapped
  for (const p of Object.keys(WATER_CUES)) {
    const s = seedFor(p), w = genWorld(s, 'large');
    ok(validate(w).ok && w.landmarks.length === WATER_CUES[p].length, `${p}: the world with cues still validates`);
    for (let r = 1; r < 4; r++) ok(rotWorld(w, r).landmarks.length === w.landmarks.length, `${p}: rotation ${r} keeps its cues`);
  }
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
