# R6 — Sid Meier (interesting decisions); cozy rule: "no fail state is not no stakes"

Evidence: `src/festivals.js`, `src/ui.js` festivalBlock (`:630-636`), data-fest handler (`:87-89`), `tools/scenario33.mjs` (run: 35 checks, all PASS), `ROADMAP.md:169-175`. Playwright/Chromium unavailable: no live browser session; code and headless only. No game code edited.

Decision in each verb: **Join in** — none, free and strictly positive (`festivals.js:52-55`); cut or make tactile by charging the afternoon. **Eat** — $10 for hunger, a money trade; state the alternative. **Contest** — $15 plus skill against a chance at $50-60: the real decision, but odds hidden until after payment. **Help** — energy for affection, a real trade, but affection goes to nobody in particular.

**ANDON — three days are a countdown, not a decision arc.** The key includes the day (`festivals.js:50`), so all four verbs repeat each day: twelve risk-free clicks, nothing carried forward; "Day X of 3" (`ui.js:633`) is decorative. `ROADMAP.md:171` admits no crowd or stalls, though slice 39 draws floats (`:175`). Change: one afternoon per day (one verb, or advance `sim.t` three hours per verb), and let day-2 help or a day-1 win change the day-3 final's odds.

**OBJECT — the skill decision cannot be read before it is paid for.** Odds computed at `festivals.js:64`, printed only in the result (`:65-66`); `ui.js:634` shows price and prize, no percentage; `scenario33.mjs:61` asserts only "a result". At the 0.32 floor against $50, entering is positive even unskilled. Change: expose odds from `festivalOf`, render `Enter the skiff race $15 · 32% · $55`, and add a check with skill 0 vs 100 asserting different reported percentages and the prize on a forced win.

**PASS — Help set up is the trade that works** (`festivals.js:68-74`, `scenario33.mjs:64-65`); keep the energy gate. Change: `slice(0, 5)` (`:71`) sprays affection on the first five NPCs while the text says "organisers" (`:73`) — name them and let the player choose whom to help, so the choice is between relationships.
