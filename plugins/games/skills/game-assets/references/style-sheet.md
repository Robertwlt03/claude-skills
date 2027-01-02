# The style sheet and its check

Contents: the page for people, several reference pictures, `style.json`, every limit, what the
check cannot see.

## The page for people

One page, `art/STYLE.md`. Each line is a decision, not a mood: camera and figure height in pixels or
meters; light direction; palette with one role per color; outline yes or no, its color and width;
shadow; level of detail; fonts with their licenses; three words for the sound, such as "dry,
wooden, close". Add what is forbidden: mixed pixel sizes, gradients, photo textures.

Roles matter more than hues. Reserve the strongest color for what can hurt or must be hit: enemies,
their shots, warnings. Ground colors lie close together and away from the figures in lightness.

Decide size first. A later change of camera or pixel size costs almost every file. A canvas of
640 x 360 scales by whole numbers to 720p, 1080p, 1440p and 2160p. Text drawn on that canvas is
enlarged only three times at 1080p, so a 5 px font ends at 15 px, too small for PC and console.

## From several reference pictures

One picture is copied; several show a style. Ask for three to six and work in this order:

1. **Write the traits first, before anything is drawn.** One line each: light and its direction,
   darkest and lightest area, number of colors and the strongest one, outline, proportions, amount
   of detail, mixture of round and hard shapes.
2. **Mark each trait:** in all pictures, in most, in one. What is in all of them goes into the style
   sheet. What is in one is an accident or a wish: ask.
3. **Show the list to the person** and let them strike lines. That costs a minute, a wrong set an
   evening.
4. Build one piece.
5. **Compare trait by trait**, piece beside the pictures: yes, or no and where. Repair the first
   "no", then look again. "2 of 10" or "closer, please" does not say what to change; ask which
   trait is off.

Whole maps follow a picture less well than a menu or one object does (makers' experience, not
measured), so split a map into its pieces. Traits may be taken over, figures, logos and layouts
may not. A reference picture needs a row in the license list with `ai_input_allowed` yes before it
goes to a generator.

## style.json

```json
{
  "version": 1,
  "folder": "export",
  "approved": ["sprites/hero.png", "sfx/hit_1.wav"],
  "names": "^[a-z0-9_]+\\.[a-z0-9]+$",
  "palette": ["#16130f", "#5d6a7d", "#ffc53d"],
  "pictures": [
    { "match": "sprites/**", "multipleOf": 16, "alpha": "hard", "colors": "exact", "pixelSize": 1,
      "outline": { "color": "#16130f", "width": 1 }, "ground": "tiles/floor.png",
      "minLightnessGap": 25, "question": "Is the bat an enemy at first sight?" }
  ],
  "sounds": [
    { "match": "sfx/**", "channels": 1, "loudest": { "target": -18, "tolerance": 4 } }
  ],
  "skip": [{ "match": "music/*.ogg", "reason": "made from the WAV beside it" }]
}
```

Raise `version` when palette, light, outline or sizes change: older approvals then count as
outdated.

Paths count from `folder`, which counts from the file itself. The first group that matches wins. A
file without a group, a group without a file, a misspelled name and a value of the wrong kind never
pass, because each would otherwise switch a check off in silence.

| Picture limit | Meaning |
|---|---|
| `sizes`, `multipleOf` | allowed sizes as `[[32, 32]]`; both sides divisible by this |
| `alpha` | `hard` no half-transparent pixel, `soft` needs a clear part, `none` fully solid |
| `colors` | `"exact"` only palette colors; or `{ "maxDistance": 10, "maxShare": 0.05 }` for painted art: CIEDE2000 distance, and the share of the area that may lie further away |
| `pixelSize` | 1 when a drawn pixel is a real one; an enlarged sprite measures 2 or more, and a part with larger pixels is named |
| `outline` | `color`, `width`, `tolerance` 0.25, `maxGaps` 0.1 as share of the edge |
| `ground`, `minLightnessGap` | a picture or color behind the figure; the gap in L* that a third of the figure must reach, default 25 |
| `tiles`, `maxSeam` | `x`, `y` or `both`; seam against the largest step inside, default 1.2 |
| `joins`, `maxJoin` | 16 tiles as `corners` or `edges`, 47 as `blob`, see `tile-sets.md`; the share of a side that may differ |
| `maxShapeOverlap` | two figures in the group may share this much of their black shape, try 0.85 |

| Sound limit | Meaning |
|---|---|
| `rate`, `channels`, `maxSeconds` | mono for everything that has a place in the world |
| `maxPeak` | true peak in dBTP, default -1 |
| `loudest` | loudest 400 ms in LUFS, for short effects |
| `loudness` | integrated LUFS, for music, ambience and speech from 3 s on |
| `loop`, `maxGap` | checks the seam; silence across it in ms, default 30 |
| `maxLead` | silence before the sound begins in ms, default 20 |

Both kinds take `question` for the overview page.

## Limits come from approved files

The starters and defaults are judgment. Put the approved files under `approved` and run
`asset-check.mjs art/style.json --measure`. Set each limit just outside the worst approved value,
and write the date beside it in `STYLE.md`. With fewer than about ten approved files the limits stay
provisional. Say so.

## What the check cannot see

- **Gap in lightness.** 25 L* is a weak floor for moving figures. It gives a contrast of only about
  1.9 to 2.5 to 1, so text and icons need a real contrast check. It counts pixels, not their
  place: a figure with one bright half passes and can still break apart.
- **Palette.** An `exact` picture can still use the enemy color for a bush. Look at the gray view
  and the color view side by side.
- **Mixed pixel sizes** are found from a busy part of about 24 px on, not in a small sprite.
- **Seams.** A tile with one hard line inside hides a bad seam. The overview page shows it three by
  three.
- **Sound.** The seam check finds clicks and gaps. It does not find a wrong bar length, a cut reverb
  or a melody that tires. With more than two channels, a loudness limit makes the run incomplete.
- **Ground.** The check knows one ground per group. Take the worst one in the game, not the nicest.
