# Checks

Two checks before the report: the script for what can be counted, the eyes for what can only be
seen. Fix what either finds and run both again.

## The script

```bash
node scripts/deck-check.mjs deck.html --minutes 10
```

Run it from the skill's folder or give the script's full path. It prints the titles in order, the
words on screen and in the notes per slide, the placeholders, and the estimated speaking time,
then one `PROBLEM` line per finding: no language, a slide without title or notes, a title that
reads like a topic, more on-screen words than the limit (`--words 60` for a pre-read), a picture
without alt text, a chart without an accessible name, or more than four fifths of the slot spoken.

Then read the printed titles as one paragraph (the title-only read in `storyline.md`). The
script cannot judge whether a title is a claim or whether the argument holds; that read can.

## The look

Open the deck in a browser and look at every slide at 1280 × 720, as the audience will see it:

- With a browser tool: load `deck.html#1`, take a screenshot, go on with the right arrow key
  (or `#2`, `#3` …) until the last slide.
- Without one: a headless browser with a screenshot per slide, the slide number in the address,
  for example `chrome --headless --window-size=1280,720 --screenshot=slide-1.png deck.html#1`
  with the full path of the deck as a `file://` address.
- Another format: export it to PDF or images and look at those.

Then look for overflow in the page itself. This lists every slide that its content stretches
beyond 16:9 and every element that runs out of its part of the slide (title, body, source line):

```js
(() => {
  const slides = [...document.querySelectorAll(".slide")];
  const shown = slides.find((s) => s.classList.contains("current"));
  const show = (slide) => slides.forEach((o) => o.classList.toggle("current", o === slide));
  const out = (inner, outer) => {
    const a = inner.getBoundingClientRect(), b = outer.getBoundingClientRect();
    return a.width > 0 && (a.top < b.top - 1 || a.left < b.left - 1
      || a.bottom > b.bottom + 1 || a.right > b.right + 1);
  };
  const found = slides.flatMap((slide, i) => {
    show(slide);
    const box = slide.getBoundingClientRect();
    const taller = box.height > box.width * 9 / 16 + 2 ? [`slide ${i + 1}: taller than 16:9`] : [];
    return taller.concat([...slide.querySelectorAll(":scope > :not(.notes)")].flatMap((part) =>
      [part, ...part.querySelectorAll("*")].filter((e) => out(e, e === part ? slide : part))
        .map((e) => `slide ${i + 1}: <${e.localName}> runs out of `
          + `its ${e === part ? "slide" : part.localName}`)));
  });
  show(shown);
  return found;
})()
```

An empty list means nothing runs out; it cannot see text that overlaps inside one part, so the
screenshots still count.

On every slide, check and fix:

- No text cut off, overlapping or running out of the slide; titles at most two lines.
- The evidence large enough to read from the back of the room; chart labels not colliding.
- The same title position and type scale as on the other slides.
- The accent only on what proves the title; placeholders clearly visible as missing.
- Notes shown with `N` sit below the slide and do not cover it.
- The print preview gives one slide per page.

If no browser can be run, say so in the report and name what was checked only in the file.
