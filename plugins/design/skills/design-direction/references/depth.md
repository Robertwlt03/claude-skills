# Depth instead of flat

A page looks flat when everything lies on one plane, in one size, at one volume. Effects do not
fix that. Four things do, in this order: a strong picture, overlap, scale, and contrast between
sections.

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
- **A game, a machine or a building** gets a real 3D model (three.js) before a flat drawing: one
  sun, shadows, few materials, layered edges. Render the page's large stills from the same model,
  and keep one as the picture for visitors without WebGL or scripts.

## Scale

One thing per screen is much larger than feels safe. Aim for a ratio of at least 6 to 1 between
the largest and the body type on persuade and experience pages, and let one picture run to the
edges of the window. Small, quiet type beside it makes the large thing large.

## Sections that are not the same section

- Every section answers a new question of the visitor and shows evidence: a picture, a number
  with its source, a working part, a real quote. A heading with a paragraph is not a section.
- Read the headings in order. If they connect with "and", it is a list; reorder until they
  connect with "so" or "but".
- Never the same composition twice in a row. Change at least two of: full width or column,
  light or dark ground, picture or type in the lead, dense or empty, still or moving.
- The order of the page follows the visitor's job (visit, book, buy, try, understand), not the
  usual hero, three features, testimonials, call to action.
- One section is nearly empty on purpose, right before or after the densest one.

## Check on the contact sheet

Look at the stills of the whole page side by side (step 8). It is still flat when: two
neighbors could swap places unnoticed, no still has a picture larger than half the frame,
nothing overlaps anywhere, or squinting shows the same gray value on every still.

Then enlarge every still to full size, one at a time. The sheet hides what a visitor sees at once:
a rim around a cut-out, a jagged edge between two surfaces, a cropped title, an icon parted from
its label, a marker on top of the thing it marks, words over a restless ground. Fix and look
again until a full round finds nothing.
