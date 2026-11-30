# COMMONPLACE
## World Generation & Visual Identity
### World Design Specification v1.0

**Project:** COMMONPLACE  
**Document:** World & Visual Identity  
**Genre:** Living World / Social Simulation  
**Engine:** Godot 4  
**Core Simulation:** Rust  
**Visual Direction:** Stylized 3D / Illustrated Surrealism  
**Design Philosophy:** Every world should feel like somewhere people genuinely live.

---

# 1. WORLD DESIGN PHILOSOPHY

COMMONPLACE should not have one predefined map.

Every new game should allow the player to select the scale, density, character of the world, and starting circumstances.

The player might want:
- A quiet rural village.
- A sleepy American small town.
- A sprawling suburban community.
- A coastal resort town.
- A university city.
- A sprawling metropolis.
- A wealthy international city.
- An industrial city.
- A dense European-style urban environment.

Each should have its own architectural identity, economic structure, population, institutions, and social atmosphere.

World generation should create believable communities rather than randomly distributing buildings.

A city should have a history.

Neighborhoods should have identities.

Buildings should have purposes.

Businesses should have customers.

People should have reasons to live where they do.

The world should feel like a functioning place before the player even arrives.

# 2. SELECTABLE WORLD SIZES

Implement five primary world sizes.

World size should influence:
- Available land.
- Population.
- Number of neighborhoods.
- Number of buildings.
- Business density.
- Transportation infrastructure.
- Number of institutions.
- NPC simulation complexity.
- Economic complexity.
- Available careers.
- Social network size.

These are initial design targets, not hard engine limits.

## WORLD TYPE 1: HAMLET

**Population:** 100–300  
**Neighborhoods:** 1–2  
**Map:** Compact rural settlement

A tiny community where everybody seems to know everybody.

Features:
- Main street.
- Small grocery store.
- Gas station.
- Local diner.
- Church or community hall.
- Small school.
- Residential properties.
- Farms.
- Woodland.
- River or lake.
- Local cemetery.

Gameplay characteristics:

- Extremely interconnected social networks.
- Everyone knows everyone.
- Family histories matter.
- Reputation spreads quickly.
- Limited employment opportunities.
- Strong community relationships.
- Few opportunities for anonymity.

A player might become the town's most successful business owner, or become infamous for something that happened years ago.

## WORLD TYPE 2: SMALL TOWN

**Population:** 500–2,000  
**Neighborhoods:** 3–6

A fully developed small community.

Features:
- Downtown.
- Residential neighborhoods.
- Industrial area.
- Shopping district.
- Schools.
- Hospital or clinic.
- Police station.
- Fire department.
- Restaurants.
- Bars.
- Parks.
- Local government.
- Small businesses.
- Apartment buildings.

Gameplay characteristics:

- Multiple social circles.
- Local politics.
- Community organizations.
- Small business competition.
- Local news.
- Dating and social opportunities.
- More varied employment.
- Meaningful neighborhood reputations.

This should be one of the most detailed world types.

## WORLD TYPE 3: LARGE TOWN

**Population:** 3,000–10,000  
**Neighborhoods:** 6–12

A substantial community with several distinct districts.

Features:
- Historic downtown.
- Commercial district.
- Suburbs.
- Industrial zone.
- University or college.
- Hospital.
- Shopping malls.
- Entertainment district.
- Multiple schools.
- Transit network.
- Government center.
- Large parks.
- Apartment complexes.

Gameplay characteristics:

- More career opportunities.
- Competing social circles.
- Larger dating pool.
- Local celebrity culture.
- Multiple competing businesses.
- More complicated political systems.
- Distinct economic classes.
- Greater anonymity.

## WORLD TYPE 4: CITY

**Population:** 20,000–100,000  
**Neighborhoods:** 12–30

A substantial urban environment with a diverse population.

Features:
- Downtown business district.
- Financial district.
- Historic quarter.
- Industrial district.
- University district.
- Entertainment district.
- Suburbs.
- Luxury residential areas.
- Lower-income neighborhoods.
- Waterfront.
- Public transportation.
- Hospitals.
- Universities.
- Museums.
- Stadiums.
- Government buildings.
- Corporate headquarters.
- Hotels.
- Airports or regional transport hubs.

Gameplay characteristics:

- Thousands of potential social connections.
- Multiple competing industries.
- Diverse cultures and communities.
- Larger employment markets.
- Complex criminal justice systems.
- Regional media.
- Major political institutions.
- Large-scale economic interactions.
- Celebrity and influencer ecosystems.

## WORLD TYPE 5: METROPOLIS

**Population:** 100,000–500,000+  
**Neighborhoods:** 30–80

The ultimate COMMONPLACE experience.

A major metropolitan area with a complex, interconnected society.

Features:
- Multiple downtown districts.
- Skyscraper clusters.
- Financial centers.
- Major universities.
- Research parks.
- International airports.
- Stadiums.
- Convention centers.
- Multiple hospitals.
- Major government institutions.
- Industrial corridors.
- Extensive suburbs.
- Luxury districts.
- Dense apartment neighborhoods.
- Entertainment hubs.
- Large transit systems.
- Waterfront developments.
- Regional infrastructure.

Gameplay characteristics:

- Extensive employment opportunities.
- Multiple political jurisdictions.
- Large criminal justice ecosystem.
- Major media organizations.
- Large corporations.
- International businesses.
- Complex real estate markets.
- Diverse communities.
- Multiple social subcultures.
- More opportunities for anonymity.
- Regional celebrity culture.

A metropolis should feel like a world within a world.

---

# 3. POPULATION SCALING

Population should not simply increase linearly with map size.

Density should vary by neighborhood.

A metropolis might contain:
- A dense downtown with thousands of residents.
- A suburban neighborhood with hundreds of households.
- An industrial area with few permanent residents.
- A university district with a large temporary population.
- A wealthy neighborhood with large properties and fewer residents.

## Population Composition

Every world should generate a believable demographic structure.

Categories:
- Infants.
- Children.
- Teenagers.
- Young adults.
- Adults.
- Middle-aged adults.
- Seniors.
- Retirees.

Each population should also contain:
- Families.
- Couples.
- Single-person households.
- Shared apartments.
- Student housing.
- Institutional residents.

Population should change over time.

People move in.

People move out.

Children grow up.

New families form.

Businesses recruit employees.

Neighborhoods expand.

The city should develop a history.

## Population Density

Implement adjustable density independently of world size.

For example, players could create:
- A small but densely populated coastal town.
- A sprawling low-density American city.
- A dense European metropolis.
- A suburban university town.

---

# 4. NEIGHBORHOOD GENERATION

Neighborhoods should be procedurally generated but curated through rules.

Each neighborhood needs:

1. Architectural identity.
2. Economic identity.
3. Population composition.
4. Commercial activity.
5. Public institutions.
6. Transportation.
7. Social identity.
8. Historical background.
9. Local reputation.
10. Development potential.

## Neighborhood Types

### Historic Quarter

Older architecture, narrow streets, independent businesses, museums, historic landmarks.

### Downtown

Offices, apartments, restaurants, hotels, retail, nightlife.

### Financial District

Corporate towers, investment firms, banks, law offices.

### Suburban Neighborhood

Houses, gardens, schools, playgrounds, shopping centers.

### Industrial District

Factories, warehouses, workshops, freight infrastructure.

### University Quarter

Student apartments, libraries, research centers, cafes, nightlife.

### Arts District

Studios, galleries, independent theaters, creative businesses.

### Waterfront

Marinas, restaurants, apartments, docks, recreational spaces.

### Luxury District

Large residences, exclusive clubs, designer stores, luxury hotels.

### Entertainment District

Nightclubs, cinemas, theaters, concert venues, restaurants.

### Working-Class Neighborhood

Affordable housing, family businesses, local restaurants, community centers.

### New Development

Construction sites, modern architecture, new apartments, developing businesses.

Neighborhoods should evolve.

A struggling commercial district might experience revitalization.

A wealthy area might become more expensive.

An industrial area might transition into a creative district.

A new university might transform an entire neighborhood.

# 5. WORLD GENERATION SYSTEM

Create a procedural world-generation pipeline.

## Generation Sequence

1. Select world size.
2. Select geography.
3. Generate regional terrain.
4. Define waterways and natural features.
5. Establish major roads.
6. Generate transportation networks.
7. Define neighborhoods.
8. Establish zoning.
9. Generate buildings.
10. Generate businesses.
11. Generate institutions.
12. Generate households.
13. Generate population.
14. Establish employment.
15. Generate relationships.
16. Establish local history.
17. Start the simulation.

The resulting world must be internally consistent.

For example:

A university should generate:
- Academic staff.
- Students.
- Student housing.
- Nearby businesses.
- Transportation demand.
- Research organizations.
- Related employment.

A hospital should generate:
- Medical staff.
- Administrative staff.
- Patients.
- Supporting businesses.
- Medical services.
- Transportation demand.

Buildings should create reasons for people to travel and interact.

# 6. GEOGRAPHICAL ENVIRONMENTS

Support different regional templates.

## Environment A: American Suburban

- Large residential lots.
- Wide roads.
- Shopping centers.
- Detached houses.
- Parking lots.
- Strip malls.
- Schools.
- Sports fields.

## Environment B: European Urban

- Dense streets.
- Mixed-use buildings.
- Historic architecture.
- Pedestrian plazas.
- Apartments above shops.
- Public squares.
- Tram networks.

## Environment C: Coastal

- Beaches.
- Marinas.
- Boardwalks.
- Fishing districts.
- Waterfront apartments.
- Tourist businesses.
- Resorts.

## Environment D: Mountain

- Hillside homes.
- Forests.
- Mountain roads.
- Ski resorts.
- Cabins.
- Outdoor recreation businesses.

## Environment E: Desert

- Arid landscapes.
- Modern desert architecture.
- Courtyards.
- Desert suburbs.
- Commercial corridors.
- Mountain backdrops.

## Environment F: Industrial

- Railways.
- Factories.
- Warehouses.
- Ports.
- Freight terminals.
- Worker housing.

## Environment G: Tropical

- Dense vegetation.
- Coastal settlements.
- Colorful architecture.
- Resorts.
- Markets.
- Outdoor gathering spaces.

Players should eventually be able to combine environmental and architectural templates.

---

# 7. UNIQUE VISUAL IDENTITY

## Art Direction: Illustrated Reality

COMMONPLACE should have a recognizable art style that is immediately distinguishable from The Sims.

The central concept:

**A stylized miniature world that looks like a living illustrated graphic novel.**

The world should feel slightly exaggerated, expressive, atmospheric, and handcrafted.

Avoid photorealism.

Avoid generic cartoon proportions.

Avoid excessively smooth mobile-game aesthetics.

## Visual Influences

Take inspiration from:

- The graphic composition of Saul Bass.
- The expressive environments of Borderlands.
- The architectural personality of Psychonauts.
- The stylized atmosphere of Arcane.
- The painterly environments of Sable.
- The distinctive silhouettes of The Witness.
- The playful architectural exaggeration of Fable.
- The character expression of Disco Elysium.

These are references for visual principles, not styles to directly reproduce.

## The COMMONPLACE Look

The game should combine:

1. Stylized 3D geometry.
2. Hand-illustrated surface textures.
3. Graphic shadows.
4. Expressive outlines.
5. Deliberately exaggerated architecture.
6. Strong color blocking.
7. Illustrated environmental details.
8. Distinctive character silhouettes.

The result should resemble a handcrafted miniature city brought to life.

---

# 8. ENVIRONMENTAL ART DIRECTION

## Architecture

Buildings should have personality.

Avoid generic rectangular structures.

Use:
- Exaggerated rooflines.
- Interesting window arrangements.
- Decorative facades.
- Distinctive storefronts.
- Irregular silhouettes.
- Architectural ornamentation.
- Strong geometric forms.
- Stylized materials.

A small town should look charming and slightly eccentric.

A metropolis should have a dramatic skyline with distinctive towers and architectural variety.

## Environmental Details

Include:
- Street signs.
- Billboards.
- Posters.
- Shop awnings.
- Window displays.
- Rooftop equipment.
- Street furniture.
- Trees.
- Gardens.
- Graffiti.
- Bicycles.
- Parked cars.
- Outdoor dining.
- Construction equipment.

These details should make environments feel occupied.

## Weather and Atmosphere

Implement:
- Sunlight.
- Fog.
- Rain.
- Snow.
- Wind.
- Seasonal vegetation.
- Wet streets.
- Atmospheric haze.
- Interior lighting.

Weather should meaningfully alter the appearance of the world.

Nighttime should be particularly atmospheric.

Warm windows, illuminated storefronts, street lamps, vehicle lights, and distant skyscrapers should create a distinctive visual experience.

---

# 9. CHARACTER ART DIRECTION

Characters should be recognizable at a glance.

Use stylized proportions.

Avoid overly realistic human models.

## Character Design

Features:
- Expressive faces.
- Distinctive hairstyles.
- Strong silhouettes.
- Stylized hands.
- Readable body language.
- Unique clothing combinations.
- Individual walking styles.
- Character-specific animations.

Characters should look like individuals, not interchangeable templates.

## Clothing

Develop a large modular clothing library.

Categories:
- Everyday clothing.
- Professional clothing.
- Formalwear.
- Sportswear.
- Workwear.
- Alternative fashion.
- Subcultural clothing.
- Seasonal clothing.
- Luxury fashion.
- Vintage fashion.

Clothing should reflect occupation, income, personality, culture, and individual taste.

## Animation

Prioritize personality-driven animation.

Examples:
- Nervous body language.
- Confident walking.
- Awkward flirting.
- Excited conversation.
- Frustrated gestures.
- Tired movement.
- Relaxed posture.
- Distinctive idling.

The same interaction should look slightly different depending on the character.

---

# 10. CAMERA AND PRESENTATION

Use a flexible third-person/isometric hybrid presentation.

## Primary Camera

A freely rotatable 3D camera.

Support:
- Zooming.
- Rotation.
- Panning.
- Height adjustment.
- Interior camera transitions.

## Camera Presets

### City View

High-level view showing neighborhoods, roads, and population activity.

### Neighborhood View

Shows buildings, streets, parks, and NPC activity.

### Street View

Closer camera for social interactions and everyday gameplay.

### Character View

Detailed view of individual characters and their interactions.

### Interior View

Fully explorable homes, businesses, workplaces, and institutions.

The player should be able to seamlessly transition between different scales.

# 11. BUILDING AND INTERIOR SYSTEM

Every building should have a functional purpose.

Implement a modular construction system.

## Residential Buildings

- Houses.
- Apartments.
- Condominiums.
- Mansions.
- Student housing.
- Shared housing.
- Townhouses.

## Commercial Buildings

- Restaurants.
- Retail stores.
- Offices.
- Workshops.
- Warehouses.
- Hotels.
- Entertainment venues.

## Public Buildings

- Schools.
- Hospitals.
- Police stations.
- Libraries.
- Museums.
- Government buildings.

## Interior Customization

Players should be able to:
- Place furniture.
- Change materials.
- Paint walls.
- Decorate rooms.
- Rearrange objects.
- Upgrade appliances.
- Expand properties.
- Renovate buildings.

Objects should have gameplay interactions.

---

# 12. CITY LIFE AND AMBIENT SIMULATION

Cities should never feel static.

Create background activity systems.

Examples:
- People commuting.
- Delivery drivers.
- Public transportation.
- Children playing.
- Street performers.
- Construction crews.
- Police patrols.
- Maintenance workers.
- Outdoor dining.
- People walking dogs.
- Tourists.
- Shopping.
- Sporting events.

Ambient NPCs should contribute to the sense of life without requiring every individual to run the full simulation.

## Traffic

Implement:
- Cars.
- Buses.
- Trams.
- Trains.
- Bicycles.
- Pedestrians.
- Taxis.
- Delivery vehicles.

Traffic should respond to road infrastructure and population density.

## Public Transportation

Large cities should have functioning public transport networks.

Players and NPCs should use them independently.

---

# 13. WORLD HISTORY AND IDENTITY

Every generated world should have a backstory.

Examples:

A small mining town developed around a copper mine.

A coastal town grew into a tourist destination.

A university city developed around a prestigious research institution.

A metropolitan area expanded after a major industrial boom.

Generate:
- Founding date.
- Historical landmarks.
- Previous industries.
- Major historical events.
- Important families.
- Famous residents.
- Local traditions.
- Cultural identity.
- Political history.

These details should influence the present-day world.

The history system should generate events that become part of the world's permanent record.

---

# 14. WORLD EDITOR

Create a comprehensive world-building tool.

Players should eventually be able to create and share entire worlds.

Features:
- Terrain editing.
- Road placement.
- Neighborhood painting.
- Building placement.
- Zoning.
- Population settings.
- Business placement.
- Institution placement.
- Architectural themes.
- Environmental customization.
- World history configuration.

The editor should support both procedural generation and manual editing.

Generated worlds should be editable after creation.

---

# 15. WORLD PRESETS

Include curated world presets.

Examples:

**Maplewood**
A charming small American town with a historic downtown and surrounding suburbs.

**Bellweather**
A picturesque European-inspired town with narrow streets and an old central square.

**Solstice Bay**
A coastal resort town with marinas, beaches, and expensive waterfront properties.

**Ironhaven**
An industrial town built around factories, railways, and manufacturing.

**Pinecrest**
A mountain community surrounded by forests, lakes, and outdoor recreation.

**Redstone**
A sprawling desert city with modern architecture, suburban neighborhoods, and a vibrant downtown.

**Grand Meridian**
A major international metropolis with financial districts, universities, entertainment, and dense residential neighborhoods.

**Kingsbridge**
An old university city with historic architecture, student districts, museums, and academic institutions.

Each preset should be completely playable and editable.

---

# 16. TECHNICAL IMPLEMENTATION

## World Data Model

Represent the world as interconnected entities.

Core entities:

- World.
- Region.
- Neighborhood.
- Parcel.
- Building.
- Room.
- Object.
- Road.
- TransportationRoute.
- Institution.
- Business.
- Household.
- Character.

Relationships should be explicit.

For example:

World
  └── Region
       └── Neighborhood
            ├── Parcels
            │    └── Buildings
            │         ├── Rooms
            │         └── Objects
            ├── Businesses
            ├── Institutions
            ├── Households
            └── Transportation

## Procedural Generation

Implement deterministic world generation using configurable seeds.

A world seed should reproduce:
- Geography.
- Roads.
- Neighborhoods.
- Buildings.
- Initial population.
- Businesses.
- Historical events.

Allow players to share world seeds.

## Rendering

Use Godot 4 with:
- Custom shaders.
- Stylized materials.
- Shader-based outlines.
- Controlled shadow rendering.
- Atmospheric effects.
- LOD systems.
- Occlusion culling.
- GPU instancing.

Avoid expensive full-screen effects when cheaper alternatives produce similar results.

## Simulation Integration

World generation must produce data that the Rust simulation engine can consume.

The rendering layer should not own the authoritative world simulation.

Keep world identity, simulation state, and visual representation separate.

---

# 17. DEVELOPMENT PRIORITIES

Build the world system incrementally.

### Milestone 1: Visual Prototype

Create:
- One small town.
- Five distinct neighborhoods.
- Twenty buildings.
- A small set of unique architectural styles.
- Stylized character models.
- Day/night lighting.
- Basic weather.

Goal: Establish the visual identity.

### Milestone 2: Functional World

Add:
- Roads.
- Navigation.
- Interiors.
- Residential properties.
- Businesses.
- Public spaces.
- Basic traffic.

Goal: Create a navigable living environment.

### Milestone 3: Population

Add:
- Households.
- NPC schedules.
- Population density.
- Commuting.
- Social activity.
- Economic activity.

Goal: Make the town feel populated.

### Milestone 4: Procedural Worlds

Add:
- World sizes.
- Terrain generation.
- Neighborhood generation.
- Zoning.
- Building generation.
- Population generation.

Goal: Allow players to create different worlds.

### Milestone 5: Large-Scale Cities

Add:
- Multi-neighborhood simulation.
- Transit networks.
- Larger populations.
- Advanced city economies.
- District identity.
- Background simulation.

Goal: Support city-scale life simulation.

### Milestone 6: Community World Creation

Add:
- World editor.
- Preset sharing.
- Custom architecture.
- Custom neighborhoods.
- Mod support.

Goal: Establish an open world-building ecosystem.

---

# 18. FINAL ART AND WORLD DIRECTION

COMMONPLACE must have a coherent visual identity.

It should not look like a generic city builder or a conventional life simulator.

The world should feel:
- Expressive.
- Atmospheric.
- Whimsical.
- Slightly surreal.
- Detailed.
- Lived-in.
- Visually sophisticated.
- Immediately recognizable.

Every neighborhood should have a distinct identity.

Every building should contribute to the visual character of its surroundings.

Every character should feel like an individual.

Every city should feel like it has a history.

The ultimate objective is to make the player want to explore the world even when they have no immediate objective.

**COMMONPLACE is not a collection of buildings populated by NPCs. It is an illustrated world inhabited by people with lives of their own.**