# Swink (Game Feel) — R11, slice 47

Read the walk/focus code; scenario39.mjs (8/8) and ui-audit.mjs (25/25) pass. Playwright/Chromium unavailable: no browser, no measured latency; code/sim-level.

**1. PASS — anticipation and settle are real and replay-safe.** staff.js:80 eases 0.17→0.34 tiles/tick; :86 carries facey/back; :71/:88 hold one settle frame; scenario39.mjs:19-23 measures the ramp, settle, no furniture crossings and a stable replay hash. Change: add an assertion that cruise lasts >=2 ticks so tuning cannot flatten the ramp.

**2. OBJECT — no result beat, sharpest gap.** Easing is a two-state step with a 2x jump at tick 3 (staff.js:80); the settle frame stays flagged moving (staff.js:71, draw_interior.js:81), so legs cycle on a wall-clock gait while still (draw_people.js:47-48, render.js:47). Swing ignores the 0.17/0.34 budget: foot slide, no plant cue, reduced-motion CSS cannot reach it. Change: accumulate `n.iphase += distance stepped` for the pose phase, ramp over 3-4 ticks, and give `isettle` a one-frame landing squash with `moving:false`.

**3. ANDON — focus restoration is not safe.** ui.js:305 keys on one attribute, :307 takes `querySelector`'s first match: a rebuild jumps focus from "Write copy"/"Propose" to the first `data-cmd="here"`/`"verb"` (ui.js:353, :458-459). `<input id="babyname">` (:441) has no key, so the periodic rebuild (ui.js:188, 20 ticks; main.js:33 = 0.8s at speed 3) drops text and caret; unescaped values in the selector (:305) can throw. ui-audit.mjs:38 only greps for the call. Change: use a full `data-verb`/`data-what`/`data-tid` selector with `CSS.escape`, preserve focused inputs (value + selectionStart) or skip that rebuild, and add a DOM focus test when Chromium is available.
