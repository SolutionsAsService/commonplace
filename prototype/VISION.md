# Vision: Commonplace, vertical slice

Read first by every run (gdada contract). Quotes are the owner's words; `inferred` lines are the agent's conclusions, to be confirmed.

## Pitch
"build the vertical slice of the game demo article prototype according to design docs." `owner` (30 Nov 2026)
The design docs: "Simulate everything. Prescribe nothing." and "A small town with 100 believable autonomous people is more interesting than a massive city populated by lifeless NPCs" (master-prompt §27).

## What the player feels
"The demonstration succeeds if the player can encounter an interesting situation that they did not explicitly create." (master-prompt §25) `owner doc`
First minute: a warm dusk flat, a housemate, a town outside that is already living. First hour: a rumour turns up that nobody handed you.

## Pillars
1. People live without the player (needs, schedules, memory, rumour, crime, police).
2. Knowledge travels and distorts; nobody knows everything.
3. Everything the player does has a cause and a consequence somewhere else.
4. It looks like an illustrated graphic novel, not a city builder.

## Verbs
Walk, enter, talk, flirt, hang out, discuss work, ask for help, tell a lead, ask about a lead, pitch a story, publish, launch a newsletter, eat, sleep, wash, write copy, pocket something.

## World and look
"Build unique defined style" `owner`; concept art: `design/Commonplace_*.png`; rules T1 to T9 in [THEME.md](THEME.md). Isometric hybrid camera (world-design §10), dusk by default, night as the showpiece.

## Must-haves (each checkable in the running build)
1. A small town with 50 to 100 autonomous characters (`owner doc`, master §25). Check: `tools/headless.mjs` prints the population (58 on seed 1842) and that no one is idle for 6 hours.
2. Each character has name, appearance, personality, home, employment, schedule, relationships, needs, memories, goals (§25). Check: the People sheet; `people.js` fields.
3. The player enters buildings, talks, makes friends, develops romance, earns money, buys items, rents housing, starts a business, commits fictional crimes, attracts investigative attention (§25). Check: `tools/scenario.mjs` A and B.
4. NPCs live on: rumours spread and distort, thefts, arguments, romances, arrests happen with no input (§25). Check: scenario C.
5. Deterministic simulation, fixed ticks (§21). Check: replay hash after 24 h identical.
6. Rendering never owns the simulation (world-design §16). Check: `src/sim.js` and friends import no DOM; `headless.mjs` runs under Node.
7. Look: ink line, halftone shade, dusk light, cream paper UI, cutaway interiors, lighthouse motif, no plumbob (THEME.md T1 to T9).
8. Phone floor: no touch target under 44 px, no text under 12 px at 390 px wide.

9. Character customisation as on the Style Guide sheet (`owner`, 30 Nov). Check: creator screenshot, `look` command in `main.js`.

10. Procedural towns from a seed in three sizes (`owner`, 1 Dec 2026: "city generation need lots of fixing"). Check: `tools/worldpreview.mjs` (preview PNGs and a many-seed stats table), `tools/sizes.mjs`.
11. People who read as individuals at game zoom, dressed by what they do (`owner`, 1 Dec 2026: "good people sprites ... need fixing"). Check: `game.spriteSheet()`, `game.spriteMetrics()`.
12. Deep character customisation in a tabbed menu: face, hair, body, outfit, extras, world; free colours; saved looks (`owner`, 1 Dec 2026: "way more hair options facial options etc much more customization and more expansive menu"). Check: `shots/v4-option-sheet.png`, phone floor on the creator.
13. Career depth: skills, vacancies, applications, shifts, performance, promotion, firing, a moving job market (`owner`: "Add career depth next"). Check: `tools/scenario2.mjs` A.
14. Romance depth: stages, dates, gifts, move in, propose, marry, breakup, cheating and neglect, NPC couples (`owner`: "and romance as well"). Check: `tools/scenario2.mjs` B and C.

## Will not do (in this slice)
Godot, Rust, Lua, Prolog (the doc's stack): this slice is plain JavaScript so it opens anywhere; the sim is kept separate so it can be ported. World themes (coastal, desert...) and the editor (Milestones 4 and 6); world sizes are built. Weather beyond falling leaves and a day/night cycle. Audio.

## Success tests
`node prototype/tools/headless.mjs 7` and `node prototype/tools/scenario.mjs` exit 0; the screenshots in `shots/`; `python3 .../check_theme.py theme.json` exits 0.

## Platform and stack
Browser canvas 2D, ES modules, no dependencies; one-file build `dist/commonplace.html` (`node tools/build.mjs`).

## Open questions
Port target: Godot 4 + Rust per the docs? (owner, before Milestone 2). Is Evelyn fixed, or should character creation come first? (owner).

## Change log
- 2026-11-30 created from the brief and the two design docs.
- 2026-12-01 "Yes much better but new way more hair options facial options etc much more customization and more expansive menu. Add career depth next and romance as well. Continue to run gdada to chart and plan more improvements in accordance with vision. Add a city options skyscrapers etc we will need to be able to rotate camera and look inside buildings, people need to be isometric too etc. Also gonna need pets and whatnot" `owner`: Must-haves 12 to 14 built; rotating camera, isometric people, look inside, skyscraper city and pets planned in ROADMAP.md.
- 2026-12-01 "No keep bubble need new things that's good people sprites and city generation need lots of fixing build next slice" `owner`: bubbles stay (no plumbob); Must-haves 10 and 11; world sizes Hamlet / Small town / Large town.
- 2026-11-30 "Nice build next slice push main and make art look more like this pic, add this pic to design folder and use it" `owner`: Style Guide sheet added to `design/`; look moved to v2 (THEME.md); Must-have 9: a character customiser. Player character creation is no longer in "Will not do".
- 2026-12-06 "next build next slice of this push main cedit solutions as service https://github.com/SolutionsAsService/commonplace" `owner`: creates **Must-have 15** — the next slice from the roadmap's next candidates (slice 38, the cemetery) is built with its test and log, pushed to `main` of SolutionsAsService/commonplace credited only to SolutionsAsService, and the website stays deploy-ready; no deploy is run by the agent.

