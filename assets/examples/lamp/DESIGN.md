# Dusk, one product page

Direction: a product photographer's white table, and the one hour a day when the lamp matters.
First screen: the lamp from edge to edge in height, its name lower left, price and "Buy Dusk" lower right.
Signature move: the lamp's knurled ring is the control. Drag it and the photographed lamp dims from 400 to 2 lumens.
Color: restrained. Ground #f5f5f7, surface #ffffff, ink #1c1d22, muted #60626b, rule #d9dae0, night #15151a with #f5f1ea.
  Ember #c2440a with white text belongs to the buy action alone. The focus ring is ink.
Type: Hanken Grotesk 400 and 600, shipped in fonts/ with its license, fallback Helvetica Neue, Arial. Name 64-88px, sections 40-60px, text 17 and 21px.
Lettering: plain, because the lamp is the picture.
Pictures: Blender renders of one measured model (21 cm high, 9.5 cm base), all by the same script. Studio pictures carry
  alpha and their own shadow, which fades to nothing inside the picture, so they stand on the exact page color.
Structure: hero, film, Light, Inside, Finishes, Specifications, Buy.
Layout: container 1240px, section air 80-152px, radius 20px for the picture, 12px for choices, round for actions.
Motion: dusk falls and the lamp takes over because that is what it is for. 150 frames over 1400px, 9.3px a frame,
  currentTime follows the smoothed scroll. Besides it: the lamp comes on once in the hero, two lines of text arrive.
Bar: apple.com/airpods-pro, teenage.engineering/products/op-1
Risk: without film and script the page is quiet; it then rests on the stills.

## Rules

- Ember never marks anything but buying.
- One picture per section, no cards, no icons.
- The menu bar is the solid ground color: nothing shimmers through it.
- The ring and the lamp it dims are always in view together.
- On portrait screens the hero stacks; labels of the exploded view then share one left edge.
- Reduced motion, data saving, no script or a missing film show the last frame, lit, with its words.
- The dimming pictures come from one render with room and lamp light kept apart; a new level is graded, not rendered.
- Values between the ends of the ring are computed (facts.md).
