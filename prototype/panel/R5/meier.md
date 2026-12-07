# R5 WHOLE (final) — Sid Meier verification

Evidence: `src/ui.js` cemeteryBlock, `src/cemetery.js`, `tools/scenario31.mjs` (run: 47 checks, all PASS). No Playwright/Chromium, no live browser session; code/headless only. No game code edited.

**PASS — nothing blocking; both R4 ANDONs resolved.** The epitaph choice survives rebuilds: a `change` listener stores `this.cemPhrase` (`ui.js:84`), the handler falls back to it (`:91`), and the rebuilt select marks the option `selected` (`:615`), so a refresh cannot cut the default words. The stake's boundary is stated — "After 14 days untended..." (`ui.js:612`) — and tested: full regard at 14 days, half at 15 (`scenario31.mjs:102-104`), matching `cemWeeds > 14` (`cemetery.js:106`). The hint also shows visits left today (`:611-612`). R3 decisions hold: 3-a-day cap, kin stones first, permanent words, Tend's stake. No new blocking issue.
