# Pictures, tiles and textures

## Order for one picture

Black shape, then three gray values, then palette colors, then detail. Stop at the first step that
fails: no detail saves a shape nobody recognizes. Ask somebody else to name the shape at 64 px and
at 32 px.

## Drawing as an agent

- Objects, icons and effect shapes work. Figures and creatures are the weak spot of every model in
  the one measurement so far, and the usual fault is the main shape, not the color.
- Up to 32 px, write the pixels directly as rows of palette letters in a small script. Above 64 px
  use shapes: SVG or a script that fills polygons. Keep the script; it is the source file.
- Look at the picture after every **edit**, enlarged by whole numbers and without smoothing.
  Changing a picture blind costs far more quality than making a new one blind.
- Flat vector shapes are the style you hold best over a hundred files, because every color and
  width is a value in text.
- Never shrink a generated "pixel art" picture and call it pixel art. Its pixels lie on no even
  grid. Repair it with `repair.md`, or redraw it on the real canvas.
- Recipes for small pixel maps, and letters for the colors, stand in `first-set.md`.

## Readability in the game

- Calm the area behind the action, not the whole picture. Busy backgrounds make players worse,
  experienced ones too.
- Separate targets from decoration in two features, such as color and size. One is not enough.
- While the player reads a warning or a hint, nothing else of similar brightness moves.
- Anything that decides a hit has a hard edge, smoke and fire included.
- Color never carries a meaning alone; add a shape or a symbol.

## Tiles: scheme first

Count what must be drawn before the first tile, for each pair of materials:

| Scheme | Pictures | When |
|---|---|---|
| Corners (also called dual grid) | 16 with the empty one; 6 if they may be turned and mirrored | soft ground such as grass on earth; the drawn grid lies half a tile off the map grid |
| Edges | 16 | paths, pipes, fences |
| Blob (corners and edges) | 47; 14 if they may be turned and mirrored | walls and cliffs with fixed light |

`make-starter.mjs` draws the set, blob included, as a template to paint over: set `joins` in the
group. Numbers, names and the check stand in `tile-sets.md`.

Light from one side forbids turning and mirroring. That decides the number more often than taste.

- **Number trap.** One table numbers the neighbors row by row from the top left, another clockwise
  from north. A lookup table from one source with the bit order of another gives a map that is wrong
  only in places. Take both from the same source, and test with flat colored tiles first.
- No eye-catching detail on a tile that repeats. Put it on a separate layer, by hand or at random.
- Keep a table `tiles.csv` with name, meaning, solid or not, and cost to walk. Never infer a meaning
  from the picture; programs recognize small tiles badly, and so do you.
- Colors bleed between packed tiles when the camera stands between pixels. Repeat the border pixels
  of each tile by one or two, in the packer or the engine.

## Sheets and export

- Unity shrinks a picture that is larger than the import setting "Max Size", which ruins pixel art
  without an error. The check reads the limit from a `.meta` file beside the picture.
- Trimming empty borders moves the figure unless the importer reads the stored offsets. Without
  that, leave trimming off.
- `make-sheet.mjs` joins single frames into a sheet with frame data; `asset-check.mjs` compares
  such data with its picture. Read `tile-sets.md`, second part.
- Aseprite, from the documentation, not yet run on Windows; options act on the files named before or
  after them, so the order matters:

```sh
aseprite -b hero.aseprite --sheet hero.png --data hero.json --format json-array --list-tags
```

## Textures for 3D

- Stylized: one small palette texture for a whole set, flat areas, edges by geometry. Almost no
  unwrapping, and one file changes the color of the world.
- Choose one number of texture pixels per meter and write it into the style sheet. Twice that for
  hands and weapons seen up close, half for the far background.
- Scanned textures have light baked in and different scales. Put three of them side by side under
  one light in the engine before you build on them.

## Time

Pictures times minutes, before the style is chosen. Figure height is the strongest lever: a figure
of 16 px is an afternoon, the same one at 200 px a week. These two are judgment, so replace them
with your own time from step 4 of the skill.
