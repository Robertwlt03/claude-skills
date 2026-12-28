# Lettering from the subject's material

A name made of what the business handles is remembered: honey that sags, dough with salt, letters
of cast iron on a bar, a word dug into wet sand. It carries the page more than any effect. Use it
for the name or one word on persuade and experience pages; everything else stays a readable face.

It is loud, so it is the exception: right for a festival, a game, a campaign, a brand with humor;
wrong for a page that should feel calm and expensive, a shop, a tool, a practice. There a very good
face, set large, is the better name. When in doubt, leave it out.

## Decide first

- **One word, one material, one ground.** At most ten letters. The ground is one strong color or
  the place where this material lies, never a gradient with a podium.
- **The material does what it does.** Honey runs down and pools, iron is heavy and bends its bar,
  dough swells and cracks, water fills what lies low. A texture laid on normal letters is wallpaper.
- **The tool decides the shape.** Dough is rolled, so its letters are strands. Iron is cast, so they
  have a rim. Sand is dug, so they have walls and crumbs at the edge.
- **Choose the face by the material:** round and fat for liquids, condensed and heavy for metal, a
  stencil for flour or paint, a script drawn as a path for rope, dough or wire. The page's headings
  use the same face, so picture and text belong together.
- **Leftovers beside it** make it true: drips, salt, chalk, a spade, footprints.
- **Hard light from one side**, so relief shows. The shadow falls on the ground.

## Make it in Blender

`render.md` says how to get Blender, light and settings. Three ways, by material:

1. **Strands** (dough, rope, wire, neon): draw each letter as a curve with a round bevel, let ends
   cross with real height, then scatter salt or grain on the upper side only.
2. **Solids** (iron, wood, stone, chocolate): a text object with the page's font file and extrusion,
   turned into a mesh, then a bevel. Cut a recess with a smaller copy as a boolean ("Exact", with
   self intersection on). Offset the outline yourself and cap sharp corners; the text object's own
   offset shoots spikes out of W, Y and K.
3. **A height field** (honey, sand, snow, water): photograph the word in the page's web font with a
   headless browser, white on black. From that mask take the distance to the edge as height: raised
   and rounded for liquids, sunk with steep walls for digging. Add noise, a rim, drips or ripples,
   and make a fine grid of it. Outside the word let the surface run on below the ground: cut off at
   the edge of the mask, the outline gets steps.

Traps that cost time:

- Liquids look like soup when light only scatters in them. Clear ones need transmission, a color
  that deepens with thickness and a bright thing behind; let the edge be lighter than the middle.
- Black things need light on their edges: a strip from the side and one from above, or they are
  holes.
- Shadows on transparent film end at the picture's border. Fade them out before it, or a pale box
  shows on the page.

## On the page

- Transparent film and a shadow catcher when the ground is a page color; the whole scene when it is
  a place. The page's `h1` holds the name as text, the picture an empty or a matching `alt`.
- **A second picture for phones:** two lines or a taller scene. A wide word cropped at both ends is
  the most common mistake; check the first and last letter at 390 pixels.
- **Let it act once.** The word drops in and the bar swings; water fills it while the visitor
  scrolls (a film whose time follows the scroll, `motion.md`). With reduced motion
  the best single picture stands still.
- Text over the scene sits on its calm part. A pattern needs a soft dark patch behind the words.

## Without Blender

Put a picture or canvas of the material into real letters with `background-clip: text`, plus a light
and a dark `drop-shadow` for a dug or raised edge. Good for headings and figures below the first
screen too: flour on cloth, a gauge that fills with water. Or displace SVG text by a picture of the
material (`feImage` with `feDisplacementMap`, both embedded, since files opened from disk block
them).

## Check

Cover everything but the word. Is it readable in one second? Does a stranger name the material? Is
every edge smooth at full size, and does nothing float, poke through or end in a box? A "no" means
another round.
