# Interval: a long read about the Wadden Sea

```text
Direction: a survey sheet of a coast that changes twice a day, printed on cool white paper
First screen: the title on one line across the full width, lying on the photograph's own horizon; standfirst and reading time between them
Signature move: the tide comes in over a drawn coast, on the map and in the section below it at the same time
Color: restrained. Ground #f1f5f5, ink #10303a, muted #48616a, rule #c9d5d6, one accent #de4b16 (the oystercatcher's bill); water and sand come from the lead photograph
Type: Imbue (display, 300 and 400, condensed like the tall light of a flat country), Literata (text, 400 and 600, 19 px, line height 1.6)
Lettering: plain; as on charts, land is lettered upright and water in italics
Pictures: five photographs from Wikimedia Commons in one cool, slightly muted light; one map, one section, one cut through a square meter
Structure: opening, low water, the flood (stage), what the tide leaves, one square meter, the guests, how long it can last, sources
Layout: column 660 px, notes in the right margin from 1200 px on, pictures up to 1300 px, spacing 8 to 136 px in one scale, no radius
Motion: the water rises because that is what the article is about; 330svh tall with 100svh held, about 2 screens of scrolling. A reading line of 2 px at the top. Nothing else.
Bar: Quanta Magazine (text and lead picture), The Pudding (picture that stays while text passes)
Risk: cool white, serif and a photograph is a known magazine look; the title on the horizon and the drawn coast have to carry the difference
```

## The drawn coast

- One height field, 1440 x 640 units, made by a small erosion model: water runs off a tilted, uneven
  flat to two inlets and cuts its own channels. The relief, the water and the section all come from it.
- `height.js` holds it as one byte per unit: 0 to 40 is -8 to -2 m, 40 to 253 is -2 to +2.3 m, above
  that is land the tide never reaches. It is a data URI because a page opened from disk may not read
  pixels of a separate file.
- The level runs from -1.78 to +1.72 m on a cosine over 6 h 12.5 min. "Dry ground" is counted from the
  heights in 41 steps (`DRY` in `page.js`). The section is the row y = 245 of the same field.
- Water on the map is a small WebGL 2 shader, because contour layers in SVG would jump from one line
  to the next on ground this flat. The section is SVG and moves by `transform`.

## Rules

- The accent marks the present state only: how far you have read, where the water stands, what is a link
  or a margin note. Never a heading, never a surface.
- Text never moves. The notes on the stage pass because the reader scrolls.
- Without script, WebGL 2 or with reduced motion the stage is two finished maps and the same four notes.
- A new photograph is brought to the same light: a little less color, lifted shadows, blue kept cool.
- Every number has a line in `facts.md`.
