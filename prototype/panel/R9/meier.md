# R9 Extend — Sid Meier (interesting decisions)

Evidence: `src/business.js` (:13-24, :67, :126-146, :182-184), `src/ui.js` (:115, :579-587), `tools/scenario36.mjs` (run: 20 PASS). Playwright/Chromium unavailable: no browser; code and headless only. No game code edited.

**The decision in `start`: which till multiplier can I afford today.** Cost 900-1600 and perk 1.05-1.12 rise together (`business.js:14-19`); Diner $1400/1.12 dominates Hardware $1600/1.10 and Roadhouse $1500/1.09. `skill` is written (`:142`) and never read; `blurb` is toast/title text (`:144-145`, `ui.js:581`); the perk is a permanent takings multiplier (`:67`) with no upkeep, worth just $14.70/day between best and worst at DEFAULT_AVG=300 (`:11`, `:42`). Cut the perk ladder and decorative skill/blurb; make the trade tactile.

**1. ANDON — the perk is unearned and outlives the choice.** `z.started` set at `:142`, applied at `:67`, but `sell` (`:183`), `seize` (`:93`), `reopen` (`:87`) never clear it; probe: start Diner, sell $2170, buy back $3100, `z.avg` still 112 from `z.today=100`. Change: clear `started` on all three, scale the bonus by `p.skills[started.skill]` (`sim.js:48`), and assert the bonus dies with the lease.

**2. OBJECT — the chooser cuts the shop.** `startOptions` returns `places` (`:22-23`) yet `bizAction` takes `opts.places[0]` (`:141`); `ui.js:581` shows name/price, while `:586-587` prints est/day, staff and visits. The premium uses `free[0].avg` (`:23`), undefined in the tested town, so the run prints flat base costs. Change: one button per vacant shop with est/day and street, `data-biz="start:key:bid"`; assert choosing the second vacancy changes `ownedBy`.

**3. PASS — refusals name a cause and a next step** (`:136-140`, `ui.js:581`, `scenario36.mjs:20-23,41-45`). Change: keep those gates, add a no-dominated-trade check so the ladder cannot return.
