# Krume, design

```text
Direction: morning light on plaster and limestone; the wall in the photograph is the page
First screen: the loaf on its table, full width; name, one sentence, today's state, one button on the wall
Signature move: the low sun comes through a window and moves over that wall once
Color: restrained. Plaster ground, limestone, dark crust as ink, one amber crust accent for today and focus
Type: Gowun Batang (name, headings, prices), Albert Sans (everything else); fallbacks Georgia and Avenir Next
Lettering: plain; the photograph carries the material
Pictures: four AI photographs in one daylight, 5:4, the table edge at one height in each row
Structure: opening, bread, sourdough, order, hours and address
Layout: 1560px container, 5vw edge, 9.5rem above sections, radius 3px on controls, none on pictures
Motion: the sun does its morning round because that is when this shop works. 7 s, once, transform and opacity
Bar: Aman (calm), Zeit für Brot (bakery)
Risk: a beige bakery is close to the category's habit; the photographs and the light have to carry it
```

## Tokens
At the top of `style.css`: ground #f5f0e9, stone #e8ded1, ink #2a180d, muted #664f3e, crust #87461a.

## Rules
- Light moves only in the opening, once. Elsewhere only answers to input, 0.18 s.
- The accent marks today and focus, nothing else. No shadows and no cards around the goods.
- `img/wide.avif` and `img/tall.avif` are two crops of one 2500x1950 canvas. The window shadow and the
  crust cut-out sit on it in percent; a new picture needs all three.
- Hours stand in the table, in the JSON-LD and in `HOURS` in `page.js`. Change all three.
- Nothing is sent. Connecting the form means replacing the marked wait in `page.js`.
