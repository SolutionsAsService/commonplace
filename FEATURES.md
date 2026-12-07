# Everything in Commonplace

The complete list of what is built, as of slice 51. Later features name the slice (S) that added them; the design log (`prototype/GDADA-LOG.md`) has the reasoning and the measurements, and `prototype/ROADMAP.md` has what is next. Numbers are the game's own and are checked by the test scripts.

> Commonplace is a living world simulator. Nothing is scripted: people have needs, memories and personalities, and everything below can touch everything else.

**Contents:** [Simulation core](#simulation-core) · [Towns and worlds](#towns-and-worlds) · [Looks and people](#looks-and-people) · [Work, money and shops](#work-money-and-shops) · [Press and rumour](#press-and-rumour) · [Love, family and generations](#love-family-and-generations) · [Law, fire and prison](#law-fire-and-prison) · [The underworld](#the-underworld) · [Fights](#fights) · [Counties and travel](#counties-and-travel) · [Calendar, weather and seasons](#calendar-weather-and-seasons) · [Country life](#country-life) · [What you carry](#what-you-carry) · [Studio, mods and sharing](#studio-mods-and-sharing) · [Interface, sound and camera](#interface-sound-and-camera) · [Engineering](#engineering) · [Not built yet](#not-built-yet)

---

## Simulation core
- **Deterministic by design.** Fixed one-minute ticks, one seeded random stream, no DOM in the simulation. A save is `(seed, commands)` and loading replays it; every player input is one command. Replay hashes are checked after 24 hours and across long runs.
- **People with minds.** Eight personality traits, five needs (hunger, energy, social, fun, hygiene), a job with shifts, a home, forty memory slots, and a relationship to everyone they know (affinity, trust, attraction, familiarity, a state such as friend, family, dating, married, widowed).
- **Decisions.** Needs to goal to plan to action to reflection each time someone is idle; plans are walks and visits that respect opening hours and money.
- **Conversation.** Small talk, work talk, gossip, flirting, arguments, asking for help; each leaves a memory on both sides.
- **Knowledge as objects.** Facts are learned by witnessing, being told or reading the paper. A rumour loses reliability at every hop and can mutate into a new, false fact (a wrong culprit, a worse severity).

## Towns and worlds
- **Five sizes:** hamlet (about 32 people), small town (58 to 70), large town (about 116), city and metropolis (skyscrapers, a hotel, a bank, a downtown core; hundreds of people). *(S6)*
- **A real generator** (`genWorld(seed, size, theme)`): a meandering river with bridges, a street grid, blocks laid out kind by kind, trees, lamps, benches, crosswalks, a lighthouse and landmarks, validated so everyone can be housed and reached.
- **Six themes as data:** river, coastal, mountain, desert, industrial and country (fields, dirt roads, red barn walls, no gun licence). Each sets water width, palette, tree styles (pine, palm, cactus), wall tint and a backdrop (peaks, dunes, smoking stacks). *(S8, S20)*
- **Generated history.** A founding, dated events tied to real buildings, a build year for every building; plaques in the look-inside view and a town hall archive that reveals one entry per visit. *(S8)*
- **Twenty-four building kinds**, each with hours, days and a cutaway interior: houses, apartments, diner, cafe, bakery, market, bar, bookshop, hardware, gym, clinic, school, town hall, courthouse, police, fire station, bank, hotel, office tower, mill, gun shop, animal shelter, ledger office, lighthouse.
- **Rotating camera.** Turn the whole town in 90-degree steps; buildings, doors (on any side), people (four isometric facings), trees and lamps all turn with it. *(S5)*
- **Look inside.** Any building opens as a dollhouse with stacked floors and the people inside placed by floor and unit. Apartments are private by unit. *(S5)*
- **Cutaway interiors** on a green garden backdrop, furnished per building kind and per floor.

## Looks and people
- **A full customiser.** 28 hairstyles, 9 facial-hair styles, 4 face shapes, 7 eye shapes, brows, noses, mouths, 8 hats, 6 glasses, earrings, neckwear, bags, 12 outfits, bottoms, shoes, sleeves, 12 skin tones, 16 hair colours, 8 eye colours and free colour pickers; tabbed (Face, Hair, Body, Outfit, Extras, World), with Random, Turn, Walk preview, Reset and saved looks.
- **Builds:** average, muscular and heavy; muscle widens shoulders and arms and follows fitness. *(S16)*
- **Role outfits:** uniform, coat, scrubs, apron, overall, suit, cardigan, dress, student, kid, hoodie, turnout gear.
- **Chibi sprites** with big glossy eyes, five expressions, shoes, hands and ears, cached per look; a sprite lab measures how distinct they are.
- **Pets.** Dog, cat, rabbit, bird and fish; shelter adoption, a starter pet, behaviour (dogs stay near their walking owner), needs and neglect that leads to a runaway and public news. *(S7)*

## Work, money and shops
- **Careers that are not a button.** Six skills, 21 jobs with skill requirements, vacancies, applications that resolve next day with the odds shown, shifts you must attend (leaving is abandonment), performance, promotion after good shifts, three strikes and you are fired, quitting, study at home or at school, and a job market where townspeople quit and are hired.
- **Freelance work** with falling pay per gig and a daily limit.
- **Own shops.** Buy a cafe, bakery, hardware store, bookshop, diner or bar; take 40% of takings after upkeep; improve to level 3; hand them to your heir. *(S12)*
- **Real commerce.** Customers choose among open shops by quality, price, staffing and distance. You set prices (60% to 200%), hours, wages, hire and fire. Shops with a month of poor takings close and reopen under new management. *(S13)*
- **Loans and debt.** Borrow against what you own at about 18% a year; two weeks deep in debt and the bank sells your businesses and rentals at half value. Credit now counts farm assets. *(S13, S37)*
- **Houses to let:** buy an empty house, set the rent, find tenants and evict.
- **Shop sales:** Black Friday (25% off), Memorial and Labor Day (15%), Christmas clearance (20%), the January sale (10%). *(S37)*

## Press and rumour
- **The Ledger** prints at 6 AM and spreads public facts around town.
- **Play a journalist.** Leads, corroboration from a second source, pitching to the editor or publishing on your own newsletter; pay depends on reliability and severity; stories hurt the people they name, and a false one is libel.

## Love, family and generations
- **A romance ladder:** dating, official, engaged, married. Dates at a diner, cafe or park, gifts, moving in, proposing and marrying, each gated by how it really stands; cheating, jealousy, neglect and breakups, divorce with a savings split and custody.
- **Families.** Kinship is stored on each person, so siblings, grandparents and the family tree are walks; births (about nine months), adoption, children inherit looks and take the father's surname; yearly birthdays move life stage, outfit, hair colour and retirement. *(S9)*
- **Death and estates.** Old age ends lives on a rising curve; a death widows a spouse, makes news, splits the money among kin, hands an empty house to an adult child, and re-homes pets.
- **Wills and disputes.** Write a will with shares per relative; an heir left under half a fair share may contest, with fees, a settlement and lasting resentment. *(S14)*
- **Dynasty.** You age and can die; play passes to an heir you choose. Time skip (week, month, year, five years) runs the daily systems and wakes the town at 7 AM. Hand over to an adult child while alive. *(S11)*
- **You are not the main character.** Play as anyone from their card (from age six); the person you leave carries on as themselves, jail, job and all. A child has school, pocket money and no job. *(S16, S17)*
- **A map of everyone you know:** an ego graph of family, partner, work, friends, crew, customers and enemies. *(S18)*

## Law, fire and prison
- **Police.** Five officers; shoplifting by people who are broke and careless; witnesses, some of whom misidentify; reports; interviews; evidence builds per suspect; repeat offenders convict faster. A deputy and a sheriff in the country.
- **The courthouse.** A docket of criminal, civil, small-claims and estate cases; every arrest files a case; neighbours sue each other; you can sue for $100, $300 or $600, hire a lawyer, plead or fight, withdraw; hearings on weekdays from ten with witnesses and family in the gallery; the judge decides on the evidence; verdicts reach the Ledger. *(S15)*
- **Fire.** A fire station and crew in firefighters' turnout gear; fires start in houses and shops; everyone is evacuated, the crew runs in from wherever it is, speed decides the damage; you can rescue people from a burning building. *(S16, S17)*
- **Prison.** Sentences of four days or more are served in a cell block: work a shift (time off), study, sit with a crew, buy a shiv, trade, hire a lawyer, ask for parole, receive visits, fight in the yard (nobody dies), and release on time. *(S24)*
- **Chases and arrests.** A stop, a chase you can run from or surrender to, a car helping you escape, bribed officers and judges. *(S17, S18)*

## The underworld
- **The Family**, a hidden crew under a boss, never in the law; rare murders aimed at informants and people who know too much; the case goes cold after ten days. *(S16)*
- **A rival mob and two street gangs** wearing coloured bandanas, secretly run by the Family; theft, assault and wars between crews, not on the town. In the country they are the Crossroads Riders, the Creekside Crew and the Rail Spur Boys. *(S17, S19, S31)*
- **A drug market** of individuals with need, loyalty and taste who buy by district, switch supplier, bring friends, steal when broke, and sometimes overdose. *(S17, S18)*
- **The kingpin ladder:** runner, dealer, supplier, boss, kingpin; buy, sell on the street, build a lab and cook (5% of batches burn), smuggling runs with escorts, runners and dealers under you, laundering, tribute. *(S17, S19)*
- **Turf:** influence per district for the Family, the rival and you; ground changes hands; shops in districts you hold pay weekly. *(S18)*
- **Suppliers:** a fixer, a smuggler and a chemist; standing with the Family, the police and the town. *(S18)*
- **A broad toolkit of crime:** pickpocket (and a stolen wallet), burgle, scam, heist, contracts, protection loans, a den, bribery, stash houses, raids, stings and informants. *(S18, S20)*
- **A gang and Family rank hierarchy** with promotion, taking the chair, and succession. *(S20)*
- **Guns.** Pistol, shotgun and SMG with their own damage, rate, spread, clip and range; a firearms licence ($120, 21 and over) in towns, none in the country; legal and black-market guns; carrying one adds days to a sentence. *(S19, S20)*
- **Recruiting, crew wars, smuggling routes** with seizures and blown runs. *(S19)*
- **Content note:** this is part of the simulation, drawn in the game's storybook style. It is optional and not for young children.

## Fights
- **Fights play in the street you are standing in**, with the real buildings as cover, the real people as fighters and bystanders, and a stray bullet hitting the person it hit. Camera turnable in a fight; buildings in front of fighters fade. *(S19, S21, S22)*
- **Fights indoors** play in that room: the furniture is cover, the door is the way out, the camera zooms in. *(S23)*
- **Watching a shootout** between crews from a doorway, or being caught in the crossfire. *(S20)*
- **Draw time depends on where you keep the gun:** waistband 0.15 s, pockets 0.5, bag 1.3, suitcase 2.6, trunk 3.2. *(S28)*
- **One command per fight** so a replay puts everyone in the same place.

## Counties and travel
- **SHADW Terrain counties.** A county is a Terrain map addressed by a phrase (the genome is SHAKE256, ported exactly and pinned to Terrain's own output); house clusters become towns, named and seeded from the genome. Seven are built in. *(S25, S28)*
- **Build more:** `tools/county.mjs` from realm maps, or `tools/county-gen.mjs` from the heightfield generator in TypeScript, Python, Go, Rust or Dart (identical terrain), placing towns, farms, roads, bridges and fields. *(S28)*
- **Towns shaped by their land:** a lake, river, forest, hill, crossroads or prairie town, with the river width and tree density read from the terrain around it. *(S29)*
- **Each town is its own simulation**, built on first arrival and caught up with the days you were away; you carry money, skills, car, gun and looks, while job, crew, still and field wait for you. *(S25)*
- **Five ways to travel:** on foot, hitch, the county bus, your own car, and the long-distance coach between counties. Weather, the road and what you carry all matter. *(S25, S29)*
- **The road.** A sheriff's checkpoint that really searches, breakdowns, flooded fords, kind or dangerous hitch rides, roadside stands, and customs inspections at the county line. *(S27, S28)*
- **The sheriff's version of everything:** Deputy and Sheriff, the County Sheriff's Office, the county courthouse and judge, a volunteer fire department, a general store and feed and hardware, a roadhouse, country gangs. *(S25)*

## Calendar, weather and seasons
- **A real calendar.** Day 0 is Tuesday 13 October 2026; the weekday in the game matches the date on screen. *(S34)*
- **Fourteen holidays and observances:** New Year's Day, Valentine's Day, Easter, Mother's Day, Memorial Day, Graduation Day, Father's Day, the Fourth of July, Labor Day, Halloween, Thanksgiving, Christmas Eve, Christmas Day, New Year's Eve. The six major ones close the shops, offices and schools. *(S34, S35)*
- **What holidays do:** a lift in mood, closer families, things to do (celebrate, give gifts, host a holiday dinner, buy and hand out sweets, trick or treat, an Easter egg hunt), and visuals: fireworks at night, bats and a purple dusk, Christmas lights, hearts, confetti. *(S34, S35)*
- **School terms:** summer, winter and spring breaks that close the school. *(S35)*
- **Birthdays:** everyone has one; give a present, or throw a party on your own. *(S35)*
- **Funerals** three days after a death with grieving families, flowers and a eulogy; **wedding anniversaries** (forget one and it costs you); **summer jobs** for the young; the **parade** on Memorial Day, the Fourth and Christmas Eve. *(S36)*
- **The cemetery.** A drawn plot in every town with founding stones and a stone for each funeral three days on. Visit three stones a day, leave flowers that wilt after six days, tend the weeds, or cut one of six epitaphs on a family stone; kin come back on the anniversary and the town lays wreaths on Memorial Day. When the plots are full the oldest later stone is turned, but the founders stay. *(S38)*
- **Weather:** a seeded sky for each county and day (clear, overcast, rain, fog, thunderstorm, snow) that comes in spells and follows the season. It slows the road, floods fords, changes how crops and rustling go, and is drawn over the world. *(S31, S32)*
- **The county fair** every 28 days for three days in each country town, with ring toss, funnel cake, a livestock show and a rodeo. *(S31, S32, S33)*
- **A festival of each town's own:** once a year for three days, a regatta for lake and river towns in July, a harvest fair for farm and prairie towns in October, rodeo week in the hills and woods in August. Join in, eat, help set up, or enter the contest whose odds come from your own skills; every town's date is its own. *(S40)*
- **Parade floats on Main Street:** between eleven and one on Memorial Day, the Fourth and Christmas Eve, four differently drawn floats (flags, band, bales or a Christmas tree, the fire engine) roll down the street through the rotating camera, with bunting on the street during a town's festival. Watching the parade names what you can see. *(S39, S40)*

## Country life
- **Farm work** by the day, better at harvest and with a tractor, nothing in a storm or snow. *(S32, S33)*
- **A field of your own:** lease or buy it; sow winter wheat, corn or pumpkins by the season; rain, drought, hail and frost decide the harvest; crop insurance; sell at the elevator or the Saturday market; borrow against the land. *(S33, S37)*
- **A tractor and a hired hand** who feeds the calves and waters the field. *(S33)*
- **Calves:** buy at the Saturday auction, feed them, sell grown ones, enter the livestock show for a ribbon that raises the price. *(S32)*
- **Rustling.** Take calves at night, hide them in the trunk (you cannot hide a calf), sell them in another town, and watch for checkpoints; farms nearby set how many graze, and other thieves raise the sheriff's attention. Join the Rail Spur Boys for a better price. *(S27, S31)*
- **Moonshine.** A still at home, or a barn out of town with a loft and a big still; jars to carry and sell; rival shiners who undercut you, whom you can scout, buy off, report or sabotage; grudges that become fires and raids. *(S28, S30)*
- **Thieves in the crowd** and a money belt against them. *(S29)*

## What you carry
- **Containers with bulk:** pockets (4), a waistband (2), a backpack (10), a suitcase (24), a car trunk (16) and a barn loft (30). Items have bulk and every container a capacity. *(S26, S27, S30)*
- **Where you hide things decides what a search finds:** a waistband, a bag and a suitcase are searched differently; loose product is always found; calves cannot be hidden; tools and jars are confiscated.
- **Items:** food and drink, first-aid kit, phone, burner phone, lockpicks, crowbar, wallets, jars of moonshine, crops, sweets, a money belt.
- A bag travels with you, and a container left at home or in the barn waits there.

## Studio, mods and sharing
- **Presets** of whole worlds, six themes and five sizes. *(S10)*
- **A world editor:** paint ground, plant and clear trees, rename and recolour buildings, change a house or shop's floors or use, set population and founding year; every edit is validated and refused with a reason. *(S10)*
- **Mods** in a small, safe, Lisp-style language (a fixed list of facts and actions, a step budget, three faults switch a mod off); events for daily, hourly, birth, death, wedding and breakup; five examples. *(S10)*
- **Share codes** that carry seed, size, theme, edits and mods, strictly validated. *(S10)*

## Interface, sound and camera
- **Eight tabs:** Life, People, Career, Property, Business, City, Journal, Settings; cream paper panels, slate buttons, a yellow active state; usable at phone width with 44 px targets.
- **Sound**, all synthesised in the browser: gunshots by weapon, hits, reloads, sirens, a fire bell, coins, an engine that follows your speed; mute and volume remembered. *(S20)*
- **Camera:** pan, zoom, follow, turn; a neighbourhood and a whole-city view.
- **A believable street.** People walk 0.38 tiles a minute, children and elders slower; cars and buses are drawn at 2.74 and 5.18 person-heights with a shared pure traffic function, so townspeople wait at the kerb for a passing car (bounded, never stuck). A **$220 scooter** from age 14 is cheap transport next to the $1400 car, drawn under you. The adaptive resolution floor is 0.7 with high-quality smoothing and finer sprite zoom, so the picture no longer turns pixelly under load; the scooter has its own deck silhouette, engine pitch and a small energy cost per riding minute. *(S41)*
- **Life indoors.** 22 distinct room sets with at least 8 props each (the bank, hotel, cafe, bakery, hardware, shelter and tower have their own furniture); open shops and civic buildings are staffed from a deterministic stream, with a **Who is inside** list, Say hello, and the full talk/ask/gossip verbs. People inside walk along furniture-aware paths with a walk cycle instead of only teleporting. *(S42)*
- **Start the business you want.** Six trades to choose from (coffee counter, bakehouse, supply store, bookshop, diner, roadhouse) at 00 to 600, each with its own perk on the till; the chooser shows vacancies, and saying no points you at a loan, a cheaper trade, travel or selling one of your three shops. *(S43)*
- **Six seeded water layouts and a bigger size.** A world can be a meandering river, a dry meadow with no bridges, a lake bulge, a delta, a fork or a narrow canal; Region (160 x 110, 560 people) is the sixth town size. Generation uses a door-cell cache, so a metropolis builds in about 49 ms and a region in about 102 ms. *(S44)*
- **A readable interface.** No text under 12 px, no button under 44 px, a visible focus ring, reduced-motion support, large-text mode (remembered) and `?` keyboard help; a browser-free `tools/ui-audit.mjs` watches all of it, including the canvas resolution floor, smoothing and sprite zoom. *(S45)*
- **Towns that know their water.** Each of the six layouts names its water, its landmark and its founding story, and places two drawn cues (a towpath, quay, lock, ford, green or beacon); a meadow never mentions a river or a flood. *(S46)*
- **At the counter.** Eight kinds of place offer a real service verb with a named clerk, a short numbered customer queue, and eased interior walking with keyboard focus kept across panel rebuilds. *(S47, S48)*
- **Landmarks you can read.** Eight named, described cues to hover and click; a dry-land beacon, canal watch and water-specific lighthouse palettes. *(S49)*
- **A Now strip** for sky, holiday or festival, cash and transport; Region-size prop culling keeps the biggest towns drawable. At the counter you can also yield your place for ten minutes, and waiting customers have their own agendas. *(S50, S51)*
- **The county map** with a route preview, quotes that include the weather, and travel buttons. *(S25, S29)*

## Engineering
- **Plain JavaScript modules** bundled into one HTML file (`node tools/build.mjs`); no dependencies; the build fails on a duplicate top-level name.
- **More than forty test scripts** that run the town headless and check what should emerge, plus a browser smoke test that drives the bundled page (`node tools/test-all.mjs`).
- **A reinforcement-learning agent and a world model** (`prototype/ml/`): the real simulation as a gym environment with 19 macro-actions and 50 observations; the agent found three real faults in the game. (design log D35)
- **A website** (`site/`) with the game playable in the page, and a contributing guide. See [`LICENSING.md`](LICENSING.md) for how the code may be used.

## Not built yet
Said plainly, so nobody has to guess: seasonal shop stock; a farm auction when a loan defaults; a hay barn and a second field; snow settling on the ground and rain on indoor windows; wills for houses and shops; named guardians; a separate prison building and riots; doors you can close in a fight; a critic round on the art by someone other than the author; **and a hand playtest by a person**, which has not been done: everything here was driven by scripts and Playwright. See [`prototype/ROADMAP.md`](prototype/ROADMAP.md).
