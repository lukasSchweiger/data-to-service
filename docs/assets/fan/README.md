# Master Isometric Asset Kit: Deltaco FT-532 (`docs/assets/fan/`)

Reusable, parametrically projected `30°` Warm Swiss isometric SVG kit of the **Deltaco FT-532** desk fan used across the course (business problem space, stakeholder perspectives, single-unit test rig sensor placement, and 100-unit fleet views).

## Canonical Views (`viewBox="0 0 280 320"`)

| File | Camera Angle | Stroke Profile | Intended Use Cases | Source / License |
| :--- | :--- | :--- | :--- | :--- |
| `deltaco-ft-532-front-left.svg` | Front-Left (`phi = 0°`, `7.5°` upward pitch) | Detailed hero (`24` guard spokes, `3` rings) | Hero hardware diagrams, single-unit testbed & overview scenes | Own SVG |
| `deltaco-ft-532-front-right.svg` | Front-Right (`phi = +90°`, `7.5°` upward pitch) | Detailed hero (`24` guard spokes, `3` rings) | Left-to-right system/pipeline flows pointing downstream | Own SVG |
| `deltaco-ft-532-rear-right.svg` | Rear-Right (`phi = -90°`, motor foreground) | Detailed rear (`5` motor vents, oscillation pin, neck pivot, cord boot) | Arduino sensor / vibration / motor mounting slides (Block 03) | Own SVG |
| `deltaco-ft-532-badge.svg` | Front-Left (`phi = 0°`, tuned weight) | Compact badge (`~1.8×` contour weights, `8` spokes, `1` ring) | Small `36–64 px` badges, Spider Map halos, tiny fleet tiles (`deltaco-ft-532.svg` in Slide 11) | Own SVG |

## Semantic SVG Layer IDs (`<g id="...">`)

When embedding any view inline for slide animations or highlights, target the stable layer IDs directly:

- `#fan-shadow` — soft isometric elliptical ground contact shadow
- `#fan-base` — circular two-tier domed pedestal + neck collar ring
- `#fan-buttons` — front recessed bezel + 4 extruded power keys (`0` red `#c06038`, `1–3` increasing teal progression `#a9cec9 → #5e9d97 → #2b6f6b`; front views only)
- `#fan-neck` — tapered column stand, upper tilt yoke, side thumbscrew knob (+ cable boot in rear view)
- `#fan-motor` — horizontal bullet motor nacelle, cooling louvre slots & top oscillation pull-pin
- `#fan-cage-rear` — dished rear guard basket wires
- `#fan-rim-band` — continuous 3D shroud band connecting rear & front rims
- `#fan-blades` — 3 asymmetrical rounded Deltaco paddle blades + rotor cone
- `#fan-cage-front` — convex front wire grille, 4 perimeter snap clips & domed center medallion
