# Repairing generated or enlarged pictures

`clean-picture.mjs` reads one PNG and writes a new one. Which steps run follows from the style group
of the name you give with `--as`:

| Step | Pixel art (`pixelSize`) | Painted picture |
|---|---|---|
| Background | becomes clear | the same |
| Fringe | disappears with the grid | key color taken out of the rim |
| Grid | finds the true pixels, also at 10.8 wide and uneven | – |
| Palette | nearest palette color, by majority of each pixel | only with `"colors": "exact"` |
| Canvas | smallest allowed size, feet on the last line | the same, made smaller if needed |

## Order of work

1. Before any picture goes **into** a generator, look at `ai_input_allowed`. Ask with the price
   before anything that costs money.
2. Ask the generator for one thing, whole, with room around it, on one even color that the thing
   does not have: pure green or magenta. A checkerboard that looks transparent is drawn, not clear.
3. Keep the raw file outside the export folder, such as `art/raw/`, with a row in the license list.
4. Run the repair, for a sheet of four figures in a row with `--cells 4x1`. Add `--keep-height` when
   they jump, otherwise every figure is set on the ground.
5. Look at raw and repaired picture side by side, enlarged. Then repair the shape by hand.
6. Write the raw file into `made_from` of the new row; license and regions follow from there.

## Reading the result

- **"The pixel grid is uncertain"** or **"no even pixel grid"**: the drawn pixels are smaller than
  about 5 picture pixels, or there are none. Measure one drawn pixel in an enlarged view and pass
  `--pitch 6.2`. If no width fits, the picture only looks like pixel art. Redraw it small.
- **"Pixels of that color stay inside the figure"**: a white background also fills holes, and white
  highlights look the same to the script. Use a green or magenta background, or clear the hole.
- **"A figure lies across the cut"**: the sheet is not evenly spaced. Cut it by hand into files.
- **"True pixels, the style allows"**: the generator drew more detail than the canvas holds.
  Shrinking would bring back the mess, so draw again or change the style with the person.

The repair does not see a sixth finger, a crooked outline, a light from the wrong side, or a figure
that changes from cell to cell. In the tests all nine drawings of the first set came back with at
least 98 % equal pixels from uneven enlargement, blur and noise made by a script. That is no proof
for the output of a real generator, which also bends its grid. None was tried.

## Mixed pixel sizes

`asset-check.mjs` names a place where drawn pixels are larger than the style asks, such as a pasted
eye at double size. It needs a busy part of about 24 px to be sure. A regular pattern of even
squares looks the same to it; then the person decides.
