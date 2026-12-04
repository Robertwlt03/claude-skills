# Motion, text and the checks

## How the page works

- One `<section data-scene data-start="…" data-end="…">` per storyboard row, times in seconds;
  scenes follow each other without gaps.
- Motion is plain CSS animation (`@keyframes`) or SVG strokes drawn with `pathLength="1"`;
  each animation's delay (`--at` in the template) counts from the start of its own scene.
- The template's script pauses every animation and shows any moment with `window.seek(t)`; the
  render script calls it frame by frame, so a frame is never dropped or rushed.
- Nothing that depends on the clock or chance: no `Date.now()`, no `setTimeout` for motion, no
  `Math.random()`, no video or GIF inside the page, no loading from the internet.
- Hide a scene or element with `visibility` or `opacity`, never `display: none`, whose
  animations would vanish from the list the seek script takes at load.
- Images the user supplied (logo, screenshots) sit next to the page and are referenced by
  relative path; a missing image is a gap to report, not one to fill with a drawn substitute.

## Motion

- Each element enters once and holds still; 0.4–0.8 s per move, eased out; a scene's last
  movement ends at least two seconds before the scene does.
- Moves show order (steps drawing in one after another), change (a number before and after) or
  where to look (one element in the accent); anything else is a fade or no motion at all.
- Small distances: a few percent of the frame. No spins, bounces, shakes, zoom-ins on the whole
  frame, parallax or endless loops; no cut faster than 2 s.
- Nothing flashes: no more than three flashes in any second (WCAG 2.3.1), and no hard
  full-frame changes from dark to bright.
- `@media (prefers-reduced-motion: reduce)` turns every move into a fade; the render script's
  `--reduced-motion` renders that calm cut.

## Text

- The headline of a scene at about 8 % of the short side (`8vmin`), body text at 4.5–5 %, and
  nothing under 4 % (about 43 px on a 1080 px side), SVG labels included.
- At most about seven words per line of on-screen text, two lines per scene where possible.
- Contrast at least 4.5:1 against what is behind the text, in every frame it is shown; text on
  a photo gets a solid band behind it.
- The brand's colors and fonts when the user has them; a font file must sit next to the page
  (`@font-face` with a relative URL), otherwise the system font stack of the template.
- The language of the text is the language of the video (`<html lang>`).

## Checks on the stills

Render a still at the end of every scene and one mid-move, in every format, and look at each:

1. Every on-screen text is fully visible, not clipped, not hyphenated mid-word, inside the safe
   zone of its format.
2. The text is readable at phone size: look at the still scaled down to about a quarter.
3. Only the scene that should be there is on screen; nothing from the scene before or after.
4. The mid-move still shows a move in progress, not a jump; nothing is out of the frame.
5. The reduced-motion still at the same time shows the same text, only without movement.
6. Every fact on screen is in the script with its source.

On the finished MP4: `ffprobe` shows the expected duration, size, `h264` and `yuv420p`; three
frames taken from it (`ffmpeg -ss 2 -i video.mp4 -frames:v 1 first.png`, also the middle and one
second before the end) look like the stills.
