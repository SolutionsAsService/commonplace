# Contributing to Commonplace

Commonplace is meant to be added to. It is small enough to read in an afternoon, it runs from one HTML file, and every system is built to be extended by someone who has never seen the rest. If you have an idea, you are already qualified.

The friendly version of this guide, with pictures, is on the website (`site/contribute/`). This is the same content for people who live in the repository.

**The shortest path:** play for ten minutes, notice one thing that felt alive or one thing that felt wrong, and open an issue with the seed and a sentence. That is a contribution, and a good one.

> **Licence.** Commonplace is under the [PolyForm Shield License 1.0.0](LICENSE) (see [LICENSING.md](LICENSING.md)): fork and change it freely, but do not use it to provide a competing product. By sending a change you offer it under the same licence and confirm you wrote it or have the right to offer it. You keep the copyright in what you wrote.

## Ways to add

| You have | Do this | You touch |
|---|---|---|
| 10 minutes | **Report** a moment you played, with the seed | An issue |
| An hour | **Write a mod**: a festival, a scandal, a tax, a ghost | One script, in the Studio |
| An hour | **Draw a part**: a hairstyle, hat, outfit or accessory | `src/looks.js`, `src/draw_people.js` |
| An evening | **Grow a county** from a phrase | One JSON file in `prototype/counties/` |
| An evening | **Write a test** that checks something should emerge | One file in `prototype/tools/` |
| A weekend | **Build a slice** from the roadmap, with its test | A module, a test, two log lines |
| Any time | **Docs**: fix a sentence, explain a system, caption a screenshot | Markdown |

## Setup (ten minutes)

You need **Node 22 or newer** and a browser. Nothing else: the game has no dependencies.

```sh
git clone https://github.com/SolutionsAsService/commonplace
cd commonplace/prototype
node tools/build.mjs          # writes dist/commonplace.html: open it, that is the whole game
node tools/test-all.mjs       # runs every test script, one line each (--fast skips the slow ones)
node tools/test-all.mjs scenario5 headless   # or just these
```

Add `?play=1` to the page address to skip the title screen. The browser smoke test (`node tools/smoke.cjs`, or `test-all.mjs --smoke`) drives the real page with Playwright; you only need it if you change the interface.

## Write a mod

The gentlest way in. A mod is one script in a small Lisp-style language. It is not JavaScript: it can read a fixed list of facts and call a fixed list of actions under a step budget, so a shared mod cannot harm anyone's browser.

Open **Studio, then Mods**, pick an example, change it, *Save mod*, *Restart world with mods*. Mods travel inside share codes (Studio, then Share).

```lisp
(mod "Harvest Tax"
  (on daily
    (when (and (= (month) 11) (chance 0.2))
      (let p (random-person))
      (news (format "The county assessor visits {0}." (first-name p)))
      (add-mood p -4))))
```

Everything the language can do is in [`prototype/MODS.md`](prototype/MODS.md). If a mod needs a fact or an action that does not exist yet, that is a great small change to the engine: add it to `src/mods.js` with a test.

## Draw a part

People are assembled from parts, and every list of parts lives in `src/looks.js`. The customiser, the town generator and the sprite renderer all read the same lists.

1. Add an entry to the list (for example a new line in `HAIR_STYLES`).
2. Add its drawing case in `src/draw_people.js`, in the house style: one dark-navy ink line, flat two-tone shading, no gradients.
3. Open the game with `?play=1`, pick your part in the customiser, and in the browser console run `game.spriteSheet()` to see every sprite side by side (`game.spriteMetrics()` prints how distinct they are). A new part should be easy to tell from its neighbours.

The art rules are written down and measured in [`prototype/THEME.md`](prototype/THEME.md). Read the table once.

## Grow a county

A county is a set of towns joined by roads, built from a SHADW Terrain map addressed by a phrase: the same words always give the same land.

```sh
# with PrometheusIntelligence/shadw-terrain cloned beside this repository (or SHADW_TERRAIN set)
node tools/county-gen.mjs "Willow Bend" python    # engine: ts | python | go | rust | dart (identical terrain)
node tools/county-index.mjs                       # collects counties/*.json into src/county_data.js
node tools/build.mjs                              # rebuild, then pick the county in Settings
```

`tools/county.mjs` builds from Terrain's realm maps instead. Towns are named, sized and given a setting (river, lake, forest, prairie) from the land around them. A county named for your home town is a lovely thing to give a game.

## Build a slice

A slice is one new feature: a system, a holiday, a place, a way to make trouble. The project has built thirty-eight of them in the same shape.

1. **Pick one** from the ideas below or `prototype/ROADMAP.md`, and say so in an issue so two people do not build the same thing.
2. **Write the module**: one file in `src/`, added to the build order in `tools/build.mjs`. A player action is a command: a case in `apply` in `main.js`, calling your function, which returns `{ ok, text }`.
3. **Hook the daily tick** if something should happen each morning (the daily block in `sim.js`, and `skipTime` in `dynasty.js` if it should survive a time skip).
4. **Show it** in the right tab in `ui.js`. Buttons use `data-` attributes and go through one click handler.
5. **Test it**: `tools/scenarioNN.mjs`. Test the rules, the limits and the ways it can fail, not just the happy path.
6. **Log it**: a row in `prototype/GDADA-LOG.md` and an entry in `prototype/ROADMAP.md` saying what you built and what you left out.

## Write a test

The tests are the project's memory. They do not check that a button works; they check that the *town* behaves: that a harvest pays, that a funeral is held, that a rumour distorts, that a replay is identical.

```js
import { createSim, tick } from '../src/sim.js'
let fails = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }

const s = createSim(1842, { size: 'small' })
for (let i = 0; i < 1440; i++) tick(s)
ok(s.npcs.length > 40, 'a town of more than forty people runs for a day')
process.exit(fails ? 1 : 0)
```

Tests print `PASS` or `FAIL` lines and exit non-zero on failure; `test-all.mjs` finds them by name. A test that depends on a lucky seed breaks the next time anything changes: build the situation you need, or measure over many runs and test a range.

## Project map

| File | What it does |
|---|---|
| `sim.js` | Creates a world and runs it: the tick, the daily block, who is open when |
| `world.js`, `themes.js` | The town generator and its art themes |
| `people.js`, `social.js` | People, decisions, conversation, rumours, the police |
| `career.js`, `business.js` | Jobs, shifts, shops, wages, loans |
| `romance.js`, `family.js`, `dynasty.js` | Couples, births and deaths, heirs, time skips |
| `court.js`, `emergency.js`, `prison.js` | The law, fire and rescue, serving a sentence |
| `crime.js`, `mafia.js`, `guns.js`, `arena.js` | The underworld and fights |
| `county.js`, `realm.js` | Counties of towns and travel between them |
| `calendar.js`, `holidays.js`, `milestones.js`, `cemetery.js`, `weather.js` | Dates, holidays, funerals, graves, anniversaries, the sky |
| `road.js`, `inventory.js` | Country work, the road, and what you carry |
| `mods.js`, `worldedit.js`, `studio.js` | The mod language, the world editor, the Studio |
| `render.js`, `draw_*.js` | Everything drawn, live on a canvas |
| `ui.js`, `main.js` | The panels, and the game loop with its command log |

Design intent is in `design/`; the running record of every decision is `prototype/GDADA-LOG.md`.

## The rules

Few, and each protects something.

- **Never use `Math.random()` in the simulation.** Use `sim.rng`. Everything replays from a seed; one stray random number and a saved world drifts into a different town.
- **Player actions go through `exec`.** A save is the seed plus the command list. If it is not a command, it is not saved.
- **Top-level names are unique.** The build joins every module into one scope and fails on a duplicate. Prefix what you add (`holKey`, not `key`).
- **No dependencies.** The game is one file with nothing to install. Please do not add a package.
- **Nothing is scripted.** Give people needs and let the consequences happen. If a baker opens at nine, it should come from opening hours, not a cutscene.
- **Notices are news, not pop-ups.** Do not queue modal alerts during a time skip.
- **Keep it replayable and the tests green**: `node tools/test-all.mjs` before you send anything.
- **Be honest in the log.** Say what you built and what you did not. A limit written down is a gift to the next person.

The underworld is part of the world, so grown-up themes are welcome when they are part of the simulation and drawn in the same storybook style. Gore for its own sake, targeting real people or groups, and anything that glorifies harm are not.

## Sending it in

1. **Open an issue first** for anything bigger than a fix: a paragraph saying what you want to build. We will tell you if it is already underway.
2. **Branch, build, test.** One idea per pull request.
3. **Open the pull request**: what it does, how you checked it, what it leaves out. A screenshot helps whenever you changed how something looks. Say how you would like to be credited.
4. **Talk it through.** Reviews are conversations: expect questions, not verdicts.

`dist/` and `prototype/src/county_data.js` are generated files the repository keeps. Rebuild them; do not edit them by hand.

## Reporting a bug

Commonplace replays, so a good report is nearly a test. Include:

- the **seed, size and theme** (Settings, then World), or the **share code** (Studio, then Share);
- what you did, in a few steps, and what you expected;
- a screenshot, and your browser and device;
- for a saved game, the save (Settings, Save): we can replay it move for move.

## Ideas to pick up

Each is roughly one slice. Claim one in an issue.

- A funeral procession that walks to the cemetery on the day (built on `cemetery.js` in slice 38)
- Parade floats drawn in the street on parade days
- A festival for each county town: a harvest fair, a regatta, rodeo week
- Seasonal shop stock: pumpkins, snow shovels, sunscreen
- A farm auction when a loan goes bad
- A hay barn, a second field, hired hands on day labour
- Snow settling on the ground; rain on interior windows
- New mod examples, and new facts and actions for mods
- More hairstyles, hats, outfits and accessories
- More counties and world presets
- A critic round on the art, or a written playtest: the most useful thing nobody has done yet
- Translations of the interface text (open an issue to talk through the design first)

## Looking after each other

Be kind, be specific, and assume good faith. Critique the work, not the person. Newcomers are the point: answer the question you wish someone had answered for you. If something is not right, tell a maintainer in an issue or in private, and it will be dealt with.
