# R4 WHOLE — Csikszentmihalyi (Flow), verification

Evidence: re-read ui.js (data-cem, cemeteryBlock, city, renderActions, update, toast), cemetery.js, drawGrave, style.css and dist/commonplace.html. `scenario31.mjs`: 46/46 PASS; `test-all.mjs scenario headless`: 2 of 2. No live browser; no browser-measured time-to-first-interaction.

**Verification: PASS.** The goal block sits above countyBlock (`ui.js:648`), with rotation invariants added (`scenario31.mjs:29-32`); the exact walk-target check is an open item. Toast fade matches duration (`ui.js:155`, 7000 ms at `:92`). The lost walk is gone: `openTab('city')` on arrival (`ui.js:161`); a walk→`cem` replay through `exec` is still absent (open item).

New issues, neither blocking:

**1. OBJECT — auto-open hijacks the active tab.** `ui.js:161` calls `openTab` on every `cemAt` false→true, overriding Journal/People and firing two tiles early (`cemetery.js:16-19`); the toast still says "Its stones are in the City tab" as if you must seek it. Change: open only when `#panel` is hidden and reword the toast.

**2. OBJECT — the new cap is invisible at the moment of choice.** `ui.js:610` states 3 visits a day but shows no remaining count; `ui.js:618` keeps every Visit enabled after `cemetery.js:109` refuses the fourth. Change: show "x of 3 visits left today" and disable Visit when exhausted.

Verdict: PASS — earlier findings resolved, nothing new blocking.
