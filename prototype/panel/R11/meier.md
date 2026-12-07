# R11 Meier / interesting decisions (cozy) — Slice 48

Evidence: `staff.js`, `ui.js`, `draw_interior.js`, `player.js`, `sim.js`; `node tools/scenario40.mjs` → 14 PASS; headless queue measurements. Playwright/Chromium unavailable: no browser. No game code edited.

**Decision in `serve`: fixed $0–11 once per building per day for a fixed need/skill bump, or keep the cash.** `staff.js:12-21,121-123` has one outcome per kind, no state branch; `p.served` (`:119-121`) makes pressing once in every shop dominant. Diner/market are dominated by existing `Order a meal $11` / `Buy food $9` (`ui.js:358-359`, `player.js:177`, `sim.js:228`: +3 hunger/tick × 20 vs +40/+25 instant, same price).

**1. OBJECT — dominant, hidden inputs.** `ui.js:350` prints name, price, blurb, queue hint — not `S.need`/`S.amount`, current need, or "served today". Change: print the need delta and cap; two exclusive visible options per counter (order now; yield your place: 10 minutes, +affection, shorter wait); retire the duplicate eat buttons or label them the slow counterpart.

**2. ANDON — the queue is not load-bearing.** `queueOf` (`staff.js:91-97`) is display state filled by the Here panel (`ui.js:349`); chips read `sim.queues` (`draw_interior.js:80-81`). `staffAction` shifts and discards `next` (`:124`) for one sentence (`:126`); the head stays `staffWhy='waiting'`, so `:95` re-adds it — measured `[63] → [] → [63]`. Seed 1842 small: 768 day samples, zero nonempty queues; `scenario40.mjs:36,38-39` checks only `<=3` and strings. Change: cut chips/hint, or gate service by `Q.length`, clear `staffWhy`, move the NPC out, credit their purchase, assert the shrink.

**3. PASS — cozy refusals.** `staff.js:112-120` names the bank, hours, Here panel; `scenario40.mjs:13-21` proves it; `:125` adds affection. Change: keep the no-fail tone, show the need bar before payment.
