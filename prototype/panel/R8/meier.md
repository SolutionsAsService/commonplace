# R8 — Sid Meier (interesting decisions); cozy rule: "no fail state is not no stakes"

Evidence: `src/staff.js` (`:10-31`, `:45-77`), `src/ui.js` (`:89`, `:136`, `:341-352`, `:409-418`), `src/interiors.js` (`:22-42`), `src/player.js` (`:13-16`, `:99-104`), `ROADMAP.md:171-173`, `tools/scenario35.mjs` (run: 24 checks, all PASS). Playwright/Chromium unavailable: no live browser; headless code only. No game code edited.

Decision in the new verb: **greet** is not one. `staffAction` (`:70-77`) returns a string built from `b.name` and a three-way `why`, changing no clock, money, relationship, fact, memory or need (imported `log` at `:6` is unused); `ui.js:89` only toasts it, and `ui.js:342` hardcodes `folk[0].id`, so the player cannot even choose whom. The **Who is inside** list's only decision is which row to open (`:136`, `ui.js:409-418`) — the pre-existing person card feeding Talk/Ask/Gossip (`player.js:99-104`); `ROADMAP.md:173` admits "no customer queues or service verbs beyond talk". Cozy does not mean costless: cut greet or give it a stake.

**ANDON — a zero-stakes verb sold as an action** (`staff.js:70-77`, `ui.js:89,342`, `scenario35.mjs:44-45`). Change: per-row `data-staff="greet:${n.id}"`, spend 10 minutes and `+1 r.fam` on the chosen person with a once-per-shift cooldown; assert greeting the second person changes their `r.fam` and not the first, and that `sim.t` advances. Else delete "Say hello".

**OBJECT — the on-shift label is decorative.** `insideWith` takes the first eight in NPC order (`staff.js:66-69`), rows show role and "on shift / covering the counter / in the room" (`ui.js:342`), yet `staffTick` allows only one placed person per building (`:10,24,27`) and no verb reads `n.job` except the greet's wording (`:75`). Change: make "on shift" the affordance — a worker offers one fact or a shop-specific service; print it on the row so choosing between people is a choice between leads.

**PASS — 22 room sets are readable variety** (`interiors.js:22-31`, `scenario35.mjs:14-20,63-65`). Change: use `layout(kind)` in the greet — kind-specific reply and a standing-spot proximity gate — so the room changes what the encounter offers.
