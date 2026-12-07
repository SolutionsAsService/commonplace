# R4 WHOLE — Jenkins verification

No live browser: no session or screenshot; this reads code and headless runs. `scenario31.mjs` 46/46 PASS, `rotate.mjs` 60 rotated worlds PASS.

My R3 findings: (1) rotation — `hash(q.i,7,7)` (`src/draw_world.js:400`) keys the silhouette on stable `i`; `tools/scenario31.mjs:30-31` asserts `rw.gravePlots[k].i` and rect sizing at r=1..3. (2) names/glyphs overruled on the legibility trade (names one City-tab click away, `src/cemetery.js:115`); the "who remembered" half is fixed with a green ring for town flowers (`src/draw_world.js:410-412`). (3) ANDON founders-first fixed: `cemBury` turns non-founders first (`src/cemetery.js:31-34`); `scenario31.mjs:111-119` proves 5/5 sizes keep founders.

New, non-blocking:
- **OBJECT** — the wreath can be hidden. `drawGrave` draws only `Math.min(5, flowers.length)` (`src/draw_world.js:409`) and town wreaths are appended after kin/player flowers (`src/cemetery.js:71-81`). Headless check (Memorial Day 230): six fresh player flowers push `by: 'the town'` to index 6, not drawn. Change: reserve one mark for the town flower (or draw it first).
- **OBJECT** — stale chronicle. `src/cemetery.js:35` still says "The oldest stone ... is turned" though founders are exempt; `scenario31.mjs:110` checks only /cemetery is full/. Change: "The oldest stone that can be turned".

Verdict: PASS — all three of my findings resolved; two logged OBJECTs are non-blocking.
