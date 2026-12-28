# Depth instead of flat

A page looks flat when everything lies on one plane, in one size, at one volume. Effects do not
fix that. Four things do, in this order: a strong picture, overlap, scale, and contrast between
sections. Depth sits on top of a clear order (`structure.md`) and never replaces it.

## First, list what there is to show

Before any layout, write down what this page can put in front of a visitor's eyes: photographs,
the product itself, the real interface, a map, a list that is alive, a document, a tool to try. A
persuade or experience page needs at least one lead picture or working object that could fill the
screen. If the list is empty, get one (`photos.md`) before you design around the gap.

## The first screen in layers

1. **Back:** the place, material or light. It fills the screen and is complete behind the subject.
2. **Word:** one large display word or short name, real HTML text that nearly spans the window
   (five letters: a font size of about a third of the window's width), never a sentence.
3. **Subject:** the cut-out thing, person or building, standing in front of the word. It covers at
   most a fifth of the word, and no letter becomes unreadable.
4. **Front, if it helps:** something close at the edge: a leaf, a rail, steam. Best are parts of
   the photograph itself, such as the petals the subject sits on: cut them out with the subject,
   and the word stands inside the picture instead of on it.

The sentence that says what this is, the fact and the button sit on a quiet area outside the
overlap. The still composition must already have depth; `gsap.md` adds the movement.

- All layers share one light direction, one color temperature and the same grain. A cut-out
  without a contact shadow floats: draw that shadow as its own soft layer.
- A layer that moves needs spare picture: 5 to 8% beyond the frame on each side. The parent
  clips and has a background color taken from the back layer.
- On phones: its own crop, fewer layers, the subject still touching the word.

Not every subject has an outline. Other ways to depth: a full-bleed picture with type set into
its quiet part; pictures that overlap each other and the section edge; a real object at life
size; a window that opens onto the place; paper, fabric or metal as the actual ground.

## Pictures that hold up

- **Colors from the picture.** Choose the lead photograph first and take the page's colors out of
  it. Page and picture then belong together without a filter.
- **A person is photographed, never drawn from tubes and circles.** Without a photograph, let a
  thing, a place or the type lead. Never set a real person into a place where they were not.
- **Powder, smoke, hair and steam** have no outline: use their brightness on a dark ground as the
  transparency. A light rim around a cut-out disappears with `mix-blend-mode: multiply` on a
  colored ground, or by moving the edge inward.
- **A game, a machine, a product or a building** gets a real 3D model before a flat drawing,
  rendered in Blender where possible (`render.md`), with light that tells the hour. Keep one still
  as the picture for visitors without WebGL or scripts.

## Words over a picture

Words over a photo, a film or a live scene must read on every frame, not on the one you looked at.

- **Give them their own ground, made of the scene's material:** mist over water, shadow in a room,
  dust in a hall. It has soft, uneven edges, follows the box of the words, and comes and goes with
  them. A gray gradient over everything or a frosted card is the generated answer.
- **One calm corner.** Words keep to the same side for the whole journey; the scene makes room.
- **Measure it.** Photograph the page at every stop with the words made transparent, take the pixel
  behind each text that is closest to the text's color, and compute the contrast from that one. At
  least 4.5:1, on desktop and phone.
- **The name may stand in the scene,** large and behind the subject, when at most the tip of
  something crosses it. The real heading stays in the HTML for screen readers and no script.

## Scale

Scale comes from pictures, not from longer words in larger type. On the first screen one picture
runs to the edges of the window, and the name or heading is the largest type of the page. Below
it, one picture or working part per section is large, and the type follows the sizes in
`structure.md`. Huge headings on every section shout and hide the order.

## Sections that are not the same section

- Every section answers a new question of the visitor and shows evidence: a picture, a number
  with its source, a working part, a real quote. A heading with a paragraph is not a section.
- Read the headings in order. If they connect with "and", it is a list; reorder until they
  connect with "so" or "but".
- Never the same composition twice in a row. Change at least two of: full width or column,
  light or dark ground, picture or type in the lead, dense or empty, still or moving.
- The order of the page follows the visitor's job (visit, book, buy, try, understand), not the
  usual hero, three features, testimonials, call to action.
- Calm comes from even gaps and one clear lead per section, not from an empty screen.

## Check on the contact sheet

Look at the stills of the whole page side by side (step 8). It is still flat when: two
neighbors could swap places unnoticed, no still has a picture larger than half the frame,
nothing overlaps anywhere, or squinting shows the same gray value on every still.

Then enlarge every still to full size, one at a time. The sheet hides what a visitor sees at once:
a rim around a cut-out, a jagged edge between two surfaces, a cropped title, an icon parted from
its label, a marker on top of the thing it marks, words over a restless ground. Fix and look
again until a full round finds nothing.
