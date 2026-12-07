# R5 WHOLE — Csikszentmihalyi (Flow), final check

No live browser; no browser-measured time-to-first-interaction. Evidence: `ui.js` arrival/cemeteryBlock/data-cem, `cemetery.js`, `drawGrave`, `dist/commonplace.html`; `scenario31.mjs`: 47/47 PASS; `test-all.mjs scenario headless`: 2 of 2.

Both R4 items resolved. `ui.js:161` opens City only when `#panel` is hidden and rewords the toast ("Its stones are open in the City tab"), so an open Journal/People tab is no longer hijacked. `ui.js:610-611` computes `left` and states "N of 3 visits left today" plus the 14-day boundary; `ui.js:620` disables Visit at zero with a next-day title. The goal stays first in the City tab (`ui.js:648`); wreaths sort first in `drawGrave` (`draw_world.js:409`).

Nothing blocking: goal, feedback and continuity hold for the five-minute City-tab session. PASS.
