# THEME: Maplewood Dusk (inked illustration, isometric)

Produced with `gdada-find-gaming-theme` (steps F1 to F6). Data form: [theme.json](theme.json), gated by `check_theme.py` (exit 0).

**Sources read:** `design/master-prompt.md` (all 27 sections), `design/world-design.md` (all 18), both concept images (opened and measured: `art-measure.json`).
**Family:** I1 inked illustration, isometric. **Nearest rival:** cel-shaded flat. **Owner's words:** "Build unique defined style" and the concept art itself; the docs: "a living illustrated graphic novel", "immediately distinguishable from The Sims".

## Rules

| # | Rule | Source | Measure | Reject |
|---|---|---|---|---|
| T1 | A warm-black ink line on every object, 2 px outer, 1 px inner; the outline of a union is drawn once (stroke all parts thick, then fill) | both images; world-design §7 "expressive outlines" | ink share of pixels 25 to 35% | outline weight that varies at random |
| T2 | One low warm key light from the upper left; dusk is the default hour, night the showpiece | both images; §8 "warm windows, illuminated storefronts" | lit-window quads exist at night; lamp pools drawn as 3 flat ellipses | gradients, soft glows |
| T3 | Two tones per surface; the shaded face and every cast shadow carry a halftone dot pattern | images (sky, walls); §7 "graphic shadows" | halftone on every +x face and every ground shadow | noise textures |
| T4 | Each neighbourhood has two accents the others lack | master §14 "distinct neighborhood palettes" | `ZONES` in `data.js`, one pair per zone | one palette for the town |
| T5 | Exaggerated rooflines, awnings, neon signs, a clock tower, a mill, a lighthouse | §8 "exaggerated rooflines, distinctive storefronts" | 6 roof types, 22 buildings, no two adjacent walls equal | box buildings |
| T6 | People are silhouettes first: a bold hair shape, one jacket colour | §9 "strong silhouettes, individuals" | 9 hair shapes x 10 jackets x 6 skins | interchangeable bodies |
| T7 | UI is cream paper plates with a chamfered ink frame and a dot screen | both images; master §14 "illustrated UI elements" | `check_theme.py` text 4.5:1 and graphic 3:1 | rounded mobile-app cards |
| T8 | Interiors are cutaways: two back walls with a thick cream top, the floor as a slab | interior image; §10 "Interior View" | every enterable building has a room set | roofed, hidden rooms |
| T9 | No plumbob. Attention is a speech-bubble icon (chat, heart, ?, !) | §7 distinguishable from The Sims; concept bubbles | the marker set is 4 bubbles | a floating diamond |

## Signature devices (5)
Halftone dusk shadows. Amber window and neon glow through plum dusk. Chamfered cream plates. The lighthouse motif (posters, landmark). Bubble icons as the only marker.

## Palette roles
ink `#120808`, paper `#fbdcb2`, shade (plum) `#4e3041`, light (amber) `#e09e4d`, accent (terracotta) `#bb4d24`, zone cools teal `#3d6b64` and rose `#ab554c`. Water, sky and glass carry the cool so warm things pop.

## Measured gap (build screenshots vs concept art, `theme_from_art.py`, 14 colours)

| | target (art) | build | read |
|---|---|---|---|
| ink share | 0.306 | 0.334 | on target |
| warm share | 0.588 | 0.758 | **too warm**: the dusk tint and ochre walls swamp the teal and slate |
| mean saturation | 0.487 | 0.399 | duller than the art |
| edge density | 0.234 | 0.075 | **calmer than the art**: fewer small marks (signs, posters, window displays, people) |

After the critic round (R1, see GDADA-LOG.md) the town-only screenshot measures ink 0.139, warm 0.677, saturation 0.357, edge density 0.103 (cooler roofs and asphalt, parapets). The interior-plus-town pair above is the whole-build figure.

These two gaps are open items, not passes. The art is busier and cooler than the build.
