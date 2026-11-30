# R1 Art Critic: Commonplace build vs concept

**(a) Score: 5/10.** The build gets the grammar right (ink outline, halftone on shaded faces, cream chamfered plates, bubble markers) but renders it as a flat, sparse, brown-violet diagram where the art is a dense, lit, multi-hued page.

**(b) Five biggest mismatches**

1. **No spotted blacks or line-weight hierarchy.** Evidence: build-town.png, every roof and wall. All outlines read one thin weight; the art (Maplewood City Life) has heavy contour on silhouettes and hair-fine hatching inside. Fix: 3 px ink on the outer silhouette of each building and tree, 1 px inside, plus solid #120808 fills in door recesses, under-eave bands and window reveals.
2. **Roofs are dead plum slabs.** Evidence: build-town.png, centre and left roofs, a flat dark rectangle with a grey box. The art roofs carry tar texture, vents, water tanks and slate tone. Fix: a 2-tone roof with a diagonal slate hatch (1 px lines at 4 px pitch) and a cream parapet strip on the top edge.
3. **Colour temperature collapsed to brown.** Evidence: build-town.png and build-street-dusk.png; the street and ground are all mauve-brown, and the teal appears only in the river. The art sets teal, violet and pink foliage against orange. Fix: make asphalt cool slate #3a4458, give shaded faces a violet #4e3041 to #3d4a6b step, and give the sky a violet band above the orange.
4. **Night lacks glow and focal hierarchy.** Evidence: build-night.png; about 40 identical yellow window quads have equal weight, so the eye has no target. The art's lit diner has a neon sign and an awning against dark masses. Fix: light only 25% of windows, give the one hero storefront a 3-ellipse flat amber pool plus a pink neon outline sign, and drop the rest to ink.
5. **Interiors are empty boxes.** Evidence: build-interior.png (bare floor, one lamp, plain furniture blocks) and build-diner.png (blank walls, red cubes). The art room has books, plants, rugs, a record player and a fruit bowl. Fix: add 8 to 12 small props with 1 px ink and a rim highlight, and put a cream top-cap on the back walls (T8) rather than a hairline.

**(c) THEME rules broken**
- T1 partly: line weight does not vary, and the outer 2 px outline is not visible at normal scale.
- T2 partly: the lamp pools are drawn, but the night windows go flat and there are no gradient-free neon signs.
- T4 and T5 partly: signs are tiny (build-town.png "DINER", "BOOKS" at sliver size) and no lighthouse landmark is visible. T5 asks for neon signs.
- T6 is weak: figures read as 4 px-wide near-identical bodies at town scale.
- T3, T7, T8, T9 hold. The bubble icons are present and there is no plumbob.
- The measured gaps (too warm, edge density 0.075 vs 0.234) are confirmed visually.

**(d) Worth keeping.** The build-interior.png cutaway is isometric with a legible floor slab, and the chamfered HUD with dotted cream plates is cleaner and more readable than the concept's cluttered panels, especially in build-mobile.png. Keep the "Evelyn Carter / You" speech-plate callout as the focal marker.
