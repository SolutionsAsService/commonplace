# R4 WHOLE — Sid Meier verification

Evidence: `src/cemetery.js`, `ui.js` cemeteryBlock, `draw_world.js`, `scenario31.mjs` (46 checks, all PASS). No Playwright/Chromium, no live browser session; code/headless only. No game code edited.

**PASS — all three R3 findings resolved.** Visit has a 3-a-day budget plus stated tradeoff (`cemetery.js:10,108-110`; `ui.js:610`; `scenario31.mjs:89-90`), so "which stones" is a choice. Tend has a stake: >14 untended days halve kin affection (`cemetery.js:106,113,121`; `scenario31.mjs:97-100`), and clearing weeds removes tufts (`draw_world.js:398-399`). Paid decisions show their inputs: kin stones labelled, permanent words, select-then-cut (`ui.js:613-617`), two epitaphs tested (`scenario31.mjs:91-95`).

**1. ANDON — a refresh can make the permanent choice.** `renderPanel` rewrites `innerHTML` (`ui.js:388`) every 20 sim minutes (`:182,378`) and after each `data-cem` action (`:90,92`), rebuilding `#cemphrase` with no stored selection (`:613`); the two-step flow can cut `CEM_EPITAPHS[0]` (`cemetery.js:11`) instead of the chosen words, irreversibly (`cemetery.js:126,129`). `scenario31.mjs:95` passes `n` directly, bypassing this. Change: persist and restore the selection, or put the phrase on each Cut button.

**2. ANDON — the stake's threshold is unstated.** Penalty starts at `cemWeeds > 14` (`cemetery.js:106`), but the hint says only "An overgrown plot" (`ui.js:610`) and weeds show from day 8 (`ui.js:609`; `draw_world.js:399`), hiding the day that decides the 15-energy spend (`cemetery.js:95-96`). Change: state "after 14 days untended", flag "family regard halved", and test full/half affection at 14/15 days.
