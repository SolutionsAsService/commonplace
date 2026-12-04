# GDADA-LOG: Commonplace vertical slice

Mode: **Player-first** (an audience will play it; flow within seconds). Run type: **Prototype** (rounds cap 3; one independent panel round held, R1). Tools: Node (headless proofs), Playwright/Chromium (screenshots, phone floor), `gdada-find-gaming-theme` scripts, one independent critic subagent. **Not used:** Unified CAD MCP (no `cad_*` tools were connected in this session) and `3dada` (the slice is a 2.5D canvas drawn procedurally; 3dada and CAD belong to the Milestone 2 Godot building kit).

## 1. Traversal Plan and Frontier
Anchors in order: design docs read (both, in full) -> concept art opened and measured -> theme (T1 to T9) -> world -> people -> knowledge and crime -> renderer -> UI -> proofs -> critic -> fixes.
Frontier at stop (slice 4: **F8** rotating camera, isometric 4-facing people and look inside buildings (design in ROADMAP.md slice 5) · **F9** skyscraper City and Metropolis · **F10** pets · **F11** business ownership, politics, courts, children and families · **F12** an independent critic on the v3 and v4 looks. v2 additions: sheet gaps in saturation, warmth and detail; World Sizes, World Themes, Building Styles, Interior Sets and Color Palettes pickers from the sheet are not built; the sheet's green plumbob is not adopted, T9 stands): **(F1)** edge density and warm/cool balance vs the art (0.103 vs 0.234; 0.677 vs 0.588) · **(F2)** spotted blacks and a 3 px silhouette line (critic M1) · **(F3)** interior props, 8 to 12 per room (critic M5) · **(F4)** neon hero storefront and a visible lighthouse at street zoom (critic M4, T5) · **(F5)** figures too alike at town zoom (T6) · **(F6)** character creation, applying for jobs, buying property, weather, audio · **(F7)** Godot/Rust port, world sizes, editor.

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
| D14 | **Procedural towns** (owner: "city generation need lots of fixing"): replace the fixed 36x28 layout with `genWorld(seed, size)`: meandering river with bridges, an evenly spaced street grid with a bottom street, blocks zoned by distance from Main St (founders, downtown, riverside, millrace, oldtown, larkspur), parks, a plaza lane for the hall, rows planned kind by kind and laid out densely, a housing top-up, trees, lamps, crosswalks and lane marks at every intersection, a forest border, retry on validation failure | world-design §5 generation sequence; gdada-procgen rules 1, 6, 9, 11 | preview PNGs read first; sweep: hamlet/small/large 20 of 20 seeds valid; `validate` checks required kinds, overlaps, every door reachable from the hall (A* returns null, never approximates), housing >= pop |
| D15 | **People sprites** (owner: "good people sprites ... need fixing"): new chibi renderer with role outfits (uniform, coat, scrubs, apron, overall, suit, cardigan, dress, student, kid, hoodie), shoes, hands, ears, bangs, back hair, hats, glasses, walk cycle, back view when walking up-screen | Style Guide sheet; gdada-sprite-quality rubric | `spritelab.js`: contact sheet at 3x and game zoom; silhouette near-twins 136/1653 -> 75/1653 (4.5%) after body-width, height and hat variation; 12 outfits, 9 hair styles |
| D16 | Bubbles kept, no plumbob (owner: "No keep bubble") | owner | T9 stands |
| D17 | **Customisation as a system** (owner: "way more hair options facial options ... more expansive menu"): `looks.js` holds every part list (28 hairstyles, 9 facial hair, 4 face shapes, 7 eye shapes, 6 brows, 4 noses, 8 mouths, 8 hats, 6 glasses, 4 earrings, 4 neckwear, 3 bags, 12 outfits, 4 bottoms, 4 shoes, 3 sleeves, 12 skins, 16 hair colours, 8 eye colours, free colour pickers); the renderer, the creator and the NPC generator all read it; NPC looks come from `randomLook` | Style Guide sheet "Character customization" | `game.optionSheet()` draws every option; 22 hairstyles occur in the small town; near-twin pairs 68 of 1,653 (4.1%) with more variety |
| D18 | **Tabbed creator** (Face, Hair, Body, Outfit, Extras, World), swatches plus a colour picker per colour, Random, Turn (4 facings), Walk preview, Reset, saved looks (localStorage) | same | phone floor at 390 px: 0 targets under 44 px after the swatch fix (36 px swatches were caught by the check) |
| D19 | **Career depth** (`career.js`): 6 skills, 15 roles with skill requirements, vacancies left open at generation, applications that resolve next day with a printed odds figure, shifts you must attend (leaving mid-shift is abandonment), performance, promotion after 5 good shifts, 3 strikes fires you, quitting, study at home (+2) or school (+7, $30), and a job market where NPCs quit and the unemployed are hired | master §6 "careers are not a button" | `scenario2.mjs` A: applied and hired, a shift paid $32, promoted to Senior Cashier after 6 shifts, skipping work fired the player, 9 quits and 11 hires in 30 days, study raised a skill |
| D20 | **Romance depth** (`romance.js`): a couple record with a stage ladder (dating, official, engaged, married); dates at a diner, cafe or park with counted dates; gifts; affection; move in; propose and marry each gated by named thresholds the UI prints when you fail them; breakup; cheating creates a secret fact that the betrayed partner finds out within days; neglect ends a young relationship; NPC couples progress to engagement, weddings and breakups on their own | master §5 | `scenario2.mjs` B and C: the full ladder to a Ledger-reported wedding; jealousy and neglect both end relationships; NPCs: 2 new romances and 1 wedding in 30 days |
| D21 | **Build gate for the single-scope bundle:** `tools/build.mjs` fails on any duplicate top-level name across modules (it caught `NEXT` and would have caught `REQ` and `HAIR`, which crashed the page at load three times in this slice) | lesson from three white screens | build refuses to emit |
| D22 | **Planned, not built:** rotating camera, isometric 4-facing people, look inside buildings, skyscraper City and Metropolis, pets, themes, history, families: charted with design, risks and acceptance tests in [ROADMAP.md](ROADMAP.md) | owner: "rotate camera and look inside buildings ... people need to be isometric too ... skyscrapers ... pets" | n/a |
| D23 | **Rotating camera** (slice 5): `rotWorld(world, r)` builds a rotated copy of the world (tiles, buildings with rotated door sides, trees, lamps, roads, crosswalks, lane marks) that is drawn exactly like the original; the simulation never rotates; Q and E and two buttons turn the camera in quarter turns with a 260 ms cross-fade; the view centre is preserved | ROADMAP slice 5 design | `tools/rotate.mjs`: 36 rotated worlds (3 sizes x 3 seeds x 4 views): dimensions, tile histogram, building area and kind, every building cell a building tile, every door front reachable from the hall, door side agrees with its front tile, point round trips |
| D24 | **Doors on any side:** a door facing +x is drawn by the same facade code with the building and the view transposed (lighting and sign text corrected for the mirror); a door facing away from the camera is drawn as a plain facade | slice 5 | screenshots at four rotations; doors and signs legible |
| D25 | **Isometric people:** facing comes from the step in screen space after the turn and is remembered while standing, so a person keeps facing the same world direction through a camera turn; four facings (front right, front left, back right, back left); back views hide the face and put the pack on the front of the torso | slice 5 | facing sheet shows all four for eight people |
| D26 | **Look inside buildings:** `Inside` mode (X) turns a clicked building into a dollhouse: stacked floors, back walls, furniture scaled to the footprint, the people inside placed by floor (apartment residents on their own floor) and a plate listing who is inside and what they are doing, with Go in | slice 5 | screenshots at two rotations; plate lists 9 residents of Riverside Apts, all sleeping at 9:31 PM |
| D27 | **Smoke test of the bundle** (`tools/smoke.cjs`): drives the real bundled page through walk, enter, a full camera turn, look inside, career, people, romance, customiser and sprite lab on all three sizes and fails on any page error. It found a shipped bug: namespace imports (`CR`, `RM`) were stripped by the bundler, so leaving a building crashed in the browser although every Node test passed. The bundler now emits a namespace object for every `import * as` | lesson R18 extended | 10 checks pass; the bundler change |
| D28 | **Slices 6 and 7 built**: skyscraper City and Metropolis (tiered towers, hotel, bank, downtown core), and pets (dog, cat, rabbit, bird, fish; shelter adoption, starter pet, neglect leads to a runaway and public news). `tools/scenario3.mjs` measures about a quarter of households owning pets and dogs staying within 3 tiles of their walking owner. |
| D29 | **Slice 8: world themes and generated history.** Five themes (river, coastal, mountain, desert, industrial) are *data* in `src/themes.js`: water width, ground and water palette, beach sand tile, tree styles (pine, palm, cactus), wall tint, a back-edge backdrop (peaks, dunes, smoking stacks), landmark name. The default river theme consumes the generator RNG exactly as before. `src/history.js` has its own RNG stream, so history cannot change who lives where: a founding, 7 dated events tied to real buildings, and a build year for every building; plaques show in the look-inside plate, and the town hall archive reveals one entry per visit (one writing point). Measured: all 5 themes x 5 sizes x 3 seeds valid (`tools/themes.mjs`), 29 history and theme checks (`tools/scenario4.mjs`). Not measured: independent critic view of the four new looks (screenshots `shots/v6-*.png`, my own read only). |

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
R1 judged v1 only. Neither v2 nor v3 (generator and sprites) has had an independent panel; the sprite lab's own numbers are the only check on the sprites, and they are self-measured.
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
| §2 to §6 world sizes, neighbourhood generation, generation sequence (steps 1 to 11) | **built (v3)**: Hamlet, Small Town, Large Town from a seed; steps 12 to 17 (households, population, jobs, relationships, history) were already built in `people.js`; no history generation, no world themes (coastal, desert...), no editor |
| §5 relationships, romance, family | romance built (stages, dates, wedding, breakup, cheating); children, family tree, generations not built |
| §6 careers | built for 15 roles with skills, vacancies, shifts and promotion; business ownership, politics, crime careers not built |
| §7 to §10 art, camera | built; camera is not rotatable (slice 5) |
| §14 interior | built (10 room sets) |

## 5. Compliance Check
- Five artifacts: present. Contract: VISION.md read first and written; lessons: the skill's lesson file is appended.
- Stop conditions: S1 vision file ✔; S2 design docs read ✔; S3 running build ✔ (`dist/commonplace.html`, screenshots in `shots/`); S4 measured: determinism, liveness, scenarios, phone floor, theme gap ✔; **S5 critic panel ✘ (one seat only)**; S6 every Must-have at least logic-tested ✔ (8 of 8; Must-have 7 is only partly met, see F1 to F5); S7 judged against VISION ✔ with open items.
- Never played by a person: the build was driven by scripts and Playwright, not hand-played. Ratings of "feel" are therefore unmeasured.
- Skipped: full panel, Godot, CAD/3dada, audio, hero storefront, props pass.
