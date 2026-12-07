# Roadmap and chart (gdada Frontier, 1 Dec 2026)

Planned in accordance with [VISION.md](VISION.md) and the design docs (`design/master-prompt.md` §23 phases, `design/world-design.md` §17 milestones). Order is by what unblocks what. Each item names its acceptance test, because gdada counts a claim only if a machine or a person can repeat the check.

## Where the build stands

| Design anchor | State after slice 4 |
|---|---|
| Autonomous people, needs, memory, rumours (§13, §25) | built |
| Crime, police, press (§8, §18) | built, shallow courts |
| Procedural towns: Hamlet, Small, Large (world-design §5) | built |
| Character customisation (Style Guide sheet) | **built (slice 4)**: 28 hairstyles, 9 facial hair, 7 eye shapes, 6 brows, 8 mouths, 8 hats, 6 glasses, 12 outfits, free colours, saved looks |
| Careers: skills, vacancies, applications, shifts, promotion, firing, job market (§6) | **built (slice 4)** for 15 roles; no business ownership, no politics, no courts |
| Romance: stages, dates, gifts, move in, propose, marry, breakup, cheating, neglect, NPC couples (§5) | **built (slice 4)**; no children, no family tree, no divorce settlement |
| Camera: rotate, look inside buildings (world-design §10) | **built (slice 5)**; no tilt |
| Isometric people (4 facings under rotation) | **built (slice 5)** |
| City and Metropolis with skyscrapers (§2, §6) | **planned (slice 6)** |
| Pets and animals | **planned (slice 7)** |
| World themes, history, editor, mods (§13, §14, §20) | planned (slices 8 to 10) |

## The chart

```mermaid
flowchart TD
  S4["Slice 4 DONE: customiser, careers, romance"] --> S5
  S5DONE["Slice 5 DONE: rotate, 4-facing people, look inside"]
  subgraph S5["Slice 5: the camera"]
    R1["rotWorld: 4 rotated copies of the world<br/>(tiles, buildings, trees, lamps, marks)"] --> R2["View.rot 0..3, Q/E keys, snap + ease"]
    R2 --> R3["Isometric people: facing from the screen-space step,<br/>4 facings, back and front art"]
    R2 --> R4["Doors on all four sides, drawn on whichever face is visible"]
    R4 --> R5["Look inside: dollhouse cutaway per building,<br/>floors, furniture, people by floor"]
  end
  S5 --> S6
  subgraph S6["Slice 6: the city"]
    C1["Sizes: City (96x64), Metropolis (140x90)"] --> C2["Downtown core: towers 8 to 30 floors, setbacks, glass curtain wall"]
    C2 --> C3["New kinds: office tower, hotel, bank, mall, station, stadium"]
    C3 --> C4["Jobs and interiors for them; transit lines and a bus that people ride"]
    C1 --> C5["Tiered simulation (§21): full near the player, statistical far away"]
  end
  S6 --> S7
  subgraph S7["Slice 7: pets and animals"]
    P1["Pets as entities: dog, cat, bird, fish; owners; adoption at a shelter"] --> P2["Pet needs, walks (dog follows owner), vet at the clinic"]
    P2 --> P3["Pets in sprites and interiors; a pet is a reason to meet people"]
  end
  S7 --> S8["Slice 8: world themes (coastal, mountain, desert, industrial), history generation"]
  S8 --> S9["Slice 9: families, children, ageing, generations, inheritance"]
  S9 --> S10["Slice 10: editor, presets, sharing, Lua mods"]
```

```mermaid
gantt
  dateFormat  YYYY-MM-DD
  title Slices (order, not promises)
  section Done
  Slice 1-3 sim, look, towns, sprites :done, 2026-11-30, 2d
  Slice 4 customiser, careers, romance :done, 2026-12-01, 1d
  section Next
  Slice 5 camera rotate + look inside :active, 2026-12-02, 3d
  Slice 6 skyscraper city :2026-12-05, 4d
  Slice 7 pets :2026-12-09, 3d
  section Later
  Slice 8 themes + history :2026-12-12, 4d
  Slice 9 families and generations :2026-12-16, 5d
  Slice 10 editor and mods :2026-12-21, 6d
```

## Slice 5: rotate the camera, isometric people, look inside

**Why this design.** Every drawing routine assumes the two visible faces are `+x` and `+y`. Rewriting each one for four views is the expensive way. Instead: build `rotWorld(world, r)` once per rotation (tile array, building rects with a rotated door side, trees, lamps, benches, marks, crosswalks, roads) and draw the **rotated copy exactly as today**. The simulation never rotates. People map their position with the same function, and picking maps back.
- **Needs first:** every building gets `door.side` (`S` today); rotation cycles it. Doors on a hidden face are simply not drawn.
- **Isometric people:** the facing comes from the step in *screen* space after rotation: right-down, left-down (front views), right-up, left-up (back views). Back view hides the face and shows the pack, hair back and scarf tail. A 3/4 body turn (shoulder offset) replaces the flat mirror.
- **Look inside:** `ui.xray = buildingId` redraws that building as a dollhouse: floor slabs per storey, the two back walls, furniture from the room sets scaled to the footprint, people placed by `hash(id) % floors` and shown mid-activity. Click a floor to enter it. Rooms already exist; this reuses them.
- **Acceptance:** (1) headless: `rotWorld(world, r)` four times returns the original; every door front is walkable in every rotation; (2) screenshot at 4 rotations of one fixed seed, door and sign text legible at each; (3) sprite lab prints near-twin pairs per facing and the four facings of one person side by side; (4) frame time under 16.7 ms on the large town at rotation 1; (5) click-to-walk lands on the clicked tile at all rotations.
- **Risks:** text on signs is skewed per face (fine) but reads backwards on a mirrored face: keep sign text on `L` faces only, as today; tall buildings occlude doors, so add an outline-through hover for the building under the cursor.

## Slice 6: the city (skyscrapers)

- New sizes `city` (96 x 64, pop about 240) and `metropolis` (140 x 90, pop about 450). A downtown **core** of 3 x 3 blocks with 8 to 30 storey towers (setbacks every 6 floors, a lit crown), ringed by mid-rise, then residential. Sizes keep the generator's contract: required kinds, no overlaps, every door reachable, housing at least pop.
- New kinds: `tower` (offices), `hotel`, `bank`, `mall`, `station`, `stadium`, with 6 to 10 new roles in `JOBS` and the career ladder (`career.js` already takes a role list).
- Tall buildings change the renderer: cull by screen box, draw a tower once into an offscreen sprite per rotation and blit it (gdada-procgen rule 26: 37 to 56 ms down to 1 to 3 ms).
- **Pathfinding:** the A* open list is a scan; switch to a binary heap before 400 people.
- **Simulation tiers (§21):** tier 1 within 20 tiles of the player at full detail; tier 2 districts on schedules with teleport travel; tier 3 statistical (employment, births, finances). Test: a 450 person day runs in under 600 ms headless and the same seed replays to the same hash.
- **Acceptance:** `tools/sizes.mjs` rows for city and metropolis (0 invalid, 0 stuck); a skyline screenshot; people-to-jobs ratio printed.

## Slice 10: Studio (built)

`src/worldedit.js`, `src/mods.js`, `src/studio.js`, `MODS.md`. Presets, editor, mods, share codes. Tests: `tools/scenario6.mjs`, Studio checks in `tools/smoke.cjs`. Gaps: no real Lua, no building placement or terrain sculpting, no drag painting, no online sharing.

## Slice 9: families and generations (built)

`src/family.js`: kinship, ageing, births, adoption, deaths, estates, inheritance, family tree, divorce settlement. Tests: `tools/scenario5.mjs`. Gaps: children never move out, the player never dies, no wills or disputes, no childcare or school quality effects, no family-run businesses.

## Slice 8: themes and history (built)

Five world themes as data (`src/themes.js`), a `SAND` tile, themed trees and backdrops, and generated history with plaques and a town-hall archive (`src/history.js`). Tests: `tools/themes.mjs`, `tools/scenario4.mjs`. Gaps: no theme-specific buildings or jobs (a harbour master, a miner), no weather, no history-driven NPC memory.

## Slice 7: pets

- `sim.pets`: dog, cat, bird, fish; each with owner, needs (food, play, rest), a name, a look (coat colours, ears, tail). Dogs follow the owner outdoors on a leash radius of 2 tiles; cats keep to home and the yard; birds and fish stay in rooms.
- Adoption at a **shelter** kind (new) for a fee; a vet visit at the clinic; a pet that is neglected leaves.
- Rendering: pets are small chibi sprites with the same ink rule, in streets and in cutaways. A pet raises mood, gives a reason to talk to strangers (the dog park is a social venue), and creates rumours (a lost dog is a fact).
- **Acceptance:** 25% of households own a pet on a fixed seed; a dog's path never leaves 3 tiles from its owner outdoors; adopting costs money and adds a need to the Life panel; sprite lab shows 12 pets at 3x and at game zoom.

## Later slices (outline)

8. **Themes and history.** Coastal (beach, marina), mountain, desert, industrial, tropical templates for the generator; a generated founding story, landmarks, families and events that change the look of districts (§13).
9. **Families and generations.** Pregnancy, children who grow through life stages, ageing, death, inheritance, family tree UI (§4, §5).
10. **Editor, sharing, mods.** World editor, seed and preset sharing, Lua scripting (§14, §20).

## Standing quality checks (every slice)

- `node tools/headless.mjs`, `scenario.mjs`, `scenario2.mjs`, `sizes.mjs`, `rotate.mjs`, `worldpreview.mjs` exit 0, and `node tools/smoke.cjs` (the bundled page, all sizes, real commands) exits 0.
- `node tools/build.mjs` refuses to build if two modules declare the same top-level name (it caught three in slice 4).
- Phone floor at 390 px: no target under 44 px, no text under 12 px.
- Independent critic round on the art after each look change; self-measured sprite and theme numbers are labelled self-measured.

## Slice 11: Dynasty (built)

Generations: the player ages and dies, play passes to a chosen heir; time skip by week, month, year or five years while the town lives on; households form and split. See D32. Next candidates: playing as a child, business ownership, wills and disputes, bus riders and tiered simulation for City, an independent critic round, building placement.

## Slice 12: Business ownership (built)

Buy, improve, sell and inherit shops; see D33. Next candidates: playing as a child, wills and disputes, shop prices and staff, bus riders and tiered simulation for City, an independent critic round, building placement.

## Slice 13: Commerce (built)

Prices, hours, staff, competition, closures, loans and rentals; see D34. Next candidates: playing as a child, wills and disputes, a balance pass by playing, bus riders and tiered simulation for City, an independent critic round, building placement.

## Slice 14: Wills and disputes (built)

Write a will in shares; the law's quarter without one; contests with fees, settlements and grudges; see D36. Next candidates: playing as a child, house and shop bequests, bus riders and tiered simulation for City, an independent critic round, building placement.

## Slice 15: The courthouse (built)

A courthouse with a docket: criminal trials after arrests, neighbour disputes, small claims and estate contests; hearings in person; see D37. Next candidates: appeals and juries, tenant and landlord cases, bail, playing as a child, bus riders and tiered simulation for City, an independent critic round.

## Slice 16: Crews, bodies, switching, the family (built)

Fire station and fires, five police, gym and fitness, muscular builds, switching between family members, and the mafia; see D38. Next candidates: playing as a child, mob rivals and territory, arson investigations, injuries, bus riders and tiered simulation for City, an independent critic round.

## Slice 17: The underworld (built)

Play anyone (children included), rival mob and two secret front gangs, a drug market and the kingpin ladder, chases, injuries, arson cases, fire rescues; see D39. Next candidates: gang and mob membership for the player, territory on the map, informants and sting operations, rehab, bus riders and tiered simulation for City, an independent critic round.

## Slice 18: Networks and a bigger underworld (built)

The social graph as a picture, customers and dealers as people, turf, suppliers, standing, a wide criminal toolkit, bribes, stings, cells; see D40. Next candidates: a map overlay for turf, prison as a place, joining a gang or the Family, rehab and policing of the trade, bus riders and tiered simulation for City, an independent critic round.

## Slice 19: Guns, shootouts and smuggling (built)

Weapons, a top-down shootout arena, crew wars, recruiting and joining, smuggling routes and a street price; see D41. Next candidates: driving (the GTA part), watching NPC shootouts, a gun shop and licences, stash houses, prison as a place, bus riders and tiered simulation for City, an independent critic round.

## Slice 20: Sound, cars, licences and the country (built)

Synthesised sound, cars, watching shootouts, gun law and a country map, stash houses and rank in a crew; see D42. Next candidates: driving in the arena and NPC traffic, barns and farm work for the country map, music and ambience, prison as a place, bus riders and tiered simulation for City, an independent critic round.

## Slice 21: Two ways to fight (built)

A separate top-down arena or the fight in the street itself, same rules, chosen in Settings; see D43. Next candidates: x-ray fade of buildings during a fight, driving in a fight, NPC traffic, barns and farm work for the country map, prison as a place, bus riders and tiered simulation for City, an independent critic round.

## Slice 22: Fights only in the world (built)

No separate arena: all fights play in the street, with a turnable camera and fading buildings; see D44. Next candidates: driving in a fight, NPC traffic, barns and farm work for the country map, prison as a place, bus riders and tiered simulation for City, an independent critic round.

## Slice 23: Fights indoors (built)

Room fights with furniture as cover, a door to run through and a zoomed, following camera; see D45. Next candidates: fights that spill through doors, driving in a fight, NPC traffic, barns and farm work for the country map, prison as a place, bus riders and tiered simulation for City, an independent critic round.

## Slice 51: options at the counter (built)

A **Yield your place (10 min)** option costs ten minutes, earns a little affection and shortens the queue; waiting visitors have an agenda and leave (or take over the counter) when their wait runs out. `tools/scenario40.mjs` grew to 23 checks. See D73 and `prototype/GDADA-LOG.md` §11.

## Slice 50: Region detail and a Now strip (built)

`src/viewcull.js` gives a pure 140 px-margin visibility predicate; the Region size culls trees, lamps, benches and grave plots off-screen while smaller towns keep their frozen draw behaviour. A one-line **Now** strip (sky, holiday or festival, cash and whether you are riding) sits under the town label as a live region, hidden on the title screen and at phone width. `tools/scenario42.mjs`, 13 checks. See D72 and `prototype/GDADA-LOG.md` §11.

## Slice 49: landmarks you can read (built)

`drawLighthouse` now draws a squat brick **Prairie Beacon** on dry land and a blue-banded **Canal Watch**, with lake/delta/fork stripe palettes. `CUE_INFO` names and describes all eight placed cues; cues are pickable, show a hover chip and a pointer cursor, and clicking one reads its sentence as a toast. `tools/scenario41.mjs`, 28 checks. See D71 and `prototype/GDADA-LOG.md` §11.

## Slice 48: at the counter (built)

`SERVICES` in `src/staff.js` gives eight kinds of place a real counter verb (`data-staff="serve"`), with prices, needs or skills, a till entry, a visit counted and a named clerk; refusals name the bank, another shop, opening hours or the Here panel. `queueOf` keeps a short deterministic customer queue, drawn as numbered chips in `draw_interior.js` and shown in the Here panel, and serving moves the queue forward. `tools/scenario40.mjs`, 17 checks. See D70 and `prototype/GDADA-LOG.md` §10.

## Slice 47: interface feel and focus (built)

Interior walkers now ease in at 0.17 tiles/tick, cruise at 0.34, ease out and hold one settle frame with vertical facing; `UI.refocus` puts keyboard focus back on the same command after `renderActions`/`renderPanel` rebuilds. `tools/scenario39.mjs` (9 checks) and two new `ui-audit.mjs` checks watch it. See D69 and `prototype/GDADA-LOG.md` §10.

## Slice 46: a town that knows its water (built)

`WATER_NAMES`, `WATER_LIGHT` and `WATER_CUES` in `src/world.js`: every layout names its water, gets a landmark past the last water band (a Prairie Beacon in a meadow, Lake Light by a lake, Canal Watch by a canal), and places two drawn ink cues (towpath, quay, landing, lock, ford, green, beacon) on dry walkable land. `src/history.js` picks its founding story and archive events from `world.water`, so a meadow never claims a river or a flood; the property panel reads the water name. `tools/scenario38.mjs`, 57 checks. See D68 and `prototype/GDADA-LOG.md` §10.

## Slice 45: UI and graphics pass (built)

`tools/ui-audit.mjs` is a repeatable, browser-free readability audit (22 checks): no text under 12 px, every button/row at least 44 px, a visible focus ring, reduced motion, live regions, relative site links and the favicon on every page. It caught the real gaps: `.act` was 40 px and several labels were 11.5 px. Settings now offers **Normal text / Large text** (remembered in `localStorage`) and **Keyboard help**, with `?` bound anywhere outside a text field; the customiser size buttons carry `aria-pressed`, and the City tab names the world size and water layout. The graphics settings from slice 41 (0.7 resolution floor, 1/12 sprite zoom, high-quality smoothing, DPR cap 2) are now asserted by the audit. See D67 and `prototype/GDADA-LOG.md` §9.

Gaps: WCAG contrast and computed 44 px targets still need a browser, no font-size slider beyond the two steps, and no hand playtest of the keyboard path. The owner's remaining list is closed except for browser-verified checks, the gdada newer-copy install (owner permission), and the deeper design wishes logged in §9.8.

## Slice 44: varied and bigger world generation (built)

`src/world.js` no longer always draws one meandering river with the same bridges: `WATER_PATTERNS` gives **six seeded layouts** (`river`, `meadow` with no water and no bridges, `lake` with a bulge, `delta`, `fork`, `canal` with a narrow straight cut), exposed as `world.water`; roads still become bridges only where they actually cross water. A sixth size, **Region (160 x 110, 560 people, 211 buildings)**, joins Hamlet through Metropolis in the customiser. Generation is faster too: `nearDoor` uses a door-cell `Set` instead of scanning every building for every tile — metropolis averages 49 ms, region 102 ms on this machine. Test: `tools/scenario37.mjs` (14 checks: pattern distribution, 30 valid worlds over 6 sizes with no water under a block and a reachable cemetery, bridge-count variance, region population and building count, generation budget, rotation and replay). See D66 and `prototype/GDADA-LOG.md` §9.

Gaps: the water layouts are still confined to the right-hand edge so block interiors stay dry; no island, estuary or multi-river town centre, no generated bridges as distinct art, no terrain-height driven roads, and no streaming/LOD for the Region size beyond the existing culling. Next candidate: the UI and graphics pass.

## Slice 43: choose which business to start (built)

`START_TRADES` and `startOptions` in `src/business.js` give the player **six trades to choose from** (coffee counter, bakehouse, supply store, bookshop, diner, roadhouse) with their own price ($900 to $1600), description, skill and a small till perk (5% to 12%). `bizAction(sim,'start',trade)` leases the first vacant shop of that kind, keeps its staff, pays the lease, records the opening in the chronicle and applies the perk in `bizRoll` — a choice of trade, not just buying whatever shop is on the map. The Business tab shows the six options with cost, vacancy count and perk; refusals name the bank, a cheaper trade, travel or selling one of the three businesses you can run. Test: `tools/scenario36.mjs` (26 checks: pure chooser, price differences, refusals, vacancies, cap, perk reaching takings, replay). See D65 and `prototype/GDADA-LOG.md` §9.

Gaps: the chooser takes the first vacant shop rather than letting the player pick the address; no custom name, decor or menu; the perk is a flat multiplier rather than a trade-specific rule; no startup loan product. Next candidates: the map generator pass and the UI design pass.

## Slice 42: life indoors (built)

`src/staff.js`: every ten minutes an open shop, office, clinic or station with no one behind the counter gets a worker (or a clerk covering it) from its own deterministic stream — 14 of 16 open buildings had someone inside on the measured seed. `insideWith` and a **Who is inside** list in the Here panel name everyone in the room, with a **Say hello** command and click-to-select for the existing talk/ask/gossip verbs. `interiorNpcStep` walks indoor people along short furniture-aware paths at 0.34 tiles/min with a walk-cycle flag (`draw_interior.js`), instead of only teleporting every 17 ticks; a stale path after a teleport is cleared so nobody walks through a table. `src/interiors.js` now has **22 distinct room sets** with at least 8 props each: the bank, hotel, cafe, bakery, hardware, shelter and tower no longer borrow another room's furniture, and clinic/fire/gym/gunshop/ledger/hall/market/mill gained props. Test: `tools/scenario35.mjs` (27 checks: variety, standing spots, staffing without RNG draws, same clerks on the same seed, greeting and talking indoors, walk frames and furniture, replay). See D64 and `prototype/GDADA-LOG.md` §9.

Gaps: staff are placed by a ten-minute tick rather than by their own schedules, no customer queues or service verbs beyond talk, no interior sound, and apartments still share the home set. Next candidates: choosing which business to start, the map generator pass, and the UI design pass.

## Slice 41: street scale and cheap transport (built)

`src/traffic.js` is now the one source of truth for street traffic: a pure function of world and clock (no RNG, no DOM), the car/bus/scooter silhouettes used by `drawCar`, and the kerb rule. Adults walk **0.38 tiles/min** instead of 0.52 (children 0.32, elders 0.28; player 1.15x, scooter 2.1x, car 4x). A car is **2.74 person-heights long** and 0.57 as tall as a person; a bus 5.18. Townspeople **wait at the kerb** when a car is within 2.2 tiles of the road tile they are about to step onto, with a 30-tick cap so nobody is stuck; the player still chooses for themselves. A **$220 scooter** (age 14+, outdoors, sell at 60%, small energy cost per riding minute, its own engine pitch and deck silhouette) gives cheap transport next to the $1400 car, drawn under the player. The adaptive resolution floor is **0.7** (was 0.45) with high-quality smoothing and 1/12 sprite-zoom quantisation. Test: `tools/scenario34.mjs` (35 checks: pace, proportions, pixel floor, pure traffic, yielding and its cap, scooter refusals/price/speed/sell, replay). See D63 and `prototype/GDADA-LOG.md` §8.

Gaps: no braking or horn animation, no pedestrian crossing animations between tiles, a waiting person stands but does not signal why, the player never has to yield, no bus fare/route choice (only an ambient bus), no scooter parking drawn on the street, and traffic is still ambient rather than simulated agents. The owner's larger list (interior walking animations, interior variety, people inside shops/PD to talk to, a bigger map generator without the single river and bridges, choosing which business to start, and the overall UI) is logged as dated open items in §8 with owners.

## Slice 40: a festival of each county town's own (built)

`src/festivals.js`: once a year every county town keeps a three-day festival chosen by the land around it — a **regatta** for lake and river towns in July, a **harvest fair** for prairie, crossroads and farm towns in October, **rodeo week** for the hills and woods in August. The date is a pure function of town id, year and calendar (each town's own week, no RNG stream), and the first morning lifts the town's mood and prints the news. Four verbs in the City tab through `exec({k:'fest'})`: Join in, Eat ($10), Enter the contest ($15, odds by the festival's skill, a $50 to $60 prize), Help set up (energy for affection). `festivalDaily` is hooked into the tick and `skipTime`. Test: `tools/scenario33.mjs` (39 checks: calendar, three-day window, per-town kinds and dates, morning news, refusals, prices, once-a-day limits, replay). Gaps: no festival crowd drawn in the street (only bunting), no festival-specific buildings or stalls, no NPCs attending with their own agendas, no festival in city-theme towns. Next candidates: seasonal shop stock, a farm auction when a loan defaults, a second field and a hay barn, festival processions, a critic round, a hand playtest.

## Slice 39: parade floats on Main Street (built)

`paradeAt` in `src/milestones.js` is an ambient pure function of the calendar and the clock: on Memorial Day, the Fourth of July and Christmas Eve, between eleven and one, four floats roll along the main horizontal street. `drawFloat` in `draw_world.js` gives them four silhouettes (flags, band, hay bales or a Christmas tree, the fire engine's ladder) with holiday colours and twinkling Christmas lights; `render.js` maps them through the camera rotation just as it maps people. Watching the parade from the City tab now names the same floats you can see. No simulation state and no RNG are consumed: a still frame and a replay repeat exactly. Test: `tools/scenario32.mjs` (21 checks: calendar, hours, determinism, street and bridge tiles at five sizes and four rotations, the watch action). Gaps: no marching people or crowd, no parade sound of its own (watching cheers), floats do not stop at intersections, and the parade is not drawn indoors. See D61 and D62 and `prototype/GDADA-LOG.md` §7.

## Slice 38: The cemetery (built)

`src/cemetery.js` and a drawn plot in the farthest park (`src/world.js`, `draw_world.js`, `render.js`): a few founding stones from a separate RNG stream, then a stone for every funeral three days on (`cemDaily` in `sim.js` and `skipTime`). The player can walk to the plot from the City tab, read a stone (**Visit**), **Leave flowers** ($12, they wilt after six days), **Tend the plot** (energy, clears the weeds) and, as family, **Cut the words** ($45, six epitaphs). Kin leave flowers on the anniversary and the town lays wreaths on Memorial Day; when every plot is taken the oldest later stone is turned. All four camera rotations map the plots, and the cemetery's own RNG never touches `sim.rng`. Test: `tools/scenario31.mjs` (47 checks: world plots, rotations, reachability, refusal paths, burial, plot reuse, wilting, anniversaries, Memorial Day, time skip, replay). See D60 and `prototype/GDADA-LOG.md` §6.

Gaps: no funeral procession or gravedigger in the world view, no NPC visitors drawn standing at a stone, no seasonal flowers, no headstone text at street zoom (names live in the City tab). Next candidates: parade floats drawn in the street, county-town festivals, seasonal shop stock, a farm auction when a loan defaults, a second field and a hay barn, a critic round, a hand playtest.

## Slice 37: The bank and the farm, and the sales (built)

See D59. Next candidates: a cemetery, parade floats drawn in the street, county-town festivals, seasonal shop stock, a farm auction when a loan defaults, a second field and a hay barn, a critic round, a hand playtest.

## Slice 36: Funerals, anniversaries, summer jobs, the parade (built)

See D58. Next candidates: a cemetery and graves you can visit, wakes and wills read aloud, parade floats drawn in the street, local festivals by county town, seasonal shop stock and sales, farm finance (a bank loan), a critic round, a hand playtest.

## Slice 35: Birthdays, school terms, Easter, Mother's and Father's Day, graduation (built)

See D57. Next candidates: a graduation ceremony as a playable event, summer jobs for students, anniversaries, a town parade, local festivals by county town, seasonal shop stock and sales, funerals and wakes, a critic round, a hand playtest.

## Slice 34: The calendar and the holidays (built)

See D56. Next candidates: school terms and summer holidays, birthdays and anniversaries as events, local festivals by town, a parade, store sales and seasonal stock, Easter and Mother's Day, a town fireworks budget, a critic round, a hand playtest.

## Slice 33: A field of your own (built)

See D55. Next candidates: snow cover on the ground, weather indoors, a second field and a barn for hay, selling at county-town markets by price, a farm loan and the bank, hired hands that work the day labour, a critic round, a hand playtest.

## Slice 32: Weather you can see, honest country work (built)

See D54. Next candidates: weather indoors (rain on the windows, a leak), snow cover on the ground, a tractor, hired hands for calves, the Saturday market, a rodeo, a critic round, a hand playtest.

## Slice 31: Weather, the fair, pastures, the ring, country gangs (built)

See D53. Next candidates: weather in the world view (rain and fog drawn), seasons in the town (harvest, snow cover), a cattle auction day, farm work as a job, fair contests and a livestock show, a critic round, a hand playtest.

## Slice 30: The barn and the other shiners (built)

See D52. Next candidates: rival gangs in country towns (not only shiners), a county fair, weather on the road, buildings placed to match the county's farms, a critic round, a hand playtest.

## Slice 29: Towns shaped by their land, the coach, thieves (built)

See D51. Next candidates: rival moonshiners and a barn still, a county map you can scroll across counties, buildings placed to match the county's actual farms and fields, weather on the road, a critic round, a hand playtest.

## Slice 28: Shine, customs, draw time, wallets, heightfield counties (built)

See D50. Next candidates: towns laid out from the county's own buildings and terrain (a river town on the river), rival moonshiners and a still in a barn, county-to-county travel with a second county, wallet theft against you, a day/night road, a critic round, a real playtest.

## Slice 27: The road (built)

Trunk, checkpoints, road events and rustling; see D49. Next candidates: moonshine, county-line customs, items in fights (draw time by container), wallets and pickpocketing as inventory, the Dart generator feeding counties, towns laid out from the realm's buildings.

## Slice 26: What you carry (built)

Pockets, waistband, bag and suitcase; hiding product and the gun; see D48. Next candidates: pickpocketing and wallets, a trunk in the car, customs at county lines, items in fights (draw time by container), the Dart generator feeding counties.

## Slice 25: The county (built)

A SHADW Terrain county of connected towns with a sheriff and country voice; see D47. Next candidates: rural crime (cattle rustling, moonshine), road events, towns laid out from the realm's own buildings, a live Terrain call, more counties.

## Slice 24: Doing time (built)

A cell block, work, study, crews, shivs, parole, visits and yard fights; see D46. Next candidates: a real prison building and riots, NPC traffic and driving in a fight, barns and farm work for the country map, bus riders and tiered simulation for City, an independent critic round.

## ML: agent and world model (built)

`ml/`, see D35. Business play now exists as a behaviour-cloned policy (133 large, 143 city, no overrides). Next candidates: PPO fine-tune from the clone, an agent for the dynasty, a world model that can stand in for the sim at city scale, imitation from human play.
