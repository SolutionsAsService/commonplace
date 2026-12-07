# Commonplace: the prototype

> This folder holds the game. Its first slice was Maplewood, a town of 50 people; it has since grown through 37 slices. **The complete list of what is built is [`../FEATURES.md`](../FEATURES.md)**, the design record is [`GDADA-LOG.md`](GDADA-LOG.md) and what is next is [`ROADMAP.md`](ROADMAP.md). Licensed under the [PolyForm Shield License 1.0.0](../LICENSE). The notes below describe the original slice and are still accurate for it.

A generated town (Hamlet 32, Small town 58 to 70, Large town 116 people), one afternoon that turns into a story. Open **`dist/commonplace.html`** in any modern browser (double-click, no server). Or `python3 -m http.server` here and open `index.html`.

You choose your look (the customiser from the Style Guide sheet: body, skin, hair, hair colour, eyes, facial hair, outfit, glasses, expression, name, world seed); the default is Evelyn Carter, freelance journalist, in Riverside Apts #3B at 4:27 PM on Tuesday 14 October (the hour of the concept art). Your housemate Theo is home. The town outside is already living.

## Play
Click a person to see actions (Talk, Flirt, Hang Out, Discuss Work, Ask for Help, More). Click the ground to walk. Click a building to go in; click the EXIT mat to leave. Drag to pan, wheel to zoom, `Space` pause, `1 2 3` speed, `F` follow, `WASD` pan, `Esc` close.

Tabs: **Life** (needs, actions), **People** (who you know, how it stands), **Career** (leads, pitch to editor Walt, publish on your own newsletter), **Property**, **Business** (town ledger and your newsletter), **City** (public facts only), **Journal** (what you saw and learned), **Settings** (save, load, camera, seed).

Things worth trying: ask people about work; hear a rumour; ask a second person about it (reliability rises); pitch it to Walt. Or pocket a book at Riverbend Books and watch who saw you.

## What is simulated (nothing is scripted)
- **People**: 8 personality traits, 5 needs, a job with shifts, a home, 40 slots of memory, relationships with affinity, trust, attraction, familiarity and a state (family, housemate, friend, dating...).
- **Decisions**: needs to goal to plan to execution to reflection each time a person is idle; plans are walks and visits with opening hours and money.
- **Conversation**: small talk, work talk, gossip, flirting, arguments, asking for help. Each leaves a memory on both sides.
- **Knowledge**: facts are learned by witnessing, being told or reading the morning Ledger. A rumour loses reliability each hop and may be *distorted into a new, false fact* (wrong culprit, higher severity).
- **Crime and police**: shoplifting by people who are broke and careless; witnesses (some misidentify); a report; officers interview the people who were present; evidence adds up per suspect; repeat offenders are easier to convict; arrests, wrongful arrests and releases become news.
- **Press**: the Ledger prints at 6 AM and spreads public facts. Your stories need sources, pay by reliability and severity, hurt the people they name, and a false one is libel.
- **Economy**: wages, rent, shop revenue, a newsletter business.

## Proofs (all run under Node, no browser)
```
node tools/worldpreview.mjs /tmp/wp 20   # generator PNGs + stats table over 20 seeds per size
node tools/sizes.mjs 4         # generation, validation and a 2-day run per size
node tools/scenario2.mjs       # career and romance arcs, driven by the player's verbs
node tools/headless.mjs 7      # determinism, liveness, balance, rumours, uneven knowledge
node tools/scenario.mjs        # player journalism chain, player crime chain, emergence without input
node tools/build.mjs           # rebuild dist/commonplace.html
```
Saving stores the seed plus your commands; loading replays them (the sim is deterministic).

## Careers and romance
Career tab: skills, vacancies with printed odds, applications, shifts you must attend, performance, promotions, strikes. People sheet: a romance ladder (Crush, Dating, Official, Engaged, Married) with dates, gifts, affection, move in, propose, marry, break up; flirting with someone else while taken is a secret that comes out.

## World generation
`src/world.js` `genWorld(seed, size)`: river with bridges, street grid, zoned blocks, parks, a founders' plaza, buildings planned per row (required institutions first, then zone fillers, housing topped up to the population), trees, lamps, crosswalks, a forest border, validated (retry up to 12 seeds). `?size=hamlet|small|large&seed=N` in the URL, or the World size row in the character customiser.

## Customisation
28 hairstyles, 9 facial hair styles, 4 face shapes, 7 eye shapes, 6 brows, 8 mouths, 8 hats, 6 glasses, earrings, neckwear, bags, 12 outfits, free colours and saved looks, in a tabbed menu (`src/looks.js`).

## People
Twelve outfits chosen by role (police uniform and cap, doctor coat, nurse scrubs, diner apron, mill hi-vis vest, suit and tie, cardigan, dress, student pack, kid, hoodie, casual), nine hairstyles, hats, glasses, beards, five expressions, a walk cycle and a back view.

## Look
v2 follows `design/Commonplace_ Style Guide.png`: bright, cream and orange, chibi people, flat cel shading, rounded panels.
[THEME.md](THEME.md) and [theme.json](theme.json) hold the rules (T1 to T9), the palette and the measured gap to the concept art. Screenshots are in [shots/](shots/). The theme tool is `gdada-find-gaming-theme` in the DADA repository.

## Scope against the design docs
Done: §25 first playable (50 to 100 autonomous people, the player verbs, emergent situations), §13 decision layers, memory, rumour, §21 determinism and fixed ticks, §10 interior view, §7 and §8 art direction at one neighbourhood-set scale. Also built since: rotating camera and look-inside, City and Metropolis, pets, five world themes (`?theme=coastal|mountain|desert|industrial`) and generated town history. Also built: families and generations (births, ageing, deaths, inheritance, family tree) and the **Studio** (title screen: presets, world editor, mods, share codes; see `MODS.md`), and **commerce** (own shops and houses: prices, hours, staff, loans, rent), and a **PyTorch agent and learned world model** (`ml/`), and the **dynasty**: you age and die, play passes to an heir you choose, and you can skip a week to five years while the town lives on. Not done: Godot/Rust/Lua/Prolog stack, mods, weather, audio, character creation, career applications, property purchase. See [GDADA-LOG.md](GDADA-LOG.md) and the plan in [ROADMAP.md](ROADMAP.md) (rotating camera, isometric people, look inside, skyscraper city, pets).
