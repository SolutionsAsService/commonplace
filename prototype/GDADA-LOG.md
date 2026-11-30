# GDADA-LOG: Commonplace vertical slice

Mode: **Player-first** (an audience will play it; flow within seconds). Run type: **Prototype** (rounds cap 3; one independent panel round held, R1). Tools: Node (headless proofs), Playwright/Chromium (screenshots, phone floor), `gdada-find-gaming-theme` scripts, one independent critic subagent. **Not used:** Unified CAD MCP (no `cad_*` tools were connected in this session) and `3dada` (the slice is a 2.5D canvas drawn procedurally; 3dada and CAD belong to the Milestone 2 Godot building kit).

## 1. Traversal Plan and Frontier
Anchors in order: design docs read (both, in full) -> concept art opened and measured -> theme (T1 to T9) -> world -> people -> knowledge and crime -> renderer -> UI -> proofs -> critic -> fixes.
Frontier at stop (v2 additions: sheet gaps in saturation, warmth and detail; World Sizes, World Themes, Building Styles, Interior Sets and Color Palettes pickers from the sheet are not built; the sheet's green plumbob is not adopted, T9 stands): **(F1)** edge density and warm/cool balance vs the art (0.103 vs 0.234; 0.677 vs 0.588) · **(F2)** spotted blacks and a 3 px silhouette line (critic M1) · **(F3)** interior props, 8 to 12 per room (critic M5) · **(F4)** neon hero storefront and a visible lighthouse at street zoom (critic M4, T5) · **(F5)** figures too alike at town zoom (T6) · **(F6)** character creation, applying for jobs, buying property, weather, audio · **(F7)** Godot/Rust port, world sizes, editor.

## 2. Decision Records
| # | Move | Why (source) | Measured |
|---|---|---|---|
| D1 | Plain-JS canvas, sim has no DOM | world-design §16 "rendering must not own the simulation" | `headless.mjs` runs under Node |
| D2 | Sim: fixed 1-minute ticks, seeded RNG, saves are (seed, commands) | master §21 | replay hash equal after 24 h |
| D3 | Faces drawn in face-local coordinates, halftone on shaded faces | THEME T1, T3 | ink share 0.334 vs 0.306 |
| D4 | Facts as objects; rumours lose reliability per hop and may mutate into a new false fact | master §13 "rumors can become distorted" | 23 to 105 distorted per run |
| D5 | Police evidence per suspect; repeat offenders convict faster; some witnesses misidentify | master §8, §26 "remembers evidence, witnesses" | scenario B: 5 of 5 thefts opened cases |
| D6 | Player is a journalist: leads, corroboration, pitch, libel | concept art says Journalist; master §6 "careers are not a button" | scenario A: 26% to 100% reliability, story runs, mayor sells stake |
| D7 | Theo is Evelyn's housemate | concept image 1 shows a man in her living room | `roomOf` keeps apartments private |
| D8 | Apartment rooms private by unit (`roomOf`) | a 12-unit block was one crowded room | interior shows only that unit |
| D9 | R1 fixes: cool asphalt, slate roofs with hatch and cream parapet, fewer lit windows | critic M2, M3, M4 | warm 0.758 to 0.677; edge 0.075 to 0.103 |
| D10 | Mobile: compact left column, 44 px targets | Mobile Floor | 0 targets under 44 px, 0 text under 12 px at 390 px |
| D11 | Two bugs found by measurement, not by eye: `String.replace` swallowed `$$` in the bundler (money showed without `$`); needs balance (fun 16) | screenshot + headless | fixed; means 68 to 85 |

| D12 | **Style change (owner, 30 Nov):** adopt the Style Guide sheet's bright storybook look: new palette, halftone off, chibi people, rounded panels, green interior backdrop | owner words "make art look more like this pic"; sheet added to `design/` | sheet ink 0.161 / warm 0.592 / L 0.655 / S 0.549 / edge 0.192; build 0.051 / 0.390 / 0.583 / 0.413 / 0.082: not a match yet |
| D13 | **Next slice:** character customisation from the sheet (name, body, skin, hair, hair colour, eyes, facial hair, outfit, glasses, expression, world seed) as a `look` command so saves still replay | Style Guide "Character customization" panel | `check` replay unchanged; headless 7/7, scenarios 0 failures |

## 3. Panel Reports
**R1 (one independent critic, comics/graphic-novel doctrine: Moebius, Mignola, Eisner).** Score 5/10 against the concept art. Mismatches: M1 no spotted blacks or line hierarchy; M2 dead plum roofs; M3 colour collapsed to brown; M4 night windows all equal, no hero storefront; M5 empty interiors. Rules broken: T1, T2 partly; T4/T5 sign size and lighthouse; T6 weak; T3, T7, T8, T9 hold. Kept: the cutaway, the plates. Full text: [panel/R1-art-critic.md](panel/R1-art-critic.md).
Resolutions
| Seat(s): finding | ADAPT/OVERRULE/SCRAP/DEFERRED |
|---|---|
| Critic: M3 brown colour | ADAPT (cool asphalt, slate roofs; warm share 0.758 to 0.677, still above 0.588) |
| Critic: M2 dead roofs | ADAPT (hatch + cream parapet) |
| Critic: M4 equal windows | ADAPT (lit share 0.35..0.85 down to 0.16..0.56); hero storefront DEFERRED |
| Critic: M1 line hierarchy | DEFERRED (F2) |
| Critic: M5 empty interiors | DEFERRED (F3) |
Note: R1 judged the v1 dusk look; v2 has had no independent panel.
Only one seat sat; the full DADA panel (one subagent per literary reference) was **not** convened. The run is not panel-compliant.

## 4. Anchor Ledger
| Anchor (design doc) | State |
|---|---|
| master §25 first playable, 50 to 100 people with the listed fields | built (58 people) |
| §13 decision layers, memory, rumours, emotion (mood) | built; emotion is one mood value plus bubbles |
| §8 crime, investigation, consequences | built (theft, witnesses, case, interview, arrest, wrongful arrest) |
| §21 simulation tiers | **not built**: all 58 run at full tier (cheap at this size) |
| §12/§18 news and media | built (Ledger at 6 AM, player stories) |
| §7 business | partial (newsletter, shop revenue) |
| §16 Prolog logic engine | not built |
| world-design §2 to §6 sizes, generation | not built; one preset |
| §7 to §10 art, camera | built at one-town scale; camera is not rotatable |
| §14 interior | built (10 room sets) |

## 5. Compliance Check
- Five artifacts: present. Contract: VISION.md read first and written; lessons: the skill's lesson file is appended.
- Stop conditions: S1 vision file ✔; S2 design docs read ✔; S3 running build ✔ (`dist/commonplace.html`, screenshots in `shots/`); S4 measured: determinism, liveness, scenarios, phone floor, theme gap ✔; **S5 critic panel ✘ (one seat only)**; S6 every Must-have at least logic-tested ✔ (8 of 8; Must-have 7 is only partly met, see F1 to F5); S7 judged against VISION ✔ with open items.
- Never played by a person: the build was driven by scripts and Playwright, not hand-played. Ratings of "feel" are therefore unmeasured.
- Skipped: full panel, Godot, CAD/3dada, audio, hero storefront, props pass.
