# R7 — Sid Meier (interesting decisions); cozy rule: "no fail state is not no stakes"

Evidence: `src/vehicle.js` carAction (`:12-39`), `src/sim.js` WALK_SPEED/moveStep (`:35`, `:134-146`), `src/traffic.js` (`:6-34`), `src/ui.js` "Cheap transport" (`:534-538`), `tools/scenario34.mjs` (run: 31 checks, all PASS). Playwright/Chromium unavailable: no live browser session; headless code only. No game code edited.

Decisions in the new verbs: **buyscooter** — $220 once for 0.437 → 0.798 tiles/min (`sim.js:35,139`; `scenario34.mjs:17`), the only money/time trade. **scoot** — free toggle (`vehicle.js:20`); indoors forces park (`:19,43`). **sellscooter** — 60% back (`:18`), an $88 exit. **Wait at the kerb** — forced on townspeople, capped at 30 ticks (`traffic.js:8`, `sim.js:137`), never a decision.

**ANDON — a permanent speed rung with no recurring stake.** Car verbs carry odds, heat, chase, arrest (`vehicle.js:28-33,46-49`); the scooter branch (`:15-21`) has no per-use cost, fuel, energy or risk, and `vehicleTick` only clears `scooting` (`:43`). Walking fell 0.52 → 0.38, so $220 dominates walking forever: one decision, then a free toggle. No fail state is fine; no cost per ride is not. Change: make it tactile — deduct fuel or energy per `scooting` tick in `moveStep`, print it at `ui.js:537`, check 600 ridden ticks cost more than 600 walked; else cut `scoot`.

**OBJECT — the new friction is NPC-only, and the hint says otherwise.** `pedestrianYields` exempts the player, `driving`, `scooting` (`traffic.js:29-30`); `scenario34.mjs:43,59` assert the player never waits. `trafficAt` emits no scooters (`:15-16`), `carsNear` measures car/bus only (`:25`), so `CAR_SHAPE.scooter` (`:6`) changes nobody's wait — yet `ui.js:537` says "a scooter still has to." Change: let a scooting player yield (own radius/cap), push the scooter into traffic so townspeople step back, test both; or drop that clause.

**PASS — the ladder reads and the wait is bounded** (`scenario34.mjs:17,57`, `ui.js:537`). Change: show $132 beside `Sell scooter` and assert the delayed arrival, so the stake is visible before paying.
